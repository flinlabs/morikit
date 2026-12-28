"use client";

/* The Roster's Covenants tab: every set in one alphabetical list, with a large
   icon and both set effects in view. Owned is set on the row. Copies, pieces
   and binding open from the name or the icon. */

import { useRosterStore } from "@/lib/store";
import { covenantCopies } from "@/lib/roster";
import { covenantSetEffects, covenantSource } from "@/lib/catalog-client";
import { copiesText } from "@/lib/roster-view";

export interface RosterCovenant {
  id: string;
  name: string;
}

function Row<T extends RosterCovenant>({
  covenant,
  ready,
  onDetails,
}: {
  covenant: T;
  /** False until the saved collection has loaded, so nothing flashes as owned. */
  ready: boolean;
  onDetails: (covenant: T) => void;
}) {
  const entry = useRosterStore((s) => s.roster.covenants[covenant.id]);
  const setOwned = useRosterStore((s) => s.setCovenantOwned);
  const owned = ready && !!entry?.owned;
  const copies = owned && entry ? covenantCopies(entry).length : 0;
  const effects = covenantSetEffects(covenant.id);
  const source = covenantSource(covenant.id);

  return (
    <li className="flex gap-3 border-b border-[var(--border)] py-3 sm:gap-4">
      <button
        type="button"
        onClick={() => onDetails(covenant)}
        aria-label={`${covenant.name}. Open details`}
        className="h-[76px] w-[76px] flex-none self-start sm:h-[96px] sm:w-[96px]"
      >
        {/* The pictures carry a wide empty margin, so each is drawn larger than its box. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/assets/covenants/${covenant.id}.webp`}
          alt=""
          loading="lazy"
          className={`h-full w-full scale-[1.3] object-contain transition ${
            owned ? "hover:brightness-110" : "opacity-40 grayscale hover:opacity-70"
          }`}
        />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <button
            type="button"
            onClick={() => onDetails(covenant)}
            className="font-title text-left text-[16px] font-bold leading-[1.25] text-[var(--text)] underline decoration-[var(--border-bright)] underline-offset-[3px] hover:text-[var(--gold-bright)]"
          >
            {covenant.name}
          </button>
          {effects?.teamUnique && (
            <span className="text-[13px] text-[var(--text-muted)]">Team Unique</span>
          )}
        </div>
        {effects?.three && (
          <p className="mt-1 text-[14px] leading-[1.4] text-[var(--text)]">
            <span className="mr-2 text-[var(--text-muted)]">3 pieces</span>
            {effects.three}
          </p>
        )}
        {effects?.six && (
          <p className="mt-0.5 text-[14px] leading-[1.4] text-[var(--text)]">
            <span className="mr-2 text-[var(--text-muted)]">6 pieces</span>
            {effects.six}
          </p>
        )}
        {source && (
          <p className="mt-1 text-[13px] leading-[1.35] text-[var(--text-muted)]">
            Source: {source}
          </p>
        )}
        <label className="mt-2 inline-flex min-h-[28px] cursor-pointer items-center gap-2 text-[13px] text-[var(--text-muted)]">
          <input
            type="checkbox"
            checked={owned}
            onChange={(e) => setOwned(covenant.id, e.target.checked)}
            aria-label={`${covenant.name} owned`}
            className="h-[18px] w-[18px] flex-none accent-[var(--gold)]"
          />
          <span>{owned ? copiesText(copies) : "Own"}</span>
        </label>
      </div>
    </li>
  );
}

export default function RosterCovenants<T extends RosterCovenant>({
  covenants,
  ready,
  onDetails,
}: {
  covenants: T[];
  ready: boolean;
  onDetails: (covenant: T) => void;
}) {
  if (covenants.length === 0) {
    return <p className="mt-6 text-[15px] text-[var(--text-muted)]">No covenant set matches.</p>;
  }
  return (
    <ul aria-label="Covenant sets" className="grid grid-cols-1 gap-x-8 lg:grid-cols-2">
      {covenants.map((c) => (
        <Row key={c.id} covenant={c} ready={ready} onDetails={onDetails} />
      ))}
    </ul>
  );
}
