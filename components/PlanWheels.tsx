"use client";

/* Plan's third tab: best in slot wheels for the Awakeners the player's teams
   use, which the player does not own or owns below the stars they work from.
   The wheel opens its details, and each small portrait opens that Awakener. */

import type { MetaAdvice } from "@/lib/pull-advice";
import { wheelRow } from "@/lib/plan-view";

const hide = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.style.visibility = "hidden";
};

export default function PlanWheels({
  advice,
  onOpenWheel,
  onOpenAwakener,
}: {
  advice: MetaAdvice;
  onOpenWheel?: (wheelId: string) => void;
  onOpenAwakener?: (awakenerId: string) => void;
}) {
  const rows = advice.wheelTargets.map(wheelRow);

  return (
    <section aria-label="Wheels to chase">
      <h2 className="font-title text-[18px] font-bold leading-tight text-[var(--text)]">
        Wheels to chase
      </h2>
      <p className="mt-1 text-[14px] leading-[1.4] text-[var(--text-muted)]">
        Best in slot wheels for the Awakeners your teams use, which you do not own yet or own below
        the stars they work best from.
      </p>

      {rows.length === 0 && (
        <p className="mt-4 text-[14px] text-[var(--text-muted)]">
          You own every best in slot wheel for the Awakeners your teams use.
        </p>
      )}

      <ol className="mt-3 grid grid-cols-1 gap-x-9 xl:grid-cols-2">
        {rows.map((r) => (
          <li key={r.id} className="flex gap-3 border-t border-[var(--border)] px-1 py-2.5">
            <button
              type="button"
              onClick={() => onOpenWheel?.(r.id)}
              aria-label={`${r.name}, details`}
              className="h-[105px] w-[52px] flex-none overflow-hidden rounded bg-[var(--bg-3)] transition-opacity hover:opacity-80"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/assets/wheels/${r.id}.webp`}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
                onError={hide}
              />
            </button>
            <div className="min-w-0 flex-1 text-[13px] leading-[1.35]">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <button
                  type="button"
                  onClick={() => onOpenWheel?.(r.id)}
                  className="font-title text-left text-[16px] font-bold leading-[1.25] text-[var(--text)] hover:underline"
                >
                  {r.name}
                </button>
                <span className="text-[var(--text-muted)]">{r.rarity}</span>
                <span className={r.owned ? "text-[var(--text-muted)]" : "text-[var(--warn)]"}>
                  {r.status}
                </span>
              </div>
              <p className="mt-0.5 text-[14px] text-[var(--text)]">
                <span className="font-semibold">{r.action}</span> {r.floor}
              </p>
              <p className="text-[var(--text-muted)]">{r.reason}</p>
              {r.route && <p className="text-[var(--text)]">{r.route}</p>}
              <ul
                aria-label={`Awakeners who want ${r.name}`}
                className="mt-1.5 flex flex-wrap gap-1.5"
              >
                {r.wantedBy.map((u) => (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => onOpenAwakener?.(u.id)}
                      aria-label={`${u.name}, details`}
                      title={u.name}
                      className="block h-[40px] w-[32px] overflow-hidden rounded bg-[var(--bg-3)] transition-opacity hover:opacity-80"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/assets/portraits/${u.id}.webp`}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover object-top"
                        onError={hide}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
