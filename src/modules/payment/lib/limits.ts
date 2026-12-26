export const TIER_LIMITS = {
  FREE: {
    repositories: 5,
    reviewsPerRepo: 5,
  },
  PRO: {
    // Keep the paid/sandbox tier finite so checkout testing cannot create
    // unbounded model and embedding usage.
    repositories: 10,
    reviewsPerRepo: 25,
  },
} as const;

export const ACCOUNT_REVIEWS = { FREE: 25, PRO: 250 } as const;

export type SubscriptionTier = keyof typeof TIER_LIMITS;

export function activeTier(
  tier: SubscriptionTier,
  paidThrough: Date | null,
  now = new Date(),
): SubscriptionTier {
  return tier === "PRO" && (!paidThrough || paidThrough > now) ? "PRO" : "FREE";
}
