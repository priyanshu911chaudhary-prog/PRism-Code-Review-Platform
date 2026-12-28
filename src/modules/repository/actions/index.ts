"use server";
import { rateLimit } from "@/lib/rate-limit";
import prisma from "@/lib/db";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getGithubToken, getRepositories } from "@/modules/github/lib/github";
import { revalidatePath } from "next/cache";
import { retryFailedIndex, activeProgress } from "../lib/index-progress";
import { indexNotice } from "../lib/index-status";
import { connect } from "../lib/connections";
import { Octokit } from "octokit";
import { env } from "@/env";
import { configureReviewHook } from "@/modules/github/lib/signing";
import {
  pagination,
  connection,
  invalidInput,
  repositoryId,
} from "../lib/inputs";
import { z } from "zod";
export const fetchRepositories = async (page: number, perPage: number) => {
  if (!pagination.safeParse([page, perPage]).success) return invalidInput;
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (!session?.user) {
      throw new Error("Unauthorized");
    }
    const limited = rateLimit(session.user.id, "discovery");
    if (limited) return limited;
    const repos = await getRepositories(page, perPage, session.user.id);

    const dbRepos = await prisma.repository.findMany({
      where: {
        userId: session.user.id,
      },
    });

    const connectedRepo = new Set(
      dbRepos.filter((r) => !r.disconnectedAt).map((repo) => repo.githubId),
    );
    const known = new Set(dbRepos.map((r) => r.githubId));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return repos.map((repo: any) => {
      return {
        ...repo,
        previouslyConnected: known.has(BigInt(repo.id)),
        isConnected: connectedRepo.has(BigInt(repo.id)),
      };
    });
  } catch (err) {
    console.log(err);
    throw new Error("Failed to fetch repositories");
  }
};

export const connectRepository = async (
  owner: string,
  repo: string,
  githubId: number,
) => {
  if (!connection.safeParse([owner, repo, githubId]).success)
    return invalidInput;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    throw new Error("Unauthorized");
  }

  try {
    const limited = rateLimit(session.user.id, "connect");
    if (limited) return limited;
    const client = new Octokit({ auth: await getGithubToken() });
    await connect(prisma, session.user.id, owner, repo, githubId, {
      repository: async (owner, repo) =>
        (await client.rest.repos.get({ owner, repo })).data,
      hook: async (owner, repo) =>
        (
          await configureReviewHook(
            client,
            owner,
            repo,
            env.NEXT_PUBLIC_APP_BASE_URL + "/api/webhooks/github",
            env.GITHUB_WEBHOOK_SECRET,
            true,
          )
        ).id,
    });
    revalidatePath("/dashboard", "layout");
    revalidatePath("/dashboard/repository");
    return { success: true as const };
  } catch (error) {
    if (error instanceof Error && error.message === "Repository limit reached")
      return {
        success: false as const,
        message:
          "All connection slots are in use. Disconnect a repository or upgrade your plan.",
      };
    throw new Error("Failed to connect repository");
  }
};

export async function repositoryReviewReadiness(input: unknown) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user.id) throw Error("Unauthorized");
  const ids = z
    .array(z.string().regex(/^[1-9]\d{0,18}$/))
    .max(50)
    .parse(input);
  const limited = rateLimit(session.user.id, "readiness");
  if (limited) return limited;
  const repositories = await prisma.repository.findMany({
    where: {
      userId: session.user.id,
      disconnectedAt: null,
      githubId: {
        in: ids
          .map((id) => BigInt(id))
          .filter((id) => id <= BigInt("9223372036854775807")),
      },
    },
    select: {
      id: true,
      githubId: true,
      indexError: true,
      updatedAt: true,
      lastIndexIntent: true,
      generation: true,
      reviewsPaused: true,
      skipDraftReviews: true,
    },
  });
  const connected = repositories.map(({ id }) => id);
  if (!connected.length) return [];
  const [snapshots, intents] = await Promise.all([
    prisma.indexSnapshot.findMany({
      where: {
        repositoryId: { in: connected },
        status: { in: ["READY", "BUILDING"] },
      },
      select: { id: true, repositoryId: true, status: true, totalFiles: true },
    }),
    prisma.queueOutbox.findMany({
      where: { job: "index-repo", targetId: { in: connected } },
      select: {
        id: true,
        targetId: true,
        availableAt: true,
        publishedAt: true,
      },
    }),
  ]);
  const ready = new Set(
    snapshots.filter((s) => s.status === "READY").map((s) => s.repositoryId),
  );
  const building = await activeProgress(
    prisma,
    snapshots.filter((s) => s.status === "BUILDING"),
  );
  const intentByRepo = new Map(intents.map((row) => [row.targetId, row]));
  return repositories.map((repo) => {
    const queued = intentByRepo.get(repo.id);
    const intent = queued?.id;
    const deferred =
      !repo.indexError &&
      queued &&
      !queued.publishedAt &&
      queued.availableAt > new Date();
    const pending =
      !repo.indexError &&
      (building.has(repo.id) ||
        (intent !== undefined && intent !== repo.lastIndexIntent));
    const available = ready.has(repo.id);
    const label = deferred
      ? "Indexing scheduled"
      : repo.indexError
        ? available
          ? "Context ready · refresh needs attention"
          : "Index needs attention"
        : pending
          ? available
            ? "Refreshing context"
            : "Indexing"
          : available
            ? "Context ready"
            : "Waiting for context";
    return {
      githubId: repo.githubId.toString(),
      label,
      indexNotice: indexNotice(repo.indexError),
      retryVersion:
        repo.indexError && repo.indexError !== "GitHub repository deleted"
          ? repo.updatedAt.toISOString()
          : null,
      progress: pending ? (building.get(repo.id) ?? null) : null,
      scheduledAt: deferred ? queued.availableAt.toISOString() : null,
      pending,
      repositoryId: repo.id,
      generation: repo.generation,
      reviewsPaused: repo.reviewsPaused,
      skipDraftReviews: repo.skipDraftReviews,
    };
  });
}

export async function retryIndexing(input: unknown) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user.id) throw Error("Unauthorized");
  const { id, generation, version } = z
    .strictObject({
      id: repositoryId,
      generation: z.int().positive(),
      version: z.iso.datetime(),
    })
    .parse(input);
  const owned = await prisma.repository.findFirst({
    where: { id, userId: session.user.id, generation, disconnectedAt: null },
    select: { id: true },
  });
  if (!owned) return { queued: false };
  const limited = rateLimit(session.user.id, "retry", owned.id);
  if (limited) return limited;
  const queued = await retryFailedIndex(
    prisma,
    session.user.id,
    id,
    generation,
    new Date(version),
  );
  return { queued };
}

export async function updateReviewControl(input: unknown) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user.id) throw Error("Unauthorized");
  const { id, control, enabled, generation } = z
    .strictObject({
      id: repositoryId,
      generation: z.int().positive().default(1),
      control: z.enum(["reviewsPaused", "skipDraftReviews"]),
      enabled: z.boolean(),
    })
    .parse(input);
  const limited = rateLimit(session.user.id, "controls");
  if (limited) return limited;
  const result = await prisma.repository.updateMany({
    where: { id, generation, userId: session.user.id, disconnectedAt: null },
    data: { [control]: enabled },
  });
  if (!result.count) throw Error("Repository not found");
  return { success: true as const };
}
