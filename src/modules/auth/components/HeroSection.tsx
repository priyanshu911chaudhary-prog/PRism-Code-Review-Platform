import { ArrowDown } from "lucide-react";
import { GithubDark } from "@/components/ui/svgs/githubDark";
import { PRPanel } from "./showcase/PRPanel";
import { Spectrum } from "./showcase/Spectrum";
import s from "./showcase/showcase.module.css";

export default function HeroSection({
  onGithubLogin,
  isLoading,
}: {
  onGithubLogin: () => Promise<void>;
  isLoading: boolean;
}) {
  return (
    <section className={s.hero} aria-labelledby="headline">
      <Spectrum />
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
          <button
            className={s.primary}
            onClick={onGithubLogin}
            disabled={isLoading}
          >
            <GithubDark className="size-5" aria-hidden />
            {isLoading ? "Signing in…" : "Start free with GitHub"}
          </button>
          <a href="#review">
            Explore a review <ArrowDown size={17} />
          </a>
        </div>
      </div>
      <PRPanel />
    </section>
  );
}
