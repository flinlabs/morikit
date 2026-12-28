"use client";

/* Plan's first tab: what to pull or enlighten next, best first. Each row says
   what to do, how many copies it takes, what it adds to the best team, and
   whether a held selector can get it. A row opens that Awakener's details. */

import type { MetaAdvice } from "@/lib/pull-advice";
import type { UserRoster } from "@/lib/types";
import { pullRow, roleGapText } from "@/lib/plan-view";
import { REALM_COLOR } from "./realm";

export default function PlanPulls({
  advice,
  roster,
  onOpen,
}: {
  advice: MetaAdvice;
  roster: UserRoster;
  onOpen?: (awakenerId: string) => void;
}) {
  const rows = advice.pullTargets.map((t) => {
    const entry = roster.awakeners[t.awakenerId];
    return pullRow(
      t,
      entry?.owned
        ? { slot: entry.enlightenSlot ?? "E0", copies: entry.enlightenCopies ?? 0 }
        : undefined,
    );
  });
  const gaps = roleGapText(advice.roleGaps);

  return (
    <section aria-label="Pull or enlighten next">
      <h2 className="font-title text-[18px] font-bold leading-tight text-[var(--text)]">
        Pull or enlighten next
      </h2>
      <p className="mt-1 text-[14px] leading-[1.4] text-[var(--text-muted)]">
        Ranked by how much each option improves the best team you can field.
      </p>
      {gaps && (
        <p className="mt-2 text-[14px] font-semibold leading-[1.4] text-[var(--text)]">{gaps}</p>
      )}
      {rows.length === 0 && (
        <p className="mt-4 text-[14px] text-[var(--text-muted)]">
          No pull or enlighten to suggest right now.
        </p>
      )}

      <ol className="mt-2 grid grid-cols-1 gap-x-9 xl:grid-cols-2">
        {rows.map((r, i) => (
          <li key={r.id} className="border-t border-[var(--border)]">
            <button
              type="button"
              onClick={() => onOpen?.(r.id)}
              aria-label={`${r.name}: details`}
              className="flex w-full items-start gap-2.5 px-1 py-2.5 text-left transition-colors hover:bg-[var(--panel)] sm:gap-3"
            >
              <span className="font-title w-[22px] flex-none pt-0.5 text-center text-[17px] font-bold text-[var(--text-muted)]">
                {i + 1}
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/assets/portraits/${r.id}.webp`}
                alt=""
                loading="lazy"
                className={`h-[76px] w-[56px] flex-none rounded-md object-cover object-top ${
                  r.owned ? "" : "opacity-45 grayscale"
                }`}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
                }}
              />
              <span className="min-w-0 flex-1 text-[14px] leading-[1.4]">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-title text-[16px] font-bold leading-tight text-[var(--text)]">
                    <span
                      aria-hidden
                      className="mr-[7px] inline-block h-[10px] w-[10px]"
                      style={{ background: REALM_COLOR[r.realm] ?? "var(--text-dim)" }}
                    />
                    {r.name}
                  </span>
                  {!r.owned && <span className="text-[13px] text-[var(--warn)]">Not owned</span>}
                  {r.gain && (
                    <span className="font-title ml-auto whitespace-nowrap text-[14px] font-bold text-[var(--gold-bright)]">
                      {r.gain} team score
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block font-semibold text-[var(--text)]">
                  {r.action} <span className="font-normal">{r.stop}</span>
                </span>
                <span className="block text-[var(--text-muted)]">{r.reasons.join(" ")}</span>
                {r.route && <span className="block text-[var(--text)]">{r.route}</span>}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
