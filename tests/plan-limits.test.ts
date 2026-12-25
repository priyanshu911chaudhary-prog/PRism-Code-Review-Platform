import { expect, test } from "vitest";
import { activeTier, TIER_LIMITS } from "../src/modules/payment/lib/limits";

test("sandbox and production Pro entitlements have finite server-side limits", () => {
  expect(TIER_LIMITS).toEqual({
    FREE: { repositories: 5, reviewsPerRepo: 5 },
    PRO: { repositories: 10, reviewsPerRepo: 25 },
  });
});

test("expired Pro subscriptions fall back to the free tier", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");
  expect(activeTier("PRO", new Date("2025-12-31T23:59:59.000Z"), now)).toBe(
    "FREE",
  );
  expect(activeTier("PRO", new Date("2026-01-01T00:00:01.000Z"), now)).toBe(
    "PRO",
  );
  expect(activeTier("FREE", null, now)).toBe("FREE");
});
