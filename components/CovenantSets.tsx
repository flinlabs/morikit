"use client";

/* The Sets view of the Covenants section: every covenant set the player owns,
   one row per copy. A copy can be given a label, have its six pieces entered
   with nobody wearing it, and be put on an Awakener from here. "New set"
   starts an empty copy of any set. */

import { useMemo, useState } from "react";
import { useRosterStore } from "@/lib/store";
import {
  EMPTY_FILTER_TEXT,
  SET_FILTERS,
  copyEffects,
  filterSets,
  ownedSets,
  type SetFilter,
} from "@/lib/covenant-view";
import { covenantSetEffects } from "@/lib/catalog-client";
import { MAX_COPY_LABEL, copyLoadout, covenantCopies, getCovenantEntry } from "@/lib/roster";
import type { Catalog } from "./RosterBuilder";
import CovenantPieces from "./CovenantPieces";
import { Segments } from "./RosterToolbar";

const hide = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.style.visibility = "hidden";
};

/* The pictures carry a wide empty margin, so each is drawn larger than its box. */
export function SetArt({ id, size, dim }: { id: string; size: number; dim?: boolean }) {
  return (
    <span aria-hidden className="block flex-none" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/assets/covenants/${id}.webp`}
        alt=""
        loading="lazy"
        className={`h-full w-full scale-[1.3] object-contain ${dim ? "opacity-40 grayscale" : ""}`}
        onError={hide}
      />
    </span>
  );
}

const heading = "font-title text-[16px] font-bold leading-tight text-[var(--text)]";
const field =
  "h-[40px] rounded-md border border-[var(--border)] bg-[var(--bg-2)] px-3 text-[15px] text-[var(--text)] placeholder:text-[var(--text-dim)]";
const plainButton =
  "h-[34px] rounded-md border border-[var(--border-bright)] px-3 text-[14px] text-[var(--text)] hover:bg-[var(--bg-3)]";
const link = "text-[14px] text-[#6fd6df] underline hover:text-[var(--text)]";

export default function CovenantSets({
  awakeners,
  covenants,
  ready,
  switcher,
  onOpenCovenant,
  onShowAwakener,
}: {
  /** The Awakeners and Sets switch, shown above the list. */
  switcher?: React.ReactNode;
  awakeners: Catalog["awakeners"];
  covenants: Catalog["covenants"];
  /** False until the saved collection has loaded, so nothing flashes as owned. */
  ready: boolean;
  onOpenCovenant?: (covenant: { id: string; name: string }) => void;
  /** Opens an Awakener's covenant goal. */
  onShowAwakener: (awakenerId: string) => void;
}) {
  const roster = useRosterStore((s) => s.roster);
  const wearCopy = useRosterStore((s) => s.wearCopy);
  const setLabel = useRosterStore((s) => s.setCopyLabel);
  const newCopy = useRosterStore((s) => s.newCovenantCopy);
  const removeCopy = useRosterStore((s) => s.removeCovenantCopy);
  const [picked, setPicked] = useState<{ covenantId: string; copyId: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [filter, setFilter] = useState<SetFilter>("all");

  const nameOf = useMemo(() => {
    const names = new Map(awakeners.map((a) => [a.id, a.name]));
    return (id: string) => names.get(id) ?? "another Awakener";
  }, [awakeners]);
  const rows = useMemo(
    () => (ready ? ownedSets(roster, covenants, nameOf) : []),
    [ready, roster, covenants, nameOf],
  );
  const listed = useMemo(() => filterSets(rows, filter), [rows, filter]);
  const everyone = useMemo(
    () =>
      awakeners
        .filter((a) => ready && roster.awakeners[a.id]?.owned)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [awakeners, ready, roster],
  );
  const catalog = useMemo(
    () => [...covenants].sort((a, b) => a.name.localeCompare(b.name)),
    [covenants],
  );

  // A wide screen always shows a set: the one picked, or the first in the list.
  // A picked set stays open even when a change takes it out of the filtered list.
  const row =
    rows.find((r) => r.covenantId === picked?.covenantId && r.copyId === picked?.copyId) ??
    (picked ? undefined : listed[0]);
  const copy = row
    ? covenantCopies(getCovenantEntry(roster, row.covenantId)).find((c) => c.id === row.copyId)
    : undefined;
  const fx = row ? covenantSetEffects(row.covenantId) : undefined;
  const status = row ? copyEffects(roster, row.covenantId, row.copyId) : undefined;
  // Bound pieces keep a set with the Awakener they are bound to.
  const wearers = row?.boundTo ? everyone.filter((a) => a.id === row.boundTo) : everyone;
  const open = (covenantId: string, copyId: string) => {
    setPicked({ covenantId, copyId });
    setAdding(false);
    setDeleting(false);
    window.scrollTo({ top: 0 });
  };
  const onPhone = picked || adding;

  return (
    <div className="md:grid md:grid-cols-[250px_minmax(0,1fr)] md:gap-7">
      {/* The list. On a phone it gives way to the set once one is picked. */}
      <nav
        aria-label="Sets"
        className={`${
          onPhone ? "hidden md:block" : ""
        } md:sticky md:top-[68px] md:max-h-[calc(100vh-84px)] md:self-start md:overflow-y-auto md:pr-1`}
      >
        {switcher}
        <button
          type="button"
          aria-pressed={adding}
          onClick={() => {
            setAdding(true);
            setDeleting(false);
            window.scrollTo({ top: 0 });
          }}
          className="h-[40px] w-full rounded-md bg-[var(--text)] px-3.5 text-[15px] font-semibold text-[var(--bg-2)] hover:brightness-110 md:h-[36px]"
        >
          New set
        </button>

        {rows.length > 0 && (
          <div className="mt-2.5 flex">
            <Segments
              label="Filter sets"
              options={SET_FILTERS}
              value={filter}
              onChange={setFilter}
            />
          </div>
        )}

        {ready && listed.length === 0 && (
          <p className="mt-4 text-[14px] leading-[1.45] text-[var(--text-muted)]">
            {EMPTY_FILTER_TEXT[rows.length ? filter : "all"]}
          </p>
        )}

        <ul className="mt-3">
          {listed.map((r) => {
            const current = !adding && r === row;
            return (
              <li key={`${r.covenantId}:${r.copyId}`}>
                <button
                  type="button"
                  aria-current={current ? "true" : undefined}
                  onClick={() => open(r.covenantId, r.copyId)}
                  className={`flex w-full items-center gap-2.5 rounded-md border-l-2 px-1.5 py-1.5 text-left transition-colors ${
                    current
                      ? "border-[var(--text)] md:bg-[var(--panel)]"
                      : "border-transparent hover:bg-[var(--panel)]"
                  } ${current ? "max-md:border-transparent" : ""}`}
                >
                  <SetArt id={r.covenantId} size={40} />
                  <span className="min-w-0 flex-1 leading-[1.25]">
                    <span className="block truncate text-[15px] font-semibold text-[var(--text)]">
                      {r.title}
                    </span>
                    {r.label && (
                      <span className="block truncate text-[13px] text-[var(--text-muted)]">
                        {r.setName}
                      </span>
                    )}
                    <span className="block text-[13px] text-[var(--text-muted)]">
                      {r.piecesText} · {r.wornText}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <section aria-label="Set" className={`${onPhone ? "" : "hidden md:block"} min-w-0`}>
        {(adding || row) && (
          <button
            type="button"
            onClick={() => {
              setPicked(null);
              setAdding(false);
            }}
            className="mb-3 text-[15px] text-[#6fd6df] underline md:hidden"
          >
            All sets
          </button>
        )}

        {adding && (
          <>
            <h2 className="font-title text-[22px] font-bold leading-[1.15] text-[var(--text)]">
              New set
            </h2>
            <p className="mt-1 max-w-[720px] text-[14px] leading-[1.45] text-[var(--text-muted)]">
              Pick the covenant. Picking one you already have starts another copy of it.
            </p>
            <ul
              aria-label="Covenants"
              className="mt-3 grid max-w-[720px] grid-cols-1 gap-x-6 border-t border-[var(--border)] sm:grid-cols-2"
            >
              {catalog.map((c) => {
                const have = rows.filter((r) => r.covenantId === c.id).length;
                return (
                  <li key={c.id} className="border-b border-[var(--border)]">
                    <button
                      type="button"
                      onClick={() => open(c.id, newCopy(c.id))}
                      className="flex w-full items-center gap-3 py-2 text-left hover:bg-[var(--panel)]"
                    >
                      <SetArt id={c.id} size={44} />
                      <span className="min-w-0 flex-1 leading-[1.3]">
                        <span className="block text-[15px] font-semibold text-[var(--text)]">
                          {c.name}
                        </span>
                        <span className="block text-[13px] text-[var(--text-muted)]">
                          {have ? `You have ${have}` : "None yet"}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {!adding && !row && (
          <p className="text-[15px] text-[var(--text-muted)]">
            {rows.length ? "Pick a set to see its pieces." : "Start a set to enter its pieces."}
          </p>
        )}

        {!adding && row && copy && (
          <>
            <div className="flex items-start gap-3.5">
              <SetArt id={row.covenantId} size={84} />
              <div className="min-w-0 flex-1">
                <h2 className="font-title text-[22px] font-bold leading-[1.15] text-[var(--text)]">
                  {row.title}
                </h2>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5 text-[14px] text-[var(--text-muted)]">
                  <button
                    type="button"
                    onClick={() => onOpenCovenant?.({ id: row.covenantId, name: row.setName })}
                    className="font-semibold text-[var(--text)] underline decoration-[var(--border-bright)] underline-offset-2 hover:decoration-[var(--text)]"
                  >
                    {row.setName}
                  </button>
                  {fx?.teamUnique && <span>Team Unique</span>}
                  <span>{row.piecesText}</span>
                </p>
              </div>
            </div>

            <div className="mt-4 grid max-w-[720px] gap-x-5 gap-y-3 sm:grid-cols-2">
              <label className="block text-[13px] font-semibold text-[var(--text-muted)]">
                Label
                <input
                  type="text"
                  value={row.label}
                  maxLength={MAX_COPY_LABEL}
                  onChange={(e) => setLabel(row.covenantId, row.copyId, e.target.value)}
                  placeholder="Such as who it is for"
                  className={`${field} mt-1 block w-full font-normal`}
                />
              </label>
              <label className="block text-[13px] font-semibold text-[var(--text-muted)]">
                Worn by
                <select
                  value={row.wearerId}
                  onChange={(e) =>
                    wearCopy(row.covenantId, row.copyId, e.target.value || undefined)
                  }
                  className={`${field} mt-1 block w-full font-normal`}
                >
                  <option value="">No one</option>
                  {wearers.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {row.boundTo && (
              <p className="mt-1.5 max-w-[720px] text-[13px] leading-[1.4] text-[var(--text-muted)]">
                Pieces of this set are bound to {nameOf(row.boundTo)}, so only they can wear it.
              </p>
            )}
            {row.wearerId && (
              <p className="mt-2">
                <button type="button" onClick={() => onShowAwakener(row.wearerId)} className={link}>
                  See what {row.wearer} wants from it
                </button>
              </p>
            )}

            {(fx?.three || fx?.six) && status && (
              <>
                <h3 className={`${heading} mt-6`}>Set effects</h3>
                <div className="mt-1.5 max-w-[720px] text-[14px] leading-[1.4] text-[var(--text)]">
                  {fx.three && (
                    <p>
                      <span className="mr-2 text-[var(--text-muted)]">3 pieces</span>
                      {fx.three}
                      <Effect state={status.three} />
                    </p>
                  )}
                  {fx.six && (
                    <p className="mt-0.5">
                      <span className="mr-2 text-[var(--text-muted)]">6 pieces</span>
                      {fx.six}
                      <Effect state={status.six} />
                    </p>
                  )}
                </div>
              </>
            )}

            <CovenantPieces
              key={`${row.covenantId}:${row.copyId}`}
              awakenerId={row.wearerId || undefined}
              awakenerName={row.wearer || undefined}
              loadout={copyLoadout(row.covenantId, copy)}
              setName={() => row.setName}
              keeperLevel={roster.keeperLevel}
            />

            <div className="mt-7 flex max-w-[720px] flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3.5">
              {!deleting && (
                <button type="button" onClick={() => setDeleting(true)} className={plainButton}>
                  Delete this set
                </button>
              )}
              {deleting && (
                <>
                  <span className="mr-1 text-[14px] text-[var(--text)]">
                    Delete it{row.pieces ? ` and its ${row.pieces} entered pieces` : ""}?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      removeCopy(row.covenantId, row.copyId);
                      setPicked(null);
                      setDeleting(false);
                    }}
                    className="h-[34px] rounded-md border border-[var(--warn)] px-3 text-[14px] font-semibold text-[var(--warn)] hover:bg-[var(--bg-3)]"
                  >
                    Delete
                  </button>
                  <button type="button" onClick={() => setDeleting(false)} className={plainButton}>
                    Keep
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

/* Whether a set effect is on yet, after its text. */
function Effect({ state }: { state: { active: boolean; text: string } }) {
  return (
    <span
      className={`ml-2 whitespace-nowrap text-[13px] font-semibold ${
        state.active ? "text-[var(--gold-bright)]" : "text-[var(--text-dim)]"
      }`}
    >
      {state.text}
    </span>
  );
}
