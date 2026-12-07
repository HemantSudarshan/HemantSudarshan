"use client";

import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { philosophy, prediction } from "@/content/site";
import { useInView } from "@/lib/motion";

type StyleVars = CSSProperties & Record<`--${string}`, string | number>;

/** Inline vars for the [data-anim] group entrance contract in globals.css. */
const enter = (delay: number, anim = "ax-rise", dur = "0.9s"): StyleVars => ({
  "--anim": anim,
  "--dur": dur,
  "--d": `${delay}ms`,
});

const SKILL_ICONS: ReactNode[] = [
  // Inference engineering: a chip on a board
  <svg key="chip" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-[22px]">
    <rect x="6.5" y="6.5" width="11" height="11" rx="2.5" />
    <rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1" />
    <path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3" />
  </svg>,
  // Harness engineering: a model held in place by its tooling
  <svg key="harness" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-[22px]">
    <circle cx="12" cy="12" r="3" />
    <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
    <path d="M7.2 7.2l2.6 2.6M16.8 7.2l-2.6 2.6M16.8 16.8l-2.6-2.6M7.2 16.8l2.6-2.6" />
  </svg>,
  // LLM post-training: tuning sliders
  <svg key="tune" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-[22px]">
    <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="12" r="2" />
    <circle cx="17" cy="17" r="2" />
  </svg>,
];

function CogIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" />
      <circle cx="12" cy="12" r="6.6" />
      <path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.85 1.85M16.65 16.65l1.85 1.85M5.5 18.5l1.85-1.85M16.65 7.35l1.85-1.85" />
    </svg>
  );
}

function ServerIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className={className} aria-hidden="true">
      <rect x="4" y="4.5" width="16" height="6.5" rx="2" />
      <rect x="4" y="13" width="16" height="6.5" rx="2" />
      <path d="M7.5 7.75h.01M7.5 16.25h.01M11 7.75h5M11 16.25h5" />
    </svg>
  );
}

function CheckChip() {
  return (
    <span aria-hidden="true" className="grid size-[18px] shrink-0 place-items-center rounded-full bg-sage text-moss">
      <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-[10px]">
        <path d="M2.6 6.2l2.2 2.1 4.6-4.7" />
      </svg>
    </span>
  );
}

/* Sparse clusters of frosted pixel tiles sitting around the panel edge. */
type Cluster = {
  pos: CSSProperties;
  cols: number;
  cells: number;
  filled: number[];
  tile: string;
  className?: string;
};

const CLUSTERS: Cluster[] = [
  { pos: { top: "3.5%", left: "4%" }, cols: 3, cells: 6, filled: [0, 4], tile: "clamp(44px, 5.4vw, 74px)" },
  { pos: { bottom: "4%", right: "4%" }, cols: 3, cells: 9, filled: [2, 4, 5, 8], tile: "clamp(38px, 4.6vw, 64px)" },
  { pos: { top: "40%", left: "2.5%" }, cols: 1, cells: 2, filled: [1], tile: "clamp(34px, 3.6vw, 50px)", className: "hidden sm:grid" },
  { pos: { bottom: "5%", left: "4%" }, cols: 2, cells: 4, filled: [1, 2], tile: "clamp(30px, 3.2vw, 44px)", className: "hidden sm:grid" },
];

function GlassClusters() {
  let k = 0;
  return (
    <>
      {CLUSTERS.map((c, ci) => (
        <div
          key={ci}
          aria-hidden="true"
          className={`pointer-events-none absolute z-[1] gap-[3px] ${c.className ?? "grid"}`}
          style={{ ...c.pos, gridTemplateColumns: `repeat(${c.cols}, ${c.tile})`, gridAutoRows: c.tile }}
        >
          {Array.from({ length: c.cells }, (_, i) => {
            if (!c.filled.includes(i)) return <span key={i} />;
            const n = k++;
            return (
              <span
                key={i}
                className="anim-child relative block"
                style={{ ...enter(520 + n * 110, "ax-pop", "0.75s"), borderRadius: `calc(${c.tile} * 0.17)` }}
              >
                <span
                  className="glass-tile absolute inset-0 rounded-[inherit]"
                  style={{ animation: `ax-breathe 7s ease-in-out ${-2.3 * n}s infinite` }}
                />
              </span>
            );
          })}
        </div>
      ))}
    </>
  );
}

