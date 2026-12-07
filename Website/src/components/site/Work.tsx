"use client";

import Image from "next/image";
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import { OutlineTiles } from "@/components/art/OutlineTiles";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { work } from "@/content/site";
import { prefersReducedMotion, useInView } from "@/lib/motion";

type Vars = CSSProperties & Record<`--${string}`, string>;
type Project = (typeof work)[number];
type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
type MockKind = "attention" | "inventory" | "compliance" | "audio";

/** Animation delay relative to the card's own reveal delay (`--card-d` is set on the article). */
const at = (ms: number) => `calc(var(--card-d, 0ms) + ${Math.round(ms)}ms)`;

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

/* ------------------------------------------------------------------ */
/* Painted sky panels                                                  */
/* ------------------------------------------------------------------ */

export type Theme = { sky: string; far: string; near: string; tiles: Corner };

export const THEMES: Theme[] = [
  {
    sky: "linear-gradient(160deg, var(--color-sky-peach) 0%, var(--color-sky-rose) 52%, var(--color-sky-lilac) 100%)",
    far: "#ecd2e2",
    near: "#cbcdf1",
    tiles: "top-right",
  },
  {
    sky: "linear-gradient(160deg, var(--color-sky-lime) 0%, #f4f6e8 48%, var(--color-sky-ice) 100%)",
    far: "#dfe8bf",
    near: "#c4d9e8",
    tiles: "top-left",
  },
  {
    sky: "linear-gradient(160deg, var(--color-sky-lilac) 0%, #e7e0f3 50%, var(--color-sky-peach) 100%)",
    far: "#dcd2f1",
    near: "#f1cbb6",
    tiles: "top-left",
  },
  {
    sky: "linear-gradient(160deg, var(--color-sky-ice) 0%, var(--color-sky-lilac) 55%, var(--color-sky-rose) 100%)",
    far: "#c9d9ec",
    near: "#e8c9df",
    tiles: "top-right",
  },
];

const TILE_CELLS: Record<Corner, ReadonlyArray<readonly [number, number]>> = {
  "top-right": [
    [0, 0],
    [1, 0],
    [1, 1],
  ],
  "top-left": [
    [0, 0],
    [1, 0],
    [0, 1],
  ],
  "bottom-right": [
    [1, 0],
    [0, 1],
    [1, 1],
  ],
  "bottom-left": [
    [0, 0],
    [0, 1],
    [1, 1],
  ],
};

/** Rolling hill silhouette across the 600-wide panel, smooth with flat tangents at each node. */
function hill(baseY: number, amp: number, rand: () => number) {
  const n = 5;
  const ys = Array.from({ length: n }, () => r1(baseY + (rand() - 0.5) * amp));
  const span = 640 / (n - 1);
  let d = `M-20 ${ys[0]}`;
  for (let i = 1; i < n; i++) {
    const x0 = -20 + (i - 1) * span;
    const x1 = -20 + i * span;
    d += `C${r1(x0 + span * 0.42)} ${ys[i - 1]} ${r1(x1 - span * 0.42)} ${ys[i]} ${r1(x1)} ${ys[i]}`;
  }
  return `${d}V340H-20Z`;
}

const SKY_ART = THEMES.map((_, i) => {
  const rand = seeded(101 + i * 17);
  const clouds = Array.from({ length: 3 }, (_, k) => ({
    cx: r1(70 + k * 200 + rand() * 90),
    cy: r1(40 + rand() * 90),
    rx: r1(70 + rand() * 70),
    ry: r1(13 + rand() * 12),
    o: r1(0.55 + rand() * 0.3),
  }));
  return { clouds, far: hill(238, 74, rand), near: hill(284, 46, rand) };
});

