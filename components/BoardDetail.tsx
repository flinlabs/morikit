"use client";

/* What opens when something on a team board is clicked: a wheel, a covenant,
   a member or the posse, said in full. The card stays short, and this is where the
   detail lives. Changing the thing is an action in here, so a click on a card
   never swaps anything by itself.

   A centred box on a wide screen, a sheet from the bottom on a phone. */

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useRosterStore } from "@/lib/store";
import { wornLoadout } from "@/lib/roster";
import { effectStatus, offListNote, positionsText, wornTodo } from "@/lib/covenant-view";
import type { EnlightenSlot } from "@/lib/types";
import { ScaledText } from "@/lib/template";
import {
  covenantSetEffects,
  posseEffectText,
  wheelFacts,
  wheelMainstatText,
} from "@/lib/catalog-client";
import { covenantPlan, enlightenText, nextStep } from "@/lib/team-card";
import { teamPlays } from "@/lib/team-plays";
import type { SlotPlan } from "./FormationBoard";

export type BoardDetailWhat =
  | { kind: "wheel"; wheelIndex: number }
  | { kind: "covenant" }
  | { kind: "awakener" }
  | { kind: "posse" };

/** The posse on the board, for its details. */
export interface DetailPosse {
  id: string;
  name: string;
  realm?: string;
  /** The Awakener this posse has an extra effect for. */
  bonusFor?: string;
}

interface Member {
  id: string;
  name: string;
  realm: string;
  rarity: string;
  type?: string;
  roles?: string[];
  viabilityFloor?: EnlightenSlot;
  enlightenBreakpoints?: EnlightenSlot[];
  keySkillSlots?: string[];
  keyTalents?: string[];
}

const REALM_NAME: Record<string, string> = {
  CHAOS: "Chaos",
  AEQUOR: "Aequor",
  CARO: "Caro",
  ULTRA: "Ultra",
};

/** "MYTHIC" in the data, "Mythic" on screen. SSR, SR, R and N stay as they are. */
const rarityText = (r: string) => (r.length > 3 ? r[0] + r.slice(1).toLowerCase() : r);
const titleCase = (s: string) => (s ? s[0] + s.slice(1).toLowerCase() : s);

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-3.5 border-t border-[var(--border)] pt-3">
      <h3 className="font-title mb-1.5 text-[16px] leading-tight text-[var(--text)]">{title}</h3>
      {children}
    </section>
  );
}

const line = "mt-1 [overflow-wrap:anywhere]";
const muted = `${line} text-[var(--text-muted)]`;

