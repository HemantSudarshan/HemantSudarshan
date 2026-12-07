"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { attachScrollSource, pauseOffscreenAnimations, prefersReducedMotion } from "@/lib/motion";

/**
 * Page-level motion plumbing:
 * - Lenis wheel smoothing. Lerp-based (frame-rate independent damping) so the page follows
 *   the wheel closely instead of easing every wheel tick over a fixed 1.15 s. Touch keeps
 *   native scrolling. `autoRaf` runs Lenis's rAF only while it is animating, so an idle page
 *   schedules no frames (the GSAP ticker used to keep a rAF loop alive forever).
 * - Each Lenis scroll event writes the scroll-progress CSS variables in the same frame,
 *   from Lenis's own position (no layout reads).
 * - In-page anchor links glide to their target, 80px below the top (the floating nav).
 * - Decorative CSS loops pause in sections that are off screen (see globals.css).
 *
 * Nothing uses GSAP ScrollTrigger any more (SplitReveal and Reveal use a shared
 * IntersectionObserver). If you add it back, call `ScrollTrigger.update()` in the scroll
 * handler below so it stays in the same frame as Lenis.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;

    const stopPausing = pauseOffscreenAnimations();

    const lenis = new Lenis({ lerp: 0.12, smoothWheel: true, syncTouch: false, autoRaf: true });
    const source = attachScrollSource();
    const offScroll = lenis.on("scroll", ({ scroll }) => source.publish(scroll));

    // Let in-page anchor links glide instead of jumping (same glide as before: 1.15 s ease-out).
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link) return;
      const id = link.getAttribute("href");
      if (!id || id === "#") return;
      const target = document.querySelector<HTMLElement>(id);
      if (!target) return;
      event.preventDefault();
      lenis.scrollTo(target, {
        offset: -80,
        duration: 1.15,
        // Move keyboard focus to the section (so the next Tab continues from there) and keep the URL shareable.
        onComplete: () => {
          if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
          target.focus({ preventScroll: true });
        },
      });
      history.pushState(null, "", id);
    };
    document.addEventListener("click", onClick);

    return () => {
      document.removeEventListener("click", onClick);
      offScroll();
      source.detach();
      lenis.destroy();
      stopPausing();
    };
  }, []);

  return null;
}
