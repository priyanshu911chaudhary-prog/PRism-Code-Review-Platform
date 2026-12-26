// Only persist and display known categories. Provider messages may contain private data.
const indexMessages = new Map([
  [
    "Index job reached its restart limit",
    "The index stopped making progress and reached its restart limit.",
  ],
  [
    "Broker delivery limit exceeded",
    "The queue reached its delivery limit before indexing finished.",
  ],
  [
    "GitHub repository deleted",
    "GitHub reported that this repository was deleted.",
  ],
  [
    "Source vectors unavailable",
    "Some previous index records were unavailable during the refresh.",
  ],
  [
    "Snapshot vectors are not yet visible",
    "The search index could not confirm all records after upload.",
  ],
  ["Incomplete Git tree", "GitHub returned an incomplete file listing."],
  ["Incomplete Git tree entry", "GitHub returned an incomplete file entry."],
  ["Index timeout", "An indexing step timed out."],
]);

export function indexFailure(cause: unknown) {
  if (cause instanceof Error && indexMessages.has(cause.message))
    return cause.message;
  if (cause && typeof cause === "object") {
    if (
      ("code" in cause && cause.code === "ETIMEDOUT") ||
      (cause instanceof Error && cause.name === "TimeoutError")
    )
      return "Index timeout";
    const status =
      "status" in cause && typeof cause.status === "number"
        ? cause.status
        : "statusCode" in cause
          ? cause.statusCode
          : undefined;
    if (
      typeof status === "number" &&
      Number.isInteger(status) &&
      status >= 400 &&
      status < 600
    )
      return "Provider HTTP " + status;
  }
  return "Job execution failed";
}

export function indexNotice(reason: string | null) {
  if (!reason) return null;
  const known = indexMessages.get(reason);
  if (known) return known;
  const status = /^Provider HTTP ([45]\d{2})$/.exec(reason)?.[1];
  if (status === "429")
    return "A provider rate or quota limit blocked indexing (HTTP 429).";
  if (status === "403")
    return "A provider denied access or limited requests (HTTP 403).";
  if (status === "401") return "A provider rejected authentication (HTTP 401).";
  if (status) return "A provider returned HTTP " + status + " during indexing.";
  return "Indexing stopped after retries. Check the worker logs for details.";
}
