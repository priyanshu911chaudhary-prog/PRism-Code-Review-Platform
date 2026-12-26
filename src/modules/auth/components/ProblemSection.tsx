import { MessagesSquare, LibraryBig, GitCompareArrows } from "lucide-react";
import s from "./showcase/showcase.module.css";
const features = [
  {
    icon: LibraryBig,
    title: "Repository context",
    body: "PRism looks for relevant code beyond the changed lines. If the index isn’t ready, it reviews the diff alone.",
  },
  {
    icon: MessagesSquare,
    title: "Private pre-reviews",
    body: "Check your own pull request, even in draft. Read the feedback in PRism before sharing it with your team.",
  },
  {
    icon: GitCompareArrows,
    title: "Revision history",
    body: "Compare findings across commits to see what changed and which issues still need a closer look.",
  },
];
export default function ProblemSection() {
  return (
    <section className={s.features} aria-label="Review features">
      {features.map(({ icon: Icon, title, body }) => (
        <div key={title}>
          <Icon aria-hidden size={25} />
          <h2>{title}</h2>
          <p>{body}</p>
        </div>
      ))}
    </section>
  );
}
