"use client";

import Image from "next/image";
import { useId, type CSSProperties } from "react";
import { OutlineTiles } from "@/components/art/OutlineTiles";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { openSource, stats } from "@/content/site";
import { useInView, useScrollProgress } from "@/lib/motion";
import { CountUp } from "./CountUp";

type Vars = CSSProperties & Record<`--${string}`, string>;

/* ------------------------------------------------------------------ */
/* Content, derived from site.ts                                       */
/* ------------------------------------------------------------------ */

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const tickets = [
  ...stats.map((s) => {
    // "Top 20 finalist, VibeCon 2026" reads as the number "Top 20" over "Finalist, VibeCon 2026".
    const top = s.label.match(/^top\s+\d+\s*/i);
    return {
      value: s.value,
      prefix: top ? "Top " : "",
      rank: Boolean(top),
      suffix: s.suffix,
      label: capitalise(top ? s.label.slice(top[0].length) : s.label),
    };
  }),
  {
    value: openSource.find((o) => o.project === "OpenClaw")?.prs.length ?? 0,
    prefix: "",
    suffix: "",
    label: "Merged PRs in OpenClaw",
    rank: false,
  },
];

/** The strip under the tickets: the upstream projects behind the numbers. */
const UPSTREAM = ["OpenClaw", "Lance (Rust)", "Docling", "Keploy (Go)"].flatMap((name) => {
  const o = openSource.find((p) => p.project === name);
  if (!o) return [];
  const [, label, lang] = name.match(/^(.*?)(?:\s*\((.+)\))?$/) ?? [];
  const prs = `${o.prs.length} merged PR${o.prs.length > 1 ? "s" : ""}`;
  return [{ name: label ?? name, note: lang ? `${prs} · ${lang}` : prs, href: `https://github.com/${o.repo}` }];
});

/* ------------------------------------------------------------------ */
/* Painted pine (original art, generated deterministically)            */
/* ------------------------------------------------------------------ */

type Pt = readonly [number, number];

/** Small integer PRNG (mulberry32): identical output on server and client. */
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
const toPath = (pts: Pt[]) => `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join("L")}Z`;

/** One tier of branches: a flared cone with scalloped flanks and rounded needle clumps hanging below. */
function tier(cx: number, apexY: number, baseY: number, half: number, rand: () => number) {
  const h = baseY - apexY;
  const flank = 3;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let s = 1; s <= flank; s++) {
    const f = s / (flank + 0.7);
    left.push([cx - half * f + 3, apexY + h * f * 0.9 + 2]);
    right.push([cx + half * f - 3, apexY + h * f * 0.9 + 2 + (rand() - 0.5) * 3]);
  }

  let d = `M${r1(cx)} ${r1(apexY)}`;
  let px = cx;
  let py = apexY;
  const q = (qx: number, qy: number, [x, y]: Pt) => {
    d += `Q${r1(qx)} ${r1(qy)} ${r1(x)} ${r1(y)}`;
    px = x;
    py = y;
  };

  // Left flank: scallops bulging outward on the way down.
  for (const pt of left) q((px + pt[0]) / 2 - 7 - rand() * 7, (py + pt[1]) / 2 + 3 + rand() * 4, pt);
  // Drooping left tip.
  q(px - half * 0.14, py + h * 0.1, [cx - half - 4 - rand() * 6, baseY + 6 + rand() * 10]);
  // Underside: rounded clumps of needles.
  const clumps = Math.max(4, Math.round(half / 16));
  const w = (2 * half) / clumps;
  for (let s = 1; s <= clumps; s++) {
    const last = s === clumps;
    const x = last ? cx + half + 4 + rand() * 6 : cx - half + w * s;
    const y = last ? baseY + 6 + rand() * 10 : baseY - 3 - rand() * 7;
    q((px + x) / 2 + (rand() - 0.5) * 5, baseY + 9 + rand() * 13, [x, y]);
  }
  // Right flank back up to the apex.
  const top = right[flank - 1];
  q(top[0] + half * 0.14, top[1] + h * 0.1, top);
  for (let s = flank - 2; s >= 0; s--) {
    const pt = right[s];
    q((px + pt[0]) / 2 + 7 + rand() * 7, (py + pt[1]) / 2 + 3 + rand() * 4, pt);
  }
  q((px + cx) / 2 + 6 + rand() * 4, (py + apexY) / 2 + 2, [cx, apexY]);
  return `${d}Z`;
}

type PineSpec = {
  cx: number;
  top: number;
  height: number;
  width: number;
  tiers: number;
  seed: number;
  colors: { trunk: string; shade: string; body: string; light: string; glint: string };
  opacity?: number;
};

