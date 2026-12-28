import { ArrowDown } from "lucide-react";
import { PRPanel } from "./showcase/PRPanel";
import WebThreads from "./showcase/WebThreads";
import { CallChip, useLandingTheme } from "./showcase/HeaderControls";
import s from "./showcase/showcase.module.css";

export default function HeroSection({
  error,
  onGithubLogin,
  isLoading,
}: {
  onGithubLogin: () => Promise<void>;
  error: boolean;
  isLoading: boolean;
}) {
  const dark = useLandingTheme();
  return (
    <section className={s.hero} aria-labelledby="headline">
      <div className={s.lightField} aria-hidden="true">
        <WebThreads
          colors={
            dark
              ? ["#2563cf", "#429af5", "#48d7ce"]
              : ["#195ac4", "#1657b8", "#00797a"]
          }
          lightMode={!dark}
          threadCount={14}
          frequency={4 * Math.PI}
          spread={0.27}
          taper={0.065}
          position={0.46}
          speed={0.085}
          thickness={1.05}
          coreColor="#82b6ff"
          glow={0.016}
          brightness={0.67}
          opacity={dark ? 0.72 : 0.7}
          grain={0}
          dpr={1}
          intro={false}
          mouseInteraction={false}
          pulseOnClick={false}
        />
      </div>
      <div className={s.intro}>
        <h1 id="headline">
          Code review that sees
          <br />
          <span>beyond the diff.</span>
        </h1>
        <p>
          PRism reviews your pull requests with AI, brings in context from your
          repository, and suggests fixes right on GitHub.
        </p>
        <div className={s.actions}>
          <CallChip
            label="Start free with GitHub"
            busy={isLoading}
            error={error}
            onClick={onGithubLogin}
          />
          <a className={s.starBorder} href="#review">
            Explore a review <ArrowDown size={17} />
          </a>
        </div>
      </div>
      <PRPanel />
    </section>
  );
}
