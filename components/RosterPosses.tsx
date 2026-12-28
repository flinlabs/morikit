"use client";

/* The Roster's Posses tab: every posse as a tile with a large icon, by realm
   and then by name. Owned is set on the tile. The effect and the source open
   from the icon or the name. */

import { useRosterStore } from "@/lib/store";
import { posseLine, type PosseGroup, type RosterPosse } from "@/lib/roster-view";
import { REALM_COLOR } from "./realm";

export interface RosterPosseItem extends RosterPosse {
  /** The Awakener this posse has an extra effect for. */
  characterBonusFor?: string;
}

const REALM_NAME: Record<string, string> = {
  CHAOS: "Chaos",
  AEQUOR: "Aequor",
  CARO: "Caro",
  ULTRA: "Ultra",
  NEUTRAL: "No realm",
};

function Tile<T extends RosterPosseItem>({
  posse,
  ready,
  onDetails,
}: {
  posse: T;
  /** False until the saved collection has loaded, so nothing flashes as owned. */
  ready: boolean;
  onDetails: (posse: T) => void;
}) {
  const entry = useRosterStore((s) => s.roster.posses[posse.id]);
  const setOwned = useRosterStore((s) => s.setPosseUnlocked);
  const owned = ready && !!entry?.unlocked;
  const line = posseLine(posse.characterBonusFor);

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-lg border bg-[var(--panel)] ${
        owned ? "border-[var(--border-bright)]" : "border-[var(--border)]"
      }`}
    >
      <button
        type="button"
        onClick={() => onDetails(posse)}
        className="group flex flex-1 flex-col items-center px-1.5 pb-1.5 pt-3 text-center"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/assets/posses/${posse.id}.webp`}
          alt=""
          loading="lazy"
          className={`h-[76px] w-[76px] flex-none object-contain transition ${
            owned ? "group-hover:brightness-125" : "opacity-35 grayscale group-hover:opacity-60"
          }`}
        />
        <span className="mt-2 text-[13px] font-semibold leading-[1.2] text-[var(--text)] group-hover:text-[var(--gold-bright)]">
          {posse.name}
        </span>
        {line && (
          <span className="mt-0.5 text-[13px] leading-[1.25] text-[var(--text-muted)]">{line}</span>
        )}
      </button>
      <label className="mt-auto flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 border-t border-[var(--border)] px-1.5 py-1 text-[13px] text-[var(--text-muted)]">
        <input
          type="checkbox"
          checked={owned}
          onChange={(e) => setOwned(posse.id, e.target.checked)}
          aria-label={`${posse.name} owned`}
          className="h-[18px] w-[18px] flex-none accent-[var(--gold)]"
        />
        <span>{owned ? "Owned" : "Own"}</span>
      </label>
    </div>
  );
}

export default function RosterPosses<T extends RosterPosseItem>({
  groups,
  ready,
  onDetails,
}: {
  groups: PosseGroup<T>[];
  ready: boolean;
  onDetails: (posse: T) => void;
}) {
  if (groups.length === 0) {
    return <p className="mt-6 text-[15px] text-[var(--text-muted)]">No posse matches.</p>;
  }
  return (
    <div>
      {groups.map((g) => (
        <section key={g.realm} aria-label={`${REALM_NAME[g.realm] ?? g.realm} posses`}>
          <h2 className="font-title mb-2 mt-4 flex items-center text-[16px] font-bold text-[var(--text)]">
            {g.realm !== "NEUTRAL" && (
              <span
                aria-hidden
                className="mr-2 inline-block h-[10px] w-[10px] flex-none rounded-[2px]"
                style={{ background: REALM_COLOR[g.realm] ?? "var(--text-dim)" }}
              />
            )}
            {REALM_NAME[g.realm] ?? g.realm}
            <span className="ml-2 font-sans text-[14px] font-normal text-[var(--text-muted)]">
              {g.posses.length}
            </span>
          </h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(132px,1fr))]">
            {g.posses.map((p) => (
              <Tile key={p.id} posse={p} ready={ready} onDetails={onDetails} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
