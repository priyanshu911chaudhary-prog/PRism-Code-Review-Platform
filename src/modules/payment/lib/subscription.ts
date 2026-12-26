import "server-only";

import prisma from "@/lib/db";

export type SubscriptionStatus = "ACTIVE" | "CANCELED" | "EXPIRED";

import { reviewBalances } from "./usage";
import { activeTier, TIER_LIMITS, type SubscriptionTier } from "./limits";
export type { SubscriptionTier } from "./limits";
export async function getUserTier(userId: string): Promise<SubscriptionTier> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { subscriptionTier: true, paidThrough: true },
  });

  return activeTier(
    user?.subscriptionTier ?? "FREE",
    user?.paidThrough ?? null,
  );
}

export async function getRemainingLimits(userId: string) {
  return prisma.$transaction(
    async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      const { tier, account, byId, perRepo } = await reviewBalances(tx, user);
      const repos = await tx.repository.findMany({
        where: { userId },
        select: { id: true, fullName: true, disconnectedAt: true },
        orderBy: [
          { disconnectedAt: { sort: "desc", nulls: "first" } },
          { fullName: "asc" },
        ],
      });
      const current = repos.filter((r) => !r.disconnectedAt).length;
      const limit = TIER_LIMITS[tier].repositories;
      return {
        tier,
        account,
        periodEnd: tier === "PRO" ? user.paidThrough : null,
        repositories: { current, limit, canAdd: current < limit },
        reviews: repos.map((repo) => {
          const { current, pending } = byId.get(repo.id)!;
          return {
            ...repo,
            current,
            pending,
            limit: perRepo,
            remaining: Math.max(
              0,
              Math.min(perRepo - current, account.limit - account.current),
            ),
          };
        }),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
