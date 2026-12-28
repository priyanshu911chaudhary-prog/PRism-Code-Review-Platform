import { FileCode2 } from "lucide-react";
import type { Components } from "react-markdown";
import { displayFinding } from "../lib/display-finding";

type Finding = {
  file: string;
  line: string | number;
  category: string;
  severity: string;
  explanation: string;
  earlier?: boolean;
  status?: string | null;
};

export function FindingCard({ finding }: { finding: Finding }) {
  const tone = ["critical", "high"].includes(finding.severity)
    ? "bg-destructive/10 text-destructive"
    : finding.severity === "medium"
      ? "bg-warning/10 text-warning"
      : "bg-secondary text-primary-text";
  return (
    <li className="space-y-3 rounded-xl border bg-background/60 p-4 text-sm [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
        <span className={"rounded-md px-2 py-1 capitalize " + tone}>
          {finding.severity}
        </span>
        <span className="capitalize text-muted-foreground">
          {finding.category}
        </span>
        {finding.status && (
          <span className="ml-auto rounded-full bg-muted px-2 py-1">
            {finding.status}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-primary-text">
        <FileCode2 className="size-4" />
        <code className="break-all">
          {finding.file}:{finding.line}
        </code>
        {finding.earlier && " on the earlier revision"}
      </div>
      <p className="leading-relaxed">{finding.explanation}</p>
    </li>
  );
}

export const reviewComponents: Components = {
  ul({ node, children, ...props }) {
    // Keep the original Markdown tree for rich text, nested lists and task lists.
    const cards: Finding[] = [];
    for (const item of node?.children ?? []) {
      if (item.type === "text" && !item.value.trim()) continue;
      if (item.type !== "element" || item.tagName !== "li")
        return <ul {...props}>{children}</ul>;
      const parts = item.children.filter(
        (part) => part.type !== "text" || part.value.trim(),
      );
      const first = parts[0];
      const text =
        first?.type === "element" &&
        first.tagName === "p" &&
        first.children.length === 1
          ? first.children[0]
          : first;
      const finding =
        parts.length === 1 && text?.type === "text"
          ? displayFinding(text.value)
          : null;
      if (!finding) return <ul {...props}>{children}</ul>;
      cards.push(finding);
    }
    return (
      <ul className="not-prose my-4 list-none space-y-3 p-0">
        {cards.map((finding, index) => (
          <FindingCard key={index} finding={finding} />
        ))}
      </ul>
    );
  },
};
