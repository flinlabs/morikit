"use client";

/* The Roster's Wheels tab: every wheel as a tile with its whole tall picture,
   by rarity first and SSR wheels by realm. Owned is set on the tile. Stars,
   + level and the effect open from the picture. */

import { useRosterStore } from "@/lib/store";
import { wheelLine, WHEEL_RARITY_NAME, type RosterWheel, type WheelGroup } from "@/lib/roster-view";
import { REALM_COLOR } from "./realm";

const REALM_NAME: Record<string, string> = {
  CHAOS: "Chaos",
  AEQUOR: "Aequor",
  CARO: "Caro",
  ULTRA: "Ultra",
  NEUTRAL: "No realm",
};

function Tile<T extends RosterWheel>({
  wheel,
  ready,
  onDetails,
}: {
  wheel: T;
  /** False until the saved collection has loaded, so nothing flashes as owned. */
  ready: boolean;
  onDetails: (wheel: T) => void;
}) {
  const entry = useRosterStore((s) => s.roster.wheels[wheel.id]);
  const setOwned = useRosterStore((s) => s.setWheelOwned);
  const owned = ready && !!entry?.owned;

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-lg border bg-[var(--panel)] ${
        owned ? "border-[var(--border-bright)]" : "border-[var(--border)]"
      }`}
    >
      <button
        type="button"
        onClick={() => onDetails(wheel)}
        className="group flex flex-1 flex-col text-left"
      >
        <span className="relative block aspect-[430/872] w-full overflow-hidden bg-[#0f1317]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/assets/wheels/${wheel.id}.webp`}
            alt=""
            loading="lazy"
            className={`absolute inset-0 h-full w-full object-cover transition ${
              owned ? "group-hover:brightness-110" : "opacity-35 grayscale group-hover:opacity-60"
            }`}
          />
        </span>
        <span className="px-1.5 pb-[3px] pt-[5px] text-[13px] font-semibold leading-[1.2] text-[var(--text)] group-hover:text-[var(--gold-bright)]">
          {wheel.name}
        </span>
      </button>
      <label className="mt-auto flex min-h-[36px] cursor-pointer items-center gap-1.5 border-t border-[var(--border)] px-1.5 py-1">
        <input
          type="checkbox"
          checked={owned}
          onChange={(e) => setOwned(wheel.id, e.target.checked)}
          aria-label={`${wheel.name} owned`}
          className="h-[18px] w-[18px] flex-none accent-[var(--gold)]"
        />
        <span className="text-[13px] leading-[1.15] text-[var(--text-muted)]">
          {wheelLine({
            owned,
            stars: entry?.starLevel ?? 0,
            stack: entry?.stackLevel ?? 0,
          })}
        </span>
      </label>
    </div>
  );
}

export default function RosterWheels<T extends RosterWheel>({
  groups,
  ready,
  onDetails,
}: {
  groups: WheelGroup<T>[];
  ready: boolean;
  onDetails: (wheel: T) => void;
}) {
  if (groups.length === 0) {
    return <p className="mt-6 text-[15px] text-[var(--text-muted)]">No wheel matches.</p>;
  }
  return (
    <div>
      {groups.map((g) => (
        <section key={g.rarity} aria-label={`${WHEEL_RARITY_NAME[g.rarity]} wheels`}>
          <h2 className="font-title mt-4 flex items-center text-[16px] font-bold text-[var(--text)]">
            {WHEEL_RARITY_NAME[g.rarity]}
            <span className="ml-2 font-sans text-[14px] font-normal text-[var(--text-muted)]">
              {g.count}
            </span>
          </h2>
          {g.sub.map((s) => (
            <div key={s.realm ?? "all"}>
              {s.realm && (
                <h3 className="mt-2 flex items-center text-[14px] font-semibold text-[var(--text)]">
                  <span
                    aria-hidden
                    className="mr-2 inline-block h-[9px] w-[9px] flex-none rounded-[2px]"
                    style={{ background: REALM_COLOR[s.realm] ?? "var(--text-dim)" }}
                  />
                  {REALM_NAME[s.realm] ?? s.realm}
                  <span className="ml-2 font-normal text-[var(--text-muted)]">
                    {s.wheels.length}
                  </span>
                </h3>
              )}
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(104px,1fr))]">
                {s.wheels.map((w) => (
                  <Tile key={w.id} wheel={w} ready={ready} onDetails={onDetails} />
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