export default function BoardDetail({
  what,
  slotIndex,
  member,
  posse,
  plan,
  roleLabel,
  pinned,
  pureChaos,
  wheelMeta,
  covenantMeta,
  editable,
  onClose,
  onChange,
  onFullDetails,
}: {
  what: BoardDetailWhat;
  slotIndex: number;
  /** The member the thing belongs to. Not needed for the posse. */
  member?: Member;
  posse?: DetailPosse;
  plan?: SlotPlan;
  /** The member's role on this team, in words. */
  roleLabel?: string;
  pinned?: boolean;
  pureChaos?: boolean;
  wheelMeta?: Record<string, { name: string; rarity?: string }>;
  covenantMeta?: Record<string, { name: string }>;
  /** Gear on this board can be changed. */
  editable?: boolean;
  onClose: () => void;
  /** Open the picker for the thing shown: another wheel, another set, another member. */
  onChange: () => void;
  /** Open the full page of the thing shown. */
  onFullDetails: () => void;
}) {
  const roster = useRosterStore((s) => s.roster);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Escape closes, and focus goes back to whatever opened this.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);

  const e = member ? roster.awakeners[member.id] : undefined;
  const owned = !!e?.owned;
  const slot = (e?.enlightenSlot as EnlightenSlot) ?? "E0";
  const roleKey = plan?.roleKey ?? member?.roles?.[0];
  const goal = member ? covenantPlan(member.id, roleKey, slot, !!pureChaos) : undefined;

  const wheelLine = (id: string | undefined) => {
    if (!id) return "none";
    const w = roster.wheels[id];
    const facts = [
      rarityText(wheelMeta?.[id]?.rarity ?? ""),
      w?.owned ? `${w.starLevel ?? 0} of 3 stars` : "not owned",
      w?.owned && (w.stackLevel ?? 0) > 0 ? `+${w.stackLevel}` : "",
      wheelMainstatText(id, w?.stackLevel ?? 0) ?? "",
    ].filter(Boolean);
    return `${wheelMeta?.[id]?.name ?? "Wheel"} (${facts.join(", ")})`;
  };

  let kicker = "";
  let title = "";
  let art: string | undefined;
  let artClass = "";
  let tall = false;
  let facts: React.ReactNode = null;
  let body: React.ReactNode = null;
  let changeLabel = "";
  let fullLabel = "Full details";

  if (what.kind === "posse") {
    if (!posse) return null;
    const keeper = roster.keeperLevel;
    // The data ends many effects with a pointer to a scaling table, which is not part of the effect.
    const effect = posseEffectText(posse.id, keeper)?.replace(/\s*Scaling guide:.*$/, "");
    // Some posses grow with the Keeper's level. Say which level the numbers are for.
    const grows = posseEffectText(posse.id, 1) !== posseEffectText(posse.id, 60);
    const unlocked = !!roster.posses[posse.id]?.unlocked;
    kicker = "Posse";
    title = posse.name;
    art = `/assets/posses/${posse.id}.webp`;
    artClass = "h-[104px] w-[104px]";
    changeLabel = "Change posse";
    facts = (
      <>
        {REALM_NAME[posse.realm ?? ""] && <p className={muted}>{REALM_NAME[posse.realm ?? ""]}</p>}
        {posse.bonusFor && (
          <p className={`${line} font-semibold text-[var(--gold-bright)]`}>
            Has a bonus for {posse.bonusFor}.
          </p>
        )}
        {!unlocked && <p className={`${line} font-semibold text-[var(--warn)]`}>Not unlocked.</p>}
      </>
    );
    body = effect ? (
      <Section title="Effect">
        <p className={line}>{effect}</p>
        {grows && <p className={muted}>Shown at Keeper level {keeper}.</p>}
      </Section>
    ) : null;
  } else if (what.kind === "wheel") {
    if (!member) return null;
    const id = plan?.wheelIds?.[what.wheelIndex];
    if (!id) return null;
    const f = wheelFacts(id);
    const w = roster.wheels[id];
    const stars = w?.starLevel ?? 0;
    const stack = w?.stackLevel ?? 0;
    const main = wheelMainstatText(id, stack);
    kicker = `Wheel ${what.wheelIndex + 1} on ${member.name}`;
    title = wheelMeta?.[id]?.name ?? "Wheel";
    art = `/assets/wheels/${id}.webp`;
    tall = true;
    changeLabel = "Change wheel";
    facts = (
      <>
        <p className={muted}>
          {[rarityText(f?.rarity ?? wheelMeta?.[id]?.rarity ?? ""), REALM_NAME[f?.realm ?? ""]]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className={`${line} font-semibold`}>
          {w?.owned
            ? [`${stars} of 3 stars`, stack > 0 ? `+${stack}` : ""].filter(Boolean).join(" · ")
            : "Not owned"}
        </p>
        {main && <p className={line}>Main attribute: {main}</p>}
      </>
    );
    body = f?.descriptionTemplate ? (
      <Section title="Effect">
        <p className={line}>
          <ScaledText
            template={f.descriptionTemplate}
            args={(f.descriptionArgs ?? {}) as never}
            index={w?.owned ? stars : 0}
          />
        </p>
        <p className={muted}>
          {w?.owned ? `Shown at ${stars} of 3 stars, where yours is.` : "Shown at 0 of 3 stars."}
        </p>
      </Section>
    ) : null;
  } else if (what.kind === "covenant") {
    if (!member) return null;
    const id = plan?.covenantId;
    if (!id) return null;
    const fx = covenantSetEffects(id);
    kicker = `Covenant set on ${member.name}`;
    title = covenantMeta?.[id]?.name ?? "Covenant";
    art = `/assets/covenants/${id}.webp`;
    artClass = "h-[104px] w-[104px]";
    changeLabel = "Change set";
    // The set the player has put on this member on the Covenants page.
    const worn = owned ? wornLoadout(roster, member.id) : undefined;
    const wearing = worn && [worn.main, worn.second].some((set) => set?.covenantId === id);
    const entered = worn && wearing ? effectStatus(worn, id).pieces : 0;
    // What the worn pieces still need, judged by the build this team uses.
    const todo = goal ? wornTodo(roster, member.id, id, goal.build, slot) : undefined;
    // A note when the worn set is on none of their lists. Nothing is blocked.
    const offList = goal
      ? offListNote(roster, member.id, id, goal.build, member.name, (c) => covenantMeta?.[c]?.name)
      : undefined;
    facts = (
      <>
        {fx?.teamUnique && <p className={muted}>Team Unique</p>}
        {worn && wearing && !worn.second && (
          <p className={line}>
            {member.name} wears this set. {entered} of 6 pieces entered.
          </p>
        )}
        {worn && wearing && worn.second && (
          <p className={line}>
            {member.name} wears this set on pieces {positionsText(worn, id)}, mixed with a second
            set. {entered} entered.
          </p>
        )}
        {offList && (
          <p className={line}>
            <span className="text-[var(--warn)]">{offList.text}</span>
            {offList.recommended && (
              <span className="text-[var(--text-muted)]"> {offList.recommended}</span>
            )}
          </p>
        )}
        {plan?.covenantNote && <p className={line}>{plan.covenantNote}</p>}
      </>
    );
    body = (
      <>
        {todo && (
          <Section title="What to do next">
            <ol className="space-y-1">
              {todo.map((t, i) => (
                <li key={t} className={`flex gap-2 ${line}`}>
                  {todo.length > 1 && (
                    <span className="w-[14px] flex-none text-[var(--text-muted)]">{i + 1}</span>
                  )}
                  <span className={i === 0 ? "font-semibold" : ""}>{t}</span>
                </li>
              ))}
            </ol>
          </Section>
        )}
        {(fx?.three || fx?.six) && (
          <Section title="Set effects">
            {fx.three && <p className={line}>3 pieces: {fx.three}</p>}
            {fx.six && <p className={line}>6 pieces: {fx.six}</p>}
          </Section>
        )}
        {goal && (
          <Section title={`Stats ${member.name} wants`}>
            <p className={muted}>{goal.build === "dps" ? "DPS build" : "Support build"}</p>
            <p className={line}>In order: {goal.orderText}.</p>
            <p className={`${muted} !mt-2.5`}>Main attribute for each piece</p>
            <div className="mt-2 grid grid-cols-2 gap-x-5 gap-y-[3px]">
              {goal.pieces.map((p) => (
                <div
                  key={p.roman}
                  className={`flex items-baseline gap-1.5 ${
                    p.filler ? "text-[var(--text-dim)]" : ""
                  }`}
                >
                  <b className="w-[26px] flex-none">{p.roman}</b>
                  <span>{p.text}</span>
                </div>
              ))}
            </div>
          </Section>
        )}
      </>
    );
  } else {
    if (!member) return null;
    const sk = e?.skillLevels;
    const tal = e?.talentLevels;
    const next = nextStep({
      owned,
      slot,
      floor: member.viabilityFloor,
      breakpoints: member.enlightenBreakpoints,
      keySkillSlots: member.keySkillSlots,
      skillLevels: sk,
      madnessOmenKey: !!member.keyTalents?.includes("madness_omen"),
      madnessOmen: tal?.madnessOmen,
    });
    kicker = `Slot ${slotIndex + 1}${pinned ? " · Pinned" : ""}`;
    title = member.name;
    art = `/assets/portraits/${member.id}.webp`;
    artClass = "h-[176px] w-[132px] rounded-md object-cover object-[50%_16%]";
    changeLabel = "Replace";
    fullLabel = "Open profile";
    facts = (
      <>
        <p className={muted}>
          {[REALM_NAME[member.realm] ?? member.realm, member.rarity, titleCase(member.type ?? "")]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {roleLabel && <p className={`${line} font-semibold`}>{roleLabel}</p>}
        <p className={line}>
          {owned
            ? `${enlightenText(slot, e?.enlightenCopies ?? 0)} · Level ${e?.characterLevel ?? 1} of 90`
            : "Not owned"}
        </p>
        {owned && sk && (
          <p className={muted}>
            Cards {[sk.Strike, sk.Defense, sk.Skill1, sk.Skill2, sk.Rouse].join("/")} · Exalt{" "}
            {sk.Exalt}
          </p>
        )}
        {owned && tal && (
          <p className={muted}>
            Madness Omen {tal.madnessOmen} · Soulforge Aptitude {tal.soulforgeAptitude} · Gnostic
            Potential {tal.gnosticPotential}
          </p>
        )}
        {next && <p className={`${line} font-semibold text-[var(--warn)]`}>{next}</p>}
      </>
    );
    const does = teamPlays([member.id]).members[0];
    body = (
      <>
        {does && (
          <Section title={`What ${member.name} does`}>
            {does.does.map((t) => (
              <p key={t} className={line}>
                {t}
              </p>
            ))}
            {does.when && <p className={muted}>{does.when}</p>}
          </Section>
        )}
        <Section title="Setup">
          <p className={line}>Wheel 1: {wheelLine(plan?.wheelIds?.[0])}</p>
          <p className={line}>Wheel 2: {wheelLine(plan?.wheelIds?.[1])}</p>
          <p className={line}>
            Covenant:{" "}
            {plan?.covenantId ? (covenantMeta?.[plan.covenantId]?.name ?? "Covenant") : "none"}
          </p>
          {goal && <p className={muted}>Covenant wants {goal.orderText}.</p>}
        </Section>
      </>
    );
  }

  const button =
    "h-[40px] whitespace-nowrap rounded-md border px-3 text-[14px] font-semibold transition-colors sm:h-[34px]";
  const plain = `${button} border-[var(--border)] bg-[var(--panel-2)] text-[var(--text)] hover:bg-[#2c3641]`;
  const primary = `${button} border-[var(--text)] bg-[var(--text)] text-[var(--bg-2)] hover:bg-white`;
  // A member can always be replaced. Gear only where the board lets it change.
  const canChange = what.kind === "awakener" || !!editable;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[rgba(10,12,15,0.72)] sm:items-center sm:p-6"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(ev) => ev.stopPropagation()}
        className={`flex max-h-[88vh] w-full overflow-hidden rounded-t-[10px] border border-[var(--text-dim)] bg-[var(--panel-2)] text-[15px] leading-[1.45] text-[var(--text)] sm:max-h-full sm:rounded-[10px] ${
          tall ? "sm:w-[860px]" : "sm:w-[660px]"
        }`}
      >
        {/* A wheel's art, whole, down the side. */}
        {tall && art && (
          <div className="hidden flex-none items-center py-[18px] pl-5 sm:flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={art}
              alt=""
              className="block aspect-[430/872] h-full max-h-[440px] w-auto rounded-lg"
            />
          </div>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex flex-none gap-[18px] px-5 pb-3.5 pt-[18px]">
            {art && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={art}
                alt=""
                className={
                  tall
                    ? "block aspect-[430/872] w-[84px] flex-none self-start rounded-md sm:hidden"
                    : `block flex-none self-start ${artClass}`
                }
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[13px] text-[var(--text-muted)]">{kicker}</div>
              <h2 className="font-title mb-1 mt-0.5 text-[22px] leading-[1.2]">{title}</h2>
              {facts}
            </div>
            <button ref={closeRef} type="button" onClick={onClose} className={`${plain} flex-none`}>
              Close
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-1">{body}</div>
          <div className="flex flex-none flex-wrap gap-2 border-t border-[var(--border)] px-5 pb-4 pt-3">
            {/* For a member the profile leads; for gear, changing it does. */}
            {what.kind === "awakener" && (
              <button type="button" onClick={onFullDetails} className={primary}>
                {fullLabel}
              </button>
            )}
            {canChange && (
              <button
                type="button"
                onClick={onChange}
                className={what.kind === "awakener" ? plain : primary}
              >
                {changeLabel}
              </button>
            )}
            {what.kind !== "awakener" && (
              <button type="button" onClick={onFullDetails} className={canChange ? plain : primary}>
                {fullLabel}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
