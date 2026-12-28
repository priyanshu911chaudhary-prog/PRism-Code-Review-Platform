import {
  ArrowLeft,
  ArrowUpRight,
  GitPullRequest,
  GitCommitHorizontal,
  ScanLine,
  MessagesSquare,
  History,
  ChevronDown,
} from "lucide-react";
import {
  FindingCard,
  reviewComponents,
} from "@/modules/review/components/finding-card";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ReviewMode,
  ReviewStatusBadge,
} from "@/modules/review/components/review-badges";
import { coverageSummary } from "@/modules/review/lib/coverage";
import { getReviewDetail } from "@/modules/review/actions";
import { repositoryId } from "@/modules/repository/lib/inputs";
import { isActiveReview } from "@/modules/review/lib/status";
import { ActiveReviewRefresh } from "@/modules/review/components/active-review-refresh";

export const instant = false;

export default async function ReviewDetailPage({
  params,
}: PageProps<"/dashboard/reviews/[reviewId]">) {
  const id = repositoryId.safeParse((await params).reviewId);
  if (!id.success) notFound();
  const detail = await getReviewDetail(id.data);
  if (!detail) notFound();
  if ("retryAfterSeconds" in detail)
    return (
      <p role="status">
        {detail.message}{" "}
        <ActiveReviewRefresh delay={detail.retryAfterSeconds * 1000 + 250} />
      </p>
    );
  const followUp = detail.findingFollowUp;
  const coverage = detail.coverage;
  const external = detail.githubPostUrl || detail.prUrl;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <Link
        className="inline-flex items-center gap-2 text-primary-text font-medium self-start text-sm hover:underline"
        href="/dashboard/reviews"
      >
        <ArrowLeft className="size-4" /> All reviews
      </Link>
      <header className="space-y-3 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-muted-foreground">
          <GitPullRequest className="size-4 text-primary-text" />
          {detail.repository}{" "}
          <span className="font-mono">#{detail.prNumber}</span>
          <ReviewStatusBadge
            status={detail.status}
            privateReview={detail.privateReview}
          />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {detail.prTitle}
        </h1>
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <code className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs">
            <GitCommitHorizontal className="size-4" />
            {detail.headSha}
          </code>
          <ReviewMode
            pipeline={detail.pipeline}
            privateReview={detail.privateReview}
            disconnected={detail.disconnected}
          />
          {external && (
            <a
              href={external}
              className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-2 font-medium text-primary-text hover:bg-secondary sm:ml-auto"
              target="_blank"
              rel="noopener noreferrer"
            >
              {detail.githubPostUrl
                ? "Open published review"
                : "Open pull request"}
              <ArrowUpRight className="size-4" />
            </a>
          )}
        </div>
      </header>
      {isActiveReview(detail.status) && (
        <div
          role="status"
          className="rounded-xl border bg-card p-5 text-sm text-muted-foreground"
        >
          This review is in progress. Updates appear here automatically.
          <ActiveReviewRefresh />
        </div>
      )}
      {detail.status === "FAILED" && (
        <p>
          PRism could not finish this review. Check the pull request for a newer
          review or ask the workspace operator for help.
        </p>
      )}
      {detail.status === "SUPERSEDED" && (
        <p>
          A newer pull request revision replaced this review.{" "}
          {detail.newerReviewId && (
            <Link
              className="underline"
              href={`/dashboard/reviews/${detail.newerReviewId}`}
            >
              Open the newer review
            </Link>
          )}
        </p>
      )}
      {detail.markdown !== null && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <article className="min-w-0 overflow-hidden rounded-2xl border bg-card">
            {!/^#{1,3} /.test(detail.markdown.trimStart()) && (
              <header className="flex items-center gap-2 border-b px-5 py-4 font-semibold sm:px-7">
                <MessagesSquare className="size-5 text-teal-accent" />
                Review report
              </header>
            )}
            <div className="prose max-w-none px-5 py-6 text-[15px] leading-relaxed [overflow-wrap:anywhere] prose-headings:tracking-tight prose-h1:text-2xl prose-h2:text-xl prose-h3:text-lg prose-a:text-primary-text prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:before:content-none prose-code:after:content-none prose-li:marker:text-primary-text sm:px-7 dark:prose-invert">
              <ReactMarkdown
                components={reviewComponents}
                remarkPlugins={[remarkGfm]}
                disallowedElements={["img"]}
              >
                {detail.markdown}
              </ReactMarkdown>
            </div>
          </article>
          <aside className="min-w-0 space-y-4 rounded-2xl border bg-card p-5 text-sm">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <ScanLine className="size-5 text-primary-text" />
              Review scope
            </h2>
            {coverage ? (
              <>
                <dl className="space-y-3 text-muted-foreground">
                  <div className="flex justify-between gap-2">
                    <dt>Changed files</dt>
                    <dd className="font-medium text-foreground">
                      {coverage.changedFiles ?? "Unknown"}
                    </dd>
                  </div>
                  {coverage.mode === "graph" ? (
                    <>
                      <div className="flex justify-between gap-2">
                        <dt>Files with evidence</dt>
                        <dd className="font-medium text-foreground">
                          {coverage.filesWithEvidence}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Specialists completed</dt>
                        <dd className="font-medium text-foreground">
                          {coverage.specialistsCompleted} /{" "}
                          {coverage.specialistsTotal}
                        </dd>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between gap-2">
                      <dt>Diff input</dt>
                      <dd className="font-medium capitalize text-foreground">
                        {coverage.input}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt>Repository context</dt>
                    <dd className="text-right font-medium text-foreground">
                      {
                        {
                          included: "Included",
                          "no-index": "Index unavailable",
                          "no-matches": "No matches",
                          "not-used": "Not used",
                        }[coverage.context]
                      }
                    </dd>
                  </div>
                </dl>
                <details className="group border-t pt-3">
                  <summary className="flex cursor-pointer items-center justify-between font-medium text-primary-text">
                    Coverage details
                    <ChevronDown className="size-4 group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                    {coverageSummary(coverage)}
                  </p>
                </details>
              </>
            ) : (
              <p className="text-muted-foreground">
                Coverage was not recorded for this review.
              </p>
            )}
            {followUp && (
              <a
                href="#finding-follow-up"
                className="flex items-center gap-2 border-t pt-4 font-medium text-primary-text"
              >
                <History className="size-4" />
                Finding follow-up
                <ChevronDown className="ml-auto size-4" />
              </a>
            )}
          </aside>
        </div>
      )}
      {followUp && (
        <section
          className="space-y-4 rounded-2xl border bg-card p-5 sm:p-8"
          aria-labelledby="finding-follow-up"
        >
          <h2
            className="flex items-center gap-2 scroll-mt-20 text-lg font-semibold"
            id="finding-follow-up"
          >
            <History className="size-5 text-teal-accent" /> Finding follow-up
          </h2>
          {followUp.previous ? (
            <p className="text-sm text-muted-foreground">
              {followUp.compared
                ? "Compared with "
                : "No structured findings were saved for "}
              <Link
                className="underline"
                href={`/dashboard/reviews/${followUp.previous.id}`}
              >
                earlier review {followUp.previous.headSha}
              </Link>
              .
              {followUp.compared &&
                " Earlier findings without a confirmed match still need a look."}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              This revision establishes a baseline for the next review.
            </p>
          )}
          {followUp.entries.length ? (
            <ul className="space-y-3">
              {followUp.entries.map((finding, index) => (
                <FindingCard key={index} finding={finding} />
              ))}
            </ul>
          ) : (
            <p className="text-sm">No findings met the evidence threshold.</p>
          )}
        </section>
      )}
    </div>
  );
}
