"use client";

/* The Roster's Selectors tab: how many of each selector the player holds.
   Plan reads these to say which picks can be had now. */

import { useRosterStore } from "@/lib/store";
import type { AcquisitionItem } from "@/lib/acquisition";
import { selectorGroups, selectorLine, selectorsHeldText } from "@/lib/roster-view";

const MAX = 999;

const step =
  "flex h-[34px] w-[34px] flex-none items-center justify-center rounded border border-[var(--border)] bg-[var(--bg-3)] text-[16px] font-semibold leading-none text-[var(--text)] transition hover:border-[var(--border-bright)] disabled:cursor-default disabled:opacity-35 disabled:hover:border-[var(--border)]";

export default function RosterSelectors({
  items,
  ready,
}: {
  items: AcquisitionItem[];
  /** False until the saved collection has loaded, so nothing flashes as empty. */
  ready: boolean;
}) {
  const counts = useRosterStore((s) => s.roster.currencies);
  const setCurrency = useRosterStore((s) => s.setCurrency);
  const groups = selectorGroups(items);

  return (
    <div>
      <p className="text-[14px] leading-[1.4] text-[var(--text-muted)]">
        Optional. Plan uses these to show which picks you can get now.{" "}
        {ready && <span className="text-[var(--text)]">{selectorsHeldText(counts)}.</span>}
      </p>
      <div className="grid grid-cols-1 gap-x-9 lg:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <section key={g.label} aria-label={g.label}>
            <h2 className="font-title mb-1 mt-4 text-[16px] font-bold text-[var(--text)]">
              {g.label}{" "}
              <span className="font-sans text-[14px] font-normal text-[var(--text-muted)]">
                {g.items.length}
              </span>
            </h2>
            <ul>
              {g.items.map((item) => {
                const held = ready ? (counts?.[item.slug] ?? 0) : 0;
                return (
                  <li
                    key={item.slug}
                    className="flex items-center gap-2 border-t border-[var(--border)] py-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold leading-[1.25] text-[var(--text)]">
                        {item.name}
                      </span>
                      <span className="block text-[13px] leading-[1.35] text-[var(--text-muted)]">
                        {selectorLine(item)}
                      </span>
                    </span>
                    <button
                      type="button"
                      className={step}
                      disabled={held <= 0}
                      onClick={() => setCurrency(item.slug, held - 1)}
                      aria-label={`One fewer ${item.name}`}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={MAX}
                      value={held}
                      onChange={(e) =>
                        setCurrency(
                          item.slug,
                          Math.max(0, Math.min(MAX, Math.floor(Number(e.target.value)) || 0)),
                        )
                      }
                      aria-label={`${item.name} held`}
                      className={`h-[34px] w-[48px] flex-none rounded border border-[var(--border)] bg-[var(--panel)] px-1 text-center text-[15px] font-semibold tabular-nums [appearance:textfield] focus:border-[var(--gold)] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
                        held > 0 ? "text-[var(--text)]" : "text-[var(--text-dim)]"
                      }`}
                    />
                    <button
                      type="button"
                      className={step}
                      disabled={held >= MAX}
                      onClick={() => setCurrency(item.slug, held + 1)}
                      aria-label={`One more ${item.name}`}
                    >
                      +
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
