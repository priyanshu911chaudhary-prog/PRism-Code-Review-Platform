"use client";
import { useRetryCountdown } from "@/hooks/use-retry-countdown";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clock3, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { retryIndexing, type repositoryReviewReadiness } from "../actions";

type Status = Extract<
  Awaited<ReturnType<typeof repositoryReviewReadiness>>,
  unknown[]
>[number];

export function IndexProgress({ status }: { status: Status }) {
  const client = useQueryClient();
  const [seconds, wait] = useRetryCountdown();
  const retry = useMutation({
    mutationFn: (version: string) =>
      retryIndexing({
        id: status.repositoryId,
        generation: status.generation,
        version,
      }),
    onSuccess: (result) => {
      if ("retryAfterSeconds" in result) {
        wait(result.retryAfterSeconds);
        toast.error(result.message);
        return;
      }
      if (result.queued) toast.success("Indexing queued");
      else toast.info("Index status changed. Refreshing the repository.");
    },
    onError: () => toast.error("Could not queue indexing. Please try again."),
    onSettled: () =>
      client.invalidateQueries({ queryKey: ["repository-review-readiness"] }),
  });
  const { retryVersion, indexNotice, progress, scheduledAt } = status;
  if (indexNotice)
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm">
        <p className="flex-[1_1_16rem]">{indexNotice}</p>
        {retryVersion && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={retry.isPending || seconds > 0}
            onClick={() => retry.mutate(retryVersion)}
          >
            {retry.isPending ? <Spinner /> : <RotateCw />}
            {seconds
              ? `Retry in ${seconds}s`
              : retry.isPending
                ? "Queuing…"
                : "Retry indexing"}
          </Button>
        )}
      </div>
    );
  if (!status.pending) return null;
  if (scheduledAt)
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Clock3 className="size-4 shrink-0" />
        Next indexing attempt after {new Date(scheduledAt).toLocaleString()}.
      </p>
    );
  if (!progress)
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Spinner />
        Queued for indexing
      </p>
    );
  const { processed, total, chunks } = progress;
  const percent = total ? Math.floor((100 * processed) / total) : null;
  return (
    <div className="rounded-xl bg-muted/60 p-3 text-sm">
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-2"
      >
        <span className="flex items-center gap-2 font-medium">
          <Spinner className="text-primary-text" />
          {processed === total
            ? "Verifying index"
            : total === null && !processed && !chunks
              ? "Scanning repository"
              : "Processing files"}
        </span>
        <span className="text-xs tabular-nums text-muted-foreground">
          {processed.toLocaleString()}
          {total !== null && " of " + total.toLocaleString()} files processed ·{" "}
          {chunks.toLocaleString()} chunks saved
        </span>
      </div>
      {percent !== null && (
        <div className="mt-2 flex items-center gap-3">
          <div
            role="progressbar"
            aria-label="Files processed"
            aria-valuenow={percent}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary/15"
          >
            <div
              className="h-full rounded-full bg-teal-accent motion-safe:transition-[width]"
              style={{ width: percent + "%" }}
            />
          </div>
          <span className="text-xs font-medium tabular-nums">{percent}%</span>
        </div>
      )}
    </div>
  );
}
