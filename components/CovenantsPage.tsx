"use client";

/* The Covenants section. Pick an Awakener on the left and see what their
   covenant should have: the stats in order, and the main attribute to look for
   on each of the six pieces. On a phone the list is the page, and picking an
   Awakener opens their goal with a way back. */

import { useMemo, useState } from "react";
import { useRosterStore } from "@/lib/store";
import type { CovenantRole } from "@/lib/covenant-goals";
import { COVENANT_KEEPER_LEVEL, covenantGoal, covenantList, firstBuild } from "@/lib/covenant-view";
import { enlightenText } from "@/lib/team-card";
import type { Catalog } from "./RosterBuilder";
import { REALM_COLOR, REALMS } from "./realm";
import { Segments } from "./RosterToolbar";

const REALM_NAME: Record<string, string> = Object.fromEntries(REALMS.map((r) => [r.key, r.label]));

const hide = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.style.visibility = "hidden";
};

const heading = "font-title text-[16px] font-bold leading-tight text-[var(--text)]";

export default function CovenantsPage({
  awakeners,
  ready,
  onOpenAwakener,
}: {
  awakeners: Catalog["awakeners"];
  /** False until the saved collection has loaded, so nothing flashes as owned. */
  ready: boolean;
  onOpenAwakener?: (awakenerId: string) => void;
}) {
  const roster = useRosterStore((s) => s.roster);
  const [ownedOnly, setOwnedOnly] = useState(true);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [builds, setBuilds] = useState<Record<string, CovenantRole>>({});

  const groups = useMemo(
    () =>
      covenantList(awakeners, (id) => ready && !!roster.awakeners[id]?.owned, {
        ownedOnly,
        search,
      }),
    [awakeners, roster.awakeners, ready, ownedOnly, search],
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

  return (
    <div className="md:grid md:grid-cols-[250px_minmax(0,1fr)] md:gap-7">
      {/* The list. On a phone it gives way to the goal once someone is picked. */}
      <nav
        aria-label="Awakeners"
        className={`${
          picked ? "hidden md:block" : ""
        } md:sticky md:top-[68px] md:max-h-[calc(100vh-84px)] md:self-start md:overflow-y-auto md:pr-1`}
      >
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
                          {r.owned ? r.builds : "Not owned"}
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
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
