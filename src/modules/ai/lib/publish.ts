import { safeText } from "../graph/review";
import type { Finding } from "../graph/review";
import "server-only";
import { finishInTransaction } from "./jobs";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { safeGitHubLink } from "@/modules/github/lib/links";

// Apply at publication, including retries of older checkpoints.
export async function reviewText(text: string, limit = 48000) {
  const scanned = await safeText(text, limit);
  // Removing comments can join fragments into another marker.
  return scanned
    .replace(/<(?=[!/?a-z])/gi, "&lt;")
    .replace(/@(?=[a-z0-9])/gi, "@\u200b")
    .replace(/!(?=\[)/g, "&#33;")
    .slice(0, limit);
}
export interface PublishedReference {
  id: number;
  html_url?: string | null;
}

export interface CommentTarget {
  inline?(
    body: string,
    sha: string,
    comments: { path: string; line: number; side: "RIGHT"; body: string }[],
  ): Promise<PublishedReference>;
  findInline?(marker: string): Promise<PublishedReference | null>;
  head(): Promise<string>;
  find(marker: string): Promise<PublishedReference | null>;
  create(body: string, sha: string): Promise<PublishedReference>;
  update(id: number, body: string, sha: string): Promise<PublishedReference>;
}

export function completePrivateReview(db: PrismaClient, id: string) {
  return db.review.updateMany({
    where: {
      id,
      privateReview: true,
      status: "POSTING",
      repository: { disconnectedAt: null },
    },
    data: {
      status: "DONE",
      graphState: Prisma.DbNull,
      diff: null,
      description: null,
      context: [],
    },
  });
}

export async function publishReview(
  db: PrismaClient,
  id: string,
  prTitle: string,
  review: string,
  remote: CommentTarget,
  findings: Finding[] = [],
) {
  return db.$transaction(
    async (tx) => {
      const locked = await tx.$queryRaw<
        { id: string }[]
      >`SELECT r.id FROM repository r JOIN review j ON j."repositoryId"=r.id WHERE j.id=${id} AND r."disconnectedAt" IS NULL AND r.generation=j.generation FOR UPDATE OF r,j`;
      if (!locked.length) return "SUPERSEDED";
      const job = await tx.review.findUniqueOrThrow({ where: { id } });
      if (job.privateReview) throw Error("Private reviews cannot be published");
      if (
        job.status !== "QUEUED" &&
        job.status !== "RUNNING" &&
        job.status !== "POSTING"
      )
        return job.status;
      const start = Date.now();
      const marker = "<!-- prism-review:" + id + " -->";
      const storedLink = job.githubPostUrl;
      let inline =
        job.githubReviewId !== null
          ? { id: Number(job.githubReviewId), html_url: storedLink }
          : remote.findInline
            ? await remote.findInline(marker)
            : null;
      const existing =
        job.githubCommentId !== null
          ? { id: Number(job.githubCommentId), html_url: storedLink }
          : inline
            ? null
            : await remote.find(marker);
      // A matching marker proves GitHub accepted this job before the response
      // was lost. Never modify that post on a different revision.
      const recovered = job.status === "POSTING" && (inline || existing);
      const canWrite = !recovered && (await remote.head()) === job.headSha;
      if (!canWrite && !inline && !existing) {
        await finishInTransaction(tx, id, "SUPERSEDED", null);
        return "SUPERSEDED";
      }
      const cleanReview =
        (await reviewText(review)) ||
        "Review text withheld by output validation.";
      const body = "PRism Code Review\n\n" + cleanReview + "\n\n" + marker;
      if (!inline && existing === null && findings.length && remote.inline) {
        try {
          inline = await remote.inline(
            body,
            job.headSha,
            await Promise.all(
              findings.map(async (f) => ({
                path: f.file,
                line: f.line,
                side: "RIGHT",
                body:
                  (await reviewText(f.explanation, 600)) +
                  (f.suggestedFix &&
                  (await reviewText(f.suggestedFix, 180)) === f.suggestedFix
                    ? "\n\n```suggestion\n" + f.suggestedFix + "\n```"
                    : ""),
              })),
            ),
          );
        } catch (error) {
          if ((error as { status?: number }).status !== 422) throw error;
        }
      }
      const comment = existing
        ? canWrite
          ? await remote.update(existing.id, body, job.headSha)
          : existing
        : inline
          ? null
          : await remote.create(body, job.headSha);
      const result = comment ?? inline;
      await tx.review.update({
        where: { id },
        data: {
          githubCommentId: comment ? BigInt(comment.id) : null,
          githubReviewId: inline ? BigInt(inline.id) : null,
          githubPostUrl:
            safeGitHubLink(result?.html_url) ??
            safeGitHubLink(existing?.html_url),
          publishedAt: job.publishedAt ?? new Date(),
          graphState: Prisma.DbNull,
          nodeMs: {
            ...(job.nodeMs as Record<string, number>),
            post: Date.now() - start,
          },
          prTitle,
          review: !canWrite && job.review ? job.review : cleanReview,
          status: "DONE",
          diff: null,
          description: null,
          context: [],
        },
      });
      return "DONE";
    },
    { timeout: 60000, maxWait: 30000 },
  );
}
