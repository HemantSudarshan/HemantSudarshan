"use client";

import { useRef, type ElementType, type ReactNode } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { isAboveRevealLine, observeInView, prefersReducedMotion } from "@/lib/motion";

gsap.registerPlugin(useGSAP);

type RevealProps = {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  /** Animate each direct child in turn instead of the wrapper as one block. */
  stagger?: number;
  y?: number;
  delay?: number;
  duration?: number;
  /** Where the top of the content must reach to play, as "top N%" of the viewport height. */
  start?: `top ${number}%`;
};

/**
 * Fades and lifts content into place when it scrolls into view.
 * Triggered by a shared IntersectionObserver rather than a ScrollTrigger, so creating many of
 * these reads no layout and scrolling runs no per-frame checks. Content whose top is already
 * above the start line when it mounts plays straight away, as it did with ScrollTrigger.
 */
export function Reveal({
  children,
  as: Tag = "div",
  className,
  stagger = 0,
  y = 48,
  delay = 0,
  duration = 1,
  start = "top 85%",
}: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      const targets = stagger ? Array.from(el.children) : [el];
      const tween = gsap.from(targets, { y, autoAlpha: 0, duration, delay, stagger, ease: "power3.out", paused: true });
      const line = Number.parseFloat(start.slice(4)) / 100;
      const stop = observeInView(el, `0px 0px ${-Math.round((1 - line) * 100)}% 0px`, (entry) => {
        if (!entry.isIntersecting && !isAboveRevealLine(entry, line)) return;
        stop();
        tween.play();
      });
      return stop;
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  );
}
