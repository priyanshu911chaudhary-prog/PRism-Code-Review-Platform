import s from "./showcase.module.css";

// The same bundle of curves separates into distinct colors at the edges.
export function Spectrum() {
  return (
    <svg
      className={s.spectrum}
      viewBox="0 0 1600 680"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="prism-beam">
          {[
            "#00bad5",
            "#4589ff",
            "#7155ff",
            "#9853f9",
            "#e464cf",
            "#ff967a",
          ].map((color, i) => (
            <stop key={color} offset={i / 5} stopColor={color} />
          ))}
        </linearGradient>
        <filter id="soft-light" x="-20%" y="-100%" width="140%" height="300%">
          <feGaussianBlur stdDeviation="28" />
        </filter>
      </defs>
      <path
        d="M-80 210 C 230 240 70 520 520 480 S 1150 550 1330 370 S 1490 240 1660 190"
        fill="none"
        stroke="url(#prism-beam)"
        strokeWidth="106"
        opacity=".2"
        filter="url(#soft-light)"
      />
      {[0, 1].map((group) => (
        <g
          key={group}
          className={group ? s.echo : s.wave}
          fill="none"
          stroke="url(#prism-beam)"
        >
          {Array.from({ length: 42 }, (_, i) => {
            const t = i / 41;
            const offset = group ? 70 : 0;
            return (
              <path
                key={i}
                opacity={group ? 0.24 : 0.52}
                strokeWidth={i % 7 === 0 ? 1.55 : 0.85}
                d={`M-20 ${114 + t * 310 + offset} C 185 ${150 + 370 * t} 215 ${580 - t * 270 + offset} 505 ${486 - t * 34} S 1040 ${445 + 135 * t} 1230 ${410 + t * 44} S 1420 ${100 + 440 * t + offset} 1620 ${118 + 257 * t + offset}`}
              />
            );
          })}
        </g>
      ))}
    </svg>
  );
}
