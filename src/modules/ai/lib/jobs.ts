import "server-only";
import { type PrismaClient, Prisma } from "@/generated/prisma/client";
import { reviewBalances } from "@/modules/payment/lib/usage";

export function reserveReview(
  db: PrismaClient,
  repositoryId: string,
  prNumber: number,
  headSha: string,
) {
  return db.$transaction(
    (tx) => reserveInTransaction(tx, repositoryId, prNumber, headSha),
    { maxWait: 30000 },
  );
}
export async function reserveInTransaction(
  tx: Prisma.TransactionClient,
  repositoryId: string,
  prNumber: number,
  headSha: string,
) {
  return (await reserveReviewOutcome(tx, repositoryId, prNumber, headSha))
    .review;
}

export async function reserveReviewOutcome(
  tx: Prisma.TransactionClient,
  repositoryId: string,
  prNumber: number,
  headSha: string,
  userId?: string,
  privateReview = false,
  generation?: number,
) {
  await tx.$queryRaw`SELECT id FROM repository WHERE id = ${repositoryId} FOR KEY SHARE`;
  const repository = await tx.repository.findUnique({
    where: { id: repositoryId, userId, disconnectedAt: null, generation },
  });
  if (!repository) return { status: "missing", review: null } as const;
  // Serialize account-wide admission across different repositories and billing updates.
  await tx.$queryRaw`SELECT id FROM "user" WHERE id=${repository.userId} FOR UPDATE`;
  await tx.repositoryReviewUsage.createMany({
    data: { repositoryId },
    skipDuplicates: true,
  });
  await tx.$queryRaw`SELECT "repositoryId" FROM "RepositoryReviewUsage" WHERE "repositoryId"=${repositoryId} FOR UPDATE`;
  const key = { repositoryId, prNumber, headSha, privateReview };
  const existing = await tx.review.findUnique({
    where: { repositoryId_prNumber_headSha_privateReview: key },
  });
  if (existing) return { status: "existing", review: existing } as const;
  const charge = await chargeReview(tx, repository.userId, repositoryId);
  if (charge.status !== "charged") return charge;
  const { period } = charge;
  const job = await tx.review.create({
    data: {
      ...key,
      proPeriod: period,
      generation: repository.generation,
      prTitle: "PR #" + prNumber,
      prUrl: repository.url + "/pull/" + prNumber,
      review: "",
    },
  });
  await tx.queueOutbox.create({
    data: {
      job: privateReview ? "generate-private-review" : "generate-review",
      targetId: job.id,
    },
  });
  return { status: "queued", review: job } as const;
}

// The caller holds the account row lock, including when re-admitting a failed job.
export async function chargeReview(
  tx: Prisma.TransactionClient,
  userId: string,
  repositoryId: string,
) {
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  const { account, byId, perRepo, period } = await reviewBalances(tx, user);
  if (account.current >= account.limit)
    return { status: "account-quota", review: null } as const;
  if ((byId.get(repositoryId)?.current ?? 0) >= perRepo)
    return { status: "quota", review: null } as const;
  const canceled = await tx.review.count({
    where: {
      repository: { userId },
      status: "SUPERSEDED",
      error: "Repository disconnected",
      updatedAt: { gte: new Date(Date.now() - 3600000) },
    },
  });
  if (canceled >= account.limit)
    return { status: "cooldown", review: null } as const;
  await tx.repositoryReviewUsage.update({
    where: { repositoryId },
    data: { count: { increment: 1 } },
  });
  return { status: "charged", period } as const;
}

export function finishUnposted(
  db: PrismaClient,
  id: string,
  status: "SUPERSEDED" | "FAILED",
  error: string | null = null,
) {
  return db.$transaction((tx) => finishInTransaction(tx, id, status, error));
}
export async function finishInTransaction(
  tx: Prisma.TransactionClient,
  id: string,
  status: "SUPERSEDED" | "FAILED",
  error: string | null,
) {
  const [job] = await tx.$queryRaw<
    { repositoryId: string; quotaRefunded: boolean }[]
  >`SELECT "repositoryId","quotaRefunded" FROM review WHERE id=${id} AND status IN ('QUEUED','RUNNING','FETCHING','RETRIEVING','GENERATING','POSTING') FOR UPDATE`;
  if (!job) return;
  await tx.review.update({
    where: { id },
    data: {
      status,
      error,
      quotaRefunded: true,
      diff: null,
      description: null,
      context: [],
      graphState: Prisma.DbNull,
      coverage: Prisma.DbNull,
      findings: Prisma.DbNull,
      review: "",
    },
  });
  if (!job.quotaRefunded)
    await tx.repositoryReviewUsage.update({
      where: { repositoryId: job.repositoryId },
      data: { count: { decrement: 1 } },
    });
}
