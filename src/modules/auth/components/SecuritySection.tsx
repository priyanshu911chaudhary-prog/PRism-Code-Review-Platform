"use client";

import { useState } from "react";
import {
  ShieldCheck,
  FileKey2,
  Unplug,
  LockKeyhole,
  GitPullRequest,
  Globe2,
  MessageSquareText,
  Check,
} from "lucide-react";
import { LogoSymbol } from "@/components/Logo";
import { GithubDark } from "@/components/ui/svgs/githubDark";
import s from "./showcase/showcase.module.css";
import c from "./showcase/security.module.css";

const controls = [
  {
    icon: ShieldCheck,
    title: "Verified GitHub events",
    text: "PRism checks the signature on incoming GitHub webhooks before processing them.",
  },
  {
    icon: FileKey2,
    title: "Secret scanning",
    text: "Before indexing, PRism filters files by type and size and scans eligible code for secrets. Scanning can miss sensitive data.",
  },
  {
    icon: Unplug,
    title: "Disconnect anytime",
    text: "Disconnecting stops new reviews and retires the code index. Your review history and usage stay in your account.",
  },
];

export default function SecuritySection() {
  const [privateMode, setPrivateMode] = useState(true);
  return (
    <section
      id="security"
      className={c.security}
      aria-labelledby="security-title"
    >
      <span className={s.kicker}>Security &amp; privacy</span>
      <h2 id="security-title">Choose who sees your review.</h2>
      <div className={c.grid}>
        <div className={c.demo}>
          <div
            role="group"
            className={c.toggle}
            aria-label="Preview review visibility"
          >
            <button
              type="button"
              aria-pressed={privateMode}
              onClick={() => setPrivateMode(true)}
            >
              <LockKeyhole size={16} />
              Private
            </button>
            <button
              type="button"
              aria-pressed={!privateMode}
              onClick={() => setPrivateMode(false)}
            >
              <GitPullRequest size={16} />
              On GitHub
            </button>
          </div>
          <div className={c.preview} aria-live="polite">
            <div className={c.message} key={String(privateMode)}>
              <div>
                {privateMode ? (
                  <LogoSymbol width={26} height={26} aria-hidden />
                ) : (
                  <GithubDark width={23} height={23} aria-hidden />
                )}
                {privateMode ? "PRism workspace" : "GitHub pull request"}
                <span>#142</span>
              </div>
              <div className={c.comment}>
                <MessageSquareText size={17} />
                Keep zero retries valid
              </div>
              <div className={c.status}>
                {privateMode ? <LockKeyhole size={15} /> : <Check size={16} />}
                {privateMode
                  ? "Private pre-review"
                  : "Posted to the pull request"}
              </div>
            </div>
            <p>
              {privateMode
                ? "Preview feedback on your own PR, even in draft. PRism shows the review in your workspace without posting it to GitHub."
                : "A published review appears on the pull request. Anyone with access to that PR can read the feedback."}
            </p>
          </div>
        </div>
        <div className={c.controls}>
          {controls.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <span>
                <Icon aria-hidden size={21} />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <details className={c.data}>
        <summary>
          <Globe2 size={18} />
          What data goes to AI services?
        </summary>
        <p>
          Both review modes use external services. Gemini processes review
          inputs such as pull request details, code changes and relevant
          repository snippets. During indexing, Google generates embeddings from
          eligible code. Pinecone stores these numerical representations with
          metadata and short code snippets for retrieval.
        </p>
      </details>
    </section>
  );
}
