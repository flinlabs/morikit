"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRosterStore } from "@/lib/store";
import Hint from "./Hint";
import TeamScore from "./TeamScore";
import type { Realm, EnlightenSlot, ScoreComponent, ScoreReason } from "@/lib/types";
import { RealmSigil, REALM_COLOR, REALM_RANK } from "./realm";
import { wheelTooltip, covenantTooltip, posseEffectText, wheelFacts } from "@/lib/catalog-client";
import { KeywordText } from "@/lib/template";
import { covenantWants, enlightenText, nextStep } from "@/lib/team-card";
import { nextSlotAfterPick } from "@/lib/awakener-menu";
import { realmNotes } from "@/lib/realm-notes";
import HowTeamWorks from "./HowTeamWorks";
import AwakenerMenu from "./AwakenerMenu";
import BoardDetail, { type BoardDetailWhat } from "./BoardDetail";
import DetailModal, { type DetailTarget } from "./DetailModal";

/* ---------------------------------------------------------------------------
   Formation board — the in-game Lineup screen, but editable.

   Four deploy slots the player fills by hand; "Generate" simply fills the same
   template. Each occupied slot mirrors the game card (portrait, level, enlighten
   diamonds, skill + talent rows, two wheel slots) and adds a role + "what they
   bring" line. A posse bar sits beneath the four slots.
--------------------------------------------------------------------------- */

export interface SlotPlan {
  role?: string;
  /** The role's key as the engine names it (main_dps, keyflare_support). Picks the covenant build. */
  roleKey?: string;
  blurb?: string;
  wheelIds?: string[]; // up to two equipped wheels
  covenantId?: string;
  /** Why the covenant is a fallback (a Team Unique set a teammate already wears). */
  covenantNote?: string;
}

export interface GearOptions {
  wheels: { id: string; name: string; rarity?: string; realm?: string; mainstat?: string }[];
  covenants: { id: string; name: string; effect?: string }[];
  posses: { id: string; name: string; realm?: string; effect?: string }[];
}

export interface PosseInfo {
  name: string;
  realm?: string;
  effect?: string;
  /** The Awakener this posse has an extra effect for. */
  bonusFor?: string;
}

type DrawerKind = "character" | "wheels" | "covenants" | "posses";

interface DrawerItem {
  id: string;
  name: string;
  realm?: string;
  rarity?: string;
  subtitle?: string;
  tooltip?: string;
}

const DRAWER_ASSET: Record<DrawerKind, string> = {
  character: "portraits",
  wheels: "wheels",
  covenants: "covenants",
  posses: "posses",
};

const WHEEL_RARITIES = ["MYTHIC", "SSR", "SR", "R", "N"];

/**
 * A right-hand side panel for selecting a character, wheel, covenant, or posse.
 * Has search, realm/rarity filters, and a roomy image grid — replaces the old
 * cramped popovers.
 */
