"use client";

import Image from "next/image";
import { useRef } from "react";
import { profile } from "@/content/site";
import { useScrollProgress } from "@/lib/motion";
import { Birds } from "@/components/art/Birds";
import { Clouds } from "@/components/art/Clouds";
import { GlassTiles } from "@/components/art/GlassTiles";

const EASE_EXPO = "cubic-bezier(0.22, 1, 0.36, 1)";
const progress = "var(--hero-progress, 0)";

type Word = { text: string; accent: boolean };

/**
 * profile.tagline is ["Learn quickly.", "Adapt to uncertainty.", "Ship with AI."]:
 * one phrase per line, with the last phrase as the accent.
 */
function taglineLines(parts: readonly string[]): Word[][] {
  return parts.map((part, i) => part.split(" ").map((text) => ({ text, accent: i === parts.length - 1 })));
}

const WORD_START = 350;
const WORD_STEP = 80;

/** Full-height hero: painted valley, clouds, birds, glass tiles and the tagline. */
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  useScrollProgress(ref, "--hero-progress", "exit");

  const lines = taglineLines(profile.tagline);
  const wordCount = lines.reduce((n, line) => n + line.length, 0);
  const offsets = lines.map((_, i) => lines.slice(0, i).reduce((n, line) => n + line.length, 0));

  const renderWord = (word: Word, index: number) => {
    const style = { animation: `ax-blur-rise 1.1s ${EASE_EXPO} ${WORD_START + index * WORD_STEP}ms both` };
    return word.accent ? (
      <em key={index} className="text-moss italic">
        <span className="inline-block motion-reduce:animate-none!" style={style}>
          {word.text}
        </span>
      </em>
    ) : (
      <span key={index} className="inline-block motion-reduce:animate-none!" style={style}>
        {word.text}
      </span>
    );
  };

  const withSpaces = (words: Word[], offset: number) =>
    words.flatMap((word, i) => (i === 0 ? [renderWord(word, offset)] : [" ", renderWord(word, offset + i)]));

  return (
    <section
      ref={ref}
      id="top"
      aria-labelledby="hero-title"
      className="relative isolate flex min-h-[max(100svh,680px)] flex-col overflow-hidden bg-white"
    >
      <Clouds />
      <Birds />

      {/* Landscape: sinks as the hero scrolls away (outer), settles in on load (middle). */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] min-h-[360px] will-change-transform sm:h-[62%]"
        style={{ translate: `0 calc(${progress} * 110px)` }}
      >
        <div className="absolute inset-0 origin-bottom motion-reduce:animate-none!" style={{ animation: `ax-settle 1.8s ${EASE_EXPO} both` }}>
          {/* Wider than the viewport on phones; shifted so the snow peak and the lake stay in view. */}
          <div className="absolute top-0 left-1/2 aspect-[5/2] h-full min-w-full -translate-x-[59%] sm:-translate-x-1/2">
            <Image
              src="/art/hero-landscape.webp"
              alt=""
              fill
              preload
              fetchPriority="high"
              sizes="(max-width: 640px) 260vw, 100vw"
              className="fade-top object-cover object-bottom"
            />
          </div>
        </div>
      </div>

      <GlassTiles />

      <div
        className="relative z-10 mx-auto w-full max-w-5xl px-5 pt-[clamp(7rem,21svh,15rem)] pb-[34svh] text-center sm:px-8 sm:pt-[clamp(8rem,22svh,15rem)]"
        style={{ translate: `0 calc(${progress} * -70px)`, opacity: `calc(1 - ${progress} * 1.4)` }}
      >
        <h1
          id="hero-title"
          className="text-[clamp(2.5rem,5.2vw,4.75rem)] leading-[1.02] font-semibold tracking-[-0.04em] text-balance text-ink"
          style={{ fontFamily: "var(--font-tight)" }}
        >
          <span className="sr-only">{profile.tagline.join(" ")}</span>
          <span aria-hidden="true">
            {lines.map((line, i) => (
              <span key={i} className="block">
                {withSpaces(line, offsets[i])}
              </span>
            ))}
          </span>
        </h1>

        <p
          className="mt-6 text-[16px] leading-relaxed font-medium tracking-[-0.01em] text-ink-soft motion-reduce:animate-none! [text-shadow:0_0_14px_rgb(255_255_255/0.95),0_0_4px_rgb(255_255_255/0.9)] sm:mt-8 sm:text-[18px]"
          style={{
            animation: `ax-blur-rise 1s ${EASE_EXPO} ${WORD_START + wordCount * WORD_STEP + 220}ms both`,
            fontFamily: "var(--font-tight)",
          }}
        >
          <span className="font-bold text-ink">{profile.name}</span>
          <span aria-hidden="true" className="mx-2 hidden text-faint sm:inline">
            ·
          </span>
          <br className="sm:hidden" />
          {profile.role} at{" "}
          <a
            href={profile.companyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-moss underline decoration-moss/35 underline-offset-4 transition-colors duration-200 hover:decoration-moss"
          >
            {profile.company}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      </div>
    </section>
  );
}
