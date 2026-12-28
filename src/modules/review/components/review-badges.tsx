import {
  CircleCheck,
  CircleX,
  Clock3,
  GitBranch,
  LoaderCircle,
  LockKeyhole,
  Network,
  ScanText,
} from "lucide-react";
import type { ReviewStatus } from "@/generated/prisma/client";
import { isActiveReview, isPublished, reviewStatusLabel } from "../lib/status";

export function ReviewStatusBadge({
  status,
  privateReview,
}: {
  status: ReviewStatus;
  privateReview: boolean;
}) {
  const Icon = isPublished(status)
    ? CircleCheck
    : status === "FAILED"
      ? CircleX
      : status === "SUPERSEDED"
        ? GitBranch
        : status === "QUEUED"
          ? Clock3
          : LoaderCircle;
  const tone = isPublished(status)
    ? "bg-success/10 text-success"
    : status === "FAILED"
      ? "bg-destructive/10 text-destructive"
      : isActiveReview(status)
        ? "bg-secondary text-primary-text"
        : "bg-muted text-muted-foreground";
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap " +
        tone
      }
    >
      <Icon
        aria-hidden
        className={
          "size-3.5 " +
          (Icon === LoaderCircle ? "motion-safe:animate-spin" : "")
        }
      />
      {reviewStatusLabel(status, privateReview)}
    </span>
  );
}
export function ReviewMode({
  pipeline,
  privateReview,
  disconnected,
}: {
  pipeline: string | null;
  privateReview: boolean;
  disconnected: boolean;
}) {
  return (
    <>
      {pipeline && (
        <span className="inline-flex items-center gap-1.5">
          {pipeline === "graph" ? (
            <Network className="size-3.5 text-teal-accent" />
          ) : (
            <ScanText className="size-3.5" />
          )}
          {pipeline === "graph" ? "Graph" : "Legacy"}
        </span>
      )}
      {privateReview && (
        <span className="inline-flex items-center gap-1.5 text-primary-text">
          <LockKeyhole className="size-3.5" />
          Private pre-review
        </span>
      )}
      {disconnected && (
        <span className="rounded-md border px-1.5">Disconnected</span>
      )}
    </>
  );
}
