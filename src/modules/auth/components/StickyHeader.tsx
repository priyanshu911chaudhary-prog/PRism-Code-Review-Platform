"use client";
import { useEffect, useState, useRef, useSyncExternalStore } from "react";
import { Menu, X } from "lucide-react";
import { LogoSymbol } from "@/components/Logo";
import GooeyNav from "./showcase/GooeyNav";
import {
  CallChip,
  SquishSwitch,
  useLandingTheme,
} from "./showcase/HeaderControls";
import s from "./showcase/showcase.module.css";

const items = [
  { href: "#review", label: "Review demo" },
  { href: "#pipeline", label: "How it works" },
  { href: "#dashboard-tour", label: "Dashboard" },
  { href: "#compare", label: "Compare" },
  { href: "#security", label: "Security" },
  { href: "#plans", label: "Plans" },
  { href: "#faq", label: "FAQ" },
];

const compactQuery = "(width < 1200px)";
function subscribe(listener: () => void) {
  const query = window.matchMedia(compactQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
function CompactMenu({ active }: { active: number }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function close(event: Event) {
      if (event.target instanceof Node && !root.current?.contains(event.target))
        setOpen(false);
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, [open]);
  return (
    <div
      ref={root}
      className={s.compact}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={toggle}
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        aria-controls="section-menu"
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
      <nav id="section-menu" aria-label="Main navigation" hidden={!open}>
        {items.map(({ href, label }, i) => (
          <a
            key={href}
            href={href}
            aria-current={active === i ? "location" : undefined}
            onClick={() => setOpen(false)}
          >
            {label}
          </a>
        ))}
      </nav>
    </div>
  );
}
export default function StickyHeader({
  onGithubLogin,
  isLoading,
  error,
}: {
  onGithubLogin: () => Promise<void>;
  isLoading: boolean;
  error: string | null;
}) {
  const [active, setActive] = useState(0);
  const compact = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(compactQuery).matches,
    () => true,
  );
  const dark = useLandingTheme();
  useEffect(() => {
    const sections = items.map(({ href }) =>
      document.getElementById(href.slice(1)),
    );
    const sync = () => {
      let current = 0;
      sections.forEach((section, i) => {
        if (
          section &&
          section.getBoundingClientRect().top <=
            Math.max(158, window.innerHeight * 0.28)
        )
          current = i;
      });
      setActive(current);
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);
  return (
    <header className={s.header}>
      <div className={s.nav}>
        <div className={s.tools}>
          <a className={s.brand} href="#top">
            <LogoSymbol aria-hidden className="size-8" />
            <span className={s.shinyText}>PRism</span>
          </a>
          <SquishSwitch dark={dark} />
        </div>
        {!compact && (
          <GooeyNav
            items={items}
            activeIndex={active}
            onChange={setActive}
            theme={dark ? "dark" : "light"}
            color={dark ? "#2563cf" : "#195ac4"}
            activeTextColor="#ffffff"
            particleCount={10}
            spread={26}
            animationTime={460}
            timeVariance={120}
            wobble={0.24}
          />
        )}
        <CallChip onClick={onGithubLogin} busy={isLoading} error={!!error} />
        {compact && <CompactMenu active={active} />}
      </div>
    </header>
  );
}
