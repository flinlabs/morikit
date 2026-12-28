"use client";

/* The Plan section: advice measured against what the player owns, in four
   tabs. The advice is worked out in lib/pull-advice.ts and fetched here; each
   tab has its own component. */

import { useEffect, useState } from "react";
import type { MetaAdvice } from "@/lib/pull-advice";
import { useRosterStore } from "@/lib/store";
import PlanPulls from "./PlanPulls";
import PlanStops from "./PlanStops";
import PlanWheels from "./PlanWheels";
import PlanLineups from "./PlanLineups";
import type { Catalog } from "./RosterBuilder";
import type { SlotPlan, PosseInfo } from "./FormationBoard";
import type { CharacterAssignment } from "@/lib/types";

type Section = "pulls" | "breakpoints" | "wheels" | "lineups";

const SECTIONS: [Section, string][] = [
  ["pulls", "Who to pull"],
  ["breakpoints", "Stopping points"],
  ["wheels", "Wheels to chase"],
  ["lineups", "Meta lineups"],
];

export default function MetaPanel({
  catalog,
  planFor,
  wheelMeta,
  covenantMeta,
  posseMeta,
  onOpenDetail,
  onOpenWheel,
}: {
  catalog: Catalog;
  planFor: (c: CharacterAssignment) => SlotPlan;
  wheelMeta?: Record<string, { name: string; rarity?: string }>;
  covenantMeta?: Record<string, { name: string }>;
  posseMeta?: Record<string, PosseInfo>;
  onOpenDetail?: (awakenerId: string) => void;
  onOpenWheel?: (wheelId: string) => void;
}) {
  const roster = useRosterStore((s) => s.roster);
  const [section, setSection] = useState<Section>("pulls");
  const [advice, setAdvice] = useState<MetaAdvice | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stopsOwnedOnly, setStopsOwnedOnly] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch("/api/meta-advice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roster }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) setError(data.error ?? "Could not build advice.");
        else setAdvice(data as MetaAdvice);
      })
      .catch(() => {
        if (!cancelled) setError("Network error. Try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [roster]);

  if (loading && !advice) {
    return (
      <p className="py-10 text-center text-sm text-[var(--text-dim)]">Loading…</p>
    );
  }
  if (error) return <p className="py-10 text-center text-sm text-[var(--realm-caro)]">{error}</p>;
  if (!advice) return null;

  return (
    <div className="space-y-4">
      {/* On a phone the four tabs share the width and their labels take two lines. */}
      <div
        role="group"
        aria-label="Plan lists"
        className="grid grid-cols-4 border-b border-[var(--border)] sm:flex sm:gap-x-7"
      >
        {SECTIONS.map(([key, label]) => {
          const pressed = section === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={pressed}
              onClick={() => setSection(key)}
              className={`-mb-px border-b-2 px-1 pb-[8px] pt-[10px] text-[13.5px] leading-[1.2] transition-colors sm:whitespace-nowrap sm:px-0 sm:pb-[9px] sm:pt-[11px] sm:text-[15px] ${
                pressed
                  ? "border-[var(--text)] font-bold text-[var(--text)]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {section === "pulls" && (
        <PlanPulls advice={advice} roster={roster} onOpen={onOpenDetail} />
      )}

      {section === "breakpoints" && (
        <PlanStops
          advice={advice}
          roster={roster}
          ownedOnly={stopsOwnedOnly}
          onOwnedOnly={setStopsOwnedOnly}
          onOpen={onOpenDetail}
        />
      )}

      {section === "wheels" && (
        <PlanWheels advice={advice} onOpenWheel={onOpenWheel} onOpenAwakener={onOpenDetail} />
      )}

      {section === "lineups" && (
        <PlanLineups
          advice={advice}
          roster={roster}
          catalog={catalog}
          planFor={planFor}
          wheelMeta={wheelMeta}
          covenantMeta={covenantMeta}
          posseMeta={posseMeta}
          onOpenAwakener={onOpenDetail}
        />
      )}
    </div>
  );
}
