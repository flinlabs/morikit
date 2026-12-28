"use client";

/* "How this team works": what each member on the board does, from lines that
   were each checked against the member's own cards, Exalt, talents and
   enlightens. A known lineup of four also gets its plan.

   The heading opens and closes the section, so a page of several boards stays
   short until a player wants the detail. */

import { useState } from "react";
import { PLAN_FOLD, teamPlays } from "@/lib/team-plays";

export interface HowMember {
  id: string;
  name: string;
  /** The member's role on this team, in words. */
  role?: string;
}

const link =
  "text-left text-[14px] font-semibold text-[#6fd6df] underline-offset-2 hover:underline";

export default function HowTeamWorks({
  members,
  defaultOpen,
}: {
  /** Who is on the board, in slot order. */
  members: HowMember[];
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [fullPlan, setFullPlan] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const plays = teamPlays(members.map((m) => m.id));
  if (!plays.members.length && !plays.plan.length && !plays.form) return null;
  const byId = new Map(members.map((m) => [m.id, m]));
  const planLines = fullPlan ? plays.plan : plays.plan.slice(0, PLAN_FOLD);

  return (
    <section
      aria-label="How this team works"
      className="mt-3.5 border-t border-[var(--border)] pt-2.5 text-[14px] leading-[1.45] text-[var(--text)]"
    >
      <h3>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-[36px] w-full items-center gap-2.5 text-left"
        >
          <span className="font-title text-[16px] leading-tight">How this team works</span>
          <span className="text-[13px] text-[var(--text-muted)]">{open ? "Hide" : "Show"}</span>
        </button>
      </h3>

      {open && (
        <>
          <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
            {plays.members.map((m) => {
              const who = byId.get(m.id);
              return (
                <div key={m.id} className="mt-2.5 flex min-w-0 gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/assets/portraits/${m.id}.webp`}
                    alt=""
                    loading="lazy"
                    className="h-10 w-10 flex-none rounded object-cover object-[50%_12%]"
                  />
                  <div className="min-w-0 flex-1">
                    <b className="font-title text-[15px]">{who?.name}</b>{" "}
                    {who?.role && <span className="text-[var(--text-muted)]">{who.role}</span>}
                    {m.does.map((t) => (
                      <p key={t} className="mt-[3px]">
                        {t}
                      </p>
                    ))}
                    {m.when && <p className="mt-[3px] text-[var(--text-muted)]">{m.when}</p>}
                  </div>
                </div>
              );
            })}
          </div>

          {plays.plan.length > 0 && (
            <div className="mt-3.5">
              <h4 className="text-[14px] font-semibold">Plan for this lineup</h4>
              {planLines.map((t) => (
                <p key={t} className="mt-[3px]">
                  {t}
                </p>
              ))}
              {plays.plan.length > PLAN_FOLD && (
                <button
                  type="button"
                  aria-expanded={fullPlan}
                  onClick={() => setFullPlan((v) => !v)}
                  className={`${link} mt-1.5 min-h-[32px]`}
                >
                  {fullPlan ? "Show less of the plan" : "Show the full plan"}
                </button>
              )}
            </div>
          )}

          {plays.form && (
            <div className="mt-3">
              <button
                type="button"
                aria-expanded={showForm}
                onClick={() => setShowForm((v) => !v)}
                className={`${link} min-h-[32px]`}
              >
                {showForm ? "Hide" : "Show"} {plays.form.name}
              </button>
              {showForm && (
                <div className="mt-1 rounded-lg border border-[var(--border)] bg-[var(--panel)] px-3 py-2">
                  <b className="font-title text-[15px]">{plays.form.name}</b>
                  {plays.form.lines.map((t) => (
                    <p key={t} className="mt-[3px]">
                      {t}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
