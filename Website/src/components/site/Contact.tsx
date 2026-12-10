"use client";

import Image from "next/image";
import { useRef, type CSSProperties } from "react";
import { Fireflies } from "@/components/art/Fireflies";
import { SOCIALS } from "@/components/site/SocialIcons";
import { profile } from "@/content/site";
import { useInView, useScrollProgress } from "@/lib/motion";

const LEAD =
  "I'm open to freelance applied AI and full-stack projects that connect data collection, models and agents to a workflow a team actually uses.";

/*
 * Scroll-linked zoom on the landscape, driven by --cta-progress ("enter" mode, 0..1):
 * zoom in between .08 and .42, hold, zoom back out between .46 and .68.
 * Pure CSS calc on a composited layer, so scrolling never touches layout.
 */
const ZOOM_IN = "min(max(var(--cta-progress, 0) - 0.08, 0) / 0.34, 1)";
const ZOOM_OUT = "min(max(var(--cta-progress, 0) - 0.46, 0) / 0.22, 1)";
const ZOOM = `(${ZOOM_IN} - ${ZOOM_OUT})`;

const ART_STYLE: CSSProperties = {
  transform: `translate3d(0, calc(40px * ${ZOOM}), 0) scale(calc(1 + 0.24 * ${ZOOM}))`,
  transformOrigin: "50% 100%",
  willChange: "transform",
};

const CARD_STYLE: CSSProperties = {
  background:
    "linear-gradient(to bottom, rgb(255 255 255 / 0.98) 0%, rgb(255 255 255 / 0.9) 42%, rgb(255 255 255 / 0.3) 100%)",
};

// Faint outline tiles that blink at the top corners (wide screens only).
const CORNER_TILES = [
  { side: "left", c: 0, r: 0, dur: 6, delay: -0.8 },
  { side: "left", c: 2, r: 0, dur: 7, delay: -3.4 },
  { side: "left", c: 1, r: 1, dur: 5, delay: -2.1 },
  { side: "right", c: 0, r: 0, dur: 7, delay: -1.6 },
  { side: "right", c: 1, r: 1, dur: 6, delay: -4.2 },
  { side: "right", c: 0, r: 2, dur: 5, delay: -5.1 },
] as const;

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

function ArrowIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path d="M4.5 11.5l7-7M5.5 4.5h6v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Contact() {
  const sectionRef = useRef<HTMLElement>(null);
  useScrollProgress(sectionRef, "--cta-progress", "enter");
  const [cardRef, anim] = useInView<HTMLDivElement>();

  return (
    <section
      id="contact"
      ref={sectionRef}
      aria-labelledby="contact-title"
      className="relative isolate overflow-hidden bg-white pt-24 sm:pt-32"
    >
      {CORNER_TILES.map((t, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="outline-tile absolute hidden xl:block"
          style={{
            left: t.side === "left" ? `calc(2vw + ${t.c} * 72px)` : undefined,
            right: t.side === "right" ? `calc(2vw + ${t.c} * 72px)` : undefined,
            top: `calc(24px + ${t.r} * 72px)`,
            width: 66,
            height: 66,
            borderRadius: 11,
            animation: `ax-blink ${t.dur}s ease-in-out ${t.delay}s infinite`,
          }}
        />
      ))}

      <div className="relative z-10 px-4 sm:px-6">
        <div
          ref={cardRef}
          data-anim={anim}
          className="mx-auto max-w-[1000px] rounded-[36px] border border-white/80 px-6 pb-16 pt-14 text-center shadow-[0_50px_100px_-60px_rgb(20_30_80/0.7)] backdrop-blur-xl sm:rounded-[48px] sm:px-12 sm:pb-24 sm:pt-20"
          style={CARD_STYLE}
        >
          <p className="eyebrow anim-child" style={delay(0)}>
            {"Let's work together"}
          </p>
          <h2 id="contact-title" className="display-2 anim-child mx-auto mt-6 max-w-[21ch]" style={delay(90)}>
            Have a workflow that needs AI in production?
          </h2>
          <p className="lead anim-child mx-auto mt-5 text-pretty" style={delay(180)}>
            {LEAD}
          </p>
          <div
            className="anim-child mx-auto mt-9 flex max-w-xs flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center"
            style={delay(270)}
          >
            <a
              href={`mailto:${profile.email}`}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-moss px-7 text-[16px] font-semibold text-white transition-[background-color,transform] duration-200 hover:bg-moss-deep active:scale-[0.98]"
            >
              Email me
              <ArrowIcon />
            </a>
            <ul className="flex items-center justify-center gap-3">
              {SOCIALS.map(({ label, href, Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${label} (opens in a new tab)`}
                    title={label}
                    className="grid size-14 place-items-center rounded-full border border-hairline bg-white text-ink transition-[background-color,transform] duration-200 hover:bg-mist active:scale-[0.96]"
                  >
                    <Icon className="size-[22px]" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <p
            className="anim-child mt-7 flex flex-col items-center gap-1 text-[14px] text-muted sm:flex-row sm:justify-center sm:gap-0"
            style={delay(360)}
          >
            <span>Based in {profile.location}</span>
            <span aria-hidden="true" className="mx-2 hidden sm:inline">
              &middot;
            </span>
            <a href={`mailto:${profile.email}`} className="link-draw hover:text-moss">
              {profile.email}
            </a>
          </p>
        </div>
      </div>

      {/* Painted valley: its top hides behind the card, the rest fills the bottom of the section. */}
      <div
        aria-hidden="true"
        className="relative z-0 -mt-[clamp(170px,20vw,300px)] h-[clamp(520px,60vw,1100px)]"
      >
        <div className="fade-top absolute inset-0" style={ART_STYLE}>
          <Image src="/art/contact-valley.webp" alt="" fill sizes="100vw" className="object-cover object-bottom" />
        </div>
        <Fireflies />
      </div>
    </section>
  );
}
