"use client";

/* Plan's fourth tab: known strong teams, checked against the collection. Each
   card says at a glance who is in the team and whether it can be fielded. The
   full lineup, with its gear, opens under the card on request, and a portrait
   opens that Awakener's details. */

import { useState } from "react";
import type { MetaAdvice } from "@/lib/pull-advice";
import type { CharacterAssignment, UserRoster } from "@/lib/types";
import { lineupRow } from "@/lib/plan-view";
import type { Catalog } from "./RosterBuilder";
import type { PosseInfo, SlotPlan } from "./FormationBoard";
import TeamFormation from "./TeamFormation";
import { REALM_COLOR } from "./realm";

export default function PlanLineups({
  advice,
  roster,
  catalog,
  planFor,
  wheelMeta,
  covenantMeta,
  posseMeta,
  onOpenAwakener,
}: {
  advice: MetaAdvice;
  roster: UserRoster;
  catalog: Catalog;
  planFor: (c: CharacterAssignment) => SlotPlan;
  wheelMeta?: Record<string, { name: string; rarity?: string }>;
  covenantMeta?: Record<string, { name: string }>;
  posseMeta?: Record<string, PosseInfo>;
  onOpenAwakener?: (awakenerId: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const held = (id: string) => {
    const e = roster.awakeners[id];
    return e?.owned
      ? { slot: e.enlightenSlot ?? ("E0" as const), copies: e.enlightenCopies ?? 0 }
      : undefined;
  };

  return (
    <section aria-label="Meta lineups">
      <h2 className="font-title text-[18px] font-bold leading-tight text-[var(--text)]">
        Meta lineups
      </h2>
      <p className="mt-1 text-[14px] leading-[1.4] text-[var(--text-muted)]">
        Known strong teams, checked against your collection. The ones you can field come first.
      </p>

      <ul className="mt-3 grid grid-flow-row-dense grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {advice.metaLineups.map((l) => {
          const r = lineupRow(l, held);
          const shown = open === l.name;
          return [
            <li
              key={l.name}
              className={`flex flex-col rounded-lg border bg-[var(--panel)] p-3 ${
                shown ? "border-[var(--border-bright)]" : "border-[var(--border)]"
              }`}
            >
              <h3 className="font-title flex items-baseline text-[16px] font-bold leading-[1.25] text-[var(--text)]">
                <span
                  aria-hidden
                  className="mr-2 inline-block h-[10px] w-[10px] flex-none"
                  style={{ background: REALM_COLOR[r.realm] ?? "var(--text-dim)" }}
                />
                {r.name}
              </h3>
              <ul aria-label={`${r.name} members`} className="mt-2 grid grid-cols-4 gap-1.5">
                {r.members.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => onOpenAwakener?.(m.id)}
                      aria-label={`${m.name}${m.owned ? "" : ", not owned"}, details`}
                      title={m.name}
                      className="block aspect-[2/3] w-full overflow-hidden rounded bg-[var(--bg-3)] transition-opacity hover:opacity-80"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/assets/portraits/${m.id}.webp`}
                        alt=""
                        loading="lazy"
                        className={`h-full w-full object-cover object-top ${
                          m.owned ? "" : "opacity-40 grayscale"
                        }`}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
                        }}
                      />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[13px] leading-[1.35] text-[var(--text-muted)]">{r.names}</p>
              <p className="mb-auto mt-1 text-[14px] leading-[1.35]">
                <span className="text-[var(--text-muted)]">{r.ownedText}</span>{" "}
                <span
                  className={`font-semibold ${
                    r.ready ? "text-[var(--gold-bright)]" : "text-[var(--warn)]"
                  }`}
                >
                  {r.status}
                </span>
              </p>
              <button
                type="button"
                aria-expanded={shown}
                onClick={() => setOpen(shown ? null : l.name)}
                className="mt-2.5 min-h-[40px] w-full rounded-md border border-[var(--border-bright)] bg-[var(--bg-3)] px-3 text-[14px] font-semibold text-[var(--text)] transition-colors hover:bg-[var(--border)]"
              >
                {shown ? "Hide the full lineup" : "Show the full lineup"}
              </button>
            </li>,
            shown && (
              <li key={`${l.name} full`} className="col-span-full">
                <p className="mb-2 text-[13px] leading-[1.4] text-[var(--text-muted)]">
                  Shown as a finished build: every member at their stopping point, with all gear
                  owned. The score beside the name is for that build. &quot;This lineup&quot; is the
                  score with your own collection.
                </p>
                <TeamFormation
                  team={l.recommendation}
                  title={l.name}
                  awakeners={catalog.awakeners}
                  planFor={planFor}
                  wheelMeta={wheelMeta}
                  covenantMeta={covenantMeta}
                  posseMeta={posseMeta}
                />
              </li>
            ),
          ];
        })}
      </ul>
    </section>
  );
}
