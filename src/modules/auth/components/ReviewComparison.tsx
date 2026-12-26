import {
  GitPullRequest,
  MessageSquareText,
  FileCode2,
  ShieldCheck,
  Workflow,
  Gauge,
  Wrench,
  FlaskConical,
  ScanText,
} from "lucide-react";
import s from "./showcase/showcase.module.css";

const specialists = [ShieldCheck, Workflow, Gauge, Wrench, FlaskConical];

function ReviewFlow({ graph }: { graph: boolean }) {
  const checks = graph ? specialists : [ScanText];
  return (
    <div className={s.flow} aria-hidden="true">
      <GitPullRequest />
      <svg viewBox="0 0 320 90" preserveAspectRatio="none">
        {checks.map((Icon, i) => {
          const y = graph ? 9 + i * 18 : 45;
          return (
            <path
              key={i}
              d={`M0 45 H45 C90 45 70 ${y} 118 ${y} H202 C250 ${y} 230 45 275 45 H320`}
            />
          );
        })}
      </svg>
      <div>
        {checks.map((Icon, i) => (
          <Icon key={i} />
        ))}
      </div>
      <MessageSquareText />
    </div>
  );
}

export default function ReviewComparison() {
  return (
    <section
      id="compare"
      className={s.comparison}
      aria-labelledby="compare-title"
    >
      <span className={s.kicker}>Compare reviews</span>
      <h2 id="compare-title">One pull request. Two ways to review it.</h2>
      <div className={s.examples}>
        <FileCode2 size={17} aria-hidden />{" "}
        <span>Example · checkout/retry.ts</span>
        <code>+ return config.retries || 3;</code>
      </div>
      <div className={s.engines}>
        <article>
          <h3>
            Legacy <span>Free</span>
          </h3>
          <p>
            One AI pass turns the diff and available repository context into a
            brief you can read in the pull request.
          </p>
          <ReviewFlow graph={false} />
          <div className={s.sample}>
            <strong>Reviewer brief</strong>
            <p>
              Checkout now retries failed payments. Should setting retries to
              zero disable them? The new default would still trigger three
              retries.
            </p>
          </div>
        </article>
        <article>
          <h3>
            Graph <span>Pro</span>
          </h3>
          <p>
            Five specialists check security, logic, performance, maintainability
            and missing tests. PRism filters duplicate findings and checks them
            against the diff.
          </p>
          <ReviewFlow graph />
          <div className={s.sample}>
            <strong>Logic · Line 19</strong>
            <p>
              Using <code>||</code> replaces zero with three. Use{" "}
              <code>??</code> to keep retries disabled when the setting is zero.
            </p>
            <code className={s.fix}>+ return config.retries ?? 3;</code>
          </div>
        </article>
      </div>
    </section>
  );
}
