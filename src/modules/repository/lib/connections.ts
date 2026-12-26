import "server-only";
import { type PrismaClient, Prisma } from "@/generated/prisma/client";
import {
  ACCOUNT_REVIEWS,
  activeTier,
  TIER_LIMITS,
} from "@/modules/payment/lib/limits";

import { finishInTransaction } from "@/modules/ai/lib/jobs";
import { rearmIndex } from "@/modules/github/lib/push";

interface GitHubRepository {
  id: number;
  owner: { login: string };
  name: string;
  html_url: string;
}
interface RemoteConnection {
  repository(owner: string, name: string): Promise<GitHubRepository>;
  hook(owner: string, name: string): Promise<number>;
}
export function lockGitHubRepository(tx: Prisma.TransactionClient, id: bigint) {
  return tx.$executeRaw`SELECT pg_advisory_xact_lock(${id}::bigint)`;
}

export async function connect(
  db: PrismaClient,
  userId: string,
  owner: string,
  name: string,
  expectedId: number,
  remote: RemoteConnection,
) {
  const canonical = await remote.repository(owner, name);
  if (canonical.id !== expectedId)
    throw new Error("Repository identity changed");
  const githubId = BigInt(canonical.id);
  return db.$transaction(
    async (tx) => {
      await lockGitHubRepository(tx, githubId);
      await tx.$queryRaw`SELECT id FROM "user" WHERE id=${userId} FOR UPDATE`;
      const existing = await tx.repository.findUnique({
        where: { userId_githubId: { userId, githubId } },
      });
      const identity = {
        owner: canonical.owner.login,
        name: canonical.name,
        fullName: canonical.owner.login + "/" + canonical.name,
        url: canonical.html_url,
      };
      if (existing?.githubHookId && !existing.disconnectedAt)
        return tx.repository.update({
          where: { id: existing.id },
          data: identity,
        });
      if (!existing || existing.disconnectedAt) {
        const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
        const tier = activeTier(user.subscriptionTier, user.paidThrough);
        const count = await tx.repository.count({
          where: { userId, disconnectedAt: null },
        });
        const repositoryLimit = TIER_LIMITS[tier].repositories;
        if (count >= repositoryLimit)
          throw new Error("Repository limit reached");
        // The user lock serializes activations. Bound the rolling window even
        // when a single repository is repeatedly disconnected and reconnected.
        const previous = await tx.userUsage.findUnique({
          where: { userId },
          select: { recentConnections: true },
        });
        const now = new Date();
        const recentConnections = [
          ...(previous?.recentConnections ?? [])
            .filter((time) => +time > +now - 3600000)
            .slice(-ACCOUNT_REVIEWS.PRO),
          now,
        ];
        await tx.userUsage.upsert({
          where: { userId },
          create: { userId, repositoriesCount: count + 1, recentConnections },
          update: { repositoriesCount: count + 1, recentConnections },
        });
      }
      const githubHookId = BigInt(
        await remote.hook(identity.owner, identity.name),
      );
      const connection = await tx.repository.upsert({
        where: { userId_githubId: { userId, githubId } },
        create: { ...identity, userId, githubId, githubHookId },
        update: {
          ...identity,
          githubHookId,
          ...(existing?.disconnectedAt
            ? {
                connectedAt: new Date(),
                disconnectedAt: null,
                generation: { increment: 1 },
                indexedAt: null,
                indexError: null,
                lastIndexIntent: null,
              }
            : {}),
        },
      });
      await rearmIndex(tx, connection.id);
      return connection;
    },
    { timeout: 60000, maxWait: 30000 },
  );
}
export type RemoveHook = ((
  owner: string,
  repo: string,
  id: number,
) => Promise<void>) & {
  findPost?: (
    githubId: bigint,
    prNumber: number,
    id: string,
  ) => Promise<{ inline: boolean; id: number; url?: string } | null>;
};
export async function disconnect(
  db: PrismaClient,
  userId: string,
  id: string,
  remove: RemoveHook,
  generation?: number,
) {
  const candidate = await db.repository.findFirst({
    where: { id, userId, generation, disconnectedAt: null },
  });
  if (!candidate) return;
  await db.$transaction(
    async (tx) => {
      await lockGitHubRepository(tx, candidate.githubId);
      await disconnectLocked(tx, userId, id, candidate.generation, remove);
    },
    { timeout: 60000, maxWait: 30000 },
  );
}

