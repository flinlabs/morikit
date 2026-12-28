"use client";

/* One tab per team, above the board: the teams Generate gave, or the five
   D-Tide boards. Each shows the team's number, a square per realm on it, and
   its score. Picking a tab puts that team on the board, whole: members,
   wheels, covenants and posse. */

import type { Realm } from "@/lib/types";
import { scoreText } from "@/lib/score-scale";
import { REALM_COLOR } from "./realm";

/** The order realms are listed in. */
export const REALM_ORDER: Realm[] = ["CHAOS", "AEQUOR", "CARO", "ULTRA"];

export interface TeamTab {
  /** Realms on the team, in the order they are shown. */
  realms: Realm[];
  /** Raw score, or undefined while the board is empty or not scored yet. */
  score?: number;
  /** The board no longer matches what Generate gave. */
  edited: boolean;
  /** Member names, for the tooltip and for screen readers. None means the board is empty. */
  names: string[];
  /** Names of the members pinned to this team. */
  pinned?: string[];
}

const REALM_NAME: Record<Realm, string> = {
  CHAOS: "Chaos",
  AEQUOR: "Aequor",
  CARO: "Caro",
  ULTRA: "Ultra",
};

export default function TeamTabs({
  tabs,
  active,
  onPick,
  label = "Generated teams",
}: {
  tabs: TeamTab[];
  active: number;
  onPick: (index: number) => void;
  /** What the row of tabs is, for screen readers. */
  label?: string;
}) {
  // Five tabs across a phone leave no room for the realm squares.
  const tight = tabs.length > 4;
  return (
    <div
      role="group"
      aria-label={label}
      className="mb-3 grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((t, i) => {
        const pressed = i === active;
        const empty = t.names.length === 0;
        const pins = t.pinned?.length ? `Pinned: ${t.pinned.join(", ")}` : "";
        return (
          <button
            key={i}
            type="button"
            aria-pressed={pressed}
            title={[t.names.join(", "), pins].filter(Boolean).join(". ") || undefined}
            onClick={() => onPick(i)}
            className={`grid min-h-[48px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1.5 gap-y-1 rounded-md border bg-[var(--panel)] ${
              tight ? "px-1.5 sm:px-2" : "px-2"
            } py-1.5 text-left text-[var(--text)] transition-colors sm:flex sm:min-h-[38px] sm:gap-2 sm:px-2.5 sm:py-0 ${
              pressed
                ? "border-[var(--text)]"
                : "border-[var(--border)] hover:border-[var(--border-bright)]"
            }`}
          >
            <span className="col-span-2 whitespace-nowrap text-[14px] font-bold leading-none">
              Team {i + 1}
            </span>
            <span className="flex min-w-0 flex-1 items-center gap-[3px]">
              {t.realms.map((r) => (
                <span
                  key={r}
                  title={REALM_NAME[r]}
                  className={`h-[10px] w-[10px] flex-none rounded-[2px] ${tight ? "hidden sm:block" : ""}`}
                  style={{ background: REALM_COLOR[r] }}
                />
              ))}
              <span className="sr-only">
                {[t.realms.map((r) => REALM_NAME[r]).join(" and "), pins]
                  .filter(Boolean)
                  .join(". ")}
              </span>
              {t.edited && (
                <>
                  <span className="sr-only">Edited by hand</span>
                  <span
                    aria-hidden
                    className="ml-1 truncate text-[13px] leading-none text-[var(--text-muted)]"
                  >
                    <span className="lg:hidden">Edited</span>
                    <span className="hidden lg:inline">Edited by hand</span>
                  </span>
                </>
              )}
            </span>
            {empty ? (
              <span className="text-[13px] leading-none text-[var(--text-muted)]">Empty</span>
            ) : (
              t.score !== undefined && (
                <span className="font-title text-[15px] leading-none">{scoreText(t.score)}</span>
              )
            )}
          </button>
        );
      })}
    </div>
  );
}
