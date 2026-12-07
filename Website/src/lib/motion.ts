"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type RevealState = "idle" | "armed" | "play";

/* ------------------------------------------------------------------ */
/* Shared IntersectionObservers                                        */
/* ------------------------------------------------------------------ */

type InViewListener = (entry: IntersectionObserverEntry) => void;
type SharedObserver = { io: IntersectionObserver; listeners: Map<Element, Set<InViewListener>> };
const sharedObservers = new Map<string, SharedObserver>();

/**
 * Observes `el` with one IntersectionObserver shared by every caller using the same
 * rootMargin. The first callback arrives after the next layout, with geometry the browser
 * already computed, so nothing here forces a synchronous layout. Returns an unobserve function.
 */
export function observeInView(el: Element, rootMargin: string, listener: InViewListener) {
  let shared = sharedObservers.get(rootMargin);
  if (!shared) {
    const listeners = new Map<Element, Set<InViewListener>>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) listeners.get(entry.target)?.forEach((fn) => fn(entry));
      },
      { rootMargin },
    );
    shared = { io, listeners };
    sharedObservers.set(rootMargin, shared);
  }
  const { io, listeners } = shared;
  let set = listeners.get(el);
  if (!set) {
    set = new Set();
    listeners.set(el, set);
  } else {
    // Already observed: re-observe so the new listener also gets an initial entry.
    io.unobserve(el);
  }
  set.add(listener);
  io.observe(el);

  let active = true;
  return () => {
    if (!active) return;
    active = false;
    set.delete(listener);
    if (set.size === 0) {
      listeners.delete(el);
      io.unobserve(el);
    }
  };
}

/** Fraction of the viewport height above which an element counts as "already on screen" at mount. */
const ON_SCREEN_LINE = 0.88;

/**
 * True when the entry's top edge is already above the on-screen line (or the element scrolled
 * past). Uses window.innerHeight, not entry.rootBounds, which is shrunk by the rootMargin.
 */
export const isAboveRevealLine = (entry: IntersectionObserverEntry, line = ON_SCREEN_LINE) =>
  entry.boundingClientRect.top < window.innerHeight * line;

/**
 * Scroll-into-view trigger. Returns a ref and a state for `data-reveal` / `data-anim`.
 * Elements already on screen at mount (or with reduced motion) stay "idle", so nothing flashes.
 * The "already on screen" check uses the first IntersectionObserver entry instead of
 * getBoundingClientRect() at mount, so mounting many of these never forces a layout.
 */
export function useInView<T extends HTMLElement>(rootMargin = "0px 0px -12% 0px") {
  const ref = useRef<T>(null);
  const [state, setState] = useState<RevealState>("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    let first = true;
    const stop = observeInView(el, rootMargin, (entry) => {
      if (first) {
        first = false;
        // Already on screen (or above it) at mount: leave it visible ("idle").
        if (isAboveRevealLine(entry)) return stop();
        // Below the fold: hide it now, play once it scrolls into view.
        setState((s) => (s === "idle" ? "armed" : s));
        return;
      }
      if (entry.isIntersecting) {
        setState("play");
        stop();
      }
    });
    return stop;
  }, [rootMargin]);

  return [ref, state] as const;
}

/* ------------------------------------------------------------------ */
/* Pause decorative loops in sections that are off screen              */
/* ------------------------------------------------------------------ */

/**
 * Toggles `data-offscreen` on every page section that is scrolled out of view (plus a margin);
 * globals.css pauses all CSS animations below that attribute. Every running animation, even a
 * compositor one, is restyled on each main-thread frame (scrolling, rAF), and a paused one is not.
 * Returns a cleanup function.
 */
export function pauseOffscreenAnimations(selector = "main > section", rootMargin = "25% 0px") {
  const sections = Array.from(document.querySelectorAll<HTMLElement>(selector));
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        if (entry.isIntersecting) delete el.dataset.offscreen;
        else el.dataset.offscreen = "";
      }
    },
    { rootMargin },
  );
  sections.forEach((el) => io.observe(el));
  return () => {
    io.disconnect();
    sections.forEach((el) => delete el.dataset.offscreen);
  };
}

