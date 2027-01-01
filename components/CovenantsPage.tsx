"use client";

/* The Covenants section. Pick an Awakener on the left and see what their
   covenant should have: the stats in order, the main attribute to look for on
   each of the six pieces, the set they wear with the sets recommended for
   them, and the pieces of that set. A second set can be mixed in, with each
   piece from one set or the other. The Sets view lists every set owned, to
   label one or enter its pieces with nobody wearing it. On a phone the list is the page, and picking an Awakener opens their
   goal with a way back. */

import { useMemo, useState } from "react";
import { useRosterStore } from "@/lib/store";
import type { CovenantRole } from "@/lib/covenant-goals";
import {
  COVENANT_KEEPER_LEVEL,
  covenantGoal,
  covenantList,
  covenantSets,
  covenantTodo,
  effectStatus,
  firstBuild,
  pieceAdvice,
  positionsText,
  setTotals,
  type EffectStatus,
  type SetRow,
} from "@/lib/covenant-view";
import { covenantSetEffects } from "@/lib/catalog-client";
import { secondCovenant, wornCovenant, wornLoadout } from "@/lib/roster";
import { enlightenText } from "@/lib/team-card";
import type { Catalog } from "./RosterBuilder";
import { REALM_COLOR, REALMS } from "./realm";
import { Segments } from "./RosterToolbar";
import CovenantPieces from "./CovenantPieces";
import CovenantSets, { SetArt } from "./CovenantSets";

const REALM_NAME: Record<string, string> = Object.fromEntries(REALMS.map((r) => [r.key, r.label]));

const hide = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.style.visibility = "hidden";
};

const heading = "font-title text-[16px] font-bold leading-tight text-[var(--text)]";

/* The full guide to covenants, kept by the handbook's authors. */
const COVENANT_GUIDE_URL = "https://mythag.net/covenants/";

const setButton =
  "h-[34px] rounded-md border border-[var(--border-bright)] px-3 text-[14px] text-[var(--text)] hover:bg-[var(--bg-3)]";

/* A set the Awakener wears: its effects, whether each is on, and its buttons. */
function WornPanel({
  label,
  positions,
  note,
  row,
  status,
  onDetails,
  children,
}: {
  label: string;
  /** The player's own label for this copy. */
  note?: string;
  /** The positions this set fills, when two sets are worn. */
  positions?: string;
  row: SetRow;
  status: EffectStatus;
  onDetails: (row: SetRow) => void;
  children: React.ReactNode;
}) {
  const fx = covenantSetEffects(row.id);
  return (
    <div className="mt-2 flex items-start gap-3.5 rounded-md border border-[var(--border)] bg-[var(--panel)] px-3.5 py-3">
      <SetArt id={row.id} size={72} />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-[var(--gold-bright)]">
          {label}
          {positions && (
            <span className="ml-2 font-normal text-[var(--text-muted)]">Pieces {positions}</span>
          )}
        </p>
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          <button
            type="button"
            onClick={() => onDetails(row)}
            className={`${setName} !text-[18px]`}
          >
            {row.name}
          </button>
          {note && <span className="text-[14px] text-[var(--text)]">{note}</span>}
          {fx?.teamUnique && (
            <span className="text-[13px] text-[var(--text-muted)]">Team Unique</span>
          )}
        </div>
        {fx?.three && (
          <p className="mt-1 text-[14px] leading-[1.4] text-[var(--text)]">
            <span className="mr-2 text-[var(--text-muted)]">3 pieces</span>
            {fx.three}
            <EffectState state={status.three} />
          </p>
        )}
        {fx?.six && (
          <p className="mt-0.5 text-[14px] leading-[1.4] text-[var(--text)]">
            <span className="mr-2 text-[var(--text-muted)]">6 pieces</span>
            {fx.six}
            <EffectState state={status.six} />
          </p>
        )}
        <div className="mt-2.5 flex flex-wrap gap-2">{children}</div>
      </div>
    </div>
  );
}