// Caller holds the GitHub repository advisory lock for the whole transaction.
export async function disconnectLocked(
  tx: Prisma.TransactionClient,
  userId: string,
  id: string,
  generation: number,
  remove: RemoveHook | null,
) {
  await tx.$queryRaw`SELECT id FROM repository WHERE id=${id} FOR UPDATE`;
  const repo = await tx.repository.findFirst({
    where: {
      id,
      userId,
      generation,
      disconnectedAt: null,
    },
  });
  if (!repo) return;
  // Only a verified deletion event (including a previous deployment’s marker)
  // permits disconnect without contacting the remote repository.
  if (repo.indexError === "GitHub repository deleted") remove = null;
  if (remove && !repo.githubHookId)
    throw new Error("Repository hook migration required");
  const shared =
    remove &&
    (await tx.repository.count({
      where: {
        githubId: repo.githubId,
        disconnectedAt: null,
        id: { not: id },
        OR: [{ githubHookId: repo.githubHookId }, { githubHookId: null }],
      },
    }));
  // Serialize cancellation with checkpoint writes before removing the remote hook.
  await tx.$queryRaw`SELECT id FROM review WHERE "repositoryId"=${id} AND status NOT IN ('DONE','POSTED','FAILED','SUPERSEDED') ORDER BY id FOR UPDATE`;
  const pending = await tx.review.findMany({
    where: {
      repositoryId: id,
      status: { notIn: ["DONE", "POSTED", "FAILED", "SUPERSEDED"] },
    },
    select: { id: true, prNumber: true, status: true, privateReview: true },
    orderBy: { id: "asc" },
  });
  for (const job of pending) {
    // A prior attempt can post successfully and then lose its DB transaction.
    if (job.status === "POSTING" && !job.privateReview && remove?.findPost) {
      const post = await remove.findPost(repo.githubId, job.prNumber, job.id);
      if (post) {
        await tx.review.update({
          where: { id: job.id },
          data: {
            status: "DONE",
            githubPostUrl: post.url,
            githubCommentId: post.inline ? null : BigInt(post.id),
            githubReviewId: post.inline ? BigInt(post.id) : null,
            publishedAt: new Date(),
            graphState: Prisma.DbNull,
            diff: null,
            description: null,
            context: [],
          },
        });
        continue;
      }
    }
    await finishInTransaction(
      tx,
      job.id,
      "SUPERSEDED",
      "Repository disconnected",
      { preserveDraft: !remove },
    );
  }
  if (remove && !shared)
    await remove(repo.owner, repo.name, Number(repo.githubHookId));
  await tx.$queryRaw`SELECT id FROM "user" WHERE id=${userId} FOR UPDATE`;
  // The physical-delete trigger only runs on permanent account removal.
  await tx.indexSnapshot.updateMany({
    where: { repositoryId: id, status: { in: ["READY", "BUILDING"] } },
    data: { status: "SUPERSEDED", restartCount: 0, error: null },
  });
  await tx.queueOutbox.deleteMany({
    where: { job: "index-repo", targetId: id },
  });
  await tx.repository.update({
    where: { id },
    data: {
      disconnectedAt: new Date(),
      githubHookId: null,
      indexedAt: null,
      indexError: null,
      lastIndexIntent: null,
    },
  });
  const count = await tx.repository.count({
    where: { userId, disconnectedAt: null },
  });
  await tx.userUsage.upsert({
    where: { userId },
    create: { userId, repositoriesCount: count },
    update: { repositoriesCount: count },
  });
}
