"use client";

// Landing-specific adaptations of React Bits SquishSwitch and CallChip by
// David Haz (7b3b7c2). License in src/components/ui/react-bits-LICENSE.md.
import { useRef, useSyncExternalStore, type PointerEvent } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun, RotateCw, LoaderCircle } from "lucide-react";
import { GithubDark } from "@/components/ui/svgs/githubDark";
import s from "./showcase.module.css";

const subscribe = () => () => {};
export function useLandingTheme() {
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return mounted && resolvedTheme === "dark";
}

export function SquishSwitch({ dark }: { dark: boolean }) {
  const { setTheme } = useTheme();
  const thumb = useRef<HTMLSpanElement>(null);
  function change(next: boolean, from: number) {
    if (next === dark) return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const to = next ? 24 : 0;
      // next-themes suppresses CSS transitions while swapping the theme.
      thumb.current?.animate(
        [
          { translate: from + "px", scale: "1" },
          {
            translate: (from + to) / 2 + "px",
            scale: "1.32 .84",
            offset: 0.35,
          },
          {
            translate: to + (next ? 1 : -1) + "px",
            scale: ".94 1.04",
            offset: 0.75,
          },
          { translate: to + "px", scale: "1" },
        ],
        { duration: 340, easing: "ease-out" },
      );
    }
    setTheme(next ? "dark" : "light");
  }
  const grip = useRef<{ start: number; offset: number; id: number } | null>(
    null,
  );
  const dragged = useRef(false);
  function end(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const held = grip.current;
    if (!held || held.id !== event.pointerId) return;
    grip.current = null;
    const button = event.currentTarget;
    button.style.removeProperty("--drag");
    button.removeAttribute("data-held");
    if (dragged.current && !cancelled) change(held.offset >= 12, held.offset);
  }
  return (
    <button
      type="button"
      role="switch"
      aria-label="Dark mode"
      aria-checked={dark}
      className={s.switch}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        dragged.current = false;
        grip.current = {
          start: e.clientX,
          offset: dark ? 24 : 0,
          id: e.pointerId,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.dataset.held = "";
      }}
      onPointerMove={(e) => {
        const held = grip.current;
        if (!held || held.id !== e.pointerId) return;
        const dx = e.clientX - held.start;
        if (!dragged.current && Math.abs(dx) < 5) return;
        dragged.current = true;
        held.offset = Math.min(24, Math.max(0, (dark ? 24 : 0) + dx));
        e.currentTarget.style.setProperty("--drag", held.offset + "px");
      }}
      onPointerUp={(e) => end(e)}
      onPointerCancel={(e) => end(e, true)}
      onLostPointerCapture={(e) => end(e, true)}
      onClick={(e) => {
        if (!dragged.current || e.detail === 0) change(!dark, dark ? 24 : 0);
        dragged.current = false;
      }}
    >
      <span className={s.track} aria-hidden="true">
        <Sun size={14} />
        <Moon size={14} />
        <span ref={thumb} className={s.thumb}>
          {dark ? <Moon size={15} /> : <Sun size={15} />}
        </span>
      </span>
    </button>
  );
}

export function CallChip({
  label = "Sign in",
  busy,
  error,
  onClick,
}: {
  label?: string;
  busy: boolean;
  error: boolean;
  onClick: () => Promise<void>;
}) {
  const state = busy ? "running" : error ? "error" : "idle";
  return (
    <button
      type="button"
      className={s.sign}
      onClick={onClick}
      disabled={busy}
      aria-busy={busy}
      data-status={state}
    >
      <span className={s.fill} aria-hidden="true" />
      <span className={s.glyph} key={state} aria-hidden="true">
        {busy ? (
          <LoaderCircle size={17} className="motion-safe:animate-spin" />
        ) : error ? (
          <RotateCw size={16} />
        ) : (
          <GithubDark className="size-[18px]" />
        )}
      </span>
      <span aria-live="polite">
        {busy ? "Signing in…" : error ? "Retry" : label}
      </span>
    </button>
  );
}
