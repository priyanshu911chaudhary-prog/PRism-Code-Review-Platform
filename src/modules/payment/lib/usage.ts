import type { Prisma, User } from "@/generated/prisma/client";
import { activeTier, ACCOUNT_REVIEWS, TIER_LIMITS } from "./limits";

type Billing = Pick<
  User,
  "id" | "subscriptionTier" | "paidThrough" | "billingPeriodStart"
>;

// The original counter includes pre-migration usage and remains the all-tier
// total. A Pro reservation belongs to the period in which it was admitted,
// even if it finishes or is refunded after renewal.
export async function reviewBalances(
  tx: Prisma.TransactionClient,
  user: Billing,
) {
  const tier = activeTier(user.subscriptionTier, user.paidThrough);
  const period =
    tier === "PRO" ? (user.billingPeriodStart ?? new Date(0)) : null;
  const rows = await tx.$queryRaw<
    { id: string; current: number; pending: number }[]
  >`
    SELECT r.id,
      CASE WHEN ${period}::timestamp IS NULL THEN
        greatest(0, coalesce(u.count,0) - count(j.id) FILTER (WHERE j."proPeriod" IS NOT NULL))
      WHEN ${period}::timestamp = timestamp 'epoch' THEN coalesce(u.count,0)
      ELSE count(j.id) FILTER (WHERE j."proPeriod" = ${period}::timestamp OR
        (j."proPeriod" = timestamp 'epoch' AND j."createdAt" >= ${period}::timestamp))
      END::int AS current,
      count(j.id) FILTER (WHERE j."proPeriod" IS NOT DISTINCT FROM ${period}::timestamp
        AND j.status NOT IN ('POSTED','DONE','FAILED','SUPERSEDED'))::int AS pending
    FROM repository r
    LEFT JOIN "RepositoryReviewUsage" u ON u."repositoryId" = r.id
    LEFT JOIN review j ON j."repositoryId" = r.id AND NOT j."quotaRefunded"
    WHERE r."userId" = ${user.id}
    GROUP BY r.id, u.count`;
  return {
    tier,
    period,
    byId: new Map(rows.map((row) => [row.id, row])),
    perRepo: TIER_LIMITS[tier].reviewsPerRepo,
    account: {
      current: rows.reduce((sum, row) => sum + row.current, 0),
      pending: rows.reduce((sum, row) => sum + row.pending, 0),
      limit: ACCOUNT_REVIEWS[tier],
    },
  };
}
