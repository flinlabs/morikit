"use client";

/* The words that come with a generated team: its one-line note, its archetype
   chips and the list of things to raise. Shared by the team card on Plan and
   by the board on Build, so a team reads the same wherever it is shown.
   "How this team works" is on the board itself, from checked lines. */

import type { TeamRecommendation } from "@/lib/types";

export default function TeamNotes({ team }: { team: TeamRecommendation }) {
  return (
    <>
      <p className="font-display mb-2 text-[15px] leading-snug text-[var(--text)]">
        {team.compositionNote}
      </p>

      {team.analysis && team.analysis.archetypes.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {team.analysis.archetypes.map((label) => (
            <span
              key={label}
              className="rounded-full border border-[var(--gold)]/30 bg-[var(--gold)]/10 px-2 py-0.5 text-[11px] font-medium text-[var(--gold-bright)]"
            >
              {label}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

export function TeamWarnings({ team }: { team: TeamRecommendation }) {
  if (team.investmentWarnings.length === 0) return null;
  return (
    <ul className="mt-2.5 space-y-0.5 text-[12.5px] text-[var(--realm-chaos)]">
      {team.investmentWarnings.map((w, i) => (
        <li key={i}>• {w}</li>
      ))}
    </ul>
  );
}
