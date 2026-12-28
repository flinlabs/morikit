// The short lines on a team card: where a member stands, what their covenant
// should roll, and the one thing to do next. Pure and client-safe, so the board
// can work them out for a hand-placed member as well as a generated one.

import type { EnlightenSlot } from './types'
import { ENLIGHTEN_MILESTONES, toTotal } from './enlighten'
import {
  covenantEntry,
  covenantRoles,
  slotGoals,
  statTiers,
  type CovenantRole,
} from './covenant-goals'
import { SUBSTAT_LABEL } from './substats'

const SLOTS: EnlightenSlot[] = ['E0', 'E1', 'E2', 'E3', 'OE', 'AA']
const rank = (slot: EnlightenSlot) => Math.max(0, SLOTS.indexOf(slot))

/** "E2", "OE", "AA", or "+6" for a level between the named ones. */
export function enlightenText(slot: EnlightenSlot, copies: number): string {
  const total = toTotal(slot, copies)
  const named = ENLIGHTEN_MILESTONES.find((m) => m.copies === total)
  if (named) return named.label
  return total > 4 ? `+${total - 4}` : slot
}

/** The covenant build a team role calls for, or the only one this Awakener has data for. */
export function covenantRoleFor(awakenerId: string, teamRole?: string): CovenantRole {
  const want: CovenantRole = teamRole === 'main_dps' || teamRole === 'sub_dps' ? 'dps' : 'support'
  const has = covenantRoles(awakenerId)
  return has.includes(want) || !has.length ? want : has[0]
}

/**
 * The stats this member's covenant wants first, by name. Stats that tie for
 * first are all listed. Empty when there is no data for the Awakener, so the
 * card shows nothing instead of a guess.
 */
export function covenantWants(
  awakenerId: string,
  teamRole: string | undefined,
  slot: EnlightenSlot,
  pureChaos: boolean
): string[] {
  if (!covenantEntry(awakenerId)) return []
  const tiers = statTiers(awakenerId, covenantRoleFor(awakenerId, teamRole), {
    enlighten: rank(slot),
    pureChaos,
  })
  return (tiers[0] ?? []).map((k) => SUBSTAT_LABEL[k])
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']

export interface CovenantPlan {
  /** Which of the Awakener's builds this is. */
  build: CovenantRole
  /** Stats in the order to chase them. Stats in the same group are equally good. */
  tiers: string[][]
  /** "Keyflare Regen, then Crit Rate and Crit DMG" */
  orderText: string
  /** Main attribute to look for on each of the six pieces. */
  pieces: { roman: string; text: string; filler: boolean }[]
}

/**
 * Everything the details view says about the stats a member's covenant wants:
 * the build, the order, and the main attribute for each piece. Undefined when
 * there is no data for the Awakener.
 */
export function covenantPlan(
  awakenerId: string,
  teamRole: string | undefined,
  slot: EnlightenSlot,
  pureChaos: boolean
): CovenantPlan | undefined {
  if (!covenantEntry(awakenerId)) return undefined
  const build = covenantRoleFor(awakenerId, teamRole)
  const ctx = { enlighten: rank(slot), pureChaos }
  const tiers = statTiers(awakenerId, build, ctx).map((t) => t.map((k) => SUBSTAT_LABEL[k]))
  return {
    build,
    tiers,
    orderText: tiers.map((t) => t.join(' and ')).join(', then '),
    pieces: slotGoals(awakenerId, build, ctx).map((g) => ({
      roman: ROMAN[g.slot - 1],
      text: g.filler
        ? 'Any'
        : [g.main, ...g.alternates].map((k) => SUBSTAT_LABEL[k]).join(' or '),
      filler: g.filler,
    })),
  }
}

const SKILL_NAME: Record<string, string> = {
  Strike: 'Strike',
  Defense: 'Defense',
  Skill1: 'Skill 1',
  Skill2: 'Skill 2',
  Rouse: 'Rouse',
  Exalt: 'Exalt',
}

export interface NextStepInput {
  owned: boolean
  slot: EnlightenSlot
  /** The enlighten level this Awakener needs before they do their job. */
  floor?: EnlightenSlot
  /** Enlighten levels that add something that matters for them. */
  breakpoints?: EnlightenSlot[]
  keySkillSlots?: string[]
  skillLevels?: Record<string, number>
  /** Madness Omen is one of their key talents. */
  madnessOmenKey?: boolean
  madnessOmen?: number
}

/**
 * The one thing to do next for this member, said in a few words and without
 * the reasoning. Empty when nothing is due. First match wins: pull them, reach
 * the level they need, level a key skill to 4, raise Madness Omen to 6, then
 * the next enlighten level that matters.
 */
export function nextStep(i: NextStepInput): string {
  if (!i.owned) return 'Pull this Awakener.'
  const at = rank(i.slot)
  if (i.floor && at < rank(i.floor)) return `Get to ${i.floor}.`
  const skill = (i.keySkillSlots ?? []).find((s) => (i.skillLevels?.[s] ?? 1) < 4)
  if (skill) return `Level ${SKILL_NAME[skill] ?? skill} to 4.`
  if (i.madnessOmenKey && (i.madnessOmen ?? 0) < 6) return 'Raise Madness Omen to 6.'
  const stop = SLOTS.find((s) => rank(s) > at && (i.breakpoints ?? []).includes(s))
  return stop ? `Get to ${stop}.` : ''
}