export function PaintedSky({ index, theme }: { index: number; theme: Theme }) {
  const uid = useId().replace(/[^\w-]/g, "");
  const art = SKY_ART[index % SKY_ART.length];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 600 320"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-0 -z-10 size-full"
    >
      <defs>
        <filter id={`${uid}-cloud`} x="-30%" y="-80%" width="160%" height="260%">
          <feTurbulence type="fractalNoise" baseFrequency="0.011 0.028" numOctaves={3} seed={index + 2} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={46} xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation={7} />
        </filter>
        <filter id={`${uid}-edge`} x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.018 0.07" numOctaves={2} seed={index + 5} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={12} xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation={0.8} />
        </filter>
        <filter id={`${uid}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves={2} stitchTiles="stitch" seed={index + 9} />
          <feColorMatrix type="matrix" values="0 0 0 0 0.24  0 0 0 0 0.22  0 0 0 0 0.3  0 0 0 1.4 -0.55" />
        </filter>
      </defs>
      <g filter={`url(#${uid}-cloud)`} fill="#fff">
        {art.clouds.map((c, i) => (
          <ellipse key={i} cx={c.cx} cy={c.cy} rx={c.rx} ry={c.ry} opacity={c.o} />
        ))}
      </g>
      <g filter={`url(#${uid}-edge)`}>
        <path d={art.far} fill={theme.far} opacity={0.75} />
        <path d={art.near} fill={theme.near} opacity={0.8} />
      </g>
      <rect width="600" height="320" filter={`url(#${uid}-grain)`} opacity={0.18} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Mock UI pieces                                                      */
/* ------------------------------------------------------------------ */

function Icon({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}

function MockHead({ icon, title, aside }: { icon: ReactNode; title: string; aside: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-meadow text-moss-deep">{icon}</span>
        <span className="truncate text-[13.5px] font-semibold text-ink">{title}</span>
      </div>
      {aside}
    </div>
  );
}

function Pill({ children, className = "bg-sage text-ink/80" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium leading-none ${className}`}>
      {children}
    </span>
  );
}

function Live({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-[11.5px] font-medium text-moss">
      <span
        className="size-1.5 rounded-full bg-moss"
        style={{ animation: "ax-ping-soft 1.8s cubic-bezier(0, 0, 0.2, 1) infinite" }}
      />
      {children}
    </span>
  );
}

/* --- 1. Attention study: causal attention map + KV cache bars --------- */

// Lower-triangular attention weights (percent of moss): strong diagonal and a first-token "sink".
const HEAT = (() => {
  const rand = seeded(42);
  const out: number[] = [];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      if (c > r) out.push(0);
      else if (c === r) out.push(88);
      else if (c === 0) out.push(62);
      else out.push(16 + Math.floor(rand() * 34));
    }
  }
  return out;
})();

function AttentionMock() {
  return (
    <>
      <MockHead
        icon={
          <Icon>
            <path d="M8 2.5 13.5 5.5 8 8.5 2.5 5.5Z" />
            <path d="M2.5 8.5 8 11.5l5.5-3" />
            <path d="M2.5 11 8 14l5.5-3" />
          </Icon>
        }
        title="Attention study"
        aside={<Pill>6 layers</Pill>}
      />
      <div className="mt-3 flex gap-2.5">
        <div className="rounded-2xl bg-mist p-2.5">
          <p className="mb-1.5 text-[10.5px] font-medium text-muted">Causal attention</p>
          <div className="grid grid-cols-6 gap-[3px]">
            {HEAT.map((v, i) => {
              const r = Math.floor(i / 6);
              const c = i % 6;
              return v === 0 ? (
                <span key={i} className="size-[11px] rounded-[3px] bg-ink/[0.05]" />
              ) : (
                <span
                  key={i}
                  className="anim-child size-[11px] rounded-[3px]"
                  style={
                    {
                      background: `color-mix(in oklab, var(--color-moss) ${v}%, white)`,
                      "--anim": "ax-pop",
                      "--dur": "0.6s",
                      "--d": at(260 + (r + c) * 45),
                    } as Vars
                  }
                />
              );
            })}
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col rounded-2xl bg-mist p-2.5">
          <p className="text-[10.5px] font-medium text-muted">KV cache</p>
          <div className="mt-1 flex flex-1 items-end justify-around gap-2 border-b border-ink/10 pb-px">
            {[
              { name: "MHA", label: "1x", h: 48, color: "var(--color-moss)" },
              { name: "GQA", label: "1/3", h: 16, color: "var(--color-meadow)" },
            ].map((b, i) => (
              <div key={b.name} className="flex w-8 flex-col items-center gap-1">
                <span className="font-mono text-[10px] text-ink/70">{b.label}</span>
                <span
                  className="anim-child block w-full origin-bottom rounded-t-[5px]"
                  style={
                    {
                      height: b.h,
                      background: b.color,
                      "--anim": "ax-grow-y",
                      "--d": at(380 + i * 120),
                    } as Vars
                  }
                />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-around font-mono text-[10px] text-muted">
            <span className="w-8 text-center">MHA</span>
            <span className="w-8 text-center">GQA</span>
          </div>
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {[
          { k: "GQA loss", v: "+0.0076 nats" },
          { k: "Compact GQA kernel, T4", v: "2.69x vs repeated KV" },
        ].map((s, i) => (
          <div
            key={s.k}
            className="anim-child rounded-xl border border-line bg-white px-2.5 py-2"
            style={{ "--d": at(620 + i * 110) } as Vars}
          >
            <p className="text-[10px] text-muted">{s.k}</p>
            <p className="mt-0.5 font-display text-[14.5px] font-semibold leading-tight tracking-[-0.02em] text-ink">
              {s.v}
            </p>
          </div>
        ))}
      </div>
    </>
  );
}

/* --- 2. Inventory: reorder-point table -------------------------------- */

const STOCK = [
  { sku: "A-104", stock: 42, rop: 60, action: "Reorder", tone: "bg-meadow/70 text-ink" },
  { sku: "B-221", stock: 130, rop: 80, action: "Healthy", tone: "bg-sage text-ink/75" },
  { sku: "C-318", stock: 18, rop: 35, action: "Approve?", tone: "bg-apricot/30 text-ink" },
];
const STOCK_COLS = "grid grid-cols-[1fr_2.4rem_2.4rem_4.6rem] items-center gap-x-2";

function InventoryMock() {
  return (
    <>
      <MockHead
        icon={
          <Icon>
            <path d="M2.5 5 8 2.5 13.5 5v6L8 13.5 2.5 11Z" />
            <path d="M2.5 5 8 7.5 13.5 5M8 7.5v6" />
          </Icon>
        }
        title="Restock agent"
        aside={<Live>Running</Live>}
      />
      <div className="mt-3 rounded-2xl bg-mist p-1.5">
        <div
          className={`${STOCK_COLS} px-2 pb-1 pt-1 text-[9.5px] font-medium uppercase tracking-[0.08em] text-muted`}
        >
          <span>SKU</span>
          <span className="text-right">Stock</span>
          <span className="text-right">ROP</span>
          <span className="text-right">Action</span>
        </div>
        {STOCK.map((row, i) => (
          <div
            key={row.sku}
            className={`anim-child ${STOCK_COLS} mt-1 rounded-xl bg-white px-2 py-1.5 text-[11.5px]`}
            style={{ "--d": at(320 + i * 120) } as Vars}
          >
            <span className="font-mono text-ink">{row.sku}</span>
            <span className="text-right font-mono tabular-nums text-ink">{row.stock}</span>
            <span className="text-right font-mono tabular-nums text-muted">{row.rop}</span>
            <span
              className={`justify-self-end rounded-full px-2 py-0.5 text-[10.5px] font-medium ${row.tone}`}
            >
              {row.action}
            </span>
          </div>
        ))}
      </div>
      <div
        className="anim-child mt-2.5 flex items-center gap-2 rounded-xl border border-line bg-white px-2.5 py-2 text-[11px] leading-snug text-ink/80"
        style={{ "--d": at(760) } as Vars}
      >
        <Icon className="shrink-0 text-periwinkle">
          <path d="M14 2 7 9" />
          <path d="M14 2 9.5 14 7 9 2 6.5Z" />
        </Icon>
        Low-confidence order sent to Telegram for approval
      </div>
    </>
  );
}

/* --- 3. Compliance-GPT: cited answer, typed out ------------------------ */

const QUESTION = "What does the policy say about keeping customer records?";
const ANSWER = "Records are kept for the retention period the policy sets, then securely deleted. [1]";

function useTypewriter(text: string, run: boolean, delay: number, speed = 26) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!run) return;
    const reduced = prefersReducedMotion();
    let interval = 0;
    let typed = 0;
    const timeout = window.setTimeout(
      () => {
        if (reduced) {
          setCount(text.length);
          return;
        }
        interval = window.setInterval(() => {
          typed += 1;
          setCount(typed);
          if (typed >= text.length) window.clearInterval(interval);
        }, speed);
      },
      reduced ? 0 : delay,
    );
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, [text, run, delay, speed]);
  return count;
}

function Caret() {
  return (
    <span
      className="ml-px inline-block h-[1.05em] w-[1.5px] bg-moss align-[-0.18em]"
      style={{ animation: "ax-caret 1s steps(1) infinite" }}
    />
  );
}

function ComplianceMock({ run, delay }: { run: boolean; delay: number }) {
  const count = useTypewriter(ANSWER, run, delay + 450);
  const done = count >= ANSWER.length;
  return (
    <>
      <MockHead
        icon={
          <Icon>
            <path d="M4 2h5.5l3 3v9H4Z" />
            <path d="M9.5 2v3h3M6.2 8.5h4M6.2 11h2.6" />
          </Icon>
        }
        title="Regulation Q&A"
        aside={<Pill>Hybrid search</Pill>}
      />
      <div className="mt-3 flex justify-end">
        <p className="max-w-[86%] rounded-2xl rounded-br-md bg-sage px-3 py-2 text-[11.5px] leading-snug text-ink/90">
          {QUESTION}
        </p>
      </div>
      <div className="mt-2 rounded-2xl rounded-bl-md border border-line bg-white px-3 py-2.5">
        <p className="grid text-[11.5px] leading-[1.55] text-ink/90">
          <span className="invisible col-start-1 row-start-1">
            {ANSWER}
            <Caret />
          </span>
          <span className="col-start-1 row-start-1">
            {ANSWER.slice(0, count)}
            <Caret />
          </span>
        </p>
        <div
          data-done={done}
          className="mt-2 flex flex-wrap gap-1.5 opacity-0 transition-[opacity,translate] duration-500 ease-out translate-y-1 data-[done=true]:translate-y-0 data-[done=true]:opacity-100"
        >
          <span className="inline-flex items-center gap-1 rounded-full bg-mist px-2 py-0.5 text-[10.5px] text-ink/80">
            <Icon className="text-moss">
              <path d="m3.5 8.5 3 3 6-7" />
            </Icon>
            [1] Retrieved passage
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-meadow/45 px-2 py-0.5 text-[10.5px] text-ink/85">
            Citation checked
          </span>
        </div>
      </div>
    </>
  );
}

/* --- 4. AudioRAG: waveform by speaker + search hit -------------------- */

const SPEAKERS = [
  { name: "Speaker A", color: "var(--color-periwinkle)" },
  { name: "Speaker B", color: "var(--color-apricot)" },
  { name: "Speaker C", color: "var(--color-moss)" },
];
const WAVE_BARS = 44;
const SEGMENT = [0, 15, 30, WAVE_BARS]; // bar index where each speaker starts
const WAVE = (() => {
  const rand = seeded(9);
  return Array.from({ length: WAVE_BARS }, (_, i) => {
    const edge = SEGMENT.includes(i) || SEGMENT.includes(i + 1);
    return edge ? 14 + Math.floor(rand() * 10) : 26 + Math.floor(rand() * 72);
  });
})();
const speakerAt = (i: number) => (i < SEGMENT[1] ? 0 : i < SEGMENT[2] ? 1 : 2);

function AudioMock() {
  return (
    <>
      <MockHead
        icon={
          <Icon>
            <path d="M2 8h1.2M5 5.2v5.6M8 3v10M11 5.5v5M13.8 8h-.8" />
          </Icon>
        }
        title="Team call"
        aside={<Pill>3 speakers</Pill>}
      />
      <div className="mt-3 rounded-2xl bg-mist px-2.5 py-3">
        <div className="relative flex h-[52px] items-center gap-[2px]">
          <span
            className="absolute -inset-y-1.5 rounded-lg bg-apricot/15 ring-1 ring-apricot/40"
            style={{
              left: `calc(${(SEGMENT[1] / WAVE_BARS) * 100}% - 3px)`,
              width: `calc(${((SEGMENT[2] - SEGMENT[1]) / WAVE_BARS) * 100}% + 2px)`,
            }}
          />
          {WAVE.map((h, i) => (
            <span
              key={i}
              className="anim-child relative block flex-1 origin-center rounded-full"
              style={
                {
                  height: `${h}%`,
                  background: SPEAKERS[speakerAt(i)].color,
                  "--anim": "ax-grow-y",
                  "--dur": "0.7s",
                  "--d": at(260 + i * 14),
                } as Vars
              }
            />
          ))}
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {SPEAKERS.map((s) => (
          <span
            key={s.name}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2 py-0.5 text-[10.5px] text-ink/80"
          >
            <span className="size-1.5 rounded-full" style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
      <div
        className="anim-child mt-2.5 flex items-center gap-2 rounded-xl border border-line bg-white px-2.5 py-2 text-[11.5px] text-ink/85"
        style={{ "--d": at(920) } as Vars}
      >
        <Icon className="shrink-0 text-muted">
          <circle cx="7" cy="7" r="4.2" />
          <path d="m10.2 10.2 3.3 3.3" />
        </Icon>
        <span className="min-w-0 flex-1 truncate">When was the launch agreed?</span>
        <span className="shrink-0 rounded-full bg-apricot/30 px-2 py-0.5 font-mono text-[10px] text-ink">B 12:40</span>
      </div>
    </>
  );
}

function mockKind(p: Project, i: number): MockKind {
  const s = `${p.title} ${p.kind} ${p.tags.join(" ")}`.toLowerCase();
  if (/attention|language model/.test(s)) return "attention";
  if (/inventory|restock/.test(s)) return "inventory";
  if (/compliance|regulat/.test(s)) return "compliance";
  if (/audio|speech|speaker/.test(s)) return "audio";
  return (["attention", "inventory", "compliance", "audio"] as const)[i % 4];
}

function ProjectMock({ kind, run, delay }: { kind: MockKind; run: boolean; delay: number }) {
  switch (kind) {
    case "attention":
      return <AttentionMock />;
    case "inventory":
      return <InventoryMock />;
    case "compliance":
      return <ComplianceMock run={run} delay={delay} />;
    case "audio":
      return <AudioMock />;
  }
}

/* ------------------------------------------------------------------ */
/* Card + section                                                      */
/* ------------------------------------------------------------------ */

function WorkCard({ project, index }: { project: Project; index: number }) {
  const [ref, state] = useInView<HTMLElement>();
  const theme = THEMES[index % THEMES.length];
  const delay = index * 120;

  return (
    <article
      ref={ref}
      data-reveal={state}
      data-anim={state}
      style={{ "--d": `${delay}ms`, "--card-d": `${delay}ms` } as Vars}
      className="flex h-full flex-col rounded-[30px] border border-line bg-white p-3 shadow-[0_24px_60px_-40px_rgb(20_23_15/0.35)] sm:rounded-[34px]"
    >
      <div
        className="relative isolate flex min-h-[260px] items-center justify-center overflow-hidden rounded-[22px] px-5 pb-10 pt-7 sm:min-h-[340px] sm:rounded-[26px] sm:px-8"
        style={{ background: theme.sky }}
      >
        <Image
          src={`/art/work-sky-${index % THEMES.length}.webp`}
          alt=""
          fill
          sizes="(min-width: 1024px) 560px, 100vw"
          className="pointer-events-none -z-10 object-cover object-bottom"
        />
        <OutlineTiles
          variant="glass"
          anchor={theme.tiles}
          offsetX="16px"
          offsetY="16px"
          tile="clamp(34px, 3.4vw, 46px)"
          gap="5px"
          seed={index * 2}
          cells={TILE_CELLS[theme.tiles]}
        />
        <div
          aria-hidden="true"
          className="relative w-full max-w-[332px]"
          style={{ animation: `ax-float 7s ease-in-out ${index % 2 ? "-3.5s" : "0s"} infinite` }}
        >
          <div className="rounded-[22px] border border-white/80 bg-white/90 p-4 text-left shadow-[0_22px_44px_-26px_rgb(46_52_98/0.45)]">
            <ProjectMock kind={mockKind(project, index)} run={state !== "armed"} delay={delay} />
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col px-3 pb-4 pt-6 sm:px-5 sm:pb-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[12.5px]">
          <span className="rounded-full bg-sage px-2.5 py-1 text-ink/85">{project.kind}</span>
          <span className="text-muted">{project.year}</span>
        </div>
        <h3 className="mt-4 font-display text-[22px] leading-[1.25] tracking-[-0.025em] text-ink sm:text-[25px]">
          {project.title}
        </h3>
        <p className="mt-2.5 text-[15px] leading-6 text-muted sm:text-base">{project.body}</p>
        <ul aria-label="Tech stack" className="mt-5 flex flex-wrap gap-2">
          {project.tags.map((t) => (
            <li key={t} className="rounded-full border border-line bg-white px-3 py-1 text-[13px] text-ink/75">
              {t}
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-6">
          <a
            href={project.href}
            target="_blank"
            rel="noopener noreferrer"
            className="group/link inline-flex items-center gap-2.5 text-[15px] font-semibold text-moss transition-colors duration-200 hover:text-moss-deep"
          >
            <span className="link-draw pb-0.5 group-hover/link:[background-size:100%_1px] group-focus-visible/link:[background-size:100%_1px]">
              View project
            </span>
            <span className="sr-only">: {project.title} (opens in a new tab)</span>
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-full bg-sage transition-transform duration-300 ease-out group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5"
            >
              <Icon>
                <path d="M5 11 11 5M6 5h5v5" />
              </Icon>
            </span>
          </a>
        </div>
      </div>
    </article>
  );
}

export function Work() {
  const [headRef, headState] = useInView<HTMLDivElement>();

  return (
    <section id="work" className="relative bg-white px-5 py-24 sm:px-8 sm:py-32">
      <div ref={headRef} className="mx-auto max-w-3xl text-center">
        <p data-reveal={headState} className="eyebrow">
          Projects
        </p>
        <SplitReveal as="h2" className="display-2 mt-5 text-ink">
          From attention heads to working agents.
        </SplitReveal>
        <p data-reveal={headState} className="lead mx-auto mt-5 text-balance" style={{ "--d": "160ms" } as Vars}>
          A small language model trained from scratch, an inventory agent, and two RAG systems over regulatory
          documents and multi-speaker recordings.
        </p>
      </div>

      <ul className="mx-auto mt-14 grid max-w-[1180px] grid-cols-1 gap-5 sm:mt-16 lg:grid-cols-2">
        {work.map((project, i) => (
          <li key={project.title}>
            <WorkCard project={project} index={i} />
          </li>
        ))}
      </ul>
    </section>
  );
}
