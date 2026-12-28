"use client";
import { useState } from "react";
import Image from "next/image";
import {
  GitPullRequest,
  LockKeyhole,
  Network,
  ScanText,
  GitBranch,
  MessagesSquare,
  History,
  ChevronDown,
} from "lucide-react";
import s from "./showcase/showcase.module.css";
import w from "./showcase/walkthrough.module.css";

const services = [
  [
    "nextjs-icon",
    "Next.js API",
    "Verify the webhook signature or check the signed-in user’s access to the pull request.",
  ],
  [
    "postgresql",
    "PostgreSQL",
    "Check for a duplicate revision, reserve quota and save the review request with its pending job.",
  ],
  [
    "rabbitmq-icon",
    "RabbitMQ",
    "The relay sends the saved job to the queue and waits for confirmation. A worker picks it up.",
  ],
];

function Connector({
  kind = "straight",
}: {
  kind?: "join" | "split" | "straight";
}) {
  return (
    <div aria-hidden className={w.connector} data-kind={kind}>
      {kind === "split" ? (
        <>
          <ChevronDown />
          <ChevronDown />
        </>
      ) : (
        <ChevronDown />
      )}
    </div>
  );
}
function Mark({ name }: { name: string }) {
  return (
    <Image
      className={w.mark}
      src={"/stack/" + name + ".svg"}
      alt=""
      width={26}
      height={26}
      unoptimized
    />
  );
}

export default function PipelineSection() {
  const [detailed, setDetailed] = useState(true);
  return (
    <section className={s.pipeline} id="pipeline" aria-labelledby="flow-title">
      <div className={w.toolbar}>
        <span className={s.kicker}>How it works</span>
        <button
          type="button"
          aria-controls="architecture-flow"
          aria-expanded={detailed}
          onClick={() => setDetailed(!detailed)}
        >
          {detailed ? "Hide details" : "Show details"} <ChevronDown size={16} />
        </button>
      </div>
      <h2 id="flow-title">How PRism reviews a pull request</h2>
      <figure
        id="architecture-flow"
        className={w.flow}
        data-detailed={detailed}
        aria-labelledby="flow-title"
      >
        <div className={w.pair}>
          <div>
            <strong>
              <GitPullRequest />
              GitHub webhook
            </strong>
            <p>A new PR or push triggers an automatic review when enabled.</p>
          </div>
          <div>
            <strong>
              <LockKeyhole />
              PRism dashboard
            </strong>
            <p>
              Request a review or privately check your own PR, even in draft.
            </p>
          </div>
        </div>
        <Connector kind="join" />
        <ol>
          {services.map(([icon, title, description]) => (
            <li key={icon}>
              <div className={w.service}>
                <strong>
                  <Mark name={icon} />
                  {title}
                </strong>
                <p>{description}</p>
              </div>
              <Connector />
            </li>
          ))}
        </ol>
        <div className={w.worker}>
          <strong>
            <Mark name="nodejs-icon" />
            Node.js review worker
          </strong>
          <div className={w.context}>
            <strong>
              <GitBranch />
              GitHub diff
            </strong>
            <span>+</span>
            <strong>
              <Mark name="pinecone-icon" />
              Pinecone context
            </strong>
          </div>
          <p>
            When you connect a repository, PRism indexes eligible files from the
            default branch. The worker retrieves related code when the index is
            ready. Until then it uses the diff alone.
          </p>
          <Connector kind="split" />
          <div className={w.pair}>
            <div>
              <strong>
                <ScanText />
                Legacy · Free
              </strong>
              <p>
                Gemini reads the diff and available context in one prompt and
                writes a reviewer brief.
              </p>
            </div>
            <div>
              <strong>
                <Network />
                Graph · Pro
              </strong>
              <p>
                LangGraph coordinates five specialist checks with Gemini, then
                validates and ranks findings.
              </p>
            </div>
          </div>
          <Connector kind="join" />
          <div className={w.service}>
            <strong>
              <Mark name="postgresql" />
              Save results
            </strong>
            <p>
              Store the review, findings and usage in PostgreSQL before
              publication.
            </p>
          </div>
        </div>
        <Connector kind="split" />
        <div className={w.pair}>
          <div>
            <strong>
              <History />
              Dashboard · All reviews
            </strong>
            <p>
              Compare revisions in your history. Private feedback stays here.
            </p>
          </div>
          <div>
            <strong>
              <MessagesSquare />
              GitHub · Public only
            </strong>
            <p>
              PRism checks that the commit is still current before posting
              feedback on the PR.
            </p>
          </div>
        </div>
      </figure>
    </section>
  );
}
