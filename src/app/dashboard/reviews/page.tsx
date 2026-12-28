"use client";
import { readResult, RateLimitError } from "@/lib/action-result";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ReviewStatusBadge,
  ReviewMode,
} from "@/modules/review/components/review-badges";
import {
  GitPullRequest,
  RefreshCw,
  Plus,
  Search,
  X,
  ArrowUpRight,
  GitCommitHorizontal,
  ChevronRight,
  ListFilter,
} from "lucide-react";

import { PageHeader } from "@/components/PageHeader";
import { listReviews, listReviewSkips } from "@/modules/review/actions";
import { RequestReviewForm } from "@/modules/review/components/request-review-form";
import { isActiveReview } from "@/modules/review/lib/status";

const skipReasons = {
  PAUSED: "Automatic reviews were paused.",
  DRAFT: "This pull request was a draft.",
  QUOTA: "The account or repository reached its review limit.",
};

export default function ReviewPage() {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);
  const [connection, setConnection] = useState("All");
  const [after, setAfter] = useState<string>();
  const { data, isPending, isError, error, isFetching, refetch } = useQuery({
    queryKey: ["reviews", connection, after, search],
    queryFn: async () =>
      readResult(await listReviews({ after, connection, search })),
    refetchInterval: (query) =>
      query.state.error instanceof RateLimitError
        ? query.state.error.retryAfterSeconds * 1000 + 250
        : !after &&
            query.state.data?.reviews.some((review) =>
              isActiveReview(review.status),
            )
          ? 5000
          : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const skips = useQuery({
    queryKey: ["skipped-reviews", connection],
    queryFn: async () => readResult(await listReviewSkips(connection)),
  });

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        icon={<GitPullRequest />}
        title="Pull request reviews"
        description="Track pull requests, compare revisions and read feedback."
      >
        <Button
          aria-expanded={requestOpen}
          aria-controls="request-panel"
          onClick={() => setRequestOpen(!requestOpen)}
        >
          {requestOpen ? <X /> : <Plus />}
          {requestOpen ? "Close request form" : "Request a review"}
        </Button>
      </PageHeader>
      <div id="request-panel" hidden={!requestOpen}>
        <RequestReviewForm />
      </div>
      <div className="flex flex-wrap gap-3">
        <form
          role="search"
          className="flex min-w-0 flex-[1_1_20rem] items-center gap-1 rounded-xl border bg-card px-2 focus-within:ring-2 focus-within:ring-ring"
          onSubmit={(event) => {
            event.preventDefault();
            setAfter(undefined);
            setSearch(query.trim());
          }}
        >
          <Search className="ml-1 size-4 shrink-0 text-muted-foreground" />
          <input
            aria-label="Search reviews"
            placeholder="Title, repository or PR number"
            className="h-11 w-full min-w-0 flex-1 px-2 text-sm outline-none"
            value={query}
            maxLength={100}
            onChange={(event) => {
              setQuery(event.target.value);
              if (!event.target.value && search) {
                setAfter(undefined);
                setSearch("");
              }
            }}
          />
          {(query || search) && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                setSearch("");
                setAfter(undefined);
              }}
            >
              <X />
            </Button>
          )}
          <Button variant="secondary" size="sm" type="submit">
            Search
          </Button>
        </form>
        <label className="flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm">
          <ListFilter className="size-4 text-muted-foreground" />
          <select
            aria-label="Repository connection"
            className="max-w-full"
            value={connection}
            onChange={(e) => {
              setConnection(e.target.value);
              setAfter(undefined);
            }}
          >
            <option value="All">All repositories</option>
            <option>Connected</option>
            <option>Disconnected</option>
          </select>
        </label>
        <Button
          className="h-auto rounded-xl bg-card"
          aria-label="Refresh reviews"
          title="Refresh reviews"
          variant="outline"
          disabled={isFetching || skips.isFetching}
          onClick={() => {
            void refetch();
            void skips.refetch();
          }}
        >
          <RefreshCw
            className={
              isFetching || skips.isFetching ? "motion-safe:animate-spin" : ""
            }
          />
        </Button>
      </div>
      {!search && skips.isError && (
        <p role="alert">
          {skips.error instanceof RateLimitError
            ? skips.error.message
            : "Skipped reviews could not be loaded. Refresh to try again."}
        </p>
      )}
      {!search && !!skips.data?.length && (
        <section aria-labelledby="skipped-heading" className="space-y-2">
          <h2 id="skipped-heading" className="text-lg font-semibold">
            Recently skipped
          </h2>
          <ul className="divide-y rounded-xl border bg-card [overflow-wrap:anywhere]">
            {skips.data.map((skip) => (
              <li
                key={skip.id}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 text-sm"
              >
                {skip.prUrl ? (
                  <a
                    className="font-medium underline"
                    href={skip.prUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {skip.repository} #{skip.prNumber}
                  </a>
                ) : (
                  <span className="font-medium">
                    {skip.repository} #{skip.prNumber}
                  </span>
                )}
                {skip.disconnected && (
                  <Badge variant="outline">Disconnected</Badge>
                )}
                <code>{skip.headSha}</code>
                <span>{skipReasons[skip.reason]} No quota used.</span>
                <time
                  className="text-muted-foreground"
                  dateTime={skip.createdAt.toISOString()}
                >
                  {formatDistanceToNow(skip.createdAt, { addSuffix: true })}
                </time>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">
          {search
            ? "Results for “" + search + "”"
            : after
              ? "Older reviews"
              : "Recent reviews"}
        </h2>
        {after && (
          <Button variant="outline" onClick={() => setAfter(undefined)}>
            Latest reviews
          </Button>
        )}
      </div>
      {isPending && <p role="status">Loading reviews…</p>}
      {isError && (
        <p role="alert">
          {error instanceof RateLimitError
            ? error.message
            : "Reviews could not be loaded. Refresh to try again."}
        </p>
      )}
      {data?.reviews.length === 0 && (
        <p className="text-sm text-muted-foreground rounded-xl border border-dashed bg-card py-10 px-5 text-center">
          {after
            ? "No older reviews are available."
            : search || connection !== "All"
              ? "No reviews match this filter."
              : "No reviews recorded yet. Open a pull request or push a new commit to an open pull request in a connected repository."}
        </p>
      )}
      {!!data?.reviews.length && (
        <ul className="-mt-3 divide-y overflow-hidden rounded-2xl border bg-card">
          {data.reviews.map((review) => {
            const external = review.githubPostUrl || review.prUrl;
            const label = review.githubPostUrl
              ? "Open published review"
              : "Open pull request";
            return (
              <li
                key={review.id}
                className="relative flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 transition-colors hover:bg-muted/60 focus-within:bg-muted/60 sm:px-5"
              >
                <div className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-teal-accent/10 text-teal-accent sm:flex">
                  <GitPullRequest className="size-5" />
                </div>
                <div className="min-w-0 flex-[1_1_19rem] space-y-1 [overflow-wrap:anywhere]">
                  <p className="text-sm font-medium text-muted-foreground">
                    {review.repository.name}{" "}
                    <span className="ml-1 font-mono text-xs">
                      #{review.prNumber}
                    </span>
                  </p>
                  <Link
                    className="block font-semibold leading-snug tracking-tight after:absolute after:inset-0 hover:text-primary-text focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                    href={"/dashboard/reviews/" + review.id}
                  >
                    {review.prTitle}
                  </Link>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
                    <code className="inline-flex items-center gap-1">
                      <GitCommitHorizontal className="size-4" />
                      {review.headSha}
                    </code>
                    <ReviewMode
                      pipeline={review.pipeline}
                      privateReview={review.privateReview}
                      disconnected={!!review.repository.disconnectedAt}
                    />
                  </div>
                </div>
                <div className="flex grow items-center justify-between gap-3 sm:grow-0">
                  <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    <ReviewStatusBadge
                      status={review.status}
                      privateReview={review.privateReview}
                    />
                    <time
                      className="text-xs text-muted-foreground"
                      dateTime={review.updatedAt.toISOString()}
                      title={review.updatedAt.toLocaleString()}
                    >
                      Updated{" "}
                      {formatDistanceToNow(review.updatedAt, {
                        addSuffix: true,
                      })}
                    </time>
                  </div>
                  {external && (
                    <a
                      className="relative z-10 grid size-8 shrink-0 place-items-center rounded-lg border text-muted-foreground hover:bg-secondary hover:text-primary-text"
                      href={external}
                      aria-label={label + " #" + review.prNumber}
                      title={label}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ArrowUpRight className="size-4" />
                    </a>
                  )}
                  <ChevronRight className="hidden size-4 text-muted-foreground sm:block" />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {data?.next && (
        <Button
          className="self-start"
          variant="outline"
          onClick={() => setAfter(data.next ?? undefined)}
        >
          Older reviews
        </Button>
      )}
    </div>
  );
}
