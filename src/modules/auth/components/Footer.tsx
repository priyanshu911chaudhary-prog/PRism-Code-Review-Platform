import { LogoSymbol } from "@/components/Logo";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import Magnet from "./showcase/Magnet";
import s from "./showcase/showcase.module.css";

const repo =
  "https://github.com/priyanshu911chaudhary-prog/PRism-Code-Review-Platform";
const groups = [
  {
    heading: "Product",
    links: [
      ["Review demo", "#review"],
      ["Features", "#features"],
      ["Technology stack", "#stack"],
      ["How it works", "#pipeline"],
      ["Dashboard tour", "#dashboard-tour"],
      ["Compare reviews", "#compare"],
    ],
  },
  {
    heading: "Explore",
    links: [
      ["Security & privacy", "#security"],
      ["Plans", "#plans"],
      ["FAQ", "#faq"],
      ["Sign in", "#sign-in"],
    ],
  },
  {
    heading: "Developers",
    links: [
      ["Source on GitHub", repo],
      ["Architecture", repo + "/blob/main/docs/architecture.md"],
      ["Review pipeline", repo + "/blob/main/docs/ai-pipeline.md"],
      ["Queue & workers", repo + "/blob/main/docs/queue.md"],
      ["Deployment guide", repo + "/blob/main/docs/deployment.md"],
      ["Database migrations", repo + "/blob/main/docs/migrations.md"],
      ["Report an issue", repo + "/issues"],
    ],
  },
];

export default function Footer() {
  return (
    <footer className={s.footer}>
      <div className={s.links}>
        <div>
          <a href="#top" className={s.brand}>
            <LogoSymbol className="size-8" aria-hidden />
            <span className={s.shinyText}>PRism</span>
          </a>
          <p>AI code reviews for GitHub pull requests.</p>
        </div>
        {groups.map(({ heading, links }) => (
          <div key={heading}>
            <h3>{heading}</h3>
            {links.map(([label, href]) =>
              href.startsWith("#") ? (
                <a key={href} href={href}>
                  {label}
                </a>
              ) : (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {label}
                  <ArrowUpRight size={14} aria-hidden />
                </a>
              ),
            )}
          </div>
        ))}
      </div>
      <div className={s.baseline}>
        <span>© PRism</span>
        <Magnet padding={25} magnetStrength={5} maxOffset={5}>
          <a href="#top">
            Back to top <ArrowUp size={16} />
          </a>
        </Magnet>
      </div>
    </footer>
  );
}
