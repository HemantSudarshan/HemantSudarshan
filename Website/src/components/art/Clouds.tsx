import Image from "next/image";
import type { CSSProperties } from "react";

/*
 * Painted cumulus clouds, drawn in SVG.
 * A cloud is described by a few large "lobes". Each lobe is filled with one soft core
 * and ringed along its top and sides with smaller billows, which gives the cauliflower
 * edge of a real cumulus. Billows are shaded by height: peach-lit near the top, lilac
 * in the middle, cool periwinkle underneath, each with a highlight towards the upper left.
 * A turbulence displacement filter roughens every edge, a low-frequency wash lifts the
 * pigment in patches, and a faint eroded rim darkens the outline like a watercolour wash.
 * Geometry is generated once from a seeded PRNG with plain arithmetic (no trig), so the
 * server and client render identical markup.
 */

const EASE_EXPO = "cubic-bezier(0.22, 1, 0.36, 1)";

type Lobe = readonly [cx: number, cy: number, r: number];
/** A flat wisp: thick at `from`, tapering to nothing at `to`. */
type Streak = readonly [from: number, to: number, y: number, thickness: number];

type CloudShape = {
  width: number;
  height: number;
  base: readonly [cx: number, cy: number, rx: number, ry: number];
  streaks: readonly Streak[];
  lobes: readonly Lobe[];
  seed: number;
};

const SHAPES = {
  /** Tall billows on the left, a long wisp trailing to the right. */
  billow: {
    width: 640,
    height: 300,
    base: [255, 224, 196, 22],
    streaks: [
      [300, 630, 229, 12],
      [210, 540, 244, 7],
      [150, 30, 233, 7],
    ],
    lobes: [
      [268, 76, 38],
      [318, 92, 32],
      [222, 98, 34],
      [272, 124, 54],
      [182, 134, 42],
      [345, 138, 44],
      [400, 166, 34],
      [132, 172, 42],
      [215, 174, 52],
      [300, 176, 56],
      [372, 194, 42],
      [92, 202, 34],
      [160, 206, 44],
      [428, 208, 30],
      [240, 210, 46],
      [318, 214, 40],
    ],
    seed: 7,
  },
  /** Two smaller towers on the right, the wisp trailing to the left. */
  drift: {
    width: 600,
    height: 280,
    base: [405, 208, 146, 20],
    streaks: [
      [360, 20, 219, 11],
      [330, 95, 234, 7],
    ],
    lobes: [
      [452, 68, 32],
      [490, 86, 27],
      [410, 102, 38],
      [470, 112, 42],
      [348, 126, 31],
      [516, 140, 34],
      [382, 144, 46],
      [304, 156, 29],
      [440, 160, 48],
      [526, 182, 30],
      [342, 186, 38],
      [470, 188, 40],
      [402, 192, 42],
      [284, 198, 27],
    ],
    seed: 21,
  },
} satisfies Record<string, CloudShape>;

export type CloudVariant = keyof typeof SHAPES;

/* Unit directions around a lobe (x right, y down), top half plus the lower flanks. */
const DIRS: readonly (readonly [number, number])[] = [
  [-0.94, 0.342],
  [-1, 0],
  [-0.906, -0.423],
  [-0.643, -0.766],
  [-0.259, -0.966],
  [0.174, -0.985],
  [0.574, -0.819],
  [0.866, -0.5],
  [0.996, -0.087],
  [0.94, 0.342],
];

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

type Billow = { cx: number; cy: number; r: number; tone: "lit" | "mid" | "shade" };

function billows(shape: CloudShape): Billow[] {
  const rand = seeded(shape.seed);
  const ys = shape.lobes.map((l) => l[1]);
  const top = Math.min(...ys);
  const span = Math.max(...ys) - top;
  const toneAt = (cy: number, lower: boolean): Billow["tone"] => {
    const h = (cy - top) / span;
    if (lower || h > 0.78) return "shade";
    return h < 0.42 ? "lit" : "mid";
  };
  const out: Billow[] = [];
  for (const [cx, cy, r] of shape.lobes) {
    out.push({ cx, cy: r1(cy + r * 0.08), r: r1(r * 0.78), tone: toneAt(cy, false) });
    for (const [dx, dy] of DIRS) {
      if (rand() > 0.82) continue;
      const reach = r * (0.66 + rand() * 0.12);
      out.push({
        cx: r1(cx + dx * reach + (rand() - 0.5) * r * 0.12),
        cy: r1(cy + dy * reach + (rand() - 0.5) * r * 0.12),
        r: r1(r * (0.28 + rand() * 0.2)),
        tone: toneAt(cy + dy * reach, dy > 0.2),
      });
    }
  }
  // Paint from the bottom up, so lit upper billows overlap the shaded ones below.
  return out.sort((a, b) => b.cy - a.cy);
}

const BILLOWS: Record<CloudVariant, Billow[]> = {
  billow: billows(SHAPES.billow),
  drift: billows(SHAPES.drift),
};

function streakPath([from, to, y, t]: Streak) {
  const len = to - from;
  return (
    `M${from} ${y} ` +
    `C${r1(from + len * 0.22)} ${r1(y - t)} ${r1(from + len * 0.62)} ${r1(y - t * 0.55)} ${to} ${y} ` +
    `C${r1(from + len * 0.62)} ${r1(y + t * 0.3)} ${r1(from + len * 0.22)} ${r1(y + t * 0.55)} ${from} ${y}Z`
  );
}

type PaintedCloudProps = {
  variant?: CloudVariant;
  className?: string;
  /** Prefix for the SVG gradient/filter ids. Must be unique if the same variant renders twice. */
  idPrefix?: string;
};

