"use client";

import { honors } from "@/content/site";
import { useInView, type RevealState } from "@/lib/motion";

/** Rows rise 20px and fade in, 90ms apart, once the list scrolls into view. */
function rise(state: RevealState) {
  if (state === "armed") return "opacity-0 translate-y-5";
  if (state === "play") return "opacity-100 translate-y-0 transition-[opacity,translate] duration-[850ms]";
  return "";
}

function ArrowUpRight() {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-3 shrink-0 transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
    >
      <path d="M3.5 8.5l5-5M4.5 3.5h4v4" />
    </svg>
  );
}

/** Education, recognition, publications and the patent: Swiss-minimal rows on white. */
export function Honors() {
  const [headRef, headState] = useInView<HTMLDivElement>();
  const [listRef, listState] = useInView<HTMLOListElement>();

  return (
    <section id="honors" aria-labelledby="honors-title" className="bg-white py-24 sm:py-28">
      <div className="mx-auto w-full max-w-[1280px] px-6 sm:px-8 lg:px-[clamp(32px,4vw,60px)]">
        <div ref={headRef} data-reveal={headState} className="max-w-[760px]">
          <p className="label-chrome text-muted">Education and recognition</p>
          <h2 id="honors-title" className="display-2 mt-5 text-ink">
            Research, a patent, and a Top 20 finish.
          </h2>
        </div>

        <ol ref={listRef} className="mt-12 border-b border-hairline sm:mt-16">
          {honors.map((h, i) => {
            const body = (
              <>
                <p className="label-chrome text-muted md:col-span-3 md:pt-1.5">{h.kind}</p>
                <div className="md:col-span-9">
                  <h3 className="flex items-start gap-2 font-display text-[clamp(1.15rem,1.7vw,1.45rem)] leading-[1.3] tracking-[-0.015em] text-ink">
                    <span>{h.title}</span>
                    {"href" in h && h.href ? <ArrowUpRight /> : null}
                  </h3>
                  <p className="mt-1.5 max-w-[70ch] text-[15px] leading-[1.6] text-muted">{h.meta}</p>
                </div>
              </>
            );
            return (
              <li
                key={h.title}
                className={`border-t border-hairline ${rise(listState)}`}
                style={listState === "play" ? { transitionDelay: `${i * 90}ms` } : undefined}
              >
                {"href" in h && h.href ? (
                  <a
                    href={h.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group grid gap-x-8 gap-y-2 py-6 transition-colors duration-500 hover:bg-ink/[0.025] sm:py-7 md:grid-cols-12"
                  >
                    {body}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                ) : (
                  <div className="grid gap-x-8 gap-y-2 py-6 sm:py-7 md:grid-cols-12">{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
