"use client";
import { LoginThemeToggle } from "@/components/LoginThemeToggle";
import { LogoSymbol } from "@/components/Logo";
import { ArrowUpRight } from "lucide-react";
import s from "./showcase/showcase.module.css";

export default function StickyHeader({
  onGithubLogin,
  isLoading,
}: {
  onGithubLogin: () => Promise<void>;
  isLoading: boolean;
}) {
  return (
    <header className={s.header}>
      <div className={s.nav}>
        <a className={s.brand} href="#top">
          <LogoSymbol aria-hidden className="size-8" />
          PRism
        </a>
        <nav aria-label="Main navigation">
          <a href="#review">Review demo</a>
          <a href="#pipeline">How it works</a>
          <a href="#compare">Compare</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="flex items-center gap-3">
          <LoginThemeToggle />
          <button
            onClick={onGithubLogin}
            disabled={isLoading}
            className={s.sign}
          >
            {isLoading ? "Signing in…" : "Sign in"} <ArrowUpRight size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
