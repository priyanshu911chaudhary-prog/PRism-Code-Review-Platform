// Entries are [tokens replenished per minute, maximum initial burst].
const policies = {
  dashboard: [30, 8],
  discovery: [30, 10],
  readiness: [120, 30],
  history: [120, 30],
  detail: [120, 30],
  skips: [120, 30],
  options: [120, 30],
  settingsRead: [120, 30],
  subscriptionRead: [120, 30],
  review: [6, 3],
  connect: [5, 3],
  retry: [6, 3],
  retryRepository: [2, 1],
  controls: [15, 5],
  profile: [15, 5],
  disconnect: [5, 2],
  sync: [10, 3],
  cancel: [3, 2],
} as const;

type Operation = Exclude<keyof typeof policies, "retryRepository">;

// A bucket stores the monotonic time at which it will be full again.
// No timers, background sweeps or unbounded lists of request timestamps.
export class LocalLimiter {
  private readonly fullAt = new Map<string, number>();
  private nextSweep = 0;
  constructor(
    private readonly capacity = 8192,
    private readonly now = () => performance.now(),
  ) {}

  take(userId: string, operation: Operation, repositoryId?: string) {
    const now = Math.floor(this.now());
    if (now >= this.nextSweep) {
      for (const [key, expiry] of this.fullAt) {
        if (expiry <= now) this.fullAt.delete(key);
      }
      this.nextSweep = now + 1000;
    }

    const pending: [string, number][] = [];
    let wait = 0;
    let added = 0;
    const check = (name: keyof typeof policies, scope?: string) => {
      const [rate, burst] = policies[name];
      const key = JSON.stringify([name, userId, scope]);
      const previous = this.fullAt.get(key);
      if (previous === undefined) added++;
      const interval = 60000 / rate;
      const next = Math.max(now, previous ?? now) + interval;
      wait = Math.max(wait, next - now - burst * interval);
      pending.push([key, next]);
    };
    check(operation);
    if (operation === "retry" && repositoryId)
      check("retryRepository", repositoryId);
    // Keep existing limits intact if the fixed budget is exhausted.
    if (this.fullAt.size + added > this.capacity) wait = Math.max(wait, 1000);
    if (wait > 0) return Math.ceil(wait / 1000);
    // No await between checking and spending both buckets.
    for (const [key, next] of pending) this.fullAt.set(key, next);
    return 0;
  }
}

// Share state across server bundles in the same Next.js process.
const runtime = globalThis as typeof globalThis & {
  prismLimiter?: LocalLimiter;
};
export function rateLimit(
  userId: string,
  operation: Operation,
  repositoryId?: string,
) {
  if (process.env.RATE_LIMIT_MODE === "off") return;
  const limiter = (runtime.prismLimiter ??= new LocalLimiter());
  const retryAfterSeconds = limiter.take(userId, operation, repositoryId);
  if (!retryAfterSeconds) return;
  const message = `Too many requests. Try again in ${retryAfterSeconds} second${retryAfterSeconds === 1 ? "" : "s"}.`;
  return {
    status: "rate-limited",
    success: false,
    retryAfterSeconds,
    message,
  } as const;
}
export type Throttled = NonNullable<ReturnType<typeof rateLimit>>;
