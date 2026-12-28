"use client";

import Image from "next/image";
import { useState } from "react";
import {
  FileCode2,
  Network,
  ScanText,
  GitPullRequest,
  MessageSquareText,
  ListChecks,
  ShieldCheck,
  Workflow,
  Gauge,
  Wrench,
  FlaskConical,
  ArrowDownRight,
} from "lucide-react";
import AgentRelay from "./showcase/AgentRelay";
import s from "./showcase/showcase.module.css";
import c from "./showcase/comparison.module.css";

const pipelines = [
  {
    id: "legacy",
    name: "Legacy",
    task: "Single pass",
    icon: <ScanText size={22} />,
    color: "var(--teal)",
  },
  {
    id: "graph",
    name: "Graph",
    task: "Five specialists",
    icon: <Network size={22} />,
    color: "var(--link)",
  },
];

const specialties = [
  { name: "Security", icon: ShieldCheck },
  { name: "Logic", icon: Workflow },
  { name: "Performance", icon: Gauge },
  { name: "Maintainability", icon: Wrench },
  { name: "Missing tests", icon: FlaskConical },
];

function PipelineMap({
  graph,
  selected,
  choose,
}: {
  graph: boolean;
  selected: boolean;
  choose: () => void;
}) {
  const name = graph ? "Graph" : "Legacy";
  return (
    <article className={c.map} data-graph={graph}>
      <div className={c.art} aria-hidden>
        {graph ? (
          <div className={c.orbit}>
            {specialties.map(({ name, icon: Icon }, i) => (
              <span
                key={name}
                style={{
                  transform:
                    "rotate(" +
                    i * 72 +
                    "deg) translateY(-74px) rotate(-" +
                    i * 72 +
                    "deg)",
                }}
              >
                <Icon size={19} />
              </span>
            ))}
          </div>
        ) : (
          <div className={c.sheets}>
            <FileCode2 size={21} /> <i />
            <i />
            <i />
          </div>
        )}
        <div className={c.engine}>
          {graph ? (
            <Image
              src="/stack/langgraph-color.svg"
              alt=""
              width={42}
              height={42}
              unoptimized
            />
          ) : (
            <ScanText size={40} strokeWidth={1.7} color="#00797a" />
          )}
        </div>
      </div>
      <div className={c.copy}>
        <small>{graph ? "LangGraph + Gemini" : "Gemini"}</small>
        <h3>{name}</h3>
        <p>
          {graph
            ? "Five specialist prompts examine selected changes. PRism uses file paths and changed code to find keyword and semantic matches."
            : "One prompt combines the diff with repository context found using the PR title and description."}
        </p>
        <ul>
          {(graph
            ? specialties
            : [
                { name: "Pull request diff", icon: FileCode2 },
                { name: "Repository context", icon: ScanText },
              ]
          ).map(({ icon: Icon, name }) => (
            <li key={name}>
              <Icon size={14} />
              {name}
            </li>
          ))}
        </ul>
        <div className={c.result}>
          <strong>{graph ? "Ranked findings" : "Reviewer brief"}</strong>
          <p>
            {graph
              ? "PRism checks findings against added lines, removes duplicates and ranks them by severity."
              : "Gemini summarizes the change, highlights risks and raises questions for the reviewer."}
          </p>
          <button
            type="button"
            aria-pressed={selected}
            onClick={() => {
              choose();
              document.getElementById("review-output")?.focus();
            }}
          >
            Preview {name} <ArrowDownRight size={17} />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function ReviewComparison() {
  const [mode, setMode] = useState("graph");
  const graph = mode === "graph";
  return (
    <section
      id="compare"
      className={s.comparison}
      aria-labelledby="compare-title"
    >
      <span className={s.kicker}>Compare reviews</span>
      <h2 id="compare-title">One pull request. Two ways to review it.</h2>
      <div className={c.maps}>
        <PipelineMap
          graph={false}
          selected={!graph}
          choose={() => setMode("legacy")}
        />
        <PipelineMap graph selected={graph} choose={() => setMode("graph")} />
      </div>
      <div className={c.board} id="review-output" tabIndex={-1}>
        <div className={c.chooser}>
          <p>Choose a pipeline to preview its review.</p>
          <div className={c.diagram}>
            <AgentRelay
              agents={pipelines}
              value={mode}
              onChange={setMode}
              label="PRism"
              width={390}
              spacing={32}
            />
          </div>
          <p>
            {graph
              ? "Graph flags the exact line where zero becomes three and suggests a replacement."
              : "Legacy summarizes the behavior change and asks the reviewer to confirm the intended default."}
          </p>
        </div>
        <article className={c.preview} aria-label="Sample pull request">
          <header>
            <GitPullRequest size={20} aria-hidden />
            Add checkout retries <span>#142</span>
          </header>
          <div className={c.file}>
            <FileCode2 size={16} aria-hidden /> checkout/retry.ts
          </div>
          <code className={c.line}>
            19　+ return config.retries <b>||</b> 3;
          </code>
          <div aria-live="polite">
            <div key={mode} className={c.feedback}>
              {graph ? (
                <>
                  <h3>
                    <ListChecks size={18} />
                    Graph <span>Logic · Line 19</span>
                  </h3>
                  <strong>Keep zero retries valid</strong>
                  <p>
                    Using <code>||</code> turns zero into three retries. Use{" "}
                    <code>??</code> so checkout respects an explicit zero.
                  </p>
                  <code className={c.fix}>+ return config.retries ?? 3;</code>
                </>
              ) : (
                <>
                  <h3>
                    <MessageSquareText size={18} />
                    Legacy <span>Reviewer brief</span>
                  </h3>
                  <strong>Check the retry default</strong>
                  <p>
                    Checkout now retries failed payments. Should setting retries
                    to zero disable them? The new default would still trigger
                    three retries.
                  </p>
                </>
              )}
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
