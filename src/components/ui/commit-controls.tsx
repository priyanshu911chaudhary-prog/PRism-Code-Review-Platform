"use client";

// Adapted from React Bits HoldButton and SlideCommit by David Haz.
// See react-bits-LICENSE.md. CSS handles motion, the caller owns request state.
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type CSSProperties,
} from "react";
import { ArrowRight, Check, Fingerprint, LoaderCircle } from "lucide-react";
import styles from "./commit-controls.module.css";

type ActionProps = {
  label: string;
  onConfirm: () => void;
  busy?: boolean;
  disabled?: boolean;
  danger?: boolean;
  className?: string;
};

function useCancelGesture(
  cancel: () => void,
  disabled: boolean,
  active: boolean,
) {
  useEffect(() => {
    if (!active) return;
    if (disabled) return cancel();
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel();
    };
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", cancel);
    document.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", cancel);
      document.removeEventListener("keydown", escape);
    };
  }, [cancel, disabled, active]);
}

const duration = 1050;
export function HoldButton({
  label,
  onConfirm,
  busy = false,
  disabled = false,
  danger = false,
  className = "",
}: ActionProps) {
  const timer = useRef<number | null>(null);
  const [holding, setHolding] = useState(false);
  const blocked = disabled || busy;
  const cancel = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  }, []);
  useCancelGesture(cancel, blocked, holding);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  const latest = useRef(onConfirm);
  useEffect(() => {
    latest.current = onConfirm;
  }, [onConfirm]);
  function start() {
    if (blocked || timer.current !== null) return;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      cancel();
      latest.current();
    }, duration);
  }
  return (
    <button
      type="button"
      disabled={blocked}
      aria-busy={busy}
      data-danger={danger}
      data-holding={holding}
      className={styles.hold + " " + className}
      style={{ "--duration": duration + "ms" } as CSSProperties}
      onPointerDown={(e) => {
        if (e.isPrimary && e.button === 0) {
          e.currentTarget.setPointerCapture(e.pointerId);
          start();
        }
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          cancel();
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onBlur={cancel}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (!e.repeat) start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          cancel();
        }
      }}
      onClick={(e) => {
        if (e.detail === 0 && !holding && !blocked) onConfirm();
      }}
    >
      {busy ? (
        <LoaderCircle className="size-4 motion-safe:animate-spin" />
      ) : (
        <Fingerprint className="size-4" />
      )}
      {busy ? "Working…" : "Hold to " + label}
    </button>
  );
}

export function SlideCommit({
  label,
  onConfirm,
  busy = false,
  disabled = false,
  danger = false,
  className = "",
}: ActionProps) {
  const [progress, setProgress] = useState(0);
  const moved = useRef(false);
  const [armed, setArmed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const grip = useRef<{ id: number; start: number; travel: number } | null>(
    null,
  );
  const blocked = disabled || busy;
  const reset = useCallback(() => {
    grip.current = null;
    setDragging(false);
    setProgress(0);
    setArmed(false);
  }, []);
  useCancelGesture(reset, blocked, armed || dragging);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(reset, 4000);
    return () => window.clearTimeout(timer);
  }, [armed, reset]);
  function commit() {
    reset();
    if (!blocked) onConfirm();
  }
  function distance(event: PointerEvent<HTMLButtonElement>) {
    const g = grip.current;
    return g && g.id === event.pointerId
      ? Math.min(1, Math.max(0, (event.clientX - g.start) / g.travel))
      : 0;
  }
  return (
    <button
      type="button"
      aria-busy={busy}
      disabled={blocked}
      data-danger={danger}
      className={styles.slide + " " + className}
      data-armed={armed}
      onKeyDown={(e) => {
        if (e.repeat && (e.key === "Enter" || e.key === " "))
          e.preventDefault();
      }}
      style={{ "--progress": busy ? 1 : progress } as CSSProperties}
      onBlur={reset}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0 || blocked) return;
        moved.current = false;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX - r.left > r.height) return;
        setDragging(true);
        grip.current = {
          id: e.pointerId,
          start: e.clientX,
          travel: Math.max(1, r.width - r.height),
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (grip.current?.id === e.pointerId) {
          if (Math.abs(e.clientX - grip.current.start) > 4)
            moved.current = true;
          setProgress(distance(e));
        }
      }}
      onPointerUp={(e) => {
        if (grip.current?.id !== e.pointerId) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (
          distance(e) >= 0.98 &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        ) {
          moved.current = true;
          commit();
        } else {
          grip.current = null;
          setDragging(false);
          setProgress(0);
          if (moved.current) setArmed(false);
        }
      }}
      onPointerCancel={reset}
      onLostPointerCapture={() => {
        if (grip.current) reset();
      }}
      onClick={(e) => {
        if (blocked || (e.detail !== 0 && moved.current)) return;
        if (armed) commit();
        else setArmed(true);
      }}
    >
      <span className={styles.handle} aria-hidden>
        {busy ? (
          <LoaderCircle className="motion-safe:animate-spin" />
        ) : armed ? (
          <Check />
        ) : (
          <ArrowRight />
        )}
      </span>
      <span aria-live="polite">
        {busy ? "Working…" : armed ? "Confirm " + label : "Slide to " + label}
      </span>
    </button>
  );
}
