"use client";

/* Plan's second tab: where each Awakener stands on the 16 enlighten steps, and
   the step past which further copies change little. A row opens that
   Awakener's details. */

import type { MetaAdvice } from "@/lib/pull-advice";
import type { UserRoster } from "@/lib/types";
import { stopGroups, stopRow, type StopCell, type StopTone } from "@/lib/plan-view";
import { REALM_COLOR, REALMS } from "./realm";

const TONE: Record<StopTone, string> = {
  warn: "font-semibold text-[var(--warn)]",
  done: "font-semibold text-[var(--gold-bright)]",
  past: "text-[var(--text)]",
  none: "text-[var(--text-muted)]",
};

const REALM_NAME: Record<string, string> = Object.fromEntries(REALMS.map((r) => [r.key, r.label]));

function cellClass(c: StopCell): string {
  if (c.current) {
    return `border-2 bg-[var(--text)] font-bold text-[var(--bg-2)] ${
      c.stop ? "border-[var(--gold-bright)]" : "border-[var(--text)]"
    }`;
  }
  if (c.stop) return "border-2 border-[var(--gold-bright)] font-bold text-[var(--gold-bright)]";
  return `border text-[var(--text-muted)] ${c.reached ? "bg-[#39434e]" : ""} ${
    c.floor ? "border-[var(--text)]" : "border-[var(--border)]"
  }`;
}

function Track({ cells }: { cells: StopCell[] }) {
  return (
    <span aria-hidden className="mt-1 flex gap-[2px]">
      {cells.map((c) => (
        <span
          key={c.total}
          className={`relative flex h-[22px] min-w-0 flex-1 items-center justify-center rounded-[3px] text-[10px] leading-none sm:text-[11px] ${cellClass(
            c,
          )}`}
        >
          {c.label}
          {c.breakpoint && (
            <span
              className={`absolute inset-x-0 bottom-0 h-[3px] ${
                c.current ? "bg-[var(--bg-2)]" : "bg-[var(--text-dim)]"
              }`}
            />
          )}
        </span>
      ))}
    </span>
  );
}

const key = "flex items-center gap-1.5 whitespace-nowrap";
const swatch = "inline-block h-[14px] w-[18px] rounded-[3px]";

export default function PlanStops({
  advice,
  roster,
  ownedOnly,
  onOwnedOnly,
  onOpen,
}: {
  advice: MetaAdvice;
  roster: UserRoster;
  /** Kept by the Plan section, so the choice survives a change of tab. */
  ownedOnly: boolean;
  onOwnedOnly: (value: boolean) => void;
  onOpen?: (awakenerId: string) => void;
}) {
  const rows = advice.breakpoints.map((b) => {
    const entry = roster.awakeners[b.awakenerId];
    return stopRow(
      b,
      entry?.owned
        ? { slot: entry.enlightenSlot ?? "E0", copies: entry.enlightenCopies ?? 0 }
        : undefined,
    );
  });
  const groups = stopGroups(rows, ownedOnly);

  return (
    <section aria-label="Where to stop">
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <h2 className="font-title text-[18px] font-bold leading-tight text-[var(--text)]">
          Where to stop
        </h2>
        <label className="flex cursor-pointer items-center gap-2 text-[14px] text-[var(--text)]">
          <input
            type="checkbox"
            checked={ownedOnly}
            onChange={(e) => onOwnedOnly(e.target.checked)}
            className="h-[18px] w-[18px] accent-[var(--gold)]"
          />
          Owned only
        </label>
      </div>
      <p className="mt-1 text-[14px] leading-[1.4] text-[var(--text-muted)]">
        Each Awakener&apos;s 16 enlighten steps, from E0 to AA.
      </p>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--text-muted)]">
        <span className={key}>
          <span className={`${swatch} bg-[var(--text)]`} />
          where you are
        </span>
        <span className={key}>
          <span className={`${swatch} border-2 border-[var(--gold-bright)]`} />
          stopping point
        </span>
        <span className={key}>
          <span className={`${swatch} border border-[var(--text)]`} />
          needed to work well
        </span>
        <span className={key}>
          <span
            className={`${swatch} border border-[var(--border)] shadow-[inset_0_-3px_0_var(--text-dim)]`}
          />
          breakpoint
        </span>
      </div>

      {groups.length === 0 && (
        <p className="mt-4 text-[14px] text-[var(--text-muted)]">No owned Awakener to show.</p>
      )}

      {groups.map((g) => (
        <section key={g.realm} aria-label={`${REALM_NAME[g.realm] ?? g.realm} stopping points`}>
          <h3 className="font-title mb-1 mt-4 flex items-center text-[16px] font-bold text-[var(--text)]">
            <span
              aria-hidden
              className="mr-2 inline-block h-[10px] w-[10px]"
              style={{ background: REALM_COLOR[g.realm] ?? "var(--text-dim)" }}
            />
            {REALM_NAME[g.realm] ?? g.realm}
            <span className="ml-2 font-sans text-[14px] font-normal text-[var(--text-muted)]">
              {g.rows.length}
            </span>
          </h3>
          <ul className="grid grid-cols-1 gap-x-8 xl:grid-cols-2">
            {g.rows.map((r) => (
              <li key={r.id} className="border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => onOpen?.(r.id)}
                  aria-label={`${r.name}. ${r.now}. ${r.status}`}
                  className="flex w-full items-start gap-2.5 px-1 py-2 text-left transition-colors hover:bg-[var(--panel)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/assets/portraits/${r.id}.webp`}
                    alt=""
                    loading="lazy"
                    className={`h-[52px] w-[40px] flex-none rounded object-cover object-top ${
                      r.owned ? "" : "opacity-40 grayscale"
                    }`}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
                    }}
                  />
                  <span className="min-w-0 flex-1 text-[13px] leading-[1.3]">
                    <span className="flex items-baseline gap-2">
                      <span className="text-[15px] font-semibold text-[var(--text)]">{r.name}</span>
                      <span className="text-[var(--text-muted)]">{r.now}</span>
                    </span>
                    <Track cells={r.track} />
                    <span className="mt-1 block">
                      <span className={TONE[r.tone]}>{r.status}</span>{" "}
                      <span className="text-[var(--text-muted)]">{r.levelFirst}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
