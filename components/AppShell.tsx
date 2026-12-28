"use client";

/* The frame every section sits in.

   On a wide screen the sections are a rail down the left side, under the logo.
   On a phone they are a bar along the bottom, where a thumb reaches, and the
   logo moves into the header. The header names the section you are in and
   holds the Keeper level, the quick start guide and the Collection menu.

   The page still scrolls as one document. The rail, the header and the bottom
   bar stay put, below every dialog and menu. */

import type { ReactNode } from "react";

export type SectionKey = "teams" | "inventory" | "meta" | "covenants";

const icon = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  "aria-hidden": true,
} as const;

export const SECTIONS: { key: SectionKey; label: string; icon: ReactNode }[] = [
  {
    key: "teams",
    label: "Build",
    icon: (
      <svg {...icon}>
        <rect x="3" y="4" width="4" height="16" />
        <rect x="10" y="4" width="4" height="16" />
        <rect x="17" y="4" width="4" height="16" />
      </svg>
    ),
  },
  {
    key: "inventory",
    label: "Roster",
    icon: (
      <svg {...icon}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
      </svg>
    ),
  },
  {
    key: "meta",
    label: "Plan",
    icon: (
      <svg {...icon}>
        <path d="M4 6h10M4 12h16M4 18h7" />
      </svg>
    ),
  },
  {
    key: "covenants",
    label: "Covenants",
    icon: (
      <svg {...icon}>
        <path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" />
        <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
      </svg>
    ),
  },
];

export default function AppShell({
  section,
  onSection,
  ownedText,
  tools,
  guide,
  menu,
  children,
}: {
  section: SectionKey;
  onSection: (key: SectionKey) => void;
  /** How much of the collection is owned, shown beside the title on a wide screen. */
  ownedText?: string;
  /** Controls that apply everywhere, such as the Keeper level. */
  tools?: ReactNode;
  /** The quick start guide's button. */
  guide?: ReactNode;
  /** The menu at the far end of the header. */
  menu?: ReactNode;
  children: ReactNode;
}) {
  const title = SECTIONS.find((s) => s.key === section)?.label ?? "";

  return (
    <div className="min-h-screen md:pl-[72px]">
      <nav
        aria-label="Sections"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--border)] bg-[var(--bg-2)] pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:flex md:w-[72px] md:flex-col md:items-center md:gap-1 md:border-r md:border-t-0 md:py-1.5"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/logo.webp"
          alt="Morikit"
          title="Morikit"
          width={52}
          height={52}
          className="mb-1.5 hidden h-[52px] w-[52px] rounded-[10px] md:block"
        />
        {SECTIONS.map((s) => {
          const current = s.key === section;
          return (
            <button
              key={s.key}
              type="button"
              aria-current={current ? "page" : undefined}
              onClick={() => onSection(s.key)}
              className={`relative flex h-[60px] w-full flex-col items-center justify-center gap-1 text-[12px] font-semibold leading-none transition-colors md:w-[72px] ${
                current
                  ? "text-[var(--text)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {current && (
                <span
                  aria-hidden
                  className="absolute inset-x-4 top-0 h-[2px] bg-[var(--text)] md:inset-x-auto md:-right-px md:bottom-2 md:top-2 md:h-auto md:w-[2px]"
                />
              )}
              {s.icon}
              {s.label}
            </button>
          );
        })}
      </nav>

      <header className="sticky top-0 z-30 flex h-[56px] items-center gap-2 border-b border-[var(--border)] bg-[var(--bg-2)] pl-2.5 pr-2 md:h-[52px] md:gap-3.5 md:px-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/logo.webp"
          alt="Morikit"
          width={38}
          height={38}
          className="h-[38px] w-[38px] flex-none rounded-lg md:hidden"
        />
        <h1 className="font-title text-[20px] leading-none text-[var(--text)]">{title}</h1>
        {ownedText && (
          <span className="hidden whitespace-nowrap text-[14px] text-[var(--text-muted)] lg:inline">
            {ownedText}
          </span>
        )}
        <span className="flex-1" />
        {tools}
        {guide}
        {menu}
      </header>

      {/* Room for the bottom bar on a phone, so the last line is never under it. */}
      <div className="pb-[calc(60px+env(safe-area-inset-bottom))] md:pb-0">{children}</div>
    </div>
  );
}
