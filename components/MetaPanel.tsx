"use client";

/* Meta tab — inventory-driven investment and acquisition advice.

   Every recommendation here is measured against what the player already owns:
   pull targets are ranked by how much the best team they can field improves if
   that character joins it, wheel targets by how many of their fielded units
   want the wheel, and curated comps are rendered through the same TeamFormation
   card as generated ones so a meta lineup and a generated lineup look and read
   identically. Computation lives in lib/pull-advice.ts; this only renders. */

import { useEffect, useState } from "react";
import type { MetaAdvice } from "@/lib/pull-advice";
import { useRosterStore } from "@/lib/store";
import { REALM_COLOR } from "./realm";
import TeamFormation from "./TeamFormation";
import PlanPulls from "./PlanPulls";
import PlanStops from "./PlanStops";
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

/* Square portrait chip — the same art the roster grid uses, at list scale. */
function Portrait({
  id,
  name,
  size = 44,
  dim = false,
  onClick,
}: {
  id: string;
  name: string;
  size?: number;
  dim?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      title={name}
      disabled={!onClick}
      className="relative shrink-0 overflow-hidden rounded border border-[var(--border)] transition hover:border-[var(--gold)] disabled:cursor-default"
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/assets/portraits/${id}.webp`}
        alt={name}
        loading="lazy"
        className={`h-full w-full object-cover object-top ${dim ? "opacity-40 grayscale" : ""}`}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
        }}
      />
    </button>
  );
}

function GearIcon({ id, name }: { id: string; name: string }) {
  return (
    <span
      title={name}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-[var(--border)]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/assets/wheels/${id}.webp`}
        alt={name}
        loading="lazy"
        className="h-full w-full object-cover"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
        }}
      />
    </span>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-2)]/60 p-3">
      {children}
    </div>
  );
}

function Chip({ children, tone = "dim" }: { children: React.ReactNode; tone?: "dim" | "gold" }) {
  return (
    <span
      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
        tone === "gold"
          ? "border-[var(--gold)]/40 bg-[var(--gold)]/10 text-[var(--gold-bright)]"
          : "border-[var(--border)] bg-[var(--bg-3)] text-[var(--text-dim)]"
      }`}
    >
      {children}
    </span>
  );
}

export default function MetaPanel({
  catalog,
  planFor,
  wheelMeta,
  covenantMeta,
  posseMeta,
  onOpenDetail,
}: {
  catalog: Catalog;
  planFor: (c: CharacterAssignment) => SlotPlan;
  wheelMeta?: Record<string, { name: string; rarity?: string }>;
  covenantMeta?: Record<string, { name: string }>;
  posseMeta?: Record<string, PosseInfo>;
  onOpenDetail?: (awakenerId: string) => void;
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
        <div className="space-y-2">
          {advice.wheelTargets.map((w) => (
            <Card key={w.wheelId}>
              <div className="flex gap-3">
                <GearIcon id={w.wheelId} name={w.name} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="font-title text-sm text-[var(--text)]">{w.name}</span>
                    <Chip tone="gold">{w.rarity}</Chip>
                    {w.recommendedStarFloor !== undefined && (
                      <Chip>Wants E{w.recommendedStarFloor}+</Chip>
                    )}
                    <span className="ml-auto flex items-center gap-1">
                      {w.wantedBy.map((u) => (
                        <Portrait
                          key={u.id}
                          id={u.id}
                          name={u.name}
                          size={28}
                          onClick={() => onOpenDetail?.(u.id)}
                        />
                      ))}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">{w.reason}</p>
                </div>
              </div>
            </Card>
          ))}
          {advice.wheelTargets.length === 0 && (
            <p className="text-sm text-[var(--text-dim)]">
              You own every best-in-slot wheel for your fielded characters.
            </p>
          )}
        </div>
      )}

      {section === "lineups" && (
        <div className="space-y-5">
          {advice.metaLineups.map((l) => (
            <div key={l.name}>
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="font-title text-sm text-[var(--gold-bright)]">{l.name}</span>
                <span
                  className="text-[10px] uppercase tracking-wider"
                  style={{ color: REALM_COLOR[l.realm] ?? "var(--text-dim)" }}
                >
                  {l.realm}
                </span>
                {l.complete ? (
                  <Chip tone="gold">Ready to run</Chip>
                ) : (
                  <Chip>
                    {l.ownedCount}/{l.awakenerIds.length} owned
                  </Chip>
                )}
                {l.missing.length > 0 && (
                  <span className="text-[11px] text-[var(--realm-caro)]">
                    Missing {l.missing.map((m) => m.name).join(", ")}
                  </span>
                )}
                {l.belowFloor.length > 0 && (
                  <span className="text-[11px] text-[var(--gold-bright)]">
                    {l.belowFloor
                      .map((m) => `${m.name} at ${m.current}, wants ${m.floor}`)
                      .join(" · ")}
                  </span>
                )}
              </div>
              <TeamFormation
                team={l.recommendation}
                awakeners={catalog.awakeners}
                planFor={planFor}
                wheelMeta={wheelMeta}
                covenantMeta={covenantMeta}
                posseMeta={posseMeta}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
