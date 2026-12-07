import type { ReactNode } from "react";
import { profile } from "@/content/site";

const SECTIONS = [
  { href: "#work", label: "Work" },
  { href: "#approach", label: "Approach" },
  { href: "#outlook", label: "Outlook" },
  { href: "#experience", label: "Experience" },
  { href: "#open-source", label: "Open source" },
  { href: "#stack", label: "Stack" },
];

/* Simple original glyphs (not brand marks) for the social buttons. */
const glyphText = "font-display font-semibold leading-none tracking-[-0.03em]";

const GLYPHS: Record<string, ReactNode> = {
  // A branch: two commits and a merge line.
  GitHub: (
    <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
      <circle cx="6" cy="4.5" r="2" />
      <circle cx="6" cy="15.5" r="2" />
      <circle cx="14" cy="7" r="2" />
      <path d="M6 6.5v7M14 9c0 3.5-8 2.5-8 4.5" />
    </svg>
  ),
  LinkedIn: <span className={`${glyphText} text-[17px]`}>in</span>,
  Kaggle: <span className={`${glyphText} text-[19px]`}>k</span>,
  // A smiling face.
  "Hugging Face": (
    <svg viewBox="0 0 20 20" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="10" cy="10" r="7.5" />
      <path d="M6.8 11.6c1.6 2.2 4.8 2.2 6.4 0" />
      <circle cx="7.4" cy="8" r="0.6" fill="currentColor" />
      <circle cx="12.6" cy="8" r="0.6" fill="currentColor" />
    </svg>
  ),
};

function initials(label: string) {
  return label
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
}

function ArrowIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} fill="none" aria-hidden="true">
      <path d="M4.5 11.5l7-7M5.5 4.5h6v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Small pixel-tile mark used beside the wordmark. */
function Mark() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <rect x="1" y="1" width="10" height="10" rx="2.4" fill="var(--color-moss)" />
      <rect x="13" y="1" width="10" height="10" rx="2.4" fill="var(--color-meadow)" />
      <rect x="1" y="13" width="10" height="10" rx="2.4" fill="var(--color-meadow)" />
      <rect x="13" y="13" width="10" height="10" rx="2.4" fill="var(--color-moss)" />
    </svg>
  );
}

export function Footer() {
  const mailto = `mailto:${profile.email}`;

  return (
    <footer className="px-3 pb-3 pt-3 sm:px-4 sm:pb-4">
      <div className="rounded-[36px] bg-mist p-3 sm:rounded-[48px] sm:p-5 lg:p-6">
        {/* Ticket banner */}
        <div className="ticket rounded-[28px] bg-meadow px-7 py-11 sm:rounded-[34px] sm:px-12 sm:py-14 lg:px-16 lg:py-16">
          <div className="flex flex-col gap-9 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow">Open to new projects</p>
              <h2
                className="display-2 mt-6"
                style={{ fontSize: "clamp(2.3rem, 4.4vw, 3.6rem)", lineHeight: 1.08 }}
              >
                <span className="block">{profile.tagline[0]}</span>
                <span className="block">
                  {profile.tagline[1]} <em className="text-moss">{profile.tagline[2]}</em>
                </span>
              </h2>
            </div>
            <a
              href={mailto}
              className="inline-flex h-14 shrink-0 items-center gap-3 self-start rounded-full bg-moss px-7 text-[16px] font-semibold text-white transition-[background-color,transform] duration-200 hover:bg-moss-deep active:scale-[0.98] sm:h-16 sm:px-8 sm:text-[17px] lg:self-auto"
            >
              Start a conversation
              <ArrowIcon />
            </a>
          </div>
        </div>

        {/* Columns */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 px-4 pb-2 pt-14 sm:px-8 sm:pt-16 lg:grid-cols-[1.6fr_1fr_1fr] lg:px-10">
          <div className="col-span-2 lg:col-span-1">
            <p className="flex items-center gap-3 font-display text-[26px] font-medium leading-none tracking-[-0.035em] text-ink sm:text-[30px]">
              <Mark />
              {profile.name}
            </p>
            <p className="mt-6 max-w-[38ch] text-[16px] leading-relaxed text-muted">
              {profile.role} at {profile.company}, based in {profile.location}.
            </p>
            <ul className="mt-8 flex flex-wrap gap-3">
              {profile.links.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${link.label} (opens in a new tab)`}
                    title={link.label}
                    className="grid size-[52px] place-items-center rounded-full bg-white text-ink shadow-[0_1px_2px_rgb(20_23_15/0.06)] transition-[background-color,translate] duration-200 hover:-translate-y-0.5 hover:bg-sage"
                  >
                    <span aria-hidden="true" className="grid place-items-center">
                      {GLYPHS[link.label] ?? <span className={`${glyphText} text-[15px]`}>{initials(link.label)}</span>}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <nav aria-labelledby="footer-sections">
            <p id="footer-sections" className="text-[15px] font-medium text-ink">
              Sections
            </p>
            <ul className="mt-5 space-y-3.5">
              {SECTIONS.map((s) => (
                <li key={s.href}>
                  <a href={s.href} className="link-draw text-[16px] text-ink/70 hover:text-moss">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="footer-elsewhere">
            <p id="footer-elsewhere" className="text-[15px] font-medium text-ink">
              Elsewhere
            </p>
            <ul className="mt-5 space-y-3.5">
              {profile.links.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-1.5 text-[16px] text-ink/70 transition-colors hover:text-moss"
                  >
                    <span className="link-draw">{link.label}</span>
                    <span className="opacity-60 transition-[translate,opacity] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100">
                      <ArrowIcon size={13} />
                    </span>
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
              ))}
              <li>
                <a href={mailto} className="link-draw text-[16px] text-ink/70 hover:text-moss">
                  Email
                </a>
              </li>
            </ul>
          </nav>
        </div>

        {/* Bottom bar */}
        <div className="mt-14 flex flex-col gap-2 border-t border-hairline px-4 pb-3 pt-6 text-[14px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <p>&copy; 2027 {profile.name}</p>
          <p>Built with Next.js, deployed on Vercel.</p>
        </div>
      </div>
    </footer>
  );
}