function ItemDrawer({
  title,
  kind,
  items,
  currentId,
  allowNone,
  onSelect,
  onClose,
}: {
  title: string;
  kind: DrawerKind;
  items: DrawerItem[];
  currentId?: string;
  allowNone?: boolean;
  onSelect: (id: string | null) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [realm, setRealm] = useState<string | null>(null);
  const [rarity, setRarity] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const realms = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) if (it.realm && it.realm !== "NEUTRAL") set.add(it.realm);
    return [...set].sort((a, b) => (REALM_RANK[a as Realm] ?? 9) - (REALM_RANK[b as Realm] ?? 9));
  }, [items]);
  const hasRarity = kind === "wheels" && items.some((it) => it.rarity);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const realmRank = (r?: string) => REALM_RANK[r as Realm] ?? 9;
    const rarityRank = (r?: string) => {
      const i = WHEEL_RARITIES.indexOf(r ?? "");
      return i < 0 ? 9 : i;
    };
    return items
      .filter((it) => (term ? it.name.toLowerCase().includes(term) : true))
      .filter((it) => (realm ? it.realm === realm : true))
      .filter((it) => (rarity ? it.rarity === rarity : true))
      .sort((a, b) => {
        // Wheels: rarity -> realm -> name. Characters/posses: realm -> name.
        // Covenants: name. (Mirrors the inventory ordering.)
        if (kind === "wheels") {
          const r = rarityRank(a.rarity) - rarityRank(b.rarity);
          if (r) return r;
          const e = realmRank(a.realm) - realmRank(b.realm);
          if (e) return e;
        } else if (kind === "character" || kind === "posses") {
          const e = realmRank(a.realm) - realmRank(b.realm);
          if (e) return e;
        }
        return a.name.localeCompare(b.name);
      });
  }, [items, q, realm, rarity, kind]);

  const isIcon = kind === "covenants" || kind === "posses";
  // Wheels show the whole card (contain); awakener portraits fill to the face
  // (cover); covenant/posse emblems sit large and centred (contain).
  const imgFit =
    kind === "wheels"
      ? "object-contain p-1"
      : kind === "character"
        ? "object-cover object-top"
        : "object-contain p-2";
  const imgHeight = isIcon ? 128 : kind === "wheels" ? 168 : 150;
  const cols = isIcon ? "grid-cols-2" : "grid-cols-3";

  return (
    <div className="fixed inset-0 z-[60]" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-[var(--gold)]/30 bg-[var(--panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-[var(--border)] p-3">
          <span className="font-title text-sm uppercase tracking-wider text-[var(--gold-bright)]">
            {title}
          </span>
          <button
            onClick={onClose}
            className="ml-auto flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] text-sm text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2 border-b border-[var(--border)] p-3">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search…"
            className="w-full rounded border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2 text-sm text-[var(--text)] placeholder-[var(--text-dim)] focus:border-[var(--gold)] focus:outline-none"
          />
          {(realms.length > 1 || hasRarity) && (
            <div className="flex flex-wrap gap-1.5">
              {hasRarity &&
                WHEEL_RARITIES.filter((r) => items.some((it) => it.rarity === r)).map((r) => (
                  <FilterChip
                    key={r}
                    active={rarity === r}
                    onClick={() => setRarity(rarity === r ? null : r)}
                    label={r}
                  />
                ))}
              {realms.map((r) => (
                <FilterChip
                  key={r}
                  active={realm === r}
                  onClick={() => setRealm(realm === r ? null : r)}
                  label={r[0] + r.slice(1).toLowerCase()}
                />
              ))}
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <div className={`grid gap-2 ${cols}`}>
            {allowNone && (
              <button
                onClick={() => onSelect(null)}
                style={{ height: imgHeight }}
                className="flex items-center justify-center rounded-lg border border-dashed border-[var(--border-bright)] text-sm text-[var(--text-dim)] hover:border-[var(--gold)]"
              >
                None
              </button>
            )}
            {list.map((it) => (
              <button
                key={it.id}
                onClick={() => onSelect(it.id)}
                onMouseEnter={() => it.tooltip && setHover(it.tooltip)}
                onMouseLeave={() => setHover(null)}
                className={`group flex flex-col overflow-hidden rounded-lg border text-left transition ${
                  it.id === currentId
                    ? "border-[var(--gold)] ring-1 ring-[var(--gold)]/50"
                    : "border-[var(--border)] hover:border-[var(--gold)]"
                }`}
              >
                <div
                  style={{ height: imgHeight }}
                  className="relative w-full shrink-0 bg-[var(--bg-2)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/assets/${DRAWER_ASSET[kind]}/${it.id}.webp`}
                    alt={it.name}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
                    }}
                    className={`h-full w-full ${imgFit}`}
                  />
                  {it.realm && it.realm !== "NEUTRAL" && (
                    <div className="absolute left-1 top-1">
                      <RealmSigil realm={it.realm as Realm} size={14} />
                    </div>
                  )}
                </div>
                <div className="p-1.5">
                  <div className="truncate text-[14px] font-medium text-[var(--text)]">
                    {it.name}
                  </div>
                  {it.subtitle && (
                    <div
                      className={`mt-0.5 text-[12.5px] leading-snug text-[var(--text-muted)]${
                        kind === "wheels" ? " line-clamp-2" : ""
                      }`}
                    >
                      {it.subtitle}
                    </div>
                  )}
                </div>
              </button>
            ))}
            {list.length === 0 && (
              <p className="col-span-full py-8 text-center text-sm text-[var(--text-dim)]">
                Nothing matches.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* hover popup — pinned in one place (centred over the panel), not cursor-following */}
      {hover && (
        <div
          className="pointer-events-none fixed top-1/2 z-[70] w-72 -translate-y-1/2 whitespace-pre-line rounded-lg border border-[var(--gold)]/40 bg-[var(--panel-2)] p-3 text-[13px] leading-snug text-[var(--text)] shadow-2xl"
          style={{ right: "5rem" }}
        >
          <KeywordText text={hover} />
        </div>
      )}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-2.5 py-0.5 text-[12.5px] transition ${
        active
          ? "border-[var(--gold)] text-[var(--gold-bright)]"
          : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--border-bright)]"
      }`}
    >
      {label}
    </button>
  );
}

interface AwkLite {
  id: string;
  name: string;
  realm: Realm;
  rarity: string;
  type?: string;
  roles?: string[];
  viabilityFloor?: EnlightenSlot;
  enlightenBreakpoints?: EnlightenSlot[];
  keySkillSlots?: string[];
  keyTalents?: string[];
  isDivineRealm?: boolean;
  isLemurian?: boolean;
  /** The realm this Awakener turns their own into, such as "Benthos: Aequor". */
  realmRewrite?: string;
}

const REALM_NAME: Record<string, string> = {
  CHAOS: "Chaos",
  AEQUOR: "Aequor",
  CARO: "Caro",
  ULTRA: "Ultra",
};

const ROLE_LABEL: Record<string, string> = {
  main_dps: "Main DPS",
  sub_dps: "Sub DPS",
  embryo_gen: "Embryo generator",
  aliemus_battery: "Aliemus battery",
  vuln_applier: "Vulnerable applier",
  weak_applier: "Weakness applier",
  shielder: "Shielder",
  healer: "Healer",
  death_resist: "Death-resist support",
  str_support: "STR support",
  keyflare_support: "Keyflare support",
  card_cycler: "Card cycler",
  tentacle_enabler: "Tentacle enabler",
  leap_support: "Leap support",
  annihilation_support: "Annihilation support",
  ultra_space_manager: "Ultra-space manager",
  sacrifice_engine: "Sacrifice engine",
  birth_ritual_stacker: "Birth Ritual stacker",
  corrosion_applier: "Corrosion applier",
  strike_enabler: "Strike enabler",
  relic_gen: "Relic generator",
  poison_stacker: "Poison stacker",
};

function humanRole(r: string): string {
  return ROLE_LABEL[r] ?? r.replace(/_/g, " ");
}

/* One wheel or covenant on a team card: its art in a tall frame, then its name
   and a caption. A wheel's art is shown whole, at the shape it is drawn in. */
function GearTile({
  art,
  name,
  caption,
  pips,
  bare,
  note,
  label,
  onClick,
}: {
  art?: string;
  name: string;
  caption: string;
  /** Stars and + level, laid over the foot of the art. */
  pips?: React.ReactNode;
  /** No frame and no ground behind the art. For covenant icons. */
  bare?: boolean;
  note?: React.ReactNode;
  label: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span
        className={`relative flex aspect-[430/872] items-center justify-center overflow-hidden rounded-md border ${
          bare && art
            ? "border-transparent"
            : "border-[var(--border)] bg-[var(--bg-2)] group-hover/tile:border-[var(--text-dim)]"
        }`}
      >
        {art ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={art}
            alt=""
            loading="lazy"
            className={bare ? "block h-auto w-full scale-[1.3]" : "block h-full w-full object-cover"}
          />
        ) : (
          onClick && (
            <span aria-hidden className="text-[24px] leading-none text-[var(--text-muted)]">
              +
            </span>
          )
        )}
        {pips}
      </span>
      <span lang="en" className="mt-[5px] block break-words font-semibold [hyphens:auto]">
        {name}
      </span>
      <span className="block text-[var(--text-muted)]">{caption}</span>
      {note}
    </>
  );
  const cls =
    "group/tile flex min-w-0 flex-col self-start text-center text-[13px] leading-tight text-[var(--text)] sm:text-[13px] xl:text-[12px] 2xl:text-[13px]";
  return onClick ? (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cls}>
      {body}
    </button>
  ) : (
    <div title={label} className={cls}>
      {body}
    </div>
  );
}

/** A wheel's stars and + level, the way the game marks them. */
function GearPips({ stars, stack }: { stars: number; stack: number }) {
  const on = Math.max(0, Math.min(3, stars));
  return (
    <span
      aria-hidden
      className="absolute inset-x-0 bottom-0 whitespace-nowrap bg-[rgba(10,12,15,0.78)] pb-1 pt-[3px] text-center text-[12.5px] font-bold leading-none text-[var(--text)]"
    >
      <span className="text-[var(--gold-bright)]">{"◆".repeat(on)}</span>
      <span className="text-[#5b6672]">{"◆".repeat(3 - on)}</span>
      {stack > 0 && <span> +{stack}</span>}
    </span>
  );
}

const PinGlyph = (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
    <path d="M4 1h4l-.6 3.6L9.5 7h-7l2.1-2.4zM6 7v4" />
  </svg>
);
const RemoveGlyph = (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
    <path d="M2 2l8 8M10 2l-8 8" />
  </svg>
);

/* A single deploy slot: an empty placeholder, or a member's card.

   The card says who they are and what they do on this team, where they stand,
   what their covenant should roll and the one thing to do next, with their two
   wheels and covenant side by side in one row. On a wide screen the portrait
   stands beside the text. On a phone the name leads and the portrait joins the
   gear row, so a whole member fits in one short card. */
function Slot({
  awk,
  plan,
  onClick,
  onClear,
  editable,
  onEditWheel,
  onEditCovenant,
  wheelMeta,
  covenantMeta,
  pinned,
  onTogglePin,
  pureChaos,
  onOpen,
}: {
  awk: AwkLite | null;
  plan?: SlotPlan;
  onClick: () => void;
  onClear: () => void;
  editable?: boolean;
  onEditWheel?: (wheelIndex: number) => void;
  onEditCovenant?: () => void;
  wheelMeta?: Record<string, { name: string; rarity?: string }>;
  covenantMeta?: Record<string, { name: string }>;
  /** Generate keeps this slot instead of refilling it. */
  pinned?: boolean;
  onTogglePin?: () => void;
  /** Every member of this team is Chaos, which changes what some covenants want. */
  pureChaos?: boolean;
  /** Show the details of the member, a wheel or the covenant. */
  onOpen: (what: BoardDetailWhat) => void;
}) {
  const roster = useRosterStore((s) => s.roster);

  if (!awk) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-[88px] flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--border-bright)] p-4 text-[14px] text-[var(--text)] transition-colors hover:border-[var(--text-dim)] hover:bg-[var(--panel)] sm:min-h-[220px]"
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
        <b>Add an Awakener</b>
      </button>
    );
  }

  const e = roster.awakeners[awk.id];
  const owned = !!e?.owned;
  const slot = (e?.enlightenSlot as EnlightenSlot) ?? "E0";
  const sk = e?.skillLevels;
  const tal = e?.talentLevels;
  const skills = sk
    ? [sk.Strike, sk.Defense, sk.Skill1, sk.Skill2, sk.Rouse, sk.Exalt].join("/")
    : "";
  const standing = owned
    ? `${enlightenText(slot, e?.enlightenCopies ?? 0)} · Lv ${e?.characterLevel ?? 1}`
    : "Not owned";
  // Everything the card leaves out, for a pointer resting on the levels.
  const levels = owned
    ? [
        `Level ${e?.characterLevel ?? 1} of 90`,
        sk
          ? `Cards ${[sk.Strike, sk.Defense, sk.Skill1, sk.Skill2, sk.Rouse].join("/")} · Exalt ${sk.Exalt}`
          : "",
        tal
          ? `Talents ${tal.madnessOmen}/${tal.soulforgeAptitude}/${tal.gnosticPotential}`
          : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : undefined;
  const roleKey = plan?.roleKey ?? awk.roles?.[0];
  const role = plan?.role ?? (roleKey ? humanRole(roleKey) : undefined);
  const wants = covenantWants(awk.id, roleKey, slot, !!pureChaos).join(", ");
  const next = nextStep({
    owned,
    slot,
    floor: awk.viabilityFloor,
    breakpoints: awk.enlightenBreakpoints,
    keySkillSlots: awk.keySkillSlots,
    skillLevels: sk,
    madnessOmenKey: !!awk.keyTalents?.includes("madness_omen"),
    madnessOmen: tal?.madnessOmen,
  });

  const portrait = `/assets/portraits/${awk.id}.webp`;
  const openMember = () => onOpen({ kind: "awakener" });
  const openLabel = `${awk.name}${role ? `, ${role}` : ""}. Open details`;
  const realmSquare = (
    <span
      title={REALM_NAME[awk.realm] ?? awk.realm}
      className="mr-1.5 inline-block h-[10px] w-[10px] flex-none rounded-[2px]"
      style={{ background: REALM_COLOR[awk.realm] }}
    />
  );

  const tiles = [0, 1].map((wi) => {
    const id = plan?.wheelIds?.[wi];
    const name = id ? wheelMeta?.[id]?.name ?? "Wheel" : editable ? "No wheel" : "None";
    // "MYTHIC" in the data, "Mythic" on the card. SSR, SR, R and N stay as they are.
    const rawRarity = id ? wheelMeta?.[id]?.rarity ?? "" : "";
    const rarity = rawRarity.length > 3 ? rawRarity[0] + rawRarity.slice(1).toLowerCase() : rawRarity;
    const stars = id ? roster.wheels[id]?.starLevel ?? 0 : 0;
    const stack = id ? roster.wheels[id]?.stackLevel ?? 0 : 0;
    return (
      <GearTile
        key={wi}
        art={id ? `/assets/wheels/${id}.webp` : undefined}
        name={name}
        caption={id ? rarity : editable ? "Choose" : ""}
        pips={id ? <GearPips stars={stars} stack={stack} /> : undefined}
        label={
          id
            ? `Wheel ${wi + 1} on ${awk.name}: ${[
                name,
                rarity,
                `${stars} of 3 stars`,
                stack > 0 ? `+${stack}` : "",
              ]
                .filter(Boolean)
                .join(", ")}. Open details`
            : `Choose wheel ${wi + 1} for ${awk.name}`
        }
        // A click shows what the wheel is. Changing it is a button in there.
        // An empty slot has nothing to show, so it goes straight to the picker.
        onClick={
          id
            ? () => onOpen({ kind: "wheel", wheelIndex: wi })
            : editable
              ? () => onEditWheel?.(wi)
              : undefined
        }
      />
    );
  });
  const covenantId = plan?.covenantId;
  const covenantName = covenantId ? covenantMeta?.[covenantId]?.name ?? "Covenant" : undefined;
  tiles.push(
    <GearTile
      key="covenant"
      bare
      art={covenantId ? `/assets/covenants/${covenantId}.webp` : undefined}
      name={covenantName ?? (editable ? "No covenant" : "None")}
      caption={covenantId ? "Covenant" : editable ? "Choose" : ""}
      note={
        plan?.covenantNote ? (
          <span className="mt-0.5 block text-[var(--text-muted)]" title={plan.covenantNote}>
            2nd pick
          </span>
        ) : undefined
      }
      label={
        covenantId
          ? `Covenant on ${awk.name}: ${covenantName}. Open details`
          : `Choose a covenant for ${awk.name}`
      }
      onClick={
        covenantId ? () => onOpen({ kind: "covenant" }) : editable ? onEditCovenant : undefined
      }
    />
  );

  const chip =
    "absolute top-2 flex h-[26px] min-w-[26px] items-center justify-center gap-[5px] rounded px-[7px] text-[12px] font-semibold";
  const chipOff = "bg-[var(--bg-2)] text-[var(--text)] hover:bg-[#2c3641]";
  const chipOn = "bg-[var(--text)] text-[var(--bg-2)]";

  return (
    <>
      {/* Wide screens */}
      <article className="hidden min-w-0 flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--panel)] sm:flex">
        <div className="grid flex-1 grid-cols-[46%_minmax(0,1fr)]">
          <div className="relative bg-[var(--bg-2)]">
            <div className="aspect-[3/5]" />
            <button
              type="button"
              onClick={openMember}
              aria-label={openLabel}
              className="absolute inset-0 block overflow-hidden"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={portrait}
                alt=""
                loading="lazy"
                className="block h-full w-full object-cover object-top"
              />
            </button>
            {onTogglePin && (
              <button
                type="button"
                onClick={onTogglePin}
                aria-pressed={!!pinned}
                aria-label={`${pinned ? "Unpin" : "Pin"} ${awk.name}`}
                title={pinned ? "Pinned. Click to unpin." : "Pin this character"}
                className={`${chip} left-2 ${pinned ? chipOn : chipOff}`}
              >
                {PinGlyph}
                <span className="xl:hidden 2xl:inline">{pinned ? "Pinned" : "Pin"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClear}
              aria-label={`Remove ${awk.name}`}
              title="Remove from lineup"
              className={`${chip} right-2 ${chipOff}`}
            >
              {RemoveGlyph}
            </button>
          </div>
          <div className="flex min-w-0 flex-col px-3 pb-2 pt-2.5">
            <h4 className="font-title flex items-baseline text-[19px] leading-[1.2] text-[var(--text)] xl:text-[16px] 2xl:text-[19px]">
              <button
                type="button"
                onClick={openMember}
                aria-label={openLabel}
                className="flex min-w-0 items-baseline text-left hover:underline"
              >
                {realmSquare}
                <span className="min-w-0 break-words">{awk.name}</span>
              </button>
            </h4>
            {role && <div className="mt-2 text-[15px] font-semibold leading-tight">{role}</div>}
            <div className="mt-1.5 text-[13px] text-[var(--text-muted)]" title={levels}>
              {standing}
            </div>
            {owned && skills && (
              <div className="text-[13px] text-[var(--text-muted)]" title={levels}>
                Skills {skills}
              </div>
            )}
            <span className="min-h-[8px] flex-1" />
            {wants && (
              <p className="text-[13px] leading-[1.3]">
                <span className="block text-[var(--text-muted)]">Covenant wants</span>
                <span className="font-semibold">{wants}</span>
              </p>
            )}
            {next && (
              <p className="mt-1.5 text-[13px] font-semibold text-[var(--warn)]">{next}</p>
            )}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2.5 p-3 xl:gap-1.5 2xl:gap-2.5">{tiles}</div>
      </article>

      {/* Phones */}
      <article className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--panel)] sm:hidden">
        <div className="flex items-stretch">
          <button
            type="button"
            onClick={openMember}
            aria-label={openLabel}
            className="flex min-w-0 flex-1 flex-col justify-center py-2 pl-3 pr-1.5 text-left"
          >
            <span className="flex items-center">
              {realmSquare}
              <b className="font-title text-[18px] leading-[1.2] [overflow-wrap:anywhere]">
                {awk.name}
              </b>
            </span>
            <span className="mt-0.5 text-[14px]">
              {role && <b className="font-semibold">{role}</b>}
              <span className="text-[var(--text-muted)]">
                {role ? " · " : ""}
                {standing}
              </span>
            </span>
          </button>
          {onTogglePin && (
            <button
              type="button"
              onClick={onTogglePin}
              aria-pressed={!!pinned}
              aria-label={`${pinned ? "Unpin" : "Pin"} ${awk.name}`}
              className={`flex min-h-[44px] w-12 flex-none flex-col items-center justify-center gap-[3px] ${
                pinned ? chipOn : "text-[var(--text)]"
              }`}
            >
              {PinGlyph}
              <span className="text-[11px] font-semibold leading-none">
                {pinned ? "Pinned" : "Pin"}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onClear}
            aria-label={`Remove ${awk.name}`}
            className="flex min-h-[44px] w-11 flex-none items-center justify-center text-[var(--text)]"
          >
            {RemoveGlyph}
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2 px-2.5">
          <button
            type="button"
            onClick={openMember}
            aria-label={openLabel}
            className="flex min-w-0 flex-col self-start text-center"
          >
            <span className="relative block aspect-[430/872] overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg-2)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={portrait}
                alt=""
                loading="lazy"
                className="block h-full w-full object-cover object-top"
              />
            </span>
            {owned && skills && (
              <span className="mt-1 block text-[12.5px] leading-tight text-[var(--text-muted)]">
                Skills {skills}
              </span>
            )}
          </button>
          {tiles}
        </div>
        {wants && (
          <p className="mx-3 mt-2 text-[14px] leading-[1.3]">
            <span className="text-[var(--text-muted)]">Covenant wants</span>{" "}
            <b className="font-semibold">{wants}</b>
          </p>
        )}
        {next && (
          <p className="mx-3 mt-1 text-[14px] font-semibold text-[var(--warn)]">{next}</p>
        )}
        <div className="h-[11px]" />
      </article>
    </>
  );
}

type PickerState =
  | { kind: "character"; slotIndex: number; side: "left" | "right" }
  | { kind: "wheels"; slotIndex: number; wheelIndex: number }
  | { kind: "covenants"; slotIndex: number }
  | { kind: "posse" };

export default function FormationBoard({
  title,
  awakeners,
  slots,
  plans,
  posseId,
  onChangeSlots,
  gear,
  onChangeSlotGear,
  onChangePosse,
  onClearAll,
  onImport,
  wheelMeta,
  covenantMeta,
  posseMeta,
  pinnedSlots,
  onTogglePin,
  onScore,
  takenElsewhere,
  howOpen,
}: {
  title?: string;
  awakeners: AwkLite[];
  slots: (string | null)[]; // length 4
  plans?: Record<string, SlotPlan>;
  posseId?: string;
  onChangeSlots: (next: (string | null)[]) => void;
  gear?: GearOptions;
  onChangeSlotGear?: (slotIndex: number, patch: { wheelIds?: string[]; covenantId?: string; covenantNote?: string }) => void;
  onChangePosse?: (id: string | undefined) => void;
  onClearAll?: () => void;
  onImport?: (lineup: {
    slots: (string | null)[];
    plans: Record<string, SlotPlan>;
    posseId?: string;
  }) => void;
  wheelMeta?: Record<string, { name: string; rarity?: string }>;
  covenantMeta?: Record<string, { name: string }>;
  posseMeta?: Record<string, PosseInfo>;
  /** Which slots Generate must keep. Undefined hides the pin affordance. */
  pinnedSlots?: boolean[];
  onTogglePin?: (slotIndex: number) => void;
  /** Told the board's score each time it is worked out, and undefined when the board is emptied. */
  onScore?: (score: number | undefined) => void;
  /** Members of the other boards, where teams may not share one (D-Tide). */
  takenElsewhere?: ReadonlySet<string>;
  /** Start with "How this team works" open. Closed where several boards share a page. */
  howOpen?: boolean;
}) {
  const roster = useRosterStore((s) => s.roster);

  // Ad-hoc scoring of the current board. Debounced because the board changes on
  // every slot edit and each call re-runs the real scorer server-side; 250ms is
  // below the threshold where it reads as lag but well above a drag-and-drop
  // burst. Stale responses are discarded rather than allowed to overwrite a
  // newer one, since the requests can return out of order.
  const filledIds = useMemo(() => slots.filter((x): x is string => !!x), [slots]);
  const [scored, setScored] = useState<{
    score: number;
    scoreBreakdown?: ScoreComponent[];
    scoreReasons?: ScoreReason[];
    coverageGaps?: string[];
    memberCount: number;
  } | null>(null);
  const [scoring, setScoring] = useState(false);
  // Kept in a ref so a new callback on every render does not rerun the scoring.
  const onScoreRef = useRef(onScore);
  onScoreRef.current = onScore;

  useEffect(() => {
    if (filledIds.length === 0) {
      setScored(null);
      onScoreRef.current?.(undefined);
      return;
    }
    let cancelled = false;
    setScoring(true);
    const t = setTimeout(() => {
      fetch("/api/score-team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ awakenerIds: filledIds, roster }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!cancelled && data && typeof data.score === "number") {
            setScored(data);
            onScoreRef.current?.(data.score);
          }
        })
        .catch(() => {
          // A failed score is not worth surfacing — the board still works.
        })
        .finally(() => {
          if (!cancelled) setScoring(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [filledIds, roster]);
  const editable = !!gear && !!onChangeSlotGear;
  const [picker, setPicker] = useState<PickerState | null>(null);
  // What the details view is showing: something on one of the four cards.
  const [opened, setOpened] = useState<{ slotIndex: number; what: BoardDetailWhat } | null>(null);
  // The full page of one thing, opened from the details view.
  const [full, setFull] = useState<DetailTarget | null>(null);
  const [exportState, setExportState] = useState<
    { loading: boolean; code?: string; error?: string } | null
  >(null);
  const [copied, setCopied] = useState(false);
  const [importBox, setImportBox] = useState<{
    text: string;
    loading: boolean;
    error?: string;
    loadedWarnings?: number;
  } | null>(null);

  async function exportToMorimens() {
    setExportState({ loading: true });
    setCopied(false);
    try {
      const payload = {
        slots: slots.map((awakenerId) => {
          const plan = awakenerId && plans ? plans[awakenerId] : undefined;
          return {
            awakenerId: awakenerId ?? null,
            wheelIds: [plan?.wheelIds?.[0] ?? null, plan?.wheelIds?.[1] ?? null],
            covenantId: plan?.covenantId ?? null,
          };
        }),
        posseId: posseId ?? null,
      };
      const res = await fetch("/api/export-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setExportState({ loading: false, error: data.error ?? "Could not build the code." });
      } else {
        setExportState({ loading: false, code: data.code });
      }
    } catch {
      setExportState({ loading: false, error: "Network error. Try again." });
    }
  }

  async function importFromCode() {
    if (!importBox) return;
    setImportBox({ ...importBox, loading: true, error: undefined });
    try {
      const res = await fetch("/api/import-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: importBox.text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportBox((b) =>
          b ? { ...b, loading: false, error: data.error ?? "Could not read that code." } : b
        );
        return;
      }
      const decodedSlots = (data.slots ?? []) as {
        awakenerId?: string;
        wheelIds: [string | null, string | null];
        covenantId?: string;
      }[];
      const newSlots: (string | null)[] = [0, 1, 2, 3].map(
        (i) => decodedSlots[i]?.awakenerId ?? null
      );
      const newPlans: Record<string, SlotPlan> = {};
      for (const s of decodedSlots) {
        if (s.awakenerId) {
          newPlans[s.awakenerId] = {
            wheelIds: [s.wheelIds?.[0], s.wheelIds?.[1]].filter((x): x is string => !!x),
            covenantId: s.covenantId,
          };
        }
      }
      onImport?.({ slots: newSlots, plans: newPlans, posseId: data.posseId ?? undefined });
      const warnings = Array.isArray(data.warnings) ? data.warnings.length : 0;
      if (warnings > 0) {
        setImportBox((b) => (b ? { ...b, loading: false, loadedWarnings: warnings } : b));
      } else {
        setImportBox(null);
      }
    } catch {
      setImportBox((b) =>
        b ? { ...b, loading: false, error: "Network error. Try again." } : b
      );
    }
  }

  const byId = useMemo(() => {
    const m: Record<string, AwkLite> = {};
    for (const a of awakeners) m[a.id] = a;
    return m;
  }, [awakeners]);

  // Only owned awakeners are deployable.
  const ownedAwakeners = useMemo(
    () => awakeners.filter((a) => roster.awakeners[a.id]?.owned),
    [awakeners, roster]
  );

  const realms = slots
    .filter(Boolean)
    .map((id) => byId[id as string]?.realm)
    .filter(Boolean) as Realm[];
  const distinctRealms = Array.from(new Set(realms));
  // Same cap the generator uses (isValidRealmComposition): two realms, Chaos included.
  const realmWarning = distinctRealms.length > 2;
  // A team of only Chaos members changes what some covenants want.
  const pureChaos = realms.length > 1 && realms.every((r) => r === "CHAOS");

  const posse = posseId ? posseMeta?.[posseId] : undefined;

  // The one gap shown beside the score. The engine's note about a rewritten
  // realm is passed over: "Realm effects on this team" says that in full.
  const boardGap = scored?.coverageGaps?.find((g) => !/ present — /.test(g));

  // What the realms on this board switch on or off, for whoever is on it now.
  const realmLines = realmNotes(
    slots
      .map((id) => (id ? byId[id] : undefined))
      .filter((a): a is AwkLite => !!a)
      .map((a) => ({ realm: a.realm, realmRewrite: a.realmRewrite }))
  );

  // The menu floats on the side away from the slot it fills. Four cards sit in
  // a row on a wide screen and two below that; a phone gets a sheet instead.
  const fourInARow = () => window.matchMedia("(min-width: 1280px)").matches;
  const sideFor = (i: number): "left" | "right" =>
    (fourInARow() ? i >= 2 : i % 2 === 1) ? "left" : "right";
  const openMenu = (i: number) =>
    setPicker({ kind: "character", slotIndex: i, side: sideFor(i) });
  const menuPeople = useMemo(
    () =>
      ownedAwakeners.map((a) => ({
        id: a.id,
        name: a.name,
        realm: a.realm,
        role: a.roles?.[0] ? humanRole(a.roles[0]) : undefined,
      })),
    [ownedAwakeners]
  );

  // Build the drawer's item list + commit handler for the active picker.
  function drawerProps(): React.ComponentProps<typeof ItemDrawer> | null {
    if (!picker) return null;
    // Members are picked from the floating menu, not this panel.
    if (picker.kind === "character") return null;
    if (picker.kind === "wheels" && gear) {
      const sid = slots[picker.slotIndex];
      const cur = sid && plans ? plans[sid]?.wheelIds ?? [] : [];
      return {
        kind: "wheels",
        title: `Wheel ${picker.wheelIndex + 1}`,
        allowNone: true,
        items: gear.wheels.map((w) => ({
          id: w.id,
          name: w.name,
          realm: w.realm,
          rarity: w.rarity,
          tooltip: wheelTooltip(w.id, roster.wheels[w.id]?.stackLevel ?? 0, roster.keeperLevel),
        })),
        currentId: cur[picker.wheelIndex],
        onSelect: (id) => {
          const next: (string | undefined)[] = [cur[0], cur[1]];
          next[picker.wheelIndex] = id ?? undefined;
          onChangeSlotGear?.(picker.slotIndex, {
            wheelIds: next.filter((x): x is string => !!x),
          });
          setPicker(null);
        },
        onClose: () => setPicker(null),
      };
    }
    if (picker.kind === "covenants" && gear) {
      const sid = slots[picker.slotIndex];
      return {
        kind: "covenants",
        title: "Covenant",
        allowNone: true,
        items: gear.covenants.map((c) => ({
          id: c.id,
          name: c.name,
          tooltip: covenantTooltip(c.id),
        })),
        currentId: sid && plans ? plans[sid]?.covenantId : undefined,
        onSelect: (id) => {
          // A hand-picked covenant is no longer the engine's fallback.
          onChangeSlotGear?.(picker.slotIndex, { covenantId: id ?? undefined, covenantNote: undefined });
          setPicker(null);
        },
        onClose: () => setPicker(null),
      };
    }
    if (picker.kind === "posse" && gear) {
      return {
        kind: "posses",
        title: "Posse",
        allowNone: true,
        items: gear.posses.map((p) => ({
          id: p.id,
          name: p.name,
          realm: p.realm,
          tooltip: posseEffectText(p.id, roster.keeperLevel),
        })),
        currentId: posseId,
        onSelect: (id) => {
          onChangePosse?.(id ?? undefined);
          setPicker(null);
        },
        onClose: () => setPicker(null),
      };
    }
    return null;
  }
  const dp = drawerProps();

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)]/60 p-3 sm:p-4">
      {/* Wraps on a phone: with a full board the buttons do not fit beside the
          title, and used to push the page wider than the screen. */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h3 className="font-title text-sm uppercase tracking-wider text-[var(--gold-bright)]">
          {title ?? "Formation"}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {distinctRealms.length > 0 && (
            <div className="flex items-center gap-1.5">
              {distinctRealms.map((r) => (
                <span
                  key={r}
                  className="flex items-center gap-1 rounded-full border border-[var(--border)] px-2 py-0.5 text-[12px]"
                  style={{ color: REALM_COLOR[r] }}
                >
                  <RealmSigil realm={r} size={11} />
                </span>
              ))}
            </div>
          )}
          {onImport && (
            <button
              onClick={() => setImportBox({ text: "", loading: false })}
              className="rounded-md border border-[var(--border)] px-2.5 py-1 text-[12px] uppercase tracking-wider text-[var(--text-dim)] transition hover:border-[var(--realm-aequor)] hover:text-[var(--realm-aequor)]"
            >
              Import code
            </button>
          )}
          {onImport && (
            <Hint label="What is an import code?">
              Paste a <span className="font-mono">@@…@@</span> lineup code from the
              game&apos;s Lineup screen or from someone else. It loads the characters,
              wheels, covenants and posse.
            </Hint>
          )}
          {slots.some(Boolean) && (
            <button
              onClick={exportToMorimens}
              className="rounded-md border border-[var(--border)] px-2.5 py-1 text-[12px] uppercase tracking-wider text-[var(--text-dim)] transition hover:border-[var(--gold)] hover:text-[var(--gold-bright)]"
            >
              Export to Morimens
            </button>
          )}
          {slots.some(Boolean) && (
            <Hint label="What does exporting do?">
              Copies this team as a <span className="font-mono">@@…@@</span> code. Paste it
              into the game&apos;s Lineup screen, or send it to someone.
            </Hint>
          )}
          {onClearAll && slots.some(Boolean) && (
            <button
              onClick={onClearAll}
              className="rounded-md border border-[var(--border)] px-2.5 py-1 text-[12px] uppercase tracking-wider text-[var(--text-dim)] transition hover:border-[var(--realm-caro)] hover:text-[var(--realm-caro)]"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Live score for whatever is on the board right now. The manual board is
          already the "plug in your own team" surface — it just never told you
          what the engine made of it. Same endpoint, same scorer the generator
          ranks by, so the number here and on a generated card mean the same
          thing. */}
      {filledIds.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="font-title text-[11px] uppercase tracking-wider text-[var(--text-dim)]">
            This lineup
          </span>
          {scoring && !scored && (
            <span className="text-[11px] text-[var(--text-dim)]">scoring…</span>
          )}
          {scored && (
            <TeamScore
              score={scored.score}
              breakdown={scored.scoreBreakdown}
              reasons={scored.scoreReasons}
              memberCount={scored.memberCount}
            />
          )}
          {boardGap ? (
            <span className="text-[11px] text-[var(--text-dim)]">{boardGap}</span>
          ) : null}
        </div>
      )}

      {onTogglePin && (
        <p className="mb-2 flex items-center gap-1.5 text-[11px] text-[var(--text-dim)]">
          Characters you deploy yourself are pinned. Generate keeps them.
          <Hint label="How does pinning work?">
            Generate keeps pinned characters and fills the other slots around them. Pin a
            DPS you want to play, or keep part of a result while generating again. Click
            the pin badge on a slot to pin or unpin.
          </Hint>
        </p>
      )}

      {/* One card per row on a phone, two on a mid screen, all four in a row
          once each has room for its portrait beside its text. */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => {
          const id = slots[i] ?? null;
          const awk = id ? byId[id] ?? null : null;
          return (
            <Slot
              key={i}
              awk={awk}
              plan={id && plans ? plans[id] : undefined}
              onClick={() => openMenu(i)}
              onClear={() => {
                const next = [...slots];
                next[i] = null;
                onChangeSlots(next);
              }}
              editable={!!awk && editable}
              onEditWheel={(wheelIndex) => setPicker({ kind: "wheels", slotIndex: i, wheelIndex })}
              onEditCovenant={() => setPicker({ kind: "covenants", slotIndex: i })}
              wheelMeta={wheelMeta}
              covenantMeta={covenantMeta}
              pinned={pinnedSlots?.[i]}
              onTogglePin={onTogglePin ? () => onTogglePin(i) : undefined}
              pureChaos={pureChaos}
              onOpen={(what) => setOpened({ slotIndex: i, what })}
            />
          );
        })}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-2">
        <PosseBar
          posseId={posseId}
          info={posse}
          unlocked={posseId ? !!roster.posses[posseId]?.unlocked : undefined}
          editable={editable}
          onOpen={() => setOpened({ slotIndex: -1, what: { kind: "posse" } })}
          onEdit={() => setPicker({ kind: "posse" })}
        />
        {realmWarning && (
          <span className="text-[14px] font-semibold text-[var(--warn)]">
            Too many realms. A team can&rsquo;t have more than 2 different realms.
          </span>
        )}
      </div>

      {realmLines.length > 0 && (
        <div className="mt-2.5">
          <h3 className="text-[13px] font-semibold leading-[1.4] text-[var(--text)]">
            Realm effects on this team
          </h3>
          {realmLines.map((text) => (
            <p key={text} className="mt-0.5 text-[13px] leading-[1.45] text-[var(--text-muted)]">
              {text}
            </p>
          ))}
        </div>
      )}

      <HowTeamWorks
        defaultOpen={howOpen}
        members={slots
          .map((id) => (id ? byId[id] : undefined))
          .filter((a): a is AwkLite => !!a)
          .map((a) => ({
            id: a.id,
            name: a.name,
            role: plans?.[a.id]?.role ?? (a.roles?.[0] ? humanRole(a.roles[0]) : undefined),
          }))}
      />

      {dp && <ItemDrawer {...dp} />}

      {picker?.kind === "character" &&
        (() => {
          const i = picker.slotIndex;
          const current = slots[i] ? byId[slots[i] as string] : undefined;
          return (
            <AwakenerMenu
              title={current ? `Replace ${current.name}` : `Add to slot ${i + 1}`}
              owned={menuPeople}
              slots={slots}
              slotIndex={i}
              elsewhere={takenElsewhere}
              side={picker.side}
              onClose={() => setPicker(null)}
              onPick={(id) => {
                const next = [...slots];
                next[i] = id;
                onChangeSlots(next);
                // Filling an empty slot moves on to the next empty one, so a team
                // can be built in one go. Replacing someone, or filling the last
                // slot, closes the menu.
                const n = nextSlotAfterPick(slots, i);
                setPicker(
                  n === undefined
                    ? null
                    : {
                        kind: "character",
                        slotIndex: n,
                        // Only move across when the row of four would hide the slot.
                        side: fourInARow() ? sideFor(n) : picker.side,
                      }
                );
              }}
            />
          );
        })()}

      {(() => {
        if (!opened) return null;
        if (opened.what.kind === "posse") {
          if (!posseId) return null;
          return (
            <BoardDetail
              what={opened.what}
              slotIndex={-1}
              posse={{
                id: posseId,
                name: posse?.name ?? "Posse",
                realm: posse?.realm,
                bonusFor: posse?.bonusFor,
              }}
              editable={editable}
              onClose={() => setOpened(null)}
              onChange={() => {
                setOpened(null);
                setPicker({ kind: "posse" });
              }}
              onFullDetails={() => {
                setOpened(null);
                setFull({
                  kind: "posse",
                  id: posseId,
                  name: posse?.name ?? "Posse",
                  realm: posse?.realm ?? "NEUTRAL",
                  hasCharacterBonus: !!posse?.bonusFor,
                });
              }}
            />
          );
        }
        const i = opened.slotIndex;
        const id = slots[i];
        const awk = id ? byId[id] : undefined;
        if (!id || !awk) return null;
        const plan = plans?.[id];
        const what = opened.what;
        const roleKey = plan?.roleKey ?? awk.roles?.[0];
        const wheelId = what.kind === "wheel" ? plan?.wheelIds?.[what.wheelIndex] : undefined;
        return (
          <BoardDetail
            what={what}
            slotIndex={i}
            member={awk}
            plan={plan}
            roleLabel={plan?.role ?? (roleKey ? humanRole(roleKey) : undefined)}
            pinned={pinnedSlots?.[i]}
            pureChaos={pureChaos}
            wheelMeta={wheelMeta}
            covenantMeta={covenantMeta}
            editable={editable}
            onClose={() => setOpened(null)}
            onChange={() => {
              setOpened(null);
              if (what.kind === "wheel") {
                setPicker({ kind: "wheels", slotIndex: i, wheelIndex: what.wheelIndex });
              } else if (what.kind === "covenant") {
                setPicker({ kind: "covenants", slotIndex: i });
              } else {
                openMenu(i);
              }
            }}
            onFullDetails={() => {
              setOpened(null);
              if (what.kind === "wheel" && wheelId) {
                setFull({
                  kind: "wheel",
                  id: wheelId,
                  name: wheelMeta?.[wheelId]?.name ?? "Wheel",
                  realm: wheelFacts(wheelId)?.realm ?? "NEUTRAL",
                  rarity: wheelMeta?.[wheelId]?.rarity ?? "",
                });
              } else if (what.kind === "covenant" && plan?.covenantId) {
                setFull({
                  kind: "covenant",
                  id: plan.covenantId,
                  name: covenantMeta?.[plan.covenantId]?.name ?? "Covenant",
                });
              } else if (what.kind === "awakener") {
                setFull({
                  kind: "awakener",
                  id: awk.id,
                  name: awk.name,
                  realm: awk.realm,
                  rarity: awk.rarity,
                  isDivineRealm: awk.isDivineRealm,
                  isLemurian: awk.isLemurian,
                });
              }
            }}
          />
        );
      })()}

      {full && <DetailModal target={full} onClose={() => setFull(null)} />}

      {exportState && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setExportState(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[var(--gold)]/40 bg-[var(--panel-2)] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 font-title text-sm uppercase tracking-wider text-[var(--gold-bright)]">
              Export to Morimens
            </div>
            {exportState.loading ? (
              <p className="text-sm text-[var(--text-muted)]">Building code…</p>
            ) : exportState.error ? (
              <p className="text-sm text-[var(--realm-caro)]">{exportState.error}</p>
            ) : (
              <>
                <p className="mb-2 text-[12.5px] leading-snug text-[var(--text-muted)]">
                  Paste this into the game&apos;s lineup import. It includes characters,
                  wheels, covenants and posse, but not levels.
                </p>
                <textarea
                  readOnly
                  value={exportState.code}
                  onFocus={(e) => e.currentTarget.select()}
                  className="h-20 w-full resize-none rounded-md border border-[var(--border)] bg-[var(--bg-2)] p-2 font-mono text-[12px] text-[var(--text)]"
                />
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    onClick={() => {
                      if (exportState.code) {
                        navigator.clipboard?.writeText(exportState.code);
                        setCopied(true);
                      }
                    }}
                    className="rounded-md border border-[var(--gold)]/50 px-3 py-1 text-[12px] uppercase tracking-wider text-[var(--gold-bright)] transition hover:bg-[var(--gold)]/10"
                  >
                    {copied ? "Copied!" : "Copy"}
                  </button>
                  <button
                    onClick={() => setExportState(null)}
                    className="rounded-md border border-[var(--border)] px-3 py-1 text-[12px] uppercase tracking-wider text-[var(--text-dim)] transition hover:text-[var(--text)]"
                  >
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {importBox && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setImportBox(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[var(--realm-aequor)]/40 bg-[var(--panel-2)] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 font-title text-sm uppercase tracking-wider text-[var(--realm-aequor)]">
              Import a lineup
            </div>
            {importBox.loadedWarnings ? (
              <>
                <p className="text-sm text-[var(--text-muted)]">
                  Lineup loaded. {importBox.loadedWarnings} item
                  {importBox.loadedWarnings === 1 ? "" : "s"} in the code couldn&apos;t be
                  matched and were left empty.
                </p>
                <div className="mt-2 flex justify-end">
                  <button
                    onClick={() => setImportBox(null)}
                    className="rounded-md border border-[var(--border)] px-3 py-1 text-[12px] uppercase tracking-wider text-[var(--text-dim)] transition hover:text-[var(--text)]"
                  >
                    Close
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mb-2 text-[12.5px] leading-snug text-[var(--text-muted)]">
                  Paste a Morimens lineup code. The whole copied text is fine, only the
                  <span className="font-mono"> @@…@@ </span> part is read.
                </p>
                <textarea
                  value={importBox.text}
                  onChange={(e) =>
                    setImportBox((b) => (b ? { ...b, text: e.target.value, error: undefined } : b))
                  }
                  placeholder="@@…@@"
                  autoFocus
                  className="h-24 w-full resize-none rounded-md border border-[var(--border)] bg-[var(--bg-2)] p-2 font-mono text-[12px] text-[var(--text)]"
                />
                {importBox.error && (
                  <p className="mt-1 text-[12px] text-[var(--realm-caro)]">{importBox.error}</p>
                )}
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    onClick={importFromCode}
                    disabled={importBox.loading || !importBox.text.trim()}
                    className="rounded-md border border-[var(--realm-aequor)]/50 px-3 py-1 text-[12px] uppercase tracking-wider text-[var(--realm-aequor)] transition hover:bg-[var(--realm-aequor)]/10 disabled:opacity-40"
                  >
                    {importBox.loading ? "Loading…" : "Load lineup"}
                  </button>
                  <button
                    onClick={() => setImportBox(null)}
                    className="rounded-md border border-[var(--border)] px-3 py-1 text-[12px] uppercase tracking-wider text-[var(--text-dim)] transition hover:text-[var(--text)]"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* The posse under the four cards: its icon and name. A click shows what it
   does. With none chosen, a click goes straight to the list. */
function PosseBar({
  posseId,
  info,
  unlocked,
  editable,
  onOpen,
  onEdit,
}: {
  posseId?: string;
  info?: PosseInfo;
  /** The player has this posse. */
  unlocked?: boolean;
  editable?: boolean;
  onOpen: () => void;
  onEdit: () => void;
}) {
  const box =
    "flex min-h-[64px] min-w-0 items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--panel)] py-1.5 pl-2 pr-4 text-left";
  const words = (
    <span className="min-w-0">
      <span className="block text-[13px] text-[var(--text-muted)]">Posse</span>
      <span className="block text-[16px] font-semibold leading-[1.25] text-[var(--text)] [overflow-wrap:anywhere]">
        {info?.name ?? "No posse"}
      </span>
      {posseId && unlocked === false && (
        <span className="block text-[13px] text-[var(--warn)]">Not unlocked.</span>
      )}
    </span>
  );
  const icon = posseId ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/assets/posses/${posseId}.webp`}
      alt=""
      className="h-[52px] w-[52px] flex-none object-contain"
      onError={(e) => {
        (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
      }}
    />
  ) : (
    <span className="h-[52px] w-[52px] flex-none rounded border border-dashed border-[var(--border-bright)]" />
  );
  if (posseId) {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Posse: ${info?.name ?? "Posse"}. Open details`}
        className={`${box} transition-colors hover:border-[var(--text-muted)]`}
      >
        {icon}
        {words}
      </button>
    );
  }
  if (editable) {
    return (
      <button
        type="button"
        onClick={onEdit}
        aria-label="Choose a posse"
        className={`${box} transition-colors hover:border-[var(--text-muted)]`}
      >
        {icon}
        {words}
      </button>
    );
  }
  return (
    <div className={box}>
      {icon}
      {words}
    </div>
  );
}
