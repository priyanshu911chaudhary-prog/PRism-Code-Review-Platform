"use client";
import { useState } from "react";
import {
  GitPullRequest,
  FolderGit2,
  MessageSquareCode,
  CheckCircle2,
  GitBranch,
  FileCode2,
} from "lucide-react";
import s from "./showcase/showcase.module.css";

const steps = [
  {
    icon: FolderGit2,
    name: "Connect a repository",
    text: "Sign in with GitHub and choose a repository. PRism sets up a webhook and starts indexing the code for context.",
    label: "Connected",
    rows: ["storefront", "Automatic reviews on", "Skip drafts on"],
  },
  {
    icon: GitPullRequest,
    name: "Open a pull request",
    text: "Open a PR or push another commit. PRism checks your review settings and queues the new revision.",
    label: "Review in progress",
    rows: [
      "Add retry support to checkout",
      "feat/retries → main",
      "src/checkout/retry.ts",
    ],
  },
  {
    icon: MessageSquareCode,
    name: "Review the feedback",
    text: "PRism checks the latest commit before posting to GitHub. Read the suggestion, test it, and decide what to merge.",
    label: "Review complete",
    rows: [
      "Keep zero retries valid",
      "src/checkout/retry.ts · Line 19",
      "Use ?? to preserve 0.",
    ],
  },
];
export default function PipelineSection() {
  const [step, setStep] = useState(0);
  const { icon: Icon, rows, label } = steps[step];
  return (
    <section id="pipeline" className={s.pipeline}>
      <div>
        <span className={s.kicker}>How it works</span>
        <h2>From push to feedback.</h2>
        {steps.map(({ name, text }, i) => (
          <div className={s.step} key={name}>
            <button
              type="button"
              aria-pressed={step === i}
              onClick={() => setStep(i)}
            >
              <span>0{i + 1}</span>
              {name}
            </button>
            {step === i && <p>{text}</p>}
          </div>
        ))}
      </div>
      <div className={s.stage} aria-live="polite">
        <div key={step}>
          <Icon size={32} />
          <h3>{rows[0]}</h3>
          <p>
            <GitBranch />
            {rows[1]}
          </p>
          <p>
            <FileCode2 />
            {rows[2]}
          </p>
          <strong>
            <CheckCircle2 />
            {label}
          </strong>
        </div>
      </div>
    </section>
  );
}
