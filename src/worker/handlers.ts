import type { ReviewMeter } from "@/modules/ai/lib/review-meter";
import { processLegacyReview } from "./legacy-review";
import type { baseline } from "@/modules/ai/lib/single-prompt";
import { processReview } from "./review-graph";
import type { Model, Hunk, Limits } from "@/modules/ai/graph/review";
import type { Search } from "@/modules/ai/graph/retrieve";
import type {
  PrismaClient,
  Repository,
  Prisma,
} from "@/generated/prisma/client";
import type { Handler, Job } from "@/lib/queue/contracts";
import { failIndex } from "@/lib/queue/index-recovery";
import { finishInTransaction } from "@/modules/ai/lib/jobs";
import { type CommentTarget } from "@/modules/ai/lib/publish";
import { reviewBalances } from "@/modules/payment/lib/usage";
import { dispatchReview } from "@/modules/github/lib/dispatch-review";

type Connection = Pick<
  Repository,
  "id" | "githubId" | "owner" | "name" | "fullName" | "userId"
>;
export interface Providers {
  index(r: Connection, tx: Prisma.TransactionClient): Promise<void | boolean>;
  cleanup(id: string, tx: Prisma.TransactionClient): Promise<void>;
  fetch(
    r: Connection,
    pr: number,
    tx: Prisma.TransactionClient,
  ): Promise<{
    headSha: string;
    diff: string;
    title: string;
    description: string;
    url?: string;
    changedFileCount?: number | null;
  }>;
  search(
    r: Connection,
    hunks: Hunk[],
    budget: number,
    meter: ReviewMeter,
  ): Promise<Search>;
  model: Model;
  limits?: Limits;
  comments(r: Connection, pr: number): Promise<CommentTarget>;
}

export function handlers(
  db: PrismaClient,
  api: Providers,
  mode: "graph" | "legacy",
  legacy?: ReturnType<typeof baseline>,
): Record<Job, Handler> {
  function reviewHandler(privateReview: boolean): Handler {
    return {
      async run({ id }) {
        const selected = await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM review WHERE id=${id} FOR UPDATE`;
          const review = await tx.review.findUnique({
            where: { id },
            select: {
              generation: true,
              repository: {
                select: { generation: true, disconnectedAt: true },
              },
              graphState: true,
              status: true,
              pipeline: true,
              privateReview: true,
            },
          });
          if (
            !review ||
            review.repository.disconnectedAt ||
            review.generation !== review.repository.generation ||
            Boolean(review.privateReview) !== privateReview ||
            ![
              "QUEUED",
              "RUNNING",
              "FETCHING",
              "RETRIEVING",
              "GENERATING",
              "POSTING",
            ].includes(review.status)
          )
            return null;
          if (review.pipeline) return review.pipeline;
          const pipeline = review.graphState
            ? "graph"
            : ["QUEUED", "RUNNING"].includes(review.status)
              ? mode
              : "legacy";
          await tx.review.update({ where: { id }, data: { pipeline } });
          return pipeline;
        });
        if (!selected) return;
        if (selected === "graph") return processReview(db, api, id);
        if (!legacy) throw Error("Legacy review provider is missing");
        await processLegacyReview(db, api, legacy, id);
      },
      async failed({ id }, reason) {
        await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM review WHERE id=${id} FOR UPDATE`;
          const job = await tx.review.findUnique({
            where: { id },
            select: { status: true, privateReview: true },
          });
          if (job && Boolean(job.privateReview) === privateReview)
            await finishInTransaction(
              tx,
              id,
              "FAILED",
              reason + " during " + job.status + " after final attempt",
            );
        });
      },
    };
  }
  return {
    "dispatch-review": {
      run: ({ id }) => dispatchReview(db, id),
      // The durable receipt remains pending for dead-letter replay.
      async failed() {},
    },
    "generate-review": reviewHandler(false),
    "generate-private-review": reviewHandler(true),
    "index-repo": {
      async run({ id, intent: expected }) {
        await db.$transaction(
          async (tx) => {
            if (id.startsWith("cleanup:")) return api.cleanup(id.slice(8), tx);
            await tx.$queryRaw`SELECT id FROM repository WHERE id=${id} FOR NO KEY UPDATE`;
            const r = await tx.repository.findUnique({ where: { id } });
            if (!r || r.disconnectedAt || r.indexError) return;
            const intent = await tx.queueOutbox.findUnique({
              where: { job_targetId: { job: "index-repo", targetId: id } },
              select: { id: true },
            });
            if (expected && intent?.id !== expected) return;
            if (r.indexedAt && (!intent || intent.id === r.lastIndexIntent))
              return;
            if (intent) {
              const user = await tx.user.findUniqueOrThrow({
                where: { id: r.userId },
                include: { usage: { select: { recentConnections: true } } },
              });
              const { account, perRepo, byId } = await reviewBalances(tx, user);
              const usage = byId.get(id)!;
              const hour = 3600000;
              const recent =
                user.usage?.recentConnections.filter(
                  (time) => +time > Date.now() - hour,
                ).length ?? 0;
              // Defer repeated fresh builds during connection churn. Cleanup and
              // in-progress snapshots must always be able to finish.
              const exhausted =
                account.current - account.pending >= account.limit ||
                usage.current - usage.pending >= perRepo;
              const churn =
                !r.indexedAt &&
                +r.connectedAt > Date.now() - hour &&
                recent > account.limit;
              if (
                (exhausted || churn) &&
                !(await tx.indexSnapshot.count({
                  where: { repositoryId: id, status: "BUILDING" },
                }))
              ) {
                await tx.queueOutbox.updateMany({
                  where: { id: intent.id },
                  data: {
                    publishedAt: null,
                    availableAt: new Date(Date.now() + hour),
                  },
                });
                return;
              }
            }
            if ((await api.index(r, tx)) === false) return;
            await tx.repository.update({
              where: { id },
              data: { indexedAt: new Date(), lastIndexIntent: intent?.id },
            });
          },
          { timeout: 900000, maxWait: 30000 },
        );
      },
      async failed({ id, intent }, reason) {
        await db.$transaction((tx) => failIndex(tx, id, reason, intent));
      },
    },
  };
}