/* ------------------------------------------------------------------ */
/* Scroll progress (one shared driver, no layout reads while scrolling) */
/* ------------------------------------------------------------------ */

type ProgressTarget = {
  el: HTMLElement;
  varName: string;
  mode: "exit" | "enter";
  /** Document-relative top and height, measured in a ResizeObserver callback. */
  top: number;
  height: number;
  last: string;
};

const progressTargets = new Set<ProgressTarget>();
let externalScrollSources = 0;
let progressFrame = 0;
let progressRO: ResizeObserver | null = null;

function applyProgress(scrollY: number) {
  const vh = window.innerHeight;
  for (const t of progressTargets) {
    if (t.height <= 0) continue;
    const top = t.top - scrollY;
    if (top + t.height < -vh || top > vh * 2) continue;
    const p =
      t.mode === "exit"
        ? Math.min(Math.max(-top / t.height, 0), 1)
        : Math.min(Math.max((vh - top) / (vh + t.height), 0), 1);
    const value = p.toFixed(4);
    if (value !== t.last) {
      t.last = value;
      t.el.style.setProperty(t.varName, value);
    }
  }
}

/** Reads geometry. Only called from a ResizeObserver callback, where layout is already clean. */
function measureProgressTargets() {
  const y = window.scrollY;
  for (const t of progressTargets) {
    const rect = t.el.getBoundingClientRect();
    t.top = rect.top + y;
    t.height = rect.height;
  }
  applyProgress(y);
}

function onNativeScroll() {
  // A smooth scroller (SmoothScroll) publishes positions itself, in the same frame it scrolls.
  if (externalScrollSources > 0 || progressFrame) return;
  progressFrame = requestAnimationFrame(() => {
    progressFrame = 0;
    applyProgress(window.scrollY);
  });
}

function addProgressTarget(target: ProgressTarget) {
  if (progressTargets.size === 0) {
    progressRO = new ResizeObserver(measureProgressTargets);
    // The root catches anything above a target changing height (fonts, images, content).
    progressRO.observe(document.documentElement);
    window.addEventListener("scroll", onNativeScroll, { passive: true });
    window.addEventListener("resize", onNativeScroll);
  }
  progressTargets.add(target);
  progressRO?.observe(target.el);
}

function removeProgressTarget(target: ProgressTarget) {
  progressTargets.delete(target);
  if (![...progressTargets].some((t) => t.el === target.el)) progressRO?.unobserve(target.el);
  if (progressTargets.size === 0) {
    progressRO?.disconnect();
    progressRO = null;
    window.removeEventListener("scroll", onNativeScroll);
    window.removeEventListener("resize", onNativeScroll);
    cancelAnimationFrame(progressFrame);
    progressFrame = 0;
  }
}

/**
 * For a smooth scroller: registers it as the scroll source (the native scroll listener then
 * stands down) and returns a function to call with every new scroll position, plus a detach.
 */
export function attachScrollSource() {
  externalScrollSources += 1;
  let attached = true;
  return {
    publish: (scrollY: number) => applyProgress(scrollY),
    detach: () => {
      if (!attached) return;
      attached = false;
      externalScrollSources -= 1;
    },
  };
}

/**
 * Writes a 0..1 scroll progress for `ref` into a CSS variable on that element.
 * "exit": 0 when the element's top is at the viewport top, 1 when it has scrolled fully past.
 * "enter": 0 when its top enters the bottom of the viewport, 1 when its bottom leaves the top.
 * Geometry is cached and refreshed by a ResizeObserver, so a scroll frame does no layout
 * reads, and the variable is only written when its value changes.
 */
export function useScrollProgress(
  ref: RefObject<HTMLElement | null>,
  varName: string,
  mode: "exit" | "enter" = "exit",
) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const target: ProgressTarget = { el, varName, mode, top: 0, height: 0, last: "" };
    addProgressTarget(target);
    return () => removeProgressTarget(target);
  }, [ref, varName, mode]);
}
