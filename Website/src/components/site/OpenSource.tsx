"use client";

import { openSource } from "@/content/site";
import { useInView, type RevealState } from "@/lib/motion";

const ALL_MERGED_PRS =
  "https://github.com/search?q=is%3Apr+is%3Amerged+author%3AHemantSudarshan+-user%3AHemantSudarshan+-org%3ADhumitech&type=pullrequests";

const totalPrs = openSource.reduce((n, p) => n + p.prs.length, 0);

/** Rows rise 20px and fade in, 90ms apart, once the list scrolls into view. */
function rise(state: RevealState) {
  if (state === "armed") return "opacity-0 translate-y-5";
  if (state === "play") return "opacity-100 translate-y-0 transition-[opacity,translate] duration-[850ms] ease-out-quart";
  return "";
}

function ArrowUpRight({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3.5 8.5l5-5M4.5 3.5h4v4" />
    </svg>
  );
}

/** Merged upstream pull requests, one hairline row per project. */
export function OpenSource() {
  const [headRef, headState] = useInView<HTMLDivElement>();
  const [rowsRef, rowsState] = useInView<HTMLOListElement>();

  return (
    <section id="open-source" aria-labelledby="open-source-title" className="relative bg-white py-24 sm:py-32">
      <div className="mx-auto w-full max-w-[1280px] px-6 sm:px-8 lg:px-[clamp(32px,4vw,60px)]">
        <div
          ref={headRef}
          data-reveal={headState}
          className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between md:gap-12"
        >
          <div className="max-w-[760px]">
            <p className="label-chrome text-muted">Open source</p>
            <h2 id="open-source-title" className="display-2 mt-5 text-ink">
              {totalPrs} merged pull requests across {openSource.length} projects.
            </h2>
          </div>
          <a
            href={ALL_MERGED_PRS}
            target="_blank"
            rel="noopener noreferrer"
            className="group label-chrome inline-flex shrink-0 items-center gap-2.5 self-start border-b border-ink pb-1.5 text-ink transition-opacity duration-500 hover:opacity-70 md:self-auto md:mb-2"
          >
            All merged PRs on GitHub
            <ArrowUpRight className="size-3 transition-transform duration-500 ease-out-quart group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>

        <ol ref={rowsRef} className="mt-14 border-b border-hairline sm:mt-20">
          {openSource.map((item, i) => (
            <li
              key={item.repo}
              className={`border-t border-hairline ${rise(rowsState)}`}
              style={rowsState === "play" ? { transitionDelay: `${i * 90}ms` } : undefined}
            >
              <div className="group/row -mx-3 grid gap-x-8 gap-y-3 px-3 py-7 transition-colors duration-500 hover:bg-ink/[0.035] sm:-mx-4 sm:px-4 sm:py-8 md:grid-cols-12 md:items-baseline">
                <div className="md:col-span-4">
                  <h3 className="font-display text-[clamp(1.35rem,2vw,1.75rem)] leading-[1.2] tracking-[-0.02em] text-ink">
                    {item.project}
                  </h3>
                  <p className="mt-1.5 font-mono text-[12.5px] text-muted">
                    {item.repo}
                    <span aria-hidden="true"> · </span>
                    <span className="sr-only">, </span>
                    {item.prs.length} {item.prs.length === 1 ? "PR" : "PRs"}
                  </p>
                </div>

                <p className="max-w-[54ch] text-[15px] leading-[1.6] text-muted transition-colors duration-500 group-hover/row:text-ink-soft md:col-span-5">
                  {item.detail}
                </p>

                <ul className="flex flex-wrap gap-2 md:col-span-3 md:justify-end" aria-label={`${item.project} pull requests`}>
                  {item.prs.map((n) => (
                    <li key={n}>
                      <a
                        href={`https://github.com/${item.repo}/pull/${n}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${item.project} pull request #${n} (opens in a new tab)`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 font-mono text-[13px] tabular-nums text-ink transition-colors duration-300 hover:border-moss/40 hover:bg-sage"
                      >
                        #{n}
                        <ArrowUpRight className="size-2.5 text-muted transition-transform duration-500 ease-out-quart group-hover/row:-translate-y-0.5 group-hover/row:translate-x-0.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
