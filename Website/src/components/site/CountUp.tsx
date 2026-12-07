"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";

type CountUpProps = {
  value: number;
  prefix?: string;
  suffix?: string;
  /** Counting starts when this turns true. With useInView pass `state !== "armed"`. */
  run: boolean;
  duration?: number;
  className?: string;
};

const format = (n: number) => n.toLocaleString("en-US");

/**
 * Counts up to `value` (ease-out-quart). Screen readers get the final value only;
 * an invisible copy of the final value reserves the width so nothing shifts while counting.
 * The count writes the text node directly each frame instead of setting React state, so a
 * count-up costs one text update per frame rather than a React render and commit.
 */
export function CountUp({ value, prefix = "", suffix = "", run, duration = 1400, className }: CountUpProps) {
  const countRef = useRef<HTMLSpanElement>(null);
  const final = `${prefix}${format(value)}${suffix}`;
  const zero = `${prefix}${format(0)}${suffix}`;

  useEffect(() => {
    const el = countRef.current;
    if (!el) return;
    // Write into the existing text node so React's node stays the one in the DOM.
    const show = (text: string) => {
      const node = el.firstChild;
      if (node && node.nodeType === Node.TEXT_NODE) node.nodeValue = text;
      else el.textContent = text;
    };
    if (!run) {
      show(zero);
      return;
    }
    const total = prefersReducedMotion() ? 0 : duration;
    let raf = 0;
    let shown = -1;
    const start = performance.now();
    const tick = (now: number) => {
      const t = total === 0 ? 1 : Math.min((now - start) / total, 1);
      const n = Math.round(value * (1 - Math.pow(1 - t, 4)));
      if (n !== shown) {
        shown = n;
        show(`${prefix}${format(n)}${suffix}`);
      }
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, prefix, suffix, run, duration, zero]);

  return (
    <span className={className}>
      <span className="sr-only">{final}</span>
      <span aria-hidden="true" className="inline-grid whitespace-nowrap tabular-nums">
        <span className="invisible col-start-1 row-start-1">{final}</span>
        <span ref={countRef} className="col-start-1 row-start-1">
          {zero}
        </span>
      </span>
    </span>
  );
}
