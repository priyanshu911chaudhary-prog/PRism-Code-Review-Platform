"use client";

import { useState } from "react";
import {
  FileCode2,
  GitCommitHorizontal,
  GitPullRequest,
  LockKeyhole,
  MessageSquareText,
  Braces,
  Check,
  FolderGit2,
} from "lucide-react";
import s from "./showcase/showcase.module.css";
import f from "./showcase/feature-art.module.css";

// Card-sized adaptations of React Bits Folder Float, Folder and Rewrite Diff
// by David Haz (7b3b7c2). See src/components/ui/react-bits-LICENSE.md.
function ReviewFolder({ privateDraft = false }: { privateDraft?: boolean }) {
  const [open, setOpen] = useState(false);
  const Icon = privateDraft ? LockKeyhole : FolderGit2;
  return (
    <button
      type="button"
      className={privateDraft ? f.folder : f.folderFloat}
      aria-expanded={open}
      aria-label={
        privateDraft ? "Private draft folder" : "Related files folder"
      }
      onClick={() => setOpen(!open)}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <span className={f.back} />
      {privateDraft ? (
        [GitPullRequest, Braces, MessageSquareText].map((Symbol, i) => (
          <span key={i} className={f.sheet}>
            <Symbol size={17} />
            <span>{["Draft", "Diff", "Review"][i]}</span>
          </span>
        ))
      ) : (
        <>
          <span className={f.paper} />
          {["retry.ts", "config.ts", "cart.ts"].map((name) => (
            <span key={name} className={f.file}>
              <FileCode2 size={13} />
              {name}
            </span>
          ))}
        </>
      )}
      <span className={f.front}>
        <Icon size={19} />
        {privateDraft ? "Private" : "checkout"}
      </span>
    </button>
  );
}

function RewriteDiff() {
  const [latest, setLatest] = useState(false);
  return (
    <div className={f.diff}>
      <div>
        <GitCommitHorizontal size={17} />
        retry.ts <span>{latest ? "v2" : "v1 → v2"}</span>
      </div>
      <code aria-live="polite">
        retries {!latest && <del>||</del>} <ins>??</ins> 3
      </code>
      <button type="button" onClick={() => setLatest(!latest)}>
        {latest ? (
          <>
            <Check size={14} />
            Resolved · Show diff
          </>
        ) : (
          "View latest revision →"
        )}
      </button>
    </div>
  );
}

const features = [
  {
    art: <ReviewFolder />,
    title: "Repository context",
    body: "Trace a change to related files in your index.",
  },
  {
    art: <ReviewFolder privateDraft />,
    title: "Private pre-reviews",
    body: "Check a draft privately before sharing it.",
  },
  {
    art: <RewriteDiff />,
    title: "Revision history",
    body: "See which findings persist across commits.",
  },
];
export default function ProblemSection() {
  return (
    <section id="features" className={s.features} aria-label="Review features">
      {features.map(({ art, title, body }) => (
        <div key={title}>
          <div className={s.art}>{art}</div>
          <h2>{title}</h2>
          <p>{body}</p>
        </div>
      ))}
    </section>
  );
}
