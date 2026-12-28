"use client";

/* The Roster's Awakeners tab: every Awakener as a tall portrait tile, grouped
   by realm. Owned and enlighten are set on the tile itself. Everything else
   opens from the portrait. */

import { useRosterStore } from "@/lib/store";
import type { EnlightenSlot, Realm } from "@/lib/types";
import { isStarterAwakener } from "@/lib/roster";
import { toTotal } from "@/lib/enlighten";
import { enlightenText } from "@/lib/team-card";
import { stepCopy, tileLines, type RosterGroup } from "@/lib/roster-view";
import { REALM_COLOR } from "./realm";

export interface RosterAwakener {
  id: string;
  name: string;
  realm: Realm;
  viabilityFloor?: EnlightenSlot;
  enlightenBreakpoints?: EnlightenSlot[];
}

const REALM_NAME: Record<string, string> = {
  CHAOS: "Chaos",
  AEQUOR: "Aequor",
  CARO: "Caro",
  ULTRA: "Ultra",
};

const STARTER_NOTE = "Every player owns this Awakener.";

const step =
  "flex h-7 w-6 flex-none items-center justify-center rounded border border-[var(--border)] bg-[var(--bg-3)] text-[15px] leading-none text-[var(--text)] transition hover:border-[var(--border-bright)] disabled:cursor-default disabled:opacity-35 disabled:hover:border-[var(--border)]";

function Tile<T extends RosterAwakener>({
  person,
  ready,
  onDetails,
}: {
  person: T;
  /** False until the saved collection has loaded, so nothing flashes as owned. */
  ready: boolean;
  onDetails: (person: T) => void;
}) {
  const entry = useRosterStore((s) => s.roster.awakeners[person.id]);
  const setOwned = useRosterStore((s) => s.setAwakenerOwned);
  const setEnlighten = useRosterStore((s) => s.setEnlightenLevel);

  const starter = isStarterAwakener(person.id);
  const owned = ready && !!entry?.owned;
  const slot = (entry?.enlightenSlot as EnlightenSlot) ?? "E0";
  const copies = entry?.enlightenCopies ?? 0;
  const total = toTotal(slot, copies);
  const lines = tileLines({
    owned,
    slot,
    copies,
    level: entry?.characterLevel ?? 1,
    floor: person.viabilityFloor,
    breakpoints: person.enlightenBreakpoints,
  });
  const move = (by: 1 | -1) => {
    const next = stepCopy(slot, copies, by);
    setEnlighten(person.id, next.slot, next.copies);
  };

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-lg border bg-[var(--panel)] ${
        owned ? "border-[var(--border-bright)]" : "border-[var(--border)]"
      }`}
    >
      <button
        type="button"
        onClick={() => onDetails(person)}
        className="group flex flex-1 flex-col text-left"
      >
        <span className="relative block aspect-[3/5] w-full overflow-hidden bg-[#0f1317]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/assets/portraits/${person.id}.webp`}
            alt=""
            loading="lazy"
            className={`absolute inset-0 h-full w-full object-cover object-top transition ${
              owned ? "group-hover:brightness-110" : "opacity-35 grayscale group-hover:opacity-60"
            }`}
          />
        </span>
        <span className="flex min-h-[38px] items-start px-[7px] pt-[5px] text-[13px] font-semibold leading-[1.2] text-[var(--text)] group-hover:text-[var(--gold-bright)]">
          {person.name}
        </span>
        <span className="mt-auto px-[7px] text-[13px] leading-[1.3] text-[var(--text-muted)]">
          {lines.line}
        </span>
        <span
          title={lines.hint || undefined}
          className={`min-h-[17px] px-[7px] pb-[3px] text-[13px] leading-[1.3] ${
            lines.tone === "warn" ? "text-[var(--warn)]" : "text-[var(--gold-bright)]"
          }`}
        >
          {lines.mark}
        </span>
      </button>

      <div className="flex min-h-[38px] items-center gap-1 border-t border-[var(--border)] px-1.5 py-1">
        <label
          title={starter ? STARTER_NOTE : undefined}
          className={`flex items-center gap-1.5 text-[13px] text-[var(--text-muted)] ${
            starter ? "" : "cursor-pointer"
          }`}
        >
          <input
            type="checkbox"
            checked={owned}
            disabled={starter}
            onChange={(e) => setOwned(person.id, e.target.checked)}
            aria-label={starter ? `${person.name} owned. ${STARTER_NOTE}` : `${person.name} owned`}
            className="h-[18px] w-[18px] flex-none accent-[var(--gold)]"
          />
          {!owned && <span>Own</span>}
        </label>
        {owned && (
          <span className="ml-auto flex items-center gap-0.5">
            <button
              type="button"
              className={step}
              disabled={total <= 1}
              onClick={() => move(-1)}
              aria-label={`One copy fewer of ${person.name}`}
            >
              −
            </button>
            <b className="min-w-[26px] text-center text-[13px] text-[var(--text)]">
              {enlightenText(slot, copies)}
            </b>
            <button
              type="button"
              className={step}
              disabled={total >= 16}
              onClick={() => move(1)}
              aria-label={`One copy more of ${person.name}`}
            >
              +
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

export default function RosterAwakeners<T extends RosterAwakener>({
  groups,
  ready,
  onDetails,
}: {
  groups: RosterGroup<T>[];
  ready: boolean;
  onDetails: (person: T) => void;
}) {
  if (groups.length === 0) {
    return <p className="mt-6 text-[15px] text-[var(--text-muted)]">No Awakener matches.</p>;
  }
  return (
    <div>
      {groups.map((g) => (
        <section key={g.realm} aria-label={`${REALM_NAME[g.realm] ?? g.realm} Awakeners`}>
          <h2 className="font-title mb-2 mt-4 flex items-center text-[16px] font-bold text-[var(--text)]">
            <span
              aria-hidden
              className="mr-2 inline-block h-[10px] w-[10px] flex-none rounded-[2px]"
              style={{ background: REALM_COLOR[g.realm] ?? "var(--text-dim)" }}
            />
            {REALM_NAME[g.realm] ?? g.realm}
            <span className="ml-2 font-sans text-[14px] font-normal text-[var(--text-muted)]">
              {g.people.length}
            </span>
          </h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(112px,1fr))]">
            {g.people.map((p) => (
              <Tile key={p.id} person={p} ready={ready} onDetails={onDetails} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
