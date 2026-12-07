"use client";

import { useRef, type ElementType, type ReactNode } from "react";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { isAboveRevealLine, observeInView, prefersReducedMotion } from "@/lib/motion";

gsap.registerPlugin(SplitText, useGSAP);

type SplitRevealProps = {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  /** "load" plays immediately (hero); "scroll" waits until the text is in view. */
  on?: "load" | "scroll";
  by?: "lines" | "words" | "chars";
  delay?: number;
  stagger?: number;
};

/** Longest we keep the text hidden waiting for web fonts before splitting anyway. */
const FONT_WAIT_MS = 2500;

/**
 * Masked text reveal: each line (or word) slides up from behind a clip.
 *
 * Cost notes: the text is split once, after the web fonts are ready (so line breaks are
 * final and no font swap forces a re-split). The play trigger is a shared
 * IntersectionObserver (top of the text at 88% of the viewport), not a ScrollTrigger, so
 * nothing reads layout while scrolling. Once the reveal finishes the split is reverted, which
 * removes the extra line/mask elements and lets the text rewrap naturally on resize. Before
 * that, a width change re-splits and the reveal carries on from where it was.
 */
export function SplitReveal({
  children,
  as: Tag = "h2",
  className,
  on = "scroll",
  by = "lines",
  delay = 0,
  stagger = 0.08,
}: SplitRevealProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    (_, contextSafe) => {
      const el = ref.current;
      if (!el) return;
      if (prefersReducedMotion()) {
        gsap.set(el, { autoAlpha: 1 });
        return;
      }

      let disposed = false;
      let play = on === "load";
      let tween: gsap.core.Tween | null = null;
      let split: SplitText | null = null;
      let stopObserving = () => {};
      let resizeObserver: ResizeObserver | null = null;
      let timer = 0;

      const finish = () => {
        stopObserving();
        resizeObserver?.disconnect();
        split?.revert();
      };

      const start = contextSafe!(() => {
        if (disposed) return;
        const vars: SplitText.Vars = {
          type: by,
          mask: by,
          onSplit(self) {
            gsap.set(el, { autoAlpha: 1 });
            tween = gsap.from(self[by], {
              yPercent: 110,
              duration: 1.1,
              ease: "expo.out",
              stagger,
              delay,
              paused: !play,
              onComplete: finish,
            });
            // Returning the tween lets SplitText carry its progress over a re-split.
            return tween;
          },
        };
        split = SplitText.create(el, vars);

        // Re-split if the width changes before the reveal has finished (rotation, resize).
        let width = -1;
        resizeObserver = new ResizeObserver(([entry]) => {
          const w = Math.round(entry.contentRect.width);
          if (width === -1) width = w;
          else if (w !== width) {
            width = w;
            split?.split(vars);
          }
        });
        resizeObserver.observe(el);

        if (!play) {
          stopObserving = observeInView(el, "0px 0px -12% 0px", (entry) => {
            if (!entry.isIntersecting && !isAboveRevealLine(entry)) return;
            stopObserving();
            play = true;
            tween?.play();
          });
        }
      });

      const fonts = document.fonts?.ready ?? Promise.resolve();
      const timeout = new Promise<void>((resolve) => {
        timer = window.setTimeout(resolve, FONT_WAIT_MS);
      });
      Promise.race([fonts, timeout]).then(() => {
        window.clearTimeout(timer);
        start();
      });

      return () => {
        disposed = true;
        window.clearTimeout(timer);
        stopObserving();
        resizeObserver?.disconnect();
      };
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref} data-split="" className={`invisible ${className ?? ""}`}>
      {children}
    </Tag>
  );
}
