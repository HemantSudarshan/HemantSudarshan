import { resumeRequestHref } from "@/content/site";

const EASE_EXPO = "cubic-bezier(0.22, 1, 0.36, 1)";

const LINKS = [
  { href: "#work", label: "Work" },
  { href: "#approach", label: "Approach" },
  { href: "#outlook", label: "Outlook" },
  { href: "#experience", label: "Experience" },
  { href: "#contact", label: "Contact" },
];

/*
 * The mark: a sprout drawn on a 7 x 7 pixel grid. A stem rises from a row of soil and
 * opens into two leaves, the right one larger, each with a meadow-green tip.
 * [column, row, tone] where tone 0 = moss, 1 = meadow, 2 = moss-deep, 3 = ink.
 */
const MARK: [number, number, 0 | 1 | 2 | 3][] = [
  [5, 0, 0], [6, 0, 1],
  [0, 1, 1], [1, 1, 0], [4, 1, 0], [5, 1, 0], [6, 1, 0],
  [0, 2, 0], [1, 2, 0], [2, 2, 0], [4, 2, 0], [5, 2, 0],
  [2, 3, 2], [3, 3, 2], [4, 3, 2],
  [3, 4, 2],
  [3, 5, 2],
  [2, 6, 3], [3, 6, 3], [4, 6, 3],
];
const TONES = ["var(--color-moss)", "var(--color-meadow)", "var(--color-moss-deep)", "var(--color-ink)"];

function SproutMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true" focusable="false">
      {MARK.map(([c, r, tone]) => (
        <rect key={`${c}-${r}`} x={c * 4 + 0.2} y={r * 4 + 0.2} width={3.6} height={3.6} rx={0.9} fill={TONES[tone]} />
      ))}
    </svg>
  );
}

/** Fixed, centred floating pill navigation. */
export function Nav() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-4 sm:pt-7 lg:pt-10">
      <nav
        aria-label="Primary"
        className="pointer-events-auto flex items-center justify-between gap-5 rounded-full border border-black/[0.07] bg-white/85 py-1 pr-1 pl-4 shadow-[0_12px_32px_-16px_rgba(20,23,15,0.3)] backdrop-blur-md motion-reduce:animate-none! sm:gap-10 sm:pl-5 lg:gap-8 xl:gap-12"
        style={{ animation: `ax-drop 0.9s ${EASE_EXPO} 120ms both` }}
      >
        <a
          href="#top"
          className="group flex items-center gap-2 rounded-full py-1 pr-1 text-ink"
          aria-label="Hemant Sudarshan, back to top"
        >
          <SproutMark className="size-7 transition-transform duration-500 ease-out-expo group-hover:-translate-y-0.5 sm:size-8" />
          <span className="font-display text-[26px] leading-none font-medium tracking-[-0.035em] sm:text-[31px]">
            hemant
          </span>
        </a>

        <ul className="hidden items-center gap-0.5 lg:flex">
          {LINKS.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                className="block rounded-full px-3.5 py-2 text-[15px] font-medium text-ink/75 transition-colors duration-150 hover:bg-sage hover:text-ink"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <a
          href={resumeRequestHref}
          className="group inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-moss px-4 text-[15px] font-semibold text-white transition-[background-color,scale] duration-200 hover:bg-moss-deep active:scale-[0.98] sm:h-12 sm:px-5 sm:text-[17px]"
        >
          Request resume
          <svg
            viewBox="0 0 16 16"
            className="size-3.5 transition-transform duration-300 ease-out-expo group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M4.5 11.5 11.5 4.5M6 4.5h5.5V10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>
      </nav>
    </header>
  );
}
