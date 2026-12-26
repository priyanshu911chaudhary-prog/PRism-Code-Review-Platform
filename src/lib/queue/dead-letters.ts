import type { PrismaClient } from "@/generated/prisma/client";
import {
  pipelineForPeriod,
  chargeReview,
  finishInTransaction,
} from "@/modules/ai/lib/jobs";
import { failIndex } from "./index-recovery";
import { isReviewJob, jobs, type Job } from "./contracts";
export interface DeadLetter {
  id: string;
  job: Job;
  targetId: string;
  attempt: number;
  intent?: string;
  deliveryLimitExceeded?: boolean;
}

export async function storeLetter(db: PrismaClient, letter: DeadLetter) {
  const { deliveryLimitExceeded, intent, ...record } = letter;
  await db.$transaction(async (tx) => {
    const inserted = await tx.queueDeadLetter.createMany({
      data: record,
      skipDuplicates: true,
    });
    if (!inserted.count || !deliveryLimitExceeded) return;
    // Broker-side failures never reached the handler's terminal callback.
    const reason = "Broker delivery limit exceeded";
    if (isReviewJob(record.job)) {
      await finishInTransaction(tx, record.targetId, "FAILED", reason);
    } else if (record.job === "index-repo") {
      await failIndex(tx, record.targetId, reason, intent);
    }
  });
}
export async function replayLetter(db: PrismaClient, id: string) {
  return db.$transaction(async (tx) => {
    const [letter] = await tx.$queryRaw<
      { job: string; targetId: string; replayedAt: Date | null }[]
    >`SELECT job,"targetId","replayedAt" FROM "QueueDeadLetter" WHERE id=${id} FOR UPDATE`;
    if (!letter) throw Error("Unknown dead letter");
    if (letter.replayedAt) return "Already replayed";
    const job = jobs.find((j) => j === letter.job);
    if (!job) throw Error("Unknown job");
    let period: Date | null = null;
    if (isReviewJob(job)) {
      const [current] = await tx.$queryRaw<
        { id: string; userId: string }[]
      >`SELECT r.id,r."userId" FROM repository r JOIN review j ON j."repositoryId"=r.id WHERE j.id=${letter.targetId} AND r."disconnectedAt" IS NULL AND r.generation=j.generation AND j.status='FAILED' AND j."quotaRefunded" FOR KEY SHARE OF r`;
      if (!current)
        throw Error("Target is missing or is not in a failed state");
      await tx.$queryRaw`SELECT id FROM "user" WHERE id=${current.userId} FOR UPDATE`;
      const charge = await chargeReview(tx, current.userId, current.id);
      if (charge.status !== "charged") throw Error("Review limit reached");
      period = charge.period;
      // Only a new reservation resets the budget. Queue retries share it.
      const usage = await tx.review.findUniqueOrThrow({
        where: { id: letter.targetId },
        select: {
          pipeline: true,
          proPeriod: true,
          meteringVersion: true,
          inputTokens: true,
          outputTokens: true,
          cachedInputTokens: true,
          embeddingTokens: true,
          generationCalls: true,
          embeddingCalls: true,
          unknownUsageCalls: true,
          estimatedCostUsd: true,
        },
      });
      await tx.reviewUsageArchive.create({
        data: { reviewId: letter.targetId, ...usage },
      });
    }
    const { count } = isReviewJob(job)
      ? await tx.review.updateMany({
          where: {
            id: letter.targetId,
            status: "FAILED",
            repository: { disconnectedAt: null },
          },
          data: {
            status: "QUEUED",
            error: null,
            quotaRefunded: false,
            proPeriod: period,
            pipeline: pipelineForPeriod(period),
            meteringVersion: 1,
            inputTokens: 0,
            outputTokens: 0,
            cachedInputTokens: 0,
            embeddingTokens: 0,
            generationCalls: 0,
            embeddingCalls: 0,
            unknownUsageCalls: 0,
            estimatedCostUsd: 0,
            nodeMs: {},
            failedSpecialists: [],
            invalidFindings: 0,
            restartCount: 0,
          },
        })
      : job === "dispatch-review"
        ? {
            count: await tx.githubDelivery.count({
              where: { id: letter.targetId, githubId: { not: null } },
            }),
          }
        : letter.targetId.startsWith("cleanup:")
          ? await tx.indexSnapshot.updateMany({
              where: {
                id: letter.targetId.slice(8),
                status: "SUPERSEDED",
                error: { not: null },
              },
              data: { error: null, restartCount: 0 },
            })
          : await tx.repository.updateMany({
              where: {
                id: letter.targetId,
                disconnectedAt: null,
                indexedAt: null,
                indexError: { not: null },
              },
              data: { indexError: null },
            });
    if (!count) throw Error("Target is missing or is not in a failed state");
    const key = { job, targetId: letter.targetId };
    await tx.queueOutbox.upsert({
      where: { job_targetId: key },
      create: key,
      update: {
        availableAt: new Date(),
        publishedAt: null,
        error: null,
        attempts: 0,
      },
    });
    await tx.queueDeadLetter.update({
      where: { id },
      data: { replayedAt: new Date() },
    });
    return "Queued for replay";
  });
}
