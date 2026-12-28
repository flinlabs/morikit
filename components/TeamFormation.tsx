"use client";

/* Rendered team card — the canonical way a composition is shown anywhere in the
   app. Extracted from RosterBuilder so the Meta tab can render curated and
   projected comps in exactly the same shape as generated ones (portraits, gear,
   posse, archetype chips, and the "How this team works" breakdown) rather than
   inventing a second, thinner format for the same thing. The words themselves
   live in TeamNotes, which the board on Build shows too. */

import { useMemo, useState } from "react";
import type { CharacterAssignment, TeamRecommendation } from "@/lib/types";
import type { Catalog } from "./RosterBuilder";
import FormationBoard, {
  type SlotPlan,
  type PosseInfo,
} from "./FormationBoard";
import TeamScore from "./TeamScore";
import TeamNotes, { TeamWarnings } from "./TeamNotes";

export default function TeamFormation({
  team,
  awakeners,
  planFor,
  wheelMeta,
  covenantMeta,
  posseMeta,
}: {
  team: TeamRecommendation;
  awakeners: Catalog["awakeners"];
  planFor: (c: CharacterAssignment) => SlotPlan;
  wheelMeta?: Record<string, { name: string; rarity?: string }>;
  covenantMeta?: Record<string, { name: string }>;
  posseMeta?: Record<string, PosseInfo>;
}) {
  const initialSlots = useMemo(() => {
    const s: (string | null)[] = [null, null, null, null];
    team.composition.slice(0, 4).forEach((c, i) => (s[i] = c.awakenerId));
    return s;
  }, [team]);
  const initialPlans = useMemo(() => {
    const p: Record<string, SlotPlan> = {};
    for (const c of team.composition) p[c.awakenerId] = planFor(c);
    return p;
  }, [team, planFor]);

  const [slots, setSlots] = useState<(string | null)[]>(initialSlots);
  const altPosseId = team.posseRecommendations?.[0]?.posseId;

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)]/40 p-3 sm:p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 className="font-title text-sm text-[var(--gold-bright)]">Team {team.rank}</h3>
        {team.realmNote && (
          <span className="text-xs text-[var(--realm-caro)]">{team.realmNote}</span>
        )}
        {typeof team.score === "number" && (
          <span className="ml-auto">
            <TeamScore
              score={team.score}
              breakdown={team.scoreBreakdown}
              reasons={team.scoreReasons}
              memberCount={team.composition.length}
            />
          </span>
        )}
      </div>
      <TeamNotes team={team} />

      <FormationBoard
        awakeners={awakeners}
        slots={slots}
        plans={initialPlans}
        posseId={altPosseId}
        onChangeSlots={setSlots}
        wheelMeta={wheelMeta}
        covenantMeta={covenantMeta}
        posseMeta={posseMeta}
      />

      <TeamWarnings team={team} />
    </div>
  );
}