/* Whether a set effect is on yet, after its text. */
function EffectState({ state }: { state: { active: boolean; text: string } }) {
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

const setName =
  "font-title text-left text-[16px] font-bold leading-[1.25] text-[var(--text)] underline decoration-[var(--border-bright)] underline-offset-[3px] hover:decoration-[var(--text)]";

/* One set in a list: its picture, name and 3 piece effect, then either a
   button to put it on or the reason it cannot be. */
function SetLine({
  row,
  canWear,
  noSpare,
  onWear,
  onDetails,
}: {
  row: SetRow;
  /** True while a second set is being picked, for the main set: its spare copies cannot be it. */
  noSpare?: boolean;
  /** False for an Awakener who is not owned: the list is then only to read. */
  canWear: boolean;
  /** With a copy id it is that exact copy, for a set the player has several of. */
  onWear: (id: string, copyId?: string) => void;
  onDetails: (row: SetRow) => void;
}) {
  const fx = covenantSetEffects(row.id);
  // With several copies, each has its own line and button in place of one for the set.
  const copies = canWear ? row.copies : undefined;
  return (
    <li
      className={`flex gap-3 border-b border-[var(--border)] py-2.5 ${
        copies ? "items-start" : "items-center"
      }`}
    >
      {row.rank != null && (
        <span className="font-title w-[14px] flex-none text-[15px] font-bold text-[var(--text-muted)]">
          {row.rank}
        </span>
      )}
      <SetArt id={row.id} size={48} dim={row.state === "unowned"} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          <button type="button" onClick={() => onDetails(row)} className={setName}>
            {row.name}
          </button>
          {fx?.teamUnique && (
            <span className="text-[13px] text-[var(--text-muted)]">Team Unique</span>
          )}
        </div>
        {fx?.three && (
          <p className="text-[14px] leading-[1.35] text-[var(--text-muted)]">
            3 pieces: {fx.three}
          </p>
        )}
        {canWear && !copies && row.state === "taken" && (
          <p className="text-[14px] leading-[1.35] text-[var(--warn)]">{row.status}</p>
        )}
        {copies && (
          <ul aria-label={`Copies of ${row.name}`} className="mt-1.5 space-y-1">
            {copies.map((c) => (
              <li
                key={c.copyId}
                className="flex min-h-[34px] flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[14px] leading-[1.3]"
              >
                <span className="font-semibold text-[var(--text)]">{c.title}</span>
                <span className="text-[13px] text-[var(--text-muted)]">{c.piecesText}</span>
                {c.state === "free" && noSpare ? null : c.state === "free" ? (
                  <button
                    type="button"
                    onClick={() => onWear(row.id, c.copyId)}
                    aria-label={`Wear ${c.title}`}
                    className="ml-auto h-[32px] flex-none rounded-md bg-[var(--text)] px-3 text-[14px] font-semibold text-[var(--bg-2)] hover:brightness-110"
                  >
                    Wear
                  </button>
                ) : (
                  <span
                    className={`ml-auto flex-none text-[13px] ${
                      c.state === "worn"
                        ? "font-semibold text-[var(--gold-bright)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    {c.status}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {canWear && !copies && row.state === "free" && (
        <button
          type="button"
          onClick={() => onWear(row.id)}
          aria-label={`Wear ${row.name}`}
          className="h-[36px] flex-none rounded-md bg-[var(--text)] px-3.5 text-[14px] font-semibold text-[var(--bg-2)] hover:brightness-110"
        >
          Wear
        </button>
      )}
      {row.state === "worn" && !copies && (
        <span className="flex-none text-[14px] font-semibold text-[var(--gold-bright)]">
          {row.status}
        </span>
      )}
      {row.state === "unowned" && (
        <span className="flex-none text-[14px] text-[var(--text-dim)]">{row.status}</span>
      )}
    </li>
  );
}

export default function CovenantsPage({
  awakeners,
  covenants,
  ready,
  onOpenAwakener,
  onOpenCovenant,
}: {
  awakeners: Catalog["awakeners"];
  covenants: Catalog["covenants"];
  /** False until the saved collection has loaded, so nothing flashes as owned. */
  ready: boolean;
  onOpenAwakener?: (awakenerId: string) => void;
  onOpenCovenant?: (covenant: { id: string; name: string }) => void;
}) {
  const roster = useRosterStore((s) => s.roster);
  const wear = useRosterStore((s) => s.wearCovenant);
  const wearSecond = useRosterStore((s) => s.wearSecondCovenant);
  const wearCopy = useRosterStore((s) => s.wearCopy);
  const takeOff = useRosterStore((s) => s.takeOffSet);
  const [showOthers, setShowOthers] = useState(false);
  // With a set on, the lists of other sets stay folded until asked for, and
  // say which of the two sets the pick is for.
  const [changing, setChanging] = useState<false | "main" | "second">(false);
  const [ownedOnly, setOwnedOnly] = useState(true);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [view, setView] = useState<"awakeners" | "sets">("awakeners");
  const [builds, setBuilds] = useState<Record<string, CovenantRole>>({});

  const groups = useMemo(
    () =>
      covenantList(awakeners, (id) => ready && !!roster.awakeners[id]?.owned, {
        ownedOnly,
        search,
        wornSet: (id) => {
          const name = (set?: { covenantId: string }) =>
            set && covenants.find((c) => c.id === set.covenantId)?.name;
          const main = ready ? name(wornCovenant(roster, id)) : undefined;
          const second = main ? name(secondCovenant(roster, id)) : undefined;
          return second ? `${main} and ${second}` : main;
        },
      }),
    [awakeners, covenants, roster, ready, ownedOnly, search],
  );

  // A wide screen always shows someone: the one picked, or the first in the list.
  const shownId = picked ?? groups[0]?.rows[0]?.id ?? null;
  const who = awakeners.find((a) => a.id === shownId);
  const entry = who ? roster.awakeners[who.id] : undefined;
  const owned = ready && !!entry?.owned;
  const slot = owned ? (entry?.enlightenSlot ?? "E0") : "E0";
  const build = who ? (builds[who.id] ?? firstBuild(who.id, who.roles?.[0])) : "support";
  const goal = who ? covenantGoal(who.id, build, slot) : undefined;
  const locked = ready && roster.keeperLevel < COVENANT_KEEPER_LEVEL;
  const sets = useMemo(
    () =>
      who && ready && goal
        ? covenantSets(
            who.id,
            goal.build,
            roster,
            covenants,
            (id) => awakeners.find((a) => a.id === id)?.name ?? "another Awakener",
          )
        : undefined,
    [who, ready, goal, roster, covenants, awakeners],
  );
  const worn = useMemo(
    () => (who && ready ? wornLoadout(roster, who.id) : undefined),
    [who, ready, roster],
  );
  const openSet = (row: SetRow) => onOpenCovenant?.({ id: row.id, name: row.name });
  const advice = useMemo(
    () => (who && worn && goal ? pieceAdvice(worn.merged, who.id, goal.build, slot) : undefined),
    [who, worn, goal, slot],
  );
  const totals = useMemo(
    () => (who && worn && goal ? setTotals(worn.merged, who.id, goal.build, slot) : undefined),
    [who, worn, goal, slot],
  );
  // A pick from the lists goes to whichever of the two sets is being chosen.
  const putOn = (id: string, copyId?: string) => {
    if (!who) return;
    if (changing === "second") wearSecond(id, who.id, copyId);
    else if (copyId) wearCopy(id, copyId, who.id);
    else wear(id, who.id);
    setChanging(false);
  };
  // Nothing to plan for an Awakener who is not owned, or before covenants unlock.
  const todo = !owned || !goal || locked ? [] : advice ? covenantTodo(advice) : ["Put on a set."];

  const switcher = (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
      <div className="flex">
        <Segments
          label="Show"
          options={[
            { value: "awakeners", label: "Awakeners" },
            { value: "sets", label: "Sets" },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      <a
        href={COVENANT_GUIDE_URL}
        target="_blank"
        rel="noreferrer"
        className="text-[14px] text-[#6fd6df] underline hover:text-[var(--text)]"
      >
        Complete Covenants Guide
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );

  if (view === "sets") {
    return (
      <CovenantSets
        awakeners={awakeners}
        covenants={covenants}
        ready={ready}
        switcher={switcher}
        onOpenCovenant={onOpenCovenant}
        onShowAwakener={(id) => {
          setPicked(id);
          setChanging(false);
          setView("awakeners");
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  return (
    <div className="md:grid md:grid-cols-[250px_minmax(0,1fr)] md:gap-7">
      {/* The list. On a phone it gives way to the goal once someone is picked. */}
      <nav
        aria-label="Awakeners"
        className={`${
          picked ? "hidden md:block" : ""
        } md:sticky md:top-[68px] md:max-h-[calc(100vh-84px)] md:self-start md:overflow-y-auto md:pr-1`}
      >
        {switcher}
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search Awakeners"
          placeholder="Search by name"
          className="h-[40px] w-full rounded-md border border-[var(--border)] bg-[var(--bg-2)] px-3 text-[15px] text-[var(--text)] placeholder:text-[var(--text-dim)] md:h-[36px]"
        />
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-[14px] text-[var(--text)]">
          <input
            type="checkbox"
            checked={ownedOnly}
            onChange={(e) => setOwnedOnly(e.target.checked)}
            className="h-[18px] w-[18px] accent-[var(--gold)]"
          />
          Owned only
        </label>

        {groups.length === 0 && (
          <p className="mt-4 text-[14px] text-[var(--text-muted)]">No Awakener matches.</p>
        )}

        {groups.map((g) => (
          <section key={g.realm} aria-label={`${REALM_NAME[g.realm] ?? g.realm} Awakeners`}>
            <h2 className="mb-1 mt-4 flex items-center text-[14px] font-semibold text-[var(--text)]">
              <span
                aria-hidden
                className="mr-2 inline-block h-[10px] w-[10px]"
                style={{ background: REALM_COLOR[g.realm] ?? "var(--text-dim)" }}
              />
              {REALM_NAME[g.realm] ?? g.realm}
              <span className="ml-2 font-normal text-[var(--text-muted)]">{g.rows.length}</span>
            </h2>
            <ul>
              {g.rows.map((r) => {
                const current = r.id === shownId;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      aria-current={current ? "true" : undefined}
                      onClick={() => {
                        setPicked(r.id);
                        setChanging(false);
                        window.scrollTo({ top: 0 });
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-md border-l-2 px-1.5 py-1 text-left transition-colors ${
                        current
                          ? "border-[var(--text)] md:bg-[var(--panel)]"
                          : "border-transparent hover:bg-[var(--panel)]"
                      } ${current ? "max-md:border-transparent" : ""}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/assets/portraits/${r.id}.webp`}
                        alt=""
                        loading="lazy"
                        className={`h-[48px] w-[36px] flex-none rounded object-cover object-top ${
                          r.owned ? "" : "opacity-40 grayscale"
                        }`}
                        onError={hide}
                      />
                      <span className="min-w-0 flex-1 leading-[1.25]">
                        <span className="block truncate text-[15px] font-semibold text-[var(--text)]">
                          {r.name}
                        </span>
                        <span className="block text-[13px] text-[var(--text-muted)]">
                          {r.owned ? (r.set ?? "No set") : "Not owned"}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>

      {/* The goal for the Awakener picked. */}
      <section aria-label="Covenant goal" className={`${picked ? "" : "hidden md:block"} min-w-0`}>
        {!who && (
          <p className="text-[15px] text-[var(--text-muted)]">
            Pick an Awakener to see what their covenant should have.
          </p>
        )}
        {who && (
          <>
            <button
              type="button"
              onClick={() => setPicked(null)}
              className="mb-3 text-[15px] text-[#6fd6df] underline md:hidden"
            >
              All Awakeners
            </button>
            <div className="flex items-start gap-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/assets/portraits/${who.id}.webp`}
                alt=""
                className={`h-[110px] w-[66px] flex-none rounded-md object-cover object-top ${
                  owned ? "" : "opacity-40 grayscale"
                }`}
                onError={hide}
              />
              <div className="min-w-0 flex-1">
                <h2 className="font-title text-[22px] font-bold leading-[1.15] text-[var(--text)]">
                  {who.name}
                </h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[14px] text-[var(--text-muted)]">
                  <span className="flex items-center">
                    <span
                      aria-hidden
                      className="mr-1.5 inline-block h-[10px] w-[10px]"
                      style={{ background: REALM_COLOR[who.realm] ?? "var(--text-dim)" }}
                    />
                    {REALM_NAME[who.realm] ?? who.realm}
                  </span>
                  <span className={owned ? "" : "text-[var(--warn)]"}>
                    {owned ? enlightenText(slot, entry?.enlightenCopies ?? 0) : "Not owned"}
                  </span>
                  {owned && sets && (
                    <span className={sets.worn ? "text-[var(--text)]" : ""}>
                      {sets.worn
                        ? `Wearing ${sets.worn.name}${sets.second ? ` and ${sets.second.name}` : ""}`
                        : "No set worn"}
                    </span>
                  )}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                  {goal && goal.builds.length > 1 && (
                    <Segments
                      label="Build"
                      options={goal.builds.map((b) => ({ value: b.key, label: b.label }))}
                      value={goal.build}
                      onChange={(b) => setBuilds((prev) => ({ ...prev, [who.id]: b }))}
                    />
                  )}
                  {goal && goal.builds.length === 1 && (
                    <span className="text-[14px] font-semibold text-[var(--text)]">
                      {goal.builds[0].label} build
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenAwakener?.(who.id)}
                    className="text-[14px] text-[#6fd6df] underline hover:text-[var(--text)]"
                  >
                    Awakener details
                  </button>
                </div>
              </div>
            </div>

            {locked && (
              <p className="mt-4 text-[14px] font-semibold text-[var(--warn)]">
                Covenants unlock at Keeper Lv {COVENANT_KEEPER_LEVEL}.
              </p>
            )}

            {todo.length > 0 && (
              <section aria-label="What to do next">
                <h3 className={`${heading} mt-5`}>What to do next</h3>
                <ol className="mt-1.5 space-y-1 text-[15px] leading-[1.4] text-[var(--text)]">
                  {todo.map((t, i) => (
                    <li key={t} className="flex gap-2.5">
                      <span className="w-[14px] flex-none text-[13px] font-semibold leading-[1.6] text-[var(--text-muted)]">
                        {todo.length > 1 ? i + 1 : ""}
                      </span>
                      <span className={i === 0 ? "font-semibold" : ""}>{t}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {!goal && (
              <p className="mt-5 text-[15px] text-[var(--text-muted)]">
                No covenant goal is recorded for {who.name} yet.
              </p>
            )}

            {goal && (
              <>
                <h3 className={`${heading} mt-6`}>Stats to build, in order</h3>
                <ol className="mt-2 flex flex-wrap gap-x-2 gap-y-2">
                  {goal.tiers.map((t, i) => (
                    <li
                      key={i}
                      className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-[15px] ${
                        i === 0
                          ? "border-[var(--gold)] font-semibold text-[var(--gold-bright)]"
                          : "border-[var(--border)] text-[var(--text)]"
                      }`}
                    >
                      <span className="text-[13px] font-semibold text-[var(--text-muted)]">
                        {i + 1}
                      </span>
                      {t.join(" and ")}
                    </li>
                  ))}
                </ol>
                {goal.tiers.some((t) => t.length > 1) && (
                  <p className="mt-1.5 text-[13px] text-[var(--text-muted)]">
                    Stats that share a number are equally good.
                  </p>
                )}

                <h3 className={`${heading} mt-6`}>Main attribute for each piece</h3>
                <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                  {goal.pieces.map((p) => (
                    <li
                      key={p.roman}
                      className="rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 py-2"
                    >
                      <span className="font-title block text-[15px] font-bold text-[var(--text-muted)]">
                        {p.roman}
                      </span>
                      <span
                        className={`block text-[15px] leading-[1.3] ${
                          p.filler ? "text-[var(--text-dim)]" : "font-semibold text-[var(--text)]"
                        }`}
                      >
                        {p.text}
                      </span>
                    </li>
                  ))}
                </ul>
                {goal.pieces.some((p) => p.filler) && (
                  <p className="mt-1.5 text-[13px] text-[var(--text-muted)]">
                    Any: no main attribute on that piece helps this build.
                  </p>
                )}

                {(goal.extras.length > 0 || goal.note) && (
                  <>
                    <h3 className={`${heading} mt-6`}>Notes</h3>
                    <ul className="mt-1.5 max-w-[720px] space-y-1 text-[15px] leading-[1.45] text-[var(--text)]">
                      {goal.extras.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                      {goal.note && <li className="text-[var(--text-muted)]">{goal.note}</li>}
                    </ul>
                  </>
                )}

                {sets && (
                  <section aria-label="Covenant set" className="max-w-[720px]">
                    <h3 className={`${heading} mt-7`}>Covenant set</h3>
                    {!owned && (
                      <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
                        {who.name} is not owned, so no set can be put on yet.
                      </p>
                    )}
                    {owned && !sets.worn && (
                      <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
                        No set worn. Pick the one {who.name} wears in the game.
                      </p>
                    )}
                    {owned && sets.worn && worn && (
                      <WornPanel
                        label={sets.second ? "Main set" : "Wearing"}
                        note={worn.main.copy.label}
                        positions={sets.second ? positionsText(worn, sets.worn.id) : undefined}
                        row={sets.worn}
                        status={effectStatus(worn, sets.worn.id)}
                        onDetails={openSet}
                      >
                        <button
                          type="button"
                          aria-expanded={changing === "main"}
                          onClick={() => setChanging(changing === "main" ? false : "main")}
                          className={setButton}
                        >
                          {changing === "main" ? "Keep this set" : "Change set"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (sets.worn) takeOff(who.id, sets.worn.id);
                            setChanging(false);
                          }}
                          className={setButton}
                        >
                          Take off
                        </button>
                        {!sets.second && (
                          <button
                            type="button"
                            aria-expanded={changing === "second"}
                            onClick={() => setChanging(changing === "second" ? false : "second")}
                            className={setButton}
                          >
                            {changing === "second" ? "No second set" : "Add a second set"}
                          </button>
                        )}
                      </WornPanel>
                    )}
                    {owned && sets.second && worn && (
                      <>
                        <WornPanel
                          label="Second set"
                          note={worn.second?.copy.label}
                          positions={positionsText(worn, sets.second.id)}
                          row={sets.second}
                          status={effectStatus(worn, sets.second.id)}
                          onDetails={openSet}
                        >
                          <button
                            type="button"
                            aria-expanded={changing === "second"}
                            onClick={() => setChanging(changing === "second" ? false : "second")}
                            className={setButton}
                          >
                            {changing === "second" ? "Keep this set" : "Change set"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (sets.second) takeOff(who.id, sets.second.id);
                              setChanging(false);
                            }}
                            className={setButton}
                          >
                            Take off
                          </button>
                        </WornPanel>
                        <p className="mt-2 text-[13px] leading-[1.4] text-[var(--text-muted)]">
                          A 6 pieces effect needs all six pieces from one set. Open a piece below to
                          move it to the other set.
                        </p>
                      </>
                    )}
                    {owned && changing === "second" && (
                      <p className="mt-4 text-[14px] font-semibold text-[var(--text)]">
                        Pick the second set.
                        {!sets.second && (
                          <span className="ml-2 font-normal text-[var(--text-muted)]">
                            It starts on pieces IV, V and VI.
                          </span>
                        )}
                      </p>
                    )}

                    {(!sets.worn || changing || !owned) && sets.recommended.length > 0 && (
                      <>
                        <h4 className="mt-5 text-[14px] font-semibold text-[var(--text)]">
                          Recommended sets
                          <span className="ml-2 font-normal text-[var(--text-muted)]">
                            {sets.sharedList
                              ? "The same sets are listed for both builds."
                              : "Best first."}
                          </span>
                        </h4>
                        <ol className="mt-1 border-t border-[var(--border)]">
                          {sets.recommended.map((r) => (
                            <SetLine
                              key={r.id}
                              row={r}
                              canWear={owned}
                              noSpare={changing === "second" && r.id === sets.worn?.id}
                              onWear={putOn}
                              onDetails={openSet}
                            />
                          ))}
                        </ol>
                      </>
                    )}

                    {owned && (!sets.worn || changing) && sets.others.length > 0 && (
                      <>
                        <button
                          type="button"
                          aria-expanded={showOthers}
                          onClick={() => setShowOthers((v) => !v)}
                          className="mt-3 text-[14px] text-[#6fd6df] underline hover:text-[var(--text)]"
                        >
                          {showOthers
                            ? "Hide the other sets you own"
                            : `Show the other sets you own (${sets.others.length})`}
                        </button>
                        {showOthers && (
                          <ul
                            aria-label="Other sets you own"
                            className="mt-2 border-t border-[var(--border)]"
                          >
                            {sets.others.map((r) => (
                              <SetLine
                                key={r.id}
                                row={r}
                                canWear
                                noSpare={changing === "second" && r.id === sets.worn?.id}
                                onWear={putOn}
                                onDetails={openSet}
                              />
                            ))}
                          </ul>
                        )}
                      </>
                    )}
                  </section>
                )}

                {owned && sets?.worn && worn && (
                  <CovenantPieces
                    key={`${who.id}:${worn.main.copy.id}:${worn.second?.copy.id ?? ""}`}
                    awakenerId={who.id}
                    awakenerName={who.name}
                    loadout={worn}
                    setName={(id) => covenants.find((c) => c.id === id)?.name ?? "Covenant"}
                    goal={goal}
                    advice={advice}
                    totals={totals}
                    keeperLevel={roster.keeperLevel}
                  />
                )}
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