function buildPine(p: PineSpec) {
  const rand = seeded(p.seed);
  const step = (p.height * 0.8) / p.tiers;
  const layers: { shade: string; body: string; light: string; glint: string }[] = [];
  let lastBase = p.top;
  for (let k = 0; k < p.tiers; k++) {
    const apexY = p.top + k * step;
    const baseY = apexY + step * 1.6 + k * 1.5;
    const f = (k + 1) / p.tiers;
    const half = (p.width / 2) * (0.2 + 0.8 * f * (1.18 - 0.18 * f)) * (0.9 + rand() * 0.2);
    const cx = p.cx + (rand() - 0.5) * half * 0.08;
    lastBase = baseY;

    const shade = tier(cx, apexY, baseY, half, rand);
    // The lit mass sits up and to the left: light comes from the upper left.
    const body = tier(cx - half * 0.12, apexY + 5, baseY - 10, half * 0.76, rand);

    // Brush flicks of needles, mostly on the lit side.
    let light = "";
    let glint = "";
    const strokes = 4 + Math.round(half / 18);
    for (let s = 0; s < strokes; s++) {
      const fy = 0.3 + rand() * 0.55;
      const y = apexY + (baseY - 12 - apexY) * fy;
      const reach = half * fy * 0.8;
      const side = rand() < 0.75 ? -1 : 1;
      const x = cx + side * reach * (0.1 + rand() * 0.85);
      const dx = side * (8 + rand() * 8);
      const dy = 6 + rand() * 6;
      const seg = `M${r1(x)} ${r1(y)}q${r1(dx * 0.55)} ${r1(dy * 0.25)} ${r1(dx)} ${r1(dy)}`;
      if (side < 0 && rand() < 0.35) glint += seg;
      else light += seg;
    }
    layers.push({ shade, body, light, glint });
  }
  const trunkTop = lastBase - 70;
  const trunk = toPath([
    [p.cx - 6, trunkTop],
    [p.cx - 13, 720],
    [p.cx + 13, 720],
    [p.cx + 6, trunkTop],
  ]);
  // Paint bottom tiers first so each tier's hanging edge overlaps the one below it.
  return { trunk, layers: layers.reverse(), colors: p.colors, opacity: p.opacity ?? 1 };
}

const FAR = { trunk: "#5b5546", shade: "#3a5443", body: "#56744d", light: "#97b073", glint: "#c9d8a0" };
const NEAR = { trunk: "#4a3b27", shade: "#1c300f", body: "#3a5916", light: "#86a431", glint: "#cdd978" };

const PINES = [
  buildPine({ cx: 116, top: 250, height: 450, width: 190, tiers: 7, seed: 31, colors: FAR, opacity: 0.72 }),
  buildPine({ cx: 432, top: 190, height: 510, width: 220, tiers: 7, seed: 57, colors: FAR, opacity: 0.8 }),
  buildPine({ cx: 270, top: 22, height: 650, width: 336, tiers: 9, seed: 7, colors: NEAR }),
];

/** The painted pines as live SVG. The page shows the pre-rendered public/art/proof-pines.webp
 *  (see scripts/render-art.mjs); this stays so the art can be edited and re-rendered. */
