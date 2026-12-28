/* Adapted from React Bits by David Haz (7b3b7c2). See src/components/ui/react-bits-LICENSE.md. */
"use client";
import {
  useState,
  useRef,
  useEffect,
  type ReactNode,
  type CSSProperties,
} from "react";
import { LogoSymbol } from "@/components/Logo";
import "./AgentRelay.css";

export type RelayAgent = {
  id: string;
  name: string;
  task?: string;
  color?: string;
  icon: ReactNode;
  disabled?: boolean;
};
export interface AgentRelayProps {
  agents: RelayAgent[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  label?: string;
  width?: number;
  spacing?: number;
  duration?: number;
  showTasks?: boolean;
  colored?: boolean;
  disabled?: boolean;
  className?: string;
}
const segments = [0.36, 0.22, 0.11, 0.04];
export default function AgentRelay({
  agents,
  value,
  defaultValue,
  onChange,
  label = "Router",
  width = 356,
  spacing = 12,
  duration = 720,
  showTasks = true,
  colored = true,
  disabled = false,
  className = "",
}: AgentRelayProps) {
  const [local, setLocal] = useState(
    defaultValue ?? agents.find((a) => !a.disabled)?.id,
  );
  const available = agents.filter((a) => !a.disabled);
  const selected =
    agents.find((a) => a.id === (value ?? local)) ?? available[0];
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const pulse = useRef<SVGGElement>(null);
  const hub = useRef<HTMLSpanElement>(null);
  const target = useRef<HTMLSpanElement>(null);
  const speed = useRef(duration);
  useEffect(() => {
    speed.current = duration;
  }, [duration]);
  useEffect(() => {
    if (
      !pulse.current ||
      !hub.current ||
      !target.current ||
      !speed.current ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const ms = Math.max(100, speed.current);
    const trail = Array.from(pulse.current.children).map((path, i) => {
      const len = segments[i];
      return path.animate(
        [
          { strokeDashoffset: String(0.08 + len), opacity: 0 },
          { strokeDashoffset: String(len - 0.31), opacity: 1, offset: 0.26 },
          { strokeDashoffset: String(len - 0.94), opacity: 1, offset: 0.72 },
          { strokeDashoffset: String(len - 1.42), opacity: 0 },
        ],
        { duration: ms, easing: "cubic-bezier(.36,0,.26,1)" },
      );
    });
    const spin = hub.current.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.12)" }],
      {
        duration: ms * 0.84,
        easing: "cubic-bezier(.2,.82,.22,1)",
      },
    );
    const arrival = target.current.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(0.9)", offset: 0.28 },
        { transform: "scale(1.09)", offset: 0.58 },
        { transform: "scale(1)" },
      ],
      { delay: ms * 0.5, duration: ms * 0.63 },
    );
    return () => [...trail, spin, arrival].forEach((a) => a.cancel());
  }, [selected?.id]);
  if (!agents.length) return null;
  const choose = (agent: RelayAgent) => {
    if (disabled || agent.disabled || selected?.id === agent.id) return;
    if (value === undefined) setLocal(agent.id);
    onChange?.(agent.id);
  };
  const gap = Math.max(0, spacing);
  const height = showTasks ? 56 : 46;
  const step = height + gap;
  const total = agents.length * step - gap;
  const wire = (i: number) => {
    const y = i * step + height / 2;
    return `M0 ${total / 2} C68 ${total / 2} 52 ${y} 120 ${y}`;
  };
  const d = selected ? wire(agents.indexOf(selected)) : "";
  const styleFor = (a?: RelayAgent) =>
    ({
      "--ar-tint": colored && a?.color ? a.color : "var(--ar-fg)",
    }) as CSSProperties;
  return (
    <div
      className={`agent-relay ${className}`}
      style={{ width, gap: 0, ...styleFor(selected) }}
      role="radiogroup"
      aria-label="Compare review pipelines"
      aria-disabled={disabled}
    >
      <div className="agent-relay__source">
        <span ref={hub}>
          <LogoSymbol aria-hidden="true" width={40} height={40} />
        </span>
        {label && <span className="agent-relay__label">{label}</span>}
      </div>
      <svg
        className="agent-relay__wires"
        viewBox={`0 0 120 ${total}`}
        style={{ height: total }}
        preserveAspectRatio="none"
        aria-hidden="true"
        fill="none"
      >
        {agents.map((a, i) => (
          <path
            key={a.id}
            d={wire(i)}
            stroke="currentColor"
            opacity=".14"
            strokeWidth="1.4"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {selected && (
          <g stroke="var(--ar-tint)" strokeWidth="1.6" strokeLinecap="round">
            <path d={d} opacity=".82" vectorEffect="non-scaling-stroke" />
            <g ref={pulse}>
              {segments.map((len, i) => (
                <path
                  key={len}
                  d={d}
                  pathLength="1"
                  stroke={i === 3 ? "white" : undefined}
                  strokeOpacity={i === 3 ? 0.9 : 0.34 + i * 0.25}
                  strokeWidth={4 - i * 0.62}
                  strokeDasharray={`${len} 2`}
                  strokeDashoffset=".45"
                  opacity="0"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </g>
          </g>
        )}
      </svg>
      <div className="agent-relay__list" style={{ gap }}>
        {agents.map((a, i) => {
          const active = selected?.id === a.id;
          return (
            <button
              type="button"
              ref={(node) => {
                refs.current[i] = node;
              }}
              key={a.id}
              role="radio"
              aria-checked={active}
              tabIndex={
                active || (selected?.disabled && available[0] === a) ? 0 : -1
              }
              disabled={disabled || a.disabled}
              className="agent-relay__option"
              style={{ ...styleFor(a), height }}
              onClick={() => choose(a)}
              onKeyDown={(e) => {
                const keys = [
                  "ArrowDown",
                  "ArrowRight",
                  "ArrowUp",
                  "ArrowLeft",
                  "Home",
                  "End",
                ];
                if (!keys.includes(e.key)) return;
                e.preventDefault();

                const delta = keys.indexOf(e.key) < 2 ? 1 : -1;
                const next =
                  e.key === "Home"
                    ? available[0]
                    : e.key === "End"
                      ? available[available.length - 1]
                      : available[
                          (available.indexOf(a) + delta + available.length) %
                            available.length
                        ];
                if (!next) return;
                refs.current[agents.indexOf(next)]?.focus();
                choose(next);
              }}
            >
              <span
                className="agent-relay__mark"
                ref={active ? target : undefined}
                aria-hidden="true"
              >
                {a.icon}
              </span>
              <span className="agent-relay__text">
                {a.name}
                {showTasks && a.task && (
                  <span className="agent-relay__task">{a.task}</span>
                )}
              </span>
              <span className="agent-relay__indicator" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
