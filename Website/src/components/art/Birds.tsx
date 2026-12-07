import type { CSSProperties } from "react";

/*
 * Small gulls crossing the hero sky. Each bird glides along the shared ax-fly path
 * (left to right, gentle wave) and flaps with ax-flap. Birds in a flock share one
 * flight duration with close delays, so they stay together. All delays are fixed,
 * and negative, so the sky is already populated on first paint.
 * With reduced motion the birds stop and rest at `rest` across the sky.
 */

type Bird = {
  top: string;
  /** Width in px at sm and up (scaled to 70% on phones). */
  size: number;
  fly: number;
  delay: number;
  flap: number;
  flapDelay: number;
  rest: string;
  /** Shown on phones too. */
  phone: boolean;
};

const BIRDS: Bird[] = [
  // Flock of three, high up.
  { top: "10%", size: 44, fly: 38, delay: -14, flap: 1.8, flapDelay: 0, rest: "66%", phone: true },
  { top: "13.5%", size: 34, fly: 38, delay: -15.6, flap: 1.6, flapDelay: -0.5, rest: "71%", phone: true },
  { top: "16%", size: 28, fly: 38, delay: -13, flap: 2, flapDelay: -1.1, rest: "62%", phone: true },
  // A pair, lower and slower.
  { top: "21%", size: 38, fly: 47, delay: -6, flap: 1.9, flapDelay: -0.3, rest: "18%", phone: false },
  { top: "24.5%", size: 30, fly: 47, delay: -7.4, flap: 1.7, flapDelay: -0.9, rest: "23%", phone: false },
  // A loner.
  { top: "18%", size: 36, fly: 31, delay: -24, flap: 1.75, flapDelay: -0.6, rest: "36%", phone: true },
];

function Gull({ size, flap, flapDelay }: { size: number; flap: number; flapDelay: number }) {
  return (
    <svg
      viewBox="0 0 40 16"
      width={size}
      height={size * 0.4}
      className="block overflow-visible motion-reduce:animate-none!"
      style={{ transformOrigin: "50% 60%", animation: `ax-flap ${flap}s ease-in-out ${flapDelay}s infinite` }}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M1 9.6C6 4.4 12.4 3.6 20 9.2 27.6 3.6 34 4.4 39 9.6 33 7.4 27 7.8 20 12.2 13 7.8 7 7.4 1 9.6Z"
        fill="#27303b"
        fillOpacity={0.8}
      />
    </svg>
  );
}

/** The flying birds layer for a hero section (absolute, fills its positioned parent). */
export function Birds() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {BIRDS.map((b, i) => (
        <span
          key={i}
          className={`absolute left-0 motion-reduce:left-[var(--rest)] motion-reduce:animate-none! ${b.phone ? "block" : "hidden sm:block"}`}
          style={
            {
              top: b.top,
              "--rest": b.rest,
              animation: `ax-fly ${b.fly}s linear ${b.delay}s infinite`,
            } as CSSProperties
          }
        >
          <span className="block origin-left scale-[0.7] sm:scale-100">
            <Gull size={b.size} flap={b.flap} flapDelay={b.flapDelay} />
          </span>
        </span>
      ))}
    </div>
  );
}
