"use client";

/* Team score, with the reasons behind it one click away.

   The engine ranks teams by a raw sum of terms that means nothing on its own:
   nobody can tell whether 1.08 is good. So the number is shown from 0 to 1
   (lib/score-scale.ts), and the panel says why this team has it. First the
   causes in the team's own terms: who is built how far, which pairs the data
   lists, what is missing. Then the terms themselves, in hundredths that add up
   to the number shown.

   The ranking still uses the raw score, so nothing here changes which team
   comes first. */

import { useRef, useState } from "react";
import type { ScoreComponent, ScoreReason } from "@/lib/types";
import { TERM_LABELS, scoreText, signedHundredths, termUnits } from "@/lib/score-scale";
import Popover from "./Popover";

function amountTone(hundredths: number): string {
  if (hundredths > 0) return "text-emerald-400";
  if (hundredths < 0) return "text-[var(--realm-caro)]";
  return "text-[var(--text-dim)]";
}

export default function TeamScore({
  score,
  breakdown,
  reasons,
  memberCount,
}: {
  /** The engine's raw score. Shown from 0 to 1. */
  score: number;
  breakdown?: ScoreComponent[];
  reasons?: ScoreReason[];
  /** Below four, the score is not comparable with a full team. */
  memberCount?: number;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const shown = scoreText(score);
  const partial = typeof memberCount === "number" && memberCount < 4;

  // The terms in hundredths of the shown scale. They add up to the number
  // shown. The known lineup row is left out when the team has no such bonus.
  const term = (label: string) => breakdown?.find((c) => c.label === label);
  const units = termUnits(score, TERM_LABELS.map((l) => term(l)?.value ?? 0));
  const rows = breakdown?.length
    ? [
        {
          label: "Scale start",
          hundredths: units[0],
          detail: "Where the scale starts, so the terms below add up to the score.",
          neutral: true,
        },
        ...TERM_LABELS.map((label, n) => ({
          label: label as string,
          hundredths: units[n + 1],
          detail: term(label)?.detail ?? "",
          neutral: false,
        })).filter((r) => r.label !== "Known lineup" || r.hundredths !== 0),
      ]
    : [];

  return (
    <span ref={anchorRef} className="inline-flex items-center gap-1.5">
      <span className="rounded border border-[var(--border-bright)] bg-[var(--bg-3)] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text)]">
        {shown}
      </span>
      <button
        type="button"
        aria-label="Why this score"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="flex h-4 w-4 items-center justify-center rounded-full border border-[var(--border-bright)] text-[10px] font-bold leading-none text-[var(--text-dim)] transition hover:border-[var(--gold)] hover:text-[var(--gold-bright)]"
      >
        ?
      </button>

      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchorRef}
        label="Why this score"
      >
        <div className="font-title mb-1 text-[11px] uppercase tracking-wider text-[var(--gold-bright)]">
          Team score {shown}
        </div>

        {partial && (
          <p className="mb-2 rounded border border-[var(--realm-caro)]/40 bg-[var(--realm-caro)]/5 p-1.5 text-[11px] text-[var(--realm-caro)]">
            Only {memberCount} slot{memberCount === 1 ? "" : "s"} filled. Investment is
            averaged, so this can&apos;t be compared with a full team.
          </p>
        )}

        {reasons && reasons.length > 0 && (
          <div className="mb-2 border-b border-[var(--border)] pb-2">
            {reasons.map((r, i) => (
              <div key={i} className="flex gap-2 py-0.5">
                <span
                  className={`w-9 shrink-0 text-[11px] tabular-nums ${amountTone(r.hundredths)}`}
                >
                  {signedHundredths(r.hundredths)}
                </span>
                <span className="min-w-0 flex-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {r.text}
                </span>
              </div>
            ))}
          </div>
        )}

        <p className="mb-1 text-[10px] leading-relaxed text-[var(--text-dim)]">
          From 0 to 1. 0 is the lowest the scorer can give and 1 the highest.
        </p>

        {rows.map((r) => (
          <div key={r.label} className="flex gap-2 py-0.5">
            <span
              className={`w-9 shrink-0 text-[11px] tabular-nums ${
                r.neutral ? "text-[var(--text-muted)]" : amountTone(r.hundredths)
              }`}
            >
              {signedHundredths(r.hundredths)}
            </span>
            <span className="min-w-0 flex-1 text-[10px] leading-relaxed text-[var(--text-dim)]">
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">{r.label}</span>{" "}
              {r.detail}
            </span>
          </div>
        ))}

        <p className="mt-2 border-t border-[var(--border)] pt-2 text-[10px] leading-relaxed text-[var(--text-dim)]">
          The score ranks your teams against each other. It is not a rating of the comp.
        </p>
      </Popover>
    </span>
  );
}