export function PineArt() {
  const uid = useId().replace(/[^\w-]/g, "");
  const paint = `${uid}-paint`;
  return (
    <svg
      viewBox="0 0 540 720"
      focusable="false"
    >
      <defs>
        <filter id={paint} x="-12%" y="-6%" width="124%" height="112%" colorInterpolationFilters="sRGB">
          {/* Wobble every edge like a loaded brush, then let the pigment pool unevenly. */}
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={11} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale={11} xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves={3} seed={4} result="blot" />
          <feColorMatrix
            in="blot"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.25 0 0 0 0.36"
            result="pigment"
          />
          <feComposite in="shape" in2="pigment" operator="in" />
        </filter>
      </defs>
      {PINES.map((pine, i) => (
        <g key={i} filter={`url(#${paint})`} opacity={pine.opacity}>
          <path d={pine.trunk} fill={pine.colors.trunk} />
          {pine.layers.map((l, k) => (
            <g key={k}>
              <path d={l.shade} fill={pine.colors.shade} />
              <path d={l.body} fill={pine.colors.body} fillOpacity={0.92} />
              <path d={l.light} stroke={pine.colors.light} strokeWidth={3.8} strokeLinecap="round" fill="none" />
              <path d={l.glint} stroke={pine.colors.glint} strokeWidth={2.4} strokeLinecap="round" fill="none" />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}

export function PineTree() {
  return (
    // The window spans the stage down to the section's bottom edge and fades out, so the tree never shows a hard cut.
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 -bottom-44 -z-10 hidden overflow-hidden sm:block"
      style={{
        maskImage: "linear-gradient(to bottom, #000 66%, transparent 99%)",
        WebkitMaskImage: "linear-gradient(to bottom, #000 66%, transparent 99%)",
      }}
    >
      <Image
        src="/art/proof-pines.webp"
        alt=""
        width={1080}
        height={1440}
        sizes="min(72vw, 540px)"
        className="anim-child absolute left-1/2 top-[64px] aspect-[3/4] w-[min(72vw,540px)]"
        style={
          {
            translate: "-50% calc((0.5 - var(--tree-progress, 0.5)) * 220px)",
            willChange: "translate, transform",
            maskImage: "linear-gradient(to bottom, #000 78%, transparent 98%)",
            WebkitMaskImage: "linear-gradient(to bottom, #000 78%, transparent 98%)",
            "--anim": "ax-settle",
            "--dur": "1.6s",
            "--d": "250ms",
          } as Vars
        }
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section                                                             */
/* ------------------------------------------------------------------ */

export function Proof() {
  const [headRef, headState] = useInView<HTMLDivElement>();
  const [stageRef, stageState] = useInView<HTMLDivElement>();
  useScrollProgress(stageRef, "--tree-progress", "enter");
  const run = stageState !== "armed";

  return (
    <section id="proof" className="relative isolate overflow-hidden bg-white px-5 pb-24 pt-24 sm:px-8 sm:pb-44 sm:pt-32">
      <OutlineTiles
        anchor="top-left"
        offsetX="clamp(-12px, -0.5vw, 0px)"
        offsetY="24px"
        cells={[
          [0, 0],
          [2, 0],
          [1, 1],
          [0, 2],
        ]}
        className="hidden lg:block"
      />
      <OutlineTiles
        anchor="top-right"
        offsetX="clamp(-12px, -0.5vw, 0px)"
        offsetY="40px"
        seed={3}
        cells={[
          [1, 0],
          [0, 1],
          [2, 1],
          [2, 2],
        ]}
        className="hidden lg:block"
      />

      <div ref={headRef} className="relative mx-auto max-w-3xl text-center">
        <p data-reveal={headState} className="eyebrow">
          Proof of work
        </p>
        <SplitReveal as="h2" className="display-2 mx-auto mt-5 text-ink">
          Shipping code, upstream and in production.
        </SplitReveal>
      </div>

      <div ref={stageRef} data-anim={stageState} className="relative isolate mx-auto mt-14 max-w-[1100px] sm:mt-20">
        <PineTree />

        <dl className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {tickets.map((t, i) => (
            <div
              key={t.label}
              className="ticket anim-child flex min-h-[172px] flex-col justify-between rounded-[28px] bg-meadow px-5 py-6 sm:min-h-[228px] sm:rounded-[34px] sm:px-9 sm:py-8"
              style={{ "--d": `${i * 110}ms` } as Vars}
            >
              <dt className="max-w-[20ch] text-[13px] font-medium leading-snug text-ink/85 sm:text-[15px]">
                {t.label}
              </dt>
              <dd className="font-display text-[clamp(2rem,4.3vw,3.65rem)] font-semibold leading-none tracking-[-0.035em] text-ink">
                {t.rank ? (
                  <span>
                    {t.prefix}
                    {t.value}
                    {t.suffix}
                  </span>
                ) : (
                  <CountUp value={t.value} prefix={t.prefix} suffix={t.suffix} run={run} />
                )}
              </dd>
            </div>
          ))}
        </dl>

        <div
          className="anim-child mt-3 overflow-hidden rounded-[28px] border border-white/90 bg-white/80 shadow-[0_40px_80px_-50px_rgb(20_23_15/0.4)] backdrop-blur-md sm:mt-5 sm:rounded-[34px]"
          style={{ "--d": `${tickets.length * 110}ms` } as Vars}
        >
          <ul aria-label="Upstream projects I contribute to" className="grid grid-cols-2 lg:grid-cols-4">
            {UPSTREAM.map((p, i) => (
              <li
                key={p.name}
                className={`border-black/[0.07] ${i % 2 === 0 ? "border-r" : ""} ${i < 2 ? "border-b lg:border-b-0" : ""} ${i === 1 ? "lg:border-r" : ""}`}
              >
                <a
                  href={p.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-h-[116px] flex-col items-center justify-center gap-1.5 px-4 py-6 text-center transition-colors duration-300 hover:bg-white/60 sm:min-h-[140px]"
                >
                  <span className="font-display text-[clamp(1.4rem,2.4vw,1.95rem)] font-semibold leading-none tracking-[-0.035em] text-ink">
                    {p.name}
                  </span>
                  <span className="text-[12.5px] font-medium text-ink/65">{p.note}</span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
