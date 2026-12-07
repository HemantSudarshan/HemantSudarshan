import type { CSSProperties } from "react";

type Fly = {
  /** Position in % of the parent box. */
  x: number;
  y: number;
  /** Dot size in px. */
  s: number;
  /** Cycle length and phase offset in seconds (negative so each starts mid-cycle). */
  dur: number;
  delay: number;
  /** Drift at the middle of the cycle, in px. */
  fx: number;
  fy: number;
  /** Hidden below the sm breakpoint so small screens stay calm. */
  wide?: boolean;
};

// Fixed, hand-placed values: deterministic markup, no hydration mismatch.
const FLIES: readonly Fly[] = [
  { x: 6, y: 74, s: 5, dur: 7.2, delay: -0.4, fx: 16, fy: -14 },
  { x: 13, y: 58, s: 4, dur: 6.6, delay: -3.1, fx: -12, fy: -18, wide: true },
  { x: 19, y: 86, s: 5, dur: 7.8, delay: -1.7, fx: 18, fy: -10 },
  { x: 27, y: 67, s: 4, dur: 6.9, delay: -5.2, fx: -16, fy: -12, wide: true },
  { x: 34, y: 91, s: 5, dur: 8, delay: -2.4, fx: 12, fy: -20 },
  { x: 41, y: 63, s: 4, dur: 7.4, delay: -6.1, fx: 14, fy: -16 },
  { x: 48, y: 80, s: 5, dur: 6.5, delay: -0.9, fx: -18, fy: -12, wide: true },
  { x: 57, y: 71, s: 4, dur: 7.6, delay: -4.4, fx: 16, fy: -18 },
  { x: 64, y: 89, s: 5, dur: 7, delay: -2.8, fx: -12, fy: -14 },
  { x: 71, y: 59, s: 4, dur: 8, delay: -5.7, fx: 18, fy: -10, wide: true },
  { x: 78, y: 77, s: 5, dur: 6.8, delay: -1.3, fx: -14, fy: -20 },
  { x: 85, y: 65, s: 4, dur: 7.3, delay: -3.6, fx: 12, fy: -12 },
  { x: 91, y: 87, s: 5, dur: 7.9, delay: -6.6, fx: -18, fy: -16, wide: true },
  { x: 96, y: 70, s: 4, dur: 6.7, delay: -2.1, fx: 14, fy: -14, wide: true },
];

type FireflyStyle = CSSProperties & { "--fx": string; "--fy": string };

/**
 * Fourteen glowing dots that fade in, drift and fade out (ax-firefly from globals.css).
 * Place inside a positioned box; it fills it. Under reduced motion the global rule
 * collapses the animation, so they rest as faint static dots.
 */
export function Fireflies({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`}>
      {FLIES.map((fly, i) => {
        const style: FireflyStyle = {
          left: `${fly.x}%`,
          top: `${fly.y}%`,
          width: fly.s,
          height: fly.s,
          opacity: 0.7,
          background: "#f5f8d9",
          boxShadow: "0 0 10px 3px rgb(236 244 186 / 0.65)",
          animation: `ax-firefly ${fly.dur}s ease-in-out ${fly.delay}s infinite`,
          "--fx": `${fly.fx}px`,
          "--fy": `${fly.fy}px`,
        };
        return <span key={i} className={`absolute rounded-full ${fly.wide ? "hidden sm:block" : "block"}`} style={style} />;
      })}
    </div>
  );
}