function splitFirstSentence(text: string) {
  const cut = text.indexOf(". ");
  if (cut === -1) return [text, ""] as const;
  return [text.slice(0, cut + 1), text.slice(cut + 2)] as const;
}

/** "Where AI is heading": on-prem AI outlook with a painted sunset panel. */
export function Outlook() {
  const [textRef, textState] = useInView<HTMLDivElement>();
  const [panelRef, panelState] = useInView<HTMLDivElement>();
  const [noteRef, noteState] = useInView<HTMLDivElement>();
  const [rustLead, rustRest] = splitFirstSentence(prediction.rust.body);

  return (
    <section id="outlook" aria-labelledby="outlook-title" className="relative bg-white py-24 sm:py-32">
      <div className="mx-auto w-full max-w-[1180px] px-6 sm:px-8">
        <div className="grid items-center gap-14 lg:grid-cols-2">
          {/* Copy column */}
          <div ref={textRef} data-anim={textState} className="max-w-[560px]">
            <p className="anim-child eyebrow" style={enter(0)}>
              Where AI is heading
            </p>
            <h2 id="outlook-title" className="anim-child display-2 mt-6 text-ink" style={enter(90)}>
              {prediction.headline}
            </h2>

            <figure className="anim-child relative mt-10 rounded-[26px] bg-mist px-6 pb-6 pt-8 sm:px-7" style={enter(180)}>
              <svg
                aria-hidden="true"
                viewBox="0 0 40 30"
                className="absolute -top-3.5 left-6 h-[30px] w-10 text-meadow sm:left-7"
                fill="currentColor"
              >
                <path d="M16.5 3.2C9.6 5.4 4.6 10.4 4.2 18.6c-.2 4.9 2.6 8.2 6.6 8.2 3.4 0 6-2.5 6-5.8 0-3.1-2.2-5.4-5.3-5.6.8-3.8 3.4-6.6 7-8.2l-2-4zm19 0c-6.9 2.2-11.9 7.2-12.3 15.4-.2 4.9 2.6 8.2 6.6 8.2 3.4 0 6-2.5 6-5.8 0-3.1-2.2-5.4-5.3-5.6.8-3.8 3.4-6.6 7-8.2l-2-4z" />
              </svg>
              <blockquote className="font-display text-[1.2rem] leading-[1.5] tracking-[-0.012em] text-ink sm:text-[1.3rem]">
                <p>{philosophy}</p>
              </blockquote>
              <figcaption className="mt-4 flex items-center gap-2.5 text-[14px] font-medium text-muted">
                <span aria-hidden="true" className="h-px w-6 bg-moss/40" />
                Working philosophy
              </figcaption>
            </figure>

            <p className="anim-child lead mt-8" style={enter(270)}>
              {prediction.body}
            </p>

            <ul className="mt-10 space-y-7">
              {prediction.skills.map((skill, i) => (
                <li key={skill.title} className="anim-child flex gap-5" style={enter(360 + i * 110)}>
                  <span aria-hidden="true" className="grid size-[52px] shrink-0 place-items-center rounded-full bg-sage text-moss">
                    {SKILL_ICONS[i % SKILL_ICONS.length]}
                  </span>
                  <div className="pt-1">
                    <h3 className="text-[17px] font-semibold leading-snug text-ink">{skill.title}</h3>
                    <p className="mt-1.5 text-[16px] leading-[1.6] text-muted">{skill.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Painted panel */}
          <div ref={panelRef} data-anim={panelState} className="relative">
            <div
              className="anim-child relative isolate h-[580px] overflow-hidden rounded-[36px] bg-sky-peach sm:h-[640px] lg:h-[clamp(620px,50vw,740px)]"
              style={enter(0, "ax-rise", "1s")}
            >
              <div
                aria-hidden="true"
                className="absolute inset-0 will-change-transform"
                style={{ animation: "ax-kenburns 24s ease-in-out infinite alternate" }}
              >
                <Image src="/art/outlook-sunset.webp" alt="" fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
              </div>

              <GlassClusters />

              <div className="relative z-10 flex h-full flex-col justify-center px-4 pb-14 pt-10 sm:px-8">
                {/* Rust card */}
                <div className="anim-child w-full max-w-[400px] self-end" style={enter(260)}>
                  <div style={{ animation: "ax-float 7s ease-in-out infinite" }}>
                    <article className="rounded-[24px] border border-white/80 bg-white/95 p-5 shadow-[0_22px_44px_-26px_rgba(46,52,98,0.45)] sm:p-6">
                      <header className="flex items-start gap-3">
                        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-meadow text-moss-deep">
                          <CogIcon className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-[15.5px] font-semibold leading-snug text-ink sm:text-[16.5px]">
                            {prediction.rust.headline}
                          </h3>
                          <p className="mt-0.5 text-[13.5px] text-muted">Proof points</p>
                        </div>
                        <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-sage px-2.5 py-1 text-[12.5px] font-semibold text-moss-deep min-[400px]:inline-flex">
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full bg-moss"
                            style={{ animation: "ax-ping-soft 1.8s cubic-bezier(0, 0, 0.2, 1) infinite" }}
                          />
                          Rust
                        </span>
                      </header>
                      <ul className="mt-4 divide-y divide-line border-t border-line">
                        {prediction.rust.proof.map((item) => (
                          <li key={item} className="flex items-center gap-2.5 py-[7px] text-[13.5px] leading-snug text-ink-soft sm:text-[14px]">
                            <CheckChip />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </article>
                  </div>
                </div>

                {/* Glass toast */}
                <div className="anim-child relative z-10 -mt-3 w-[min(86%,330px)] self-start" style={enter(420)}>
                  <div style={{ animation: "ax-float 7s ease-in-out -3.5s infinite" }}>
                    <div className="flex items-center gap-3 rounded-[20px] border border-white/80 bg-white/70 px-4 py-3 shadow-[0_18px_40px_-24px_rgba(46,52,98,0.55)] backdrop-blur-md">
                      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-sky-peach text-[#8a4a24]">
                        <ServerIcon className="size-[18px]" />
                      </span>
                      <p className="text-[13.5px] leading-snug text-ink">
                        <span className="font-semibold">On-prem AI</span> · inference · post-training
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Why Rust, full width */}
        <div ref={noteRef} data-reveal={noteState} className="mt-16 sm:mt-24">
          <div className="grid gap-6 rounded-[30px] bg-mist p-7 sm:p-10 lg:grid-cols-[200px_1fr] lg:gap-12 lg:p-12">
            <div className="flex items-center gap-3 lg:flex-col lg:items-start lg:gap-4">
              <span aria-hidden="true" className="grid size-[52px] shrink-0 place-items-center rounded-full bg-sage text-moss">
                <CogIcon className="size-[22px]" />
              </span>
              <p className="label-chrome text-muted">Why Rust</p>
            </div>
            <p className="max-w-[60ch] font-display text-[clamp(1.2rem,1.9vw,1.6rem)] leading-[1.45] tracking-[-0.015em] text-ink-soft">
              <mark
                className="text-ink"
                style={{
                  background: "linear-gradient(transparent 58%, rgb(185 201 90 / 0.5) 58%)",
                  WebkitBoxDecorationBreak: "clone",
                  boxDecorationBreak: "clone",
                }}
              >
                {rustLead}
              </mark>
              {rustRest ? ` ${rustRest}` : null}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
