import { afterEach, expect, test, vi } from "vitest";
import { LocalLimiter, rateLimit } from "@/lib/rate-limit";
import { RateLimitError, readResult, retryRead } from "@/lib/action-result";

afterEach(() => {
  vi.unstubAllEnvs();
});

test("review bursts are isolated by account and operation, and rejections do not extend the wait", () => {
  let now = 0;
  const limits = new LocalLimiter(100, () => now);
  for (let i = 0; i < 3; i++) expect(limits.take("a", "review")).toBe(0);
  expect(limits.take("a", "review")).toBe(10);
  expect(limits.take("b", "review")).toBe(0);
  expect(limits.take("a", "history")).toBe(0);
  now = 9999;
  expect(limits.take("a", "review")).toBe(1);
  now++;
  expect(limits.take("a", "review")).toBe(0);
  now += 120000;
  expect(Array.from({ length: 4 }, () => limits.take("a", "review"))).toEqual([
    0, 0, 0, 10,
  ]);
});

test("retry spends account and repository capacity together", () => {
  let now = 0;
  const limits = new LocalLimiter(100, () => now);
  const take = (repo: string) => limits.take("a", "retry", repo);
  expect(take("one")).toBe(0);
  expect(take("one")).toBe(30);
  expect(take("two")).toBe(0);
  expect(take("three")).toBe(0);
  expect(take("four")).toBe(10);
  now = 10000;
  expect(take("four")).toBe(0);
  expect(take("one")).toBe(20);
  now = 30000;
  expect(take("one")).toBe(0);
});

test("simultaneous requests cannot overdraw a burst", async () => {
  const limits = new LocalLimiter(100, () => 0);
  const waits = await Promise.all(
    Array.from({ length: 100 }, async () => limits.take("a", "connect")),
  );
  expect(waits.filter((v) => !v)).toHaveLength(3);
  expect(waits.filter((v) => v === 12)).toHaveLength(97);
});

test("capacity pressure preserves existing limits and idle keys expire", () => {
  let now = 0;
  const limits = new LocalLimiter(1, () => now);
  expect(limits.take("a", "cancel")).toBe(0);
  expect(limits.take("b", "connect")).toBeGreaterThan(0);
  expect(limits.take("a", "cancel")).toBe(0);
  expect(limits.take("a", "cancel")).toBe(20);
  now = 40000;
  expect(limits.take("b", "connect")).toBe(0);
});

test("five tabs can poll every five seconds without using review credits or blocking writes", () => {
  let now = 0;
  const limits = new LocalLimiter(100, () => now);
  for (; now < 180000; now += 5000) {
    for (let tab = 0; tab < 5; tab++) {
      for (const op of ["history", "detail", "readiness"] as const)
        expect(limits.take("a", op)).toBe(0);
    }
  }
  expect(limits.take("a", "review")).toBe(0);
});

test("local mode returns a serializable wait, the client avoids immediate retries and off bypasses limits", () => {
  vi.stubEnv("RATE_LIMIT_MODE", "local");
  const user = crypto.randomUUID();
  for (let i = 0; i < 3; i++) expect(rateLimit(user, "sync")).toBeUndefined();
  const result = rateLimit(user, "sync");
  if (!result) throw Error("Missing rate limit");
  expect(() => readResult(JSON.parse(JSON.stringify(result)))).toThrow(
    RateLimitError,
  );
  expect(retryRead(0, new RateLimitError(result))).toBe(false);
  expect(retryRead(0, new Error())).toBe(true);
  expect(readResult({ status: "queued" })).toEqual({ status: "queued" });
  vi.stubEnv("RATE_LIMIT_MODE", "off");
  expect(rateLimit(user, "sync")).toBeUndefined();
});
