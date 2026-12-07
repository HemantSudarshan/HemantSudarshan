"use client";

import type { CSSProperties } from "react";
import { stack } from "@/content/site";
import { useInView } from "@/lib/motion";

const ALL_ITEMS = stack.flatMap((group) => group.items);

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/** One copy of the marquee strip: every tool, separated by a small pixel tile. */
function MarqueeCopy() {
  return (
    <div className="flex shrink-0 items-center">
      {ALL_ITEMS.map((item, i) => (
        <span key={`${item}-${i}`} className="flex items-center">
          <span className="whitespace-nowrap px-6 font-display text-[clamp(2.5rem,6vw,5.25rem)] leading-[1.15] tracking-[-0.035em] text-ink/[0.12] sm:px-9">
            {item}
          </span>
          <span className="size-2.5 shrink-0 rounded-[3px] bg-meadow/60 sm:size-3" />
        </span>
      ))}
    </div>
  );
}

export function Stack() {
  const [listRef, anim] = useInView<HTMLUListElement>();

  return (
    <section id="stack" aria-labelledby="stack-title" className="relative overflow-hidden bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-3xl px-6 text-center">
        <p className="eyebrow">Tools and platforms</p>
        <h2 id="stack-title" className="display-2 mt-6">
          The stack I ship with.
        </h2>
      </div>

      <ul ref={listRef} data-anim={anim} className="mx-auto mt-14 max-w-[1100px] px-6 sm:mt-16">
        {stack.map((group, i) => (
          <li
            key={group.area}
            className="anim-child grid gap-4 border-t border-hairline py-6 last:border-b sm:grid-cols-[200px_1fr] sm:gap-8 sm:py-7"
            style={delay(i * 90)}
          >
            <h3 className="label-chrome pt-0 text-muted sm:pt-3">{group.area}</h3>
            <ul className="flex flex-wrap gap-2 sm:gap-2.5">
              {group.items.map((item) => (
                <li
                  key={item}
                  className="rounded-full border border-hairline bg-white px-4 py-2 text-[15px] font-medium text-ink/85 transition-colors duration-200 hover:border-sage hover:bg-sage hover:text-ink"
                >
                  {item}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      {/* Texture: a slow marquee of every tool. Decorative (the list above is the content). */}
      <div
        aria-hidden="true"
        className="mt-20 select-none overflow-hidden py-2 motion-reduce:hidden sm:mt-24 [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]"
      >
        <div className="flex w-max animate-[ax-marquee_180s_linear_infinite] hover:[animation-play-state:paused]">
          <MarqueeCopy />
          <MarqueeCopy />
        </div>
      </div>
    </section>
  );
}