/** A single watercolour cloud. Purely decorative. */
export function PaintedCloud({ variant = "billow", className, idPrefix }: PaintedCloudProps) {
  const shape: CloudShape = SHAPES[variant];
  const id = idPrefix ?? `pc-${variant}`;
  const fills = { lit: `url(#${id}-lit)`, mid: `url(#${id}-mid)`, shade: `url(#${id}-shade)` };

  return (
    <svg
      viewBox={`0 0 ${shape.width} ${shape.height}`}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`${id}-lit`} cx="0.5" cy="0.5" r="0.5" fx="0.36" fy="0.3">
          <stop offset="0" stopColor="#fff4ea" />
          <stop offset="0.35" stopColor="#fddbc0" />
          <stop offset="0.7" stopColor="#f6c8ad" />
          <stop offset="0.9" stopColor="#eccbd3" />
          <stop offset="1" stopColor="#d4c8eb" />
        </radialGradient>
        <radialGradient id={`${id}-mid`} cx="0.5" cy="0.5" r="0.5" fx="0.38" fy="0.32">
          <stop offset="0" stopColor="#fcefe8" />
          <stop offset="0.4" stopColor="#f4dcdc" />
          <stop offset="0.75" stopColor="#ddd2ef" />
          <stop offset="1" stopColor="#c2c2ea" />
        </radialGradient>
        <radialGradient id={`${id}-shade`} cx="0.5" cy="0.5" r="0.5" fx="0.4" fy="0.34">
          <stop offset="0" stopColor="#e8e0f4" />
          <stop offset="0.5" stopColor="#cfccef" />
          <stop offset="1" stopColor="#aab0e0" />
        </radialGradient>
        <linearGradient id={`${id}-wisp`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3d3c4" />
          <stop offset="0.5" stopColor="#c9c4ec" />
          <stop offset="1" stopColor="#aeb2e0" />
        </linearGradient>
        <filter
          id={`${id}-paint`}
          x="-6%"
          y="-10%"
          width="112%"
          height="120%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves={3} seed={shape.seed} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale={11} xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feGaussianBlur in="shape" stdDeviation={0.9} result="soft" />
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves={2} seed={shape.seed + 3} result="mottle" />
          <feColorMatrix
            in="mottle"
            type="matrix"
            values="0 0 0 0 1  0 0 0 0 0.97  0 0 0 0 0.98  0 0 0 1.2 -0.52"
            result="wash"
          />
          <feComposite in="wash" in2="soft" operator="in" result="washIn" />
          <feMorphology in="soft" operator="erode" radius={1.5} result="core" />
          <feComposite in="soft" in2="core" operator="out" result="rim" />
          <feColorMatrix
            in="rim"
            type="matrix"
            values="0.88 0 0 0 0  0 0.86 0 0 0  0 0 0.94 0 0  0 0 0 0.5 0"
            result="rimInk"
          />
          <feMerge>
            <feMergeNode in="soft" />
            <feMergeNode in="washIn" />
            <feMergeNode in="rimInk" />
          </feMerge>
        </filter>
      </defs>

      <g filter={`url(#${id}-paint)`}>
        <ellipse
          cx={shape.base[0]}
          cy={shape.base[1]}
          rx={shape.base[2]}
          ry={shape.base[3]}
          fill={fills.shade}
        />
        {shape.streaks.map((s, i) => (
          <path key={i} d={streakPath(s)} fill={`url(#${id}-wisp)`} />
        ))}
        {BILLOWS[variant].map((b, i) => (
          <circle key={i} cx={b.cx} cy={b.cy} r={b.r} fill={fills[b.tone]} />
        ))}
      </g>
    </svg>
  );
}

const progress = "var(--hero-progress, 0)";

/**
 * The hero's two clouds. They slide in from their own side, then sway forever, and
 * spread apart and down as the hero scrolls away (reads --hero-progress from an ancestor).
 */
export function Clouds() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div
        className="absolute top-[9%] -left-[7%] w-[clamp(220px,38vw,580px)] mix-blend-multiply will-change-transform motion-reduce:animate-none! sm:top-[3%] sm:-left-[5%]"
        style={{
          translate: `calc(${progress} * -90px) calc(${progress} * 50px)`,
          animation: `ax-in-left 1.8s ${EASE_EXPO} 150ms both`,
        }}
      >
        <div
          className="motion-reduce:animate-none!"
          style={
            {
              "--drift-x": "70px",
              "--drift-y": "-10px",
              animation: "ax-drift 16s ease-in-out infinite",
            } as CSSProperties
          }
        >
          <Image
            src="/art/cloud-billow.webp"
            alt=""
            width={1280}
            height={600}
            loading="eager"
            sizes="(max-width: 640px) 220px, 38vw"
            className="block h-auto w-full"
          />
        </div>
      </div>

      <div
        className="absolute top-[13%] -right-[9%] w-[clamp(200px,33vw,520px)] mix-blend-multiply will-change-transform motion-reduce:animate-none! sm:top-[7%] sm:-right-[6%]"
        style={{
          translate: `calc(${progress} * 90px) calc(${progress} * 70px)`,
          animation: `ax-in-right 1.8s ${EASE_EXPO} 300ms both`,
        }}
      >
        <div
          className="motion-reduce:animate-none!"
          style={
            {
              "--drift-x": "-70px",
              "--drift-y": "8px",
              animation: "ax-drift 19s ease-in-out -8s infinite",
            } as CSSProperties
          }
        >
          <Image
            src="/art/cloud-drift.webp"
            alt=""
            width={1200}
            height={560}
            loading="eager"
            sizes="(max-width: 640px) 200px, 33vw"
            className="block h-auto w-full"
          />
        </div>
      </div>
    </div>
  );
}
