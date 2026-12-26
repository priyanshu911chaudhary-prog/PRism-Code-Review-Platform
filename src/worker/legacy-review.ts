import type { PrismaClient } from "@/generated/prisma/client";
import type { Providers } from "./handlers";
import type { baseline } from "@/modules/ai/lib/single-prompt";
import { meteredStage } from "@/modules/ai/lib/review-meter";
import { finishInTransaction } from "@/modules/ai/lib/jobs";
import {
  completePrivateReview,
  publishReview,
  reviewText,
} from "@/modules/ai/lib/publish";
import { coverageSummary } from "@/modules/review/lib/coverage";
export async function processLegacyReview(
  db: PrismaClient,
  api: Providers,
  legacy: ReturnType<typeof baseline>,
  id: string,
) {
  async function advance(id: string) {
    return db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM review WHERE id=${id} FOR UPDATE`;
        const job = await tx.review.findUnique({
          where: { id },
          include: { repository: true },
        });
        if (
          !job ||
          job.repository.disconnectedAt ||
          job.generation !== job.repository.generation
        )
          return false;
        const where = { id };
        switch (job.status) {
          case "RUNNING":
          case "QUEUED":
            await tx.review.update({ where, data: { status: "FETCHING" } });
            return true;
          case "FETCHING": {
            const data = await api.fetch(job.repository, job.prNumber, tx);
            if (data.headSha !== job.headSha) {
              await finishInTransaction(tx, id, "SUPERSEDED", null);
              return false;
            }
            await tx.review.update({
              where,
              data: {
                status: "RETRIEVING",
                prTitle: data.title,
                description: data.description,
                prUrl: data.url,
                changedFileCount: data.changedFileCount ?? null,
                diff: data.diff,
              },
            });
            return true;
          }
          case "RETRIEVING": {
            if (!job.diff?.trim()) {
              await finishInTransaction(
                tx,
                id,
                "FAILED",
                "No usable diff was available. Review credit returned.",
              );
              return false;
            }
            const stage = await meteredStage(tx, id, (meter) =>
              legacy.retrieve(
                job.repository,
                job.prTitle,
                job.description ?? "",
                meter,
              ),
            );
            if (!stage.ok) return stage;
            const context = stage.value;
            await tx.review.update({
              where,
              data: {
                ...stage.usage,
                context: context ?? [],
                diffOnly: context === null,
                status: "GENERATING",
              },
            });
            return true;
          }
          case "GENERATING": {
            const stage = await meteredStage(tx, id, (meter) =>
              legacy.generateBrief(
                job.prTitle,
                job.description ?? "",
                job.diff ?? "",
                job.context,
                job.changedFileCount,
                job.diffOnly,
                meter,
              ),
            );
            if (!stage.ok) return stage;
            const { markdown, coverage, findings } = stage.value;
            if (coverage.mode === "legacy" && coverage.input === "none") {
              await tx.review.update({ where, data: stage.usage });
              await finishInTransaction(
                tx,
                id,
                "FAILED",
                "No usable diff was available. Review credit returned.",
              );
              return false;
            }
            const review = await reviewText(markdown);
            await tx.review.update({
              where,
              data: {
                ...stage.usage,
                review:
                  "## Reviewer brief\n\nScope: " +
                  coverageSummary(coverage) +
                  "\n\n" +
                  (review || "Review text withheld by output validation."),
                coverage,
                findings,
                status: "POSTING",
              },
            });
            return true;
          }
          case "POSTING":
            return job;
          default:
            return false;
        }
      },
      { timeout: 300000, maxWait: 30000 },
    );
  }
  for (;;) {
    const next = await advance(id);
    if (!next) return;
    if (next !== true) {
      if ("error" in next && "ok" in next) throw next.error;
      if (next.privateReview) {
        await completePrivateReview(db, id);
        return;
      }
      await publishReview(
        db,
        id,
        next.prTitle,
        next.review,
        await api.comments(next.repository, next.prNumber),
      );
      return;
    }
  }
}
