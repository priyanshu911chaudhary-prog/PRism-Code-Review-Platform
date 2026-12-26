"use client";
import { useState } from "react";
import {
  GitPullRequest,
  FileCode2,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Check,
  GitCommitHorizontal,
} from "lucide-react";
import { LogoSymbol } from "@/components/Logo";
import s from "./showcase.module.css";

const examples = [
  {
    title: "Add retry support to checkout",
    number: 142,
    file: "src/checkout/retry.ts",
    line: 18,
    signature: "function retries(config: Config) {",
    before: "  return config.retries || 3;",
    after: "  return config.retries ?? 3;",
    heading: "Keep zero retries valid",
    detail:
      "The checkout settings allow 0 to disable retries. Using || replaces it with 3, so a failed payment could run again.",
    why: "The ?? operator keeps 0 and only uses the default for null or undefined.",
  },
  {
    title: "Show the latest activity first",
    number: 156,
    file: "src/activity/feed.ts",
    line: 32,
    signature: "function newest(events: Event[]) {",
    before: "  return events.reverse();",
    after: "  return [...events].reverse();",
    heading: "Preserve the original order",
    detail:
      "The timeline also reads this array. Reversing it in place flips the order in both views.",
    why: "Copy the array first so the timeline keeps its chronological order.",
  },
  {
    title: "Calculate the average rating",
    number: 163,
    file: "src/products/ratings.ts",
    line: 7,
    signature: "function mean(scores: number[]) {",
    before: "  return sum(scores) / scores.length;",
    after: "  if (!scores.length) return null;",
    extra: "  return sum(scores) / scores.length;",
    heading: "Handle unrated products",
    detail:
      "New products have an empty score list. Dividing zero by zero returns NaN, which the rating badge will display.",
    why: "Return null for an empty list so the badge can show its unrated state.",
  },
];

export function PRPanel() {
  const [index, setIndex] = useState(0);
  const [fixed, setFixed] = useState(false);
  const example = examples[index];
  function move(delta: number) {
    setIndex((index + delta + examples.length) % examples.length);
    setFixed(false);
  }
  return (
    <article
      id="review"
      aria-label="Interactive sample review"
      className={s.panel}
    >
      <header className={s.bar}>
        <div className="flex items-center gap-3">
          <span className={s.prIcon}>
            <GitPullRequest size={19} />
          </span>
          <div>
            <span className={s.micro}>acme / storefront</span>
            <h2>
              {example.title} <span>#{example.number}</span>
            </h2>
          </div>
        </div>
        <div className={s.pager}>
          <span>
            Example {index + 1} / {examples.length}
          </span>
          <button aria-label="Previous example" onClick={() => move(-1)}>
            <ChevronLeft size={16} />
          </button>
          <button aria-label="Next example" onClick={() => move(1)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </header>
      <div className={s.reviewBody} aria-live="polite">
        <div className={s.file}>
          <div className={s.path}>
            <FileCode2 size={16} />
            {example.file}
            <span className="ml-auto flex items-center gap-1">
              <GitCommitHorizontal size={16} />
              {fixed ? "Suggested" : "Original"}
            </span>
          </div>
          <div className={s.code}>
            {[
              example.signature,
              fixed ? example.after : example.before,
              ...(fixed && example.extra ? [example.extra] : []),
              "}",
            ].map((line, i) => (
              <div
                key={line}
                className={i === 1 ? (fixed ? s.fixed : s.issue) : undefined}
              >
                <span>{example.line + i}</span>
                <span>{i === 1 ? (fixed ? "+" : "›") : ""}</span>
                <code>
                  {i === 0 ? (
                    <>
                      <em>function</em>
                      {line.slice(8)}
                    </>
                  ) : (
                    line
                  )}
                </code>
              </div>
            ))}
          </div>
        </div>
        <div className={s.finding}>
          <div className="flex items-center gap-2">
            <LogoSymbol className="size-5 text-violet-300" aria-hidden />
            <strong>PRism</strong>
            <span className={s.tag}>
              {fixed ? (
                <>
                  <Check size={13} /> Suggested fix
                </>
              ) : (
                "Review comment"
              )}
            </span>
          </div>
          <h3>{example.heading}</h3>
          <p>{fixed ? example.why : example.detail}</p>
          <button onClick={() => setFixed(!fixed)} aria-pressed={fixed}>
            {fixed ? "Show original" : "Preview suggested fix"}{" "}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
