import type { Throttled } from "./rate-limit";

// Server Actions serialize expected failures. Convert them to errors only
// on the client so React Query retains the last successful response.
export class RateLimitError extends Error {
  readonly retryAfterSeconds: number;
  constructor(result: Throttled) {
    super(result.message);
    this.retryAfterSeconds = result.retryAfterSeconds;
  }
}

function isThrottled(value: unknown): value is Throttled {
  return (
    value !== null &&
    typeof value === "object" &&
    "status" in value &&
    value.status === "rate-limited" &&
    "retryAfterSeconds" in value &&
    typeof value.retryAfterSeconds === "number" &&
    "message" in value &&
    typeof value.message === "string" &&
    "success" in value &&
    value.success === false
  );
}
export function readResult<T>(value: T | Throttled): T {
  if (isThrottled(value)) throw new RateLimitError(value);
  return value;
}

export function retryRead(failures: number, error: Error) {
  return !(error instanceof RateLimitError) && failures < 3;
}
