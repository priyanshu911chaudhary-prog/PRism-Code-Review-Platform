"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import LogoLoop from "./showcase/LogoLoop";
import { useLandingTheme } from "./showcase/HeaderControls";
import c from "./showcase/technology.module.css";

// Local marks from Iconify Logos, Simple Icons, Lobe Icons and SVGL.
// React Bits, Nodemailer, Testcontainers and Recharts supply their own marks.
const stack = [
  [
    ["github-icon", "GitHub"],
    ["gemini-color", "Gemini"],
    ["langgraph-color", "LangGraph"],
    ["pinecone-icon", "Pinecone"],
    ["postgresql", "PostgreSQL"],
    ["rabbitmq-icon", "RabbitMQ"],
    ["prisma", "Prisma"],
    ["nodejs-icon", "Node.js"],
    ["docker-icon", "Docker"],
    ["aws", "AWS"],
    ["caddy", "Caddy"],
    ["polar-sh_light", "Polar"],
    ["betterauth", "Better Auth"],
    ["nodemailer", "Nodemailer"],
    ["vercel-ai-sdk", "AI SDK"],
  ],
  [
    ["nextjs-icon", "Next.js"],
    ["react", "React"],
    ["typescript-icon", "TypeScript"],
    ["tailwindcss-icon", "Tailwind CSS"],
    ["shadcnui", "shadcn/ui"],
    ["reactbits", "React Bits"],
    ["radix-icon", "Radix UI"],
    ["lucide", "Lucide"],
    ["react-query-icon", "TanStack Query"],
    ["recharts", "Recharts"],
    ["zod", "Zod"],
    ["vitest", "Vitest"],
    ["testcontainers", "Testcontainers"],
    ["github-actions", "GitHub Actions"],
    ["eslint", "ESLint"],
    ["prettier", "Prettier"],
    ["npm-icon", "npm"],
    ["git-icon", "Git"],
  ],
];

function marks(row: string[][], dark: boolean) {
  return row.map(([id, name]) => {
    const file = id === "aws" && dark ? "aws-dark" : id;
    const ext = id === "reactbits" || id === "nodemailer" ? "png" : "svg";
    return {
      src: "/stack/" + file + "." + ext,
      alt: name,
      title: ["recharts", "vercel-ai-sdk", "aws"].includes(id)
        ? undefined
        : name,
    };
  });
}
const rows = [
  stack.map((row) => marks(row, false)),
  stack.map((row) => marks(row, true)),
];

export default function TechnologyStrip() {
  const [paused, setPaused] = useState(false);
  const dark = useLandingTheme();
  return (
    <section id="stack" className={c.strip} aria-labelledby="stack-title">
      <div className={c.header}>
        <h2 id="stack-title">Built with</h2>
        <button
          type="button"
          aria-label={paused ? "Resume logo animation" : "Pause logo animation"}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={14} /> : <Pause size={14} />}
        </button>
      </div>
      {rows[dark ? 1 : 0].map((logos, i) => (
        <LogoLoop
          key={i}
          logos={logos}
          direction={i ? "right" : "left"}
          gap={48}
          speed={paused ? 0 : 36}
          logoHeight={32}
          labels="inline"
          pauseOnHover
          draggable
          intro={false}
          ariaLabel={
            i
              ? "Interface and developer tools"
              : "Review engines and infrastructure"
          }
        />
      ))}
    </section>
  );
}
