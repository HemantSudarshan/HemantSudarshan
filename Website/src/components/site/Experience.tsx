"use client";

import { experience, profile, resumeRequestHref } from "@/content/site";
import { useInView, type RevealState } from "@/lib/motion";

const DELIVERY_STEPS = [
  { title: "Map the problem with the customer", tag: "Discovery" },
  { title: "Design the flow", tag: "Flow" },
  { title: "Architect the system with senior developer review", tag: "Architecture" },
  { title: "Build it end to end with the product manager", tag: "Build" },
  { title: "Test the APIs in Postman", tag: "Postman" },
  { title: "Build CI/CD and deploy on Azure and AWS", tag: "Azure · AWS" },
  { title: "Check releases in Chrome DevTools", tag: "Chrome DevTools" },
];

/** Rows rise 20px and fade in, 90ms apart, once their list scrolls into view. */
function rise(state: RevealState) {
  if (state === "armed") return "opacity-0 translate-y-5";
  if (state === "play") return "opacity-100 translate-y-0 transition-[opacity,translate] duration-[850ms] ease-out-quart";
  return "";
}
const stagger = (state: RevealState, i: number) => (state === "play" ? { transitionDelay: `${i * 90}ms` } : undefined);

function ArrowUpRight({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3.5 8.5l5-5M4.5 3.5h4v4" />
    </svg>
  );
}

/** Experience rows plus the seven-step delivery process, Swiss-minimal on white. */
export function Experience() {
  const [headRef, headState] = useInView<HTMLDivElement>();
  const [rowsRef, rowsState] = useInView<HTMLOListElement>();
  const [stepsHeadRef, stepsHeadState] = useInView<HTMLDivElement>();
  const [stepsRef, stepsState] = useInView<HTMLOListElement>();

  return (
    <section id="experience" aria-labelledby="experience-title" className="relative isolate bg-white py-24 sm:py-32">
      <div
        aria-hidden="true"
        className="paper-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[760px] opacity-80"
        style={{
          maskImage: "radial-gradient(ellipse 80% 70% at 50% 38%, #000 18%, transparent 72%)",
          WebkitMaskImage: "radial-gradient(ellipse 80% 70% at 50% 38%, #000 18%, transparent 72%)",
        }}
      />

      <div className="mx-auto w-full max-w-[1280px] px-6 sm:px-8 lg:px-[clamp(32px,4vw,60px)]">
        <div ref={headRef} data-reveal={headState} className="max-w-[760px]">
          <p className="label-chrome text-muted">Experience</p>
          <h2 id="experience-title" className="display-2 mt-5 text-ink">
            From the first client call to production.
          </h2>
        </div>

        <ol ref={rowsRef} className="mt-14 border-b border-hairline sm:mt-20">
          {experience.map((job, i) => {
            const isCurrent = job.company === profile.company;
            return (
              <li
                key={`${job.company}-${job.period}`}
                className={`grid gap-x-8 gap-y-3 border-t border-hairline py-8 sm:py-10 md:grid-cols-12 ${rise(rowsState)}`}
                style={stagger(rowsState, i)}
              >
                <p className="label-chrome whitespace-nowrap text-muted md:col-span-3 md:pt-2.5">{job.period}</p>

                <div className="md:col-span-4">
                  <h3 className="font-display text-[clamp(1.4rem,2.1vw,1.85rem)] leading-[1.2] tracking-[-0.02em] text-ink">
                    {job.role}
                  </h3>
                  <p className="mt-1.5 text-[15px] font-medium text-ink-soft">
                    {isCurrent ? (
                      <a href={profile.companyUrl} target="_blank" rel="noopener noreferrer" className="link-draw">
                        {job.company}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    ) : (
                      job.company
                    )}
                  </p>
                </div>

                <div className="md:col-span-5 md:pt-1">
                  <p className="max-w-[60ch] text-[15px] leading-[1.65] text-muted">{job.summary}</p>

                  {"clientsNote" in job && job.clientsNote && (
                    <p className="mt-6 max-w-[60ch] border-l-2 border-meadow pl-4 text-[15px] leading-[1.65] text-ink-soft">
                      {job.clientsNote}
                    </p>
                  )}

                  {isCurrent && (
                    <a
                      href={resumeRequestHref}
                      className="group label-chrome mt-6 inline-flex items-center gap-2.5 border-b border-ink pb-1.5 text-ink transition-opacity duration-500 hover:opacity-70"
                    >
                      Request my resume
                      <ArrowUpRight className="size-3 transition-transform duration-500 ease-out-quart group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {/* Delivery process */}
        <div className="mt-24 grid gap-10 sm:mt-32 lg:grid-cols-12 lg:gap-8">
          <div ref={stepsHeadRef} data-reveal={stepsHeadState} className="lg:col-span-4">
            <div className="lg:sticky lg:top-32">
              <p className="label-chrome text-muted">Process</p>
              <h3 className="mt-5 font-display text-[clamp(1.75rem,2.6vw,2.35rem)] leading-[1.15] tracking-[-0.03em] text-ink">
                How I deliver a project
              </h3>
              <p className="mt-4 font-mono text-[13px] text-muted">
                {String(DELIVERY_STEPS.length).padStart(2, "0")} steps
              </p>
            </div>
          </div>

          <ol ref={stepsRef} className="border-b border-hairline lg:col-span-8">
            {DELIVERY_STEPS.map((step, i) => (
              <li key={step.title} className={`border-t border-hairline ${rise(stepsState)}`} style={stagger(stepsState, i)}>
                <div className="group -mx-3 grid grid-cols-[3rem_1fr] items-baseline gap-x-4 px-3 py-5 transition-colors duration-500 hover:bg-ink/[0.035] sm:-mx-4 sm:grid-cols-[4.5rem_1fr_auto] sm:px-4 sm:py-6">
                  <span className="font-mono text-[13px] tabular-nums text-muted transition-transform duration-500 ease-out-quart group-hover:translate-x-1">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="font-display text-[clamp(1.15rem,1.7vw,1.5rem)] leading-[1.3] tracking-[-0.015em] text-ink">
                    {step.title}
                  </span>
                  <span className="label-chrome hidden text-right text-muted transition-colors duration-500 group-hover:text-ink sm:block">
                    {step.tag}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
