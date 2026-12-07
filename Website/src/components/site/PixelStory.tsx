"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { coreSkill, profile } from "@/content/site";
import { prefersReducedMotion, useInView } from "@/lib/motion";
import { PixelEngine } from "@/components/pixel/engine";
import { buildSprites } from "@/components/pixel/sprites";

const SCENES = coreSkill.points;
const COUNT = SCENES.length;

/** Fraction of a scene's scroll span spent resting on it before the next wipe starts. */
const HOLD = 0.28;
/** Scene value glides toward the scroll target by this much per 60 Hz step. */
const EASE = 0.16;
const STEP_MS = 1000 / 60;
/** Frames with nothing to do before the loop stops (it restarts on scroll, pointer or resize). */
const IDLE_FRAMES = 12;

const pad = (n: number) => String(n).padStart(2, "0");
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/** Split a title into two balanced lines. */
function splitTitle(title: string): [string, string] {
  const words = title.split(" ");
  if (words.length < 2) return [title, ""];
  let best = 1;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let k = 1; k < words.length; k++) {
    const score = Math.max(words.slice(0, k).join(" ").length, words.slice(k).join(" ").length);
    if (score < bestScore) {
      bestScore = score;
      best = k;
    }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

/** Scroll progress 0..1 -> scene value 0..COUNT-1, with a short rest on each whole scene. */
function sceneAt(progress: number): number {
  let x = clamp01(progress) * (COUNT * HOLD + (COUNT - 1));
  for (let i = 0; i < COUNT - 1; i++) {
    if (x <= HOLD) return i;
    x -= HOLD;
    if (x <= 1) return i + x;
    x -= 1;
  }
  return COUNT - 1;
}

const TITLES = SCENES.map((s) => splitTitle(s.title));
const leadCut = coreSkill.lead.indexOf(". ") + 1;
const LEAD_FIRST = leadCut > 0 ? coreSkill.lead.slice(0, leadCut) : coreSkill.lead;
const LEAD_REST = leadCut > 0 ? coreSkill.lead.slice(leadCut + 1) : "";
const CITY = profile.location.split(",")[0];

type SlideGeo = { top: number; h: number };
/** Last values written to a slide's inline style (skips redundant style writes). */
type SlideStyle = { visible: boolean | null; clip: string };

const idle = (fn: () => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(fn, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(fn, 300);
  return () => window.clearTimeout(id);
};

/** Signature section: four pixel-art scenes on graph paper, wiped by a scan line as you scroll. */
export function PixelStory() {
  const [introRef, introState] = useInView<HTMLDivElement>();
  const [stageRef, stageState] = useInView<HTMLDivElement>("0px 0px -10% 0px");
  const trackRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const line = lineRef.current;
    const head = headRef.current;
    const body = bodyRef.current;
    const counter = counterRef.current;
    if (!track || !stage || !wrap || !canvas || !line || !head || !body || !counter) return;

    const reduced = prefersReducedMotion();
    const finePointer = window.matchMedia("(any-pointer: fine)").matches;
    const compactQuery = window.matchMedia("(max-width: 820px)");
    // Sprites are built lazily (idle time after mount, or on first draw) to keep them off the
    // hydration path.
    const engine = new PixelEngine(canvas, buildSprites, { reducedMotion: reduced });
    const cancelIdle = idle(() => engine.prepare());
    const headSlides = Array.from(head.querySelectorAll<HTMLElement>("[data-slide]"));
    const bodySlides = Array.from(body.querySelectorAll<HTMLElement>("[data-slide]"));
    const headGeo: SlideGeo[] = headSlides.map(() => ({ top: 0, h: 1 }));
    const bodyGeo: SlideGeo[] = bodySlides.map(() => ({ top: 0, h: 1 }));
    const headStyle: SlideStyle[] = headSlides.map(() => ({ visible: null, clip: "" }));
    const bodyStyle: SlideStyle[] = bodySlides.map(() => ({ visible: null, clip: "" }));

    // Geometry, measured on resize only; the scroll position is cached by a passive listener.
    // Nothing inside the frame loop reads layout.
    let scrollY = window.scrollY;
    let trackTop = 0;
    let travel = 1;
    let stageLeft = 0;
    let topBand = 0;
    let bottomBand = 0;
    let disposed = false;

    // Frame loop state. The loop runs only while something is changing (scroll glide, springs,
    // intro) and stops after IDLE_FRAMES quiet frames; scroll, pointer and resize restart it.
    let raf = 0;
    let suspended = true;
    let idleFrames = 0;
    let fresh = false;
    let last = 0;
    let acc = 0;
    let current = Number.NaN;
    let velocity = 0;
    let visible = false;
    let hasPointer = false;
    let pointerX = 0;
    let pointerY = 0;

    // DOM sync state.
    let shown = -1;
    let domI = -1;
    let domLine = 0;
    let domMoving = false;

    const progress = () => clamp01((scrollY - trackTop) / travel);
    // Viewport top of the sticky stage, derived from scroll (no layout read).
    const stageTop = () => trackTop - scrollY + Math.min(Math.max(scrollY - trackTop, 0), travel);

    const setSlide = (el: HTMLElement, st: SlideStyle, show: boolean, clip: string) => {
      if (st.visible !== show) {
        st.visible = show;
        el.style.visibility = show ? "visible" : "hidden";
      }
      if (st.clip !== clip) {
        st.clip = clip;
        el.style.clipPath = clip;
      }
    };

    const wipe = (
      slides: HTMLElement[],
      geo: SlideGeo[],
      styles: SlideStyle[],
      i: number,
      moving: boolean,
      lineY: number,
    ) => {
      for (let k = 0; k < slides.length; k++) {
        let show = false;
        let clip = "none";
        if (k === i) {
          if (!moving) show = true;
          else {
            // Current slide keeps the part above the line.
            const d = clamp01((lineY - geo[k].top) / geo[k].h);
            show = d > 0;
            if (d < 1) clip = `inset(0 0 ${((1 - d) * 100).toFixed(2)}% 0)`;
          }
        } else if (moving && k === i + 1) {
          // Next slide is revealed below the line.
          const d = clamp01((lineY - geo[k].top) / geo[k].h);
          show = d < 1;
          if (d > 0) clip = `inset(${(d * 100).toFixed(2)}% 0 0 0)`;
        }
        setSlide(slides[k], styles[k], show, clip);
      }
    };

    const syncDom = (i: number, f: number, lineY: number) => {
      const moving = !reduced && f > 0.0005 && i < COUNT - 1;
      const line10 = moving ? Math.round(lineY * 10) : 0;
      if (i === domI && moving === domMoving && line10 === domLine) return;
      domI = i;
      domMoving = moving;
      domLine = line10;
      line.style.transform = `translate3d(0, ${lineY.toFixed(1)}px, 0)`;
      line.style.opacity = moving ? (0.5 * clamp01(Math.min(f, 1 - f) / 0.07)).toFixed(3) : "0";
      wipe(headSlides, headGeo, headStyle, i, moving, lineY);
      wipe(bodySlides, bodyGeo, bodyStyle, i, moving, lineY);
      // The counter flips when the scan line is halfway through the incoming headline.
      const incoming = headGeo[i + 1];
      const scene = moving && incoming && lineY < incoming.top + incoming.h / 2 ? i + 1 : i;
      if (scene !== shown) {
        shown = scene;
        counter.textContent = pad(scene + 1);
      }
    };

    // Frame loop: fixed 60 Hz simulation steps, one draw per frame.
    const tick = (now: number) => {
      raf = 0;
      const target = sceneAt(progress());
      if (Number.isNaN(current)) {
        // (Re)entering view: start at the scroll position instead of gliding through scenes.
        current = reduced ? Math.round(target) : target;
        velocity = 0;
      }
      if (reduced) {
        current = Math.round(target);
      } else {
        if (hasPointer) engine.setPointer(pointerX - stageLeft, pointerY - stageTop());
        // First frame after a restart: take one step right away instead of waiting a frame.
        acc = fresh ? STEP_MS : acc + Math.min(now - last, 100);
        const before = current;
        let steps = 0;
        while (acc >= STEP_MS && steps < 4) {
          current += (target - current) * EASE;
          if (Math.abs(target - current) < 0.0004) current = target;
          engine.step();
          acc -= STEP_MS;
          steps++;
        }
        if (steps === 4) acc = 0;
        if (steps) velocity = (current - before) / steps;
      }
      fresh = false;
      last = now;
      const i = Math.min(Math.floor(current), COUNT - 1);
      const f = current - i;
      const lineY = bottomBand + (topBand - bottomBand) * f;
      syncDom(i, f, lineY);
      engine.render(now, current, lineY, velocity);

      const settled = (reduced || current === target) && !engine.busy;
      idleFrames = settled ? idleFrames + 1 : 0;
      if (idleFrames < IDLE_FRAMES && !suspended) raf = requestAnimationFrame(tick);
    };

    /** (Re)start the loop if it may run and is not already scheduled. */
    const wake = () => {
      idleFrames = 0;
      if (raf || suspended || disposed) return;
      fresh = true;
      raf = requestAnimationFrame(tick);
    };

    /** Run only while the stage is on screen and the tab is visible. */
    const updateActive = () => {
      const run = visible && !document.hidden;
      if (run && suspended) {
        suspended = false;
        scrollY = window.scrollY;
        current = Number.NaN;
        wake();
      } else if (!run && !suspended) {
        suspended = true;
        cancelAnimationFrame(raf);
        raf = 0;
        hasPointer = false;
        engine.clearPointer();
      }
    };

    const measure = () => {
      if (disposed) return;
      scrollY = window.scrollY;
      const rect = track.getBoundingClientRect();
      trackTop = rect.top + scrollY;
      stageLeft = rect.left;
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      travel = Math.max(1, track.offsetHeight - h);
      const { S } = engine.resize(w, h, compactQuery.matches);
      const headTop = head.offsetTop;
      headSlides.forEach((el, k) => {
        headGeo[k] = { top: headTop + el.offsetTop, h: Math.max(1, el.offsetHeight) };
      });
      const bodyTop = body.offsetTop;
      bodySlides.forEach((el, k) => {
        bodyGeo[k] = { top: bodyTop + el.offsetTop, h: Math.max(1, el.offsetHeight) };
      });
      // The scan line travels from just below the body copy to just above the headline.
      topBand = Math.max(0, headTop - 3 * S);
      bottomBand = Math.min(h - 1, bodyTop + body.offsetHeight + 3 * S);
      domI = -1;
      wake();
    };

    measure();

    let introFired = false;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visible = entry.isIntersecting;
          if (!introFired && entry.isIntersecting && entry.intersectionRatio >= 0.2) {
            introFired = true;
            engine.startIntro(performance.now());
            wrap.dataset.on = "true";
          }
        }
        updateActive();
        wake();
      },
      { threshold: [0, 0.2] },
    );
    io.observe(stage);

    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    ro.observe(document.body);
    document.fonts?.ready.then(measure).catch(() => {});

    const onScroll = () => {
      scrollY = window.scrollY;
      wake();
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // Pointer: cursor repel for fine pointers, shockwave on press (tap on touch).
    let lastPointerType = "mouse";
    const onMove = (e: PointerEvent) => {
      lastPointerType = e.pointerType;
      if (reduced || !finePointer || e.pointerType === "touch") return;
      hasPointer = true;
      pointerX = e.clientX;
      pointerY = e.clientY;
      wake();
    };
    const onLeave = () => {
      hasPointer = false;
      engine.clearPointer();
      wake();
    };
    const onDown = (e: PointerEvent) => {
      lastPointerType = e.pointerType;
      // Touch presses usually start a scroll; touch shockwaves fire on tap (click) instead.
      if (e.pointerType === "touch" || e.button !== 0) return;
      if (engine.shockwave(e.clientX - stageLeft, e.clientY - stageTop())) wake();
    };
    const onClick = (e: MouseEvent) => {
      if (lastPointerType !== "touch") return;
      if (engine.shockwave(e.clientX - stageLeft, e.clientY - stageTop())) wake();
    };
    stage.addEventListener("pointermove", onMove, { passive: true });
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("click", onClick);
    document.addEventListener("visibilitychange", updateActive);

    return () => {
      disposed = true;
      suspended = true;
      cancelAnimationFrame(raf);
      raf = 0;
      cancelIdle();
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", updateActive);
    };
  }, [stageRef]);

  return (
    <section id="approach" aria-labelledby="approach-heading" className="relative bg-paper text-ink">
      {/* Intro */}
      <div
        ref={introRef}
        data-anim={introState}
        className="mx-auto w-full max-w-[1440px] px-[clamp(20px,4vw,60px)] pb-[clamp(40px,8svh,88px)] pt-[clamp(96px,15svh,160px)]"
      >
        <div className="anim-child flex items-center justify-between gap-4 border-b border-hairline pb-4 text-muted">
          <h2 id="approach-heading" className="label-chrome">
            How I work
          </h2>
          <span aria-hidden="true" className="label-chrome">
            Scenes {pad(1)} / {pad(COUNT)}
          </span>
        </div>
        <div className="mt-[clamp(28px,5svh,56px)] grid gap-y-8 min-[821px]:grid-cols-12 min-[821px]:gap-x-8">
          <div className="anim-child min-[821px]:col-span-8" style={delay(120)}>
            <p className="display-2 max-w-[22ch] text-ink">{LEAD_FIRST}</p>
            {LEAD_REST ? (
              <p className="mt-5 max-w-[62ch] text-[17px] leading-[1.65] text-muted">{LEAD_REST}</p>
            ) : null}
          </div>
          <p
            aria-hidden="true"
            className="anim-child max-w-[34ch] self-end text-[14px] leading-[1.6] text-muted min-[821px]:col-span-4 min-[821px]:justify-self-end min-[821px]:text-right"
            style={delay(240)}
          >
            <span className="pointer-coarse:hidden">
              Scroll through {COUNT} scenes. Push the pixels around with your cursor, or click to send a shockwave.
            </span>
            <span className="hidden pointer-coarse:inline">
              Scroll through {COUNT} scenes. Tap the pixels to send a shockwave.
            </span>
          </p>
        </div>
        <div className="anim-child mt-[clamp(40px,7svh,72px)]" style={delay(320)}>
          <p className="label-chrome text-muted">{coreSkill.clientWorkIntro}</p>
          <ul className="mt-5 grid border-t border-hairline sm:grid-cols-2 lg:grid-cols-3">
            {coreSkill.clientWork.map((item, i) => (
              <li key={item.title} className="flex gap-4 border-b border-hairline py-6 pr-6 sm:py-7">
                <span aria-hidden="true" className="pt-1 font-mono text-[12px] text-faint">
                  {pad(i + 1)}
                </span>
                <div>
                  <h3 className="font-display text-[clamp(1.15rem,1.6vw,1.35rem)] leading-[1.25] tracking-[-0.015em] text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 max-w-[42ch] text-[15px] leading-[1.6] text-muted">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <ol className="sr-only">
          {SCENES.map((scene) => (
            <li key={scene.title}>
              <h3>{scene.title}</h3>
              <p>{scene.body}</p>
            </li>
          ))}
        </ol>
      </div>

      {/* Scroll track with the sticky stage */}
      <div ref={trackRef} className="relative h-[400svh]">
        <div ref={stageRef} data-anim={stageState} className="sticky top-0 h-svh w-full select-none overflow-hidden">
          {/* Canvas: centred by the engine; larger than the stage so pixels can fly off the paper. */}
          <div
            ref={wrapRef}
            aria-hidden="true"
            className="absolute inset-0 opacity-0 transition-opacity duration-[900ms] ease-[cubic-bezier(0.25,0.46,0.45,0.94)] data-[on=true]:opacity-100"
          >
            <canvas ref={canvasRef} className="absolute left-0 top-0 [image-rendering:pixelated]" />
          </div>

          {/* Scan line */}
          <div
            ref={lineRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-10 h-px w-full bg-ink opacity-0 will-change-transform"
          />

          {/* Corner chrome */}
          <div
            aria-hidden="true"
            className="anim-child label-chrome pointer-events-none absolute inset-x-0 top-[clamp(104px,13svh,128px)] z-30 flex justify-end px-5 text-muted min-[821px]:px-[clamp(24px,4vw,60px)]"
            style={delay(120)}
          >
            <span>
              Scene <span ref={counterRef}>{pad(1)}</span> / {pad(COUNT)}
            </span>
          </div>

          {/* Headline slides (top left) */}
          <div
            ref={headRef}
            aria-hidden="true"
            className="anim-child pointer-events-none absolute left-5 top-[19svh] z-20 w-[82vw] min-[821px]:left-[clamp(24px,4vw,60px)] min-[821px]:top-[22svh] min-[821px]:w-[min(46vw,560px)]"
            style={delay(250)}
          >
            <div className="grid">
              {SCENES.map((scene, k) => (
                <div
                  key={scene.title}
                  data-slide=""
                  className={`col-start-1 row-start-1 self-start pb-[0.12em] will-change-[clip-path] ${k ? "invisible" : ""}`}
                >
                  <p className="mb-3.5 font-mono text-[12px] tracking-[0.12em] text-muted">{pad(k + 1)}</p>
                  <p className="font-display text-[clamp(30px,9vw,46px)] font-medium leading-[1.16] tracking-[-0.02em] text-ink min-[821px]:text-[clamp(32px,4.4vw,68px)]">
                    <span className="block">{TITLES[k][0]}</span>
                    <span className="block">{TITLES[k][1]}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Body slides (bottom right) */}
          <div
            ref={bodyRef}
            aria-hidden="true"
            className="anim-child pointer-events-none absolute bottom-[11svh] right-5 z-20 w-[74vw] min-[821px]:bottom-[13svh] min-[821px]:right-[clamp(24px,4vw,60px)] min-[821px]:w-[min(30vw,380px)]"
            style={delay(350)}
          >
            <div className="grid">
              {SCENES.map((scene, k) => (
                <p
                  key={scene.title}
                  data-slide=""
                  className={`col-start-1 row-start-1 self-end text-right text-[14px] leading-[1.55] text-ink will-change-[clip-path] min-[821px]:text-[clamp(13.5px,1.05vw,15.5px)] ${k ? "invisible" : ""}`}
                >
                  {scene.body}
                </p>
              ))}
            </div>
          </div>

          {/* Bottom bar */}
          <div
            aria-hidden="true"
            className="anim-child label-chrome pointer-events-none absolute inset-x-0 bottom-0 z-30 grid grid-cols-3 items-center gap-x-[clamp(4px,1.5vw,16px)] border-t border-hairline bg-paper/85 px-5 py-[clamp(10px,1.8vh,18px)] text-muted min-[821px]:grid-cols-4 min-[821px]:px-[clamp(24px,4vw,60px)]"
            style={delay(450)}
          >
            <span className="justify-self-start">{profile.name}</span>
            <span className="hidden justify-self-center min-[821px]:block">{profile.role}</span>
            <span className="justify-self-center">{CITY}</span>
            <span className="justify-self-end text-right">
              <span className="pointer-coarse:hidden">Scroll &middot; Hover &middot; Click</span>
              <span className="hidden pointer-coarse:inline">Scroll &middot; Tap</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
