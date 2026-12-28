/* What the Plan section shows, worked out from the advice the engine gives.
   Pure functions, so the wording can be tested without a browser. */

import type { EnlightenSlot } from './types'
import type {
  BreakpointAdvice,
  MetaLineupStatus,
  PullTarget,
  WheelTarget,
} from './pull-advice'
import { ENLIGHTEN_MILESTONES, copiesForSlot, toTotal } from './enlighten'
import { MENU_REALMS } from './awakener-menu'
import { WHEEL_RARITY_NAME, type WheelRarityKey } from './roster-view'
import { enlightenText } from './team-card'
import { gainText } from './score-scale'

/** "A", "A and B", "A, B and C". */
export function nameList(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** "1 copy", "3 copies". */
export function copyCount(n: number): string {
  return `${n} ${n === 1 ? 'copy' : 'copies'}`
}

export interface PullRow {
  id: string
  name: string
  realm: string
  /** False for an Awakener the player would have to pull. */
  owned: boolean
  /** "Enlighten from E1 to OE, 6 copies." or "Pull to E2, 3 copies." */
  action: string
  /** "+0.10", or empty when the gain is too small to show. */
  gain: string
  /** Why, in short sentences. */
  reasons: string[]
  /** "Stopping point: OE." or empty. */
  stop: string
  /** "You hold 1× Prototype Horizon." or empty. */
  route: string
}

/**
 * One row of "Pull or enlighten next".
 *
 * `held` is what the player has of this Awakener now. It is left out for one
 * they do not own.
 */
export function pullRow(
  t: PullTarget,
  held?: { slot: EnlightenSlot; copies: number }
): PullRow {
  const owned = t.kind === 'enlighten'
  const target = copiesForSlot(t.targetSlot)
  const reasons: string[] = []
  let action: string

  if (owned) {
    const slot = held?.slot ?? t.currentSlot ?? 'E0'
    const extra = held?.copies ?? 0
    const now = toTotal(slot, extra)
    action = `Enlighten from ${enlightenText(slot, extra)} to ${t.targetSlot}, ${copyCount(
      Math.max(1, target - now)
    )}.`
    const below = copiesForSlot(t.currentSlot ?? slot) < copiesForSlot(t.entryPoint)
    reasons.push(
      below
        ? `At ${enlightenText(slot, extra)}, below the ${t.entryPoint} they need.`
        : 'One breakpoint away.'
    )
  } else {
    action =
      t.targetSlot === 'E0'
        ? `Pull, ${copyCount(1)}.`
        : `Pull to ${t.targetSlot}, ${copyCount(target)}.`
  }

  const mates = (t.bestTeam?.awakenerNames ?? []).filter((n) => n !== t.name)
  if (mates.length) {
    reasons.push(`${owned ? 'Plays with' : 'Fits a team with'} ${nameList(mates)}.`)
  }

  // The engine words this one itself, since it knows which roles are uncovered.
  const covers = t.reasons.find((r) => r.startsWith('Covers '))
  if (covers) reasons.push(`${covers.replace('built character', 'built Awakener')}.`)

  if (!owned) {
    reasons.push(t.entryPoint === 'E0' ? 'Works at E0.' : `Needs ${t.entryPoint} to work well.`)
  }

  const gain = t.delta > 0 ? gainText(t.delta) : ''
  return {
    id: t.awakenerId,
    name: t.name,
    realm: t.realm,
    owned,
    action,
    gain: gain === '+0.00' ? '' : gain,
    reasons,
    stop: t.stoppingPoint ? `Stopping point: ${t.stoppingPoint}.` : '',
    route: t.route ? `${t.route}.` : '',
  }
}

/** "No built Awakener in your roster covers: Sustain, Shielder." or empty. */
export function roleGapText(gaps: { label: string }[]): string {
  return gaps.length
    ? `No built Awakener in your roster covers: ${gaps.map((g) => g.label).join(', ')}.`
    : ''
}

/* ---- Stopping points ----------------------------------------------------- */

/** One of the 16 enlighten steps on an Awakener's track. */
export interface StopCell {
  /** Copies held at this step, 1 to 16. */
  total: number
  /** "E0" to "E3", "OE" and "AA" on the named steps, empty on the ones between. */
  label: string
  /** The step the player is on. */
  current: boolean
  /** A step already passed. */
  reached: boolean
  /** The stopping point: past it, further copies change little. */
  stop: boolean
  /** The step this Awakener needs to work well, when that is past E0. */
  floor: boolean
  /** A step that changes how they play. */
  breakpoint: boolean
}

export type StopTone = 'warn' | 'done' | 'past' | 'none'

export interface StopRow {
  id: string
  name: string
  realm: string
  owned: boolean
  /** "Now E2", "Now +5" or "Not owned". */
  now: string
  track: StopCell[]
  /** One sentence on where they stand. */
  status: string
  tone: StopTone
  /** "Level first: Exalt, Skill 1." or empty. */
  levelFirst: string
}

const SKILL_NAME: Record<string, string> = { Skill1: 'Skill 1', Skill2: 'Skill 2' }

const talentName = (key: string) =>
  key
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

/**
 * One row of "Where to stop". `held` is what the player has of this Awakener
 * now, so copies past a named step are counted. It is left out for one they do
 * not own.
 */
export function stopRow(
  b: BreakpointAdvice,
  held?: { slot: EnlightenSlot; copies: number }
): StopRow {
  const owned = b.owned && !!held
  const at = owned ? toTotal(held.slot, held.copies) : 0
  const here = owned ? enlightenText(held.slot, held.copies) : ''
  const floorAt = copiesForSlot(b.viabilityFloor)
  const stopAt = b.stoppingPoint ? copiesForSlot(b.stoppingPoint) : 0
  const breaks = b.breakpoints.map(copiesForSlot)

  const track: StopCell[] = []
  for (let total = 1; total <= 16; total++) {
    track.push({
      total,
      label: ENLIGHTEN_MILESTONES.find((m) => m.copies === total)?.label ?? '',
      current: total === at,
      reached: total < at,
      stop: total === stopAt,
      floor: floorAt > 1 && total === floorAt,
      breakpoint: breaks.includes(total),
    })
  }

  let status: string
  let tone: StopTone = 'none'
  if (!owned) {
    status = `Not owned. ${floorAt > 1 ? `Works from ${b.viabilityFloor}.` : 'Works at E0.'}`
  } else if (at < floorAt) {
    status = `At ${here}, below the ${b.viabilityFloor} they need.`
    tone = 'warn'
  } else if (stopAt && at > stopAt) {
    status = `At ${here}, past the ${b.stoppingPoint} stopping point.`
    tone = 'past'
  } else if (stopAt && at === stopAt) {
    status = `Stopping point: ${b.stoppingPoint}. Spend further copies elsewhere.`
    tone = 'done'
  } else {
    const next = b.breakpoints.find((s) => copiesForSlot(s) > at)
    status = next ? `Next breakpoint: ${next}.` : 'No stopping point set.'
  }

  const first = [
    ...b.keySkillSlots.map((k) => SKILL_NAME[k] ?? k),
    ...b.keyTalents.map(talentName),
  ]
  return {
    id: b.awakenerId,
    name: b.name,
    realm: b.realm,
    owned,
    now: owned ? `Now ${here}` : 'Not owned',
    track,
    status,
    tone,
    levelFirst: first.length ? `Level first: ${first.join(', ')}.` : '',
  }
}

/**
 * The Awakeners of "Where to stop" by realm, in the order Chaos, Aequor, Caro,
 * Ultra, and by name inside each realm.
 */
export function stopGroups<T extends { name: string; realm: string; owned: boolean }>(
  rows: T[],
  ownedOnly: boolean
): { realm: string; rows: T[] }[] {
  const shown = rows
    .filter((r) => !ownedOnly || r.owned)
    .sort((a, b) => a.name.localeCompare(b.name))
  return (MENU_REALMS as readonly string[])
    .map((realm) => ({ realm, rows: shown.filter((r) => r.realm === realm) }))
    .filter((g) => g.rows.length > 0)
}

/* ---- Wheels to chase ----------------------------------------------------- */

export interface WheelRow {
  id: string
  name: string
  /** "Mythic", "SSR", "SR" and so on. */
  rarity: string
  owned: boolean
  /** "Not owned" or "Owned at 1 star". */
  status: string
  /** What to do, in one short sentence. */
  action: string
  /** Who it is best in slot for. */
  reason: string
  /** The stars it works best from, for a wheel still to get. Empty when no floor is recorded. */
  floor: string
  /** How to get it, for a wheel not owned. Empty when the catalogue does not say. */
  route: string
  /** The Awakeners in the player's teams who want it. */
  wantedBy: { id: string; name: string }[]
}

/** "1 star", "2 stars". */
export const starCount = (n: number) => `${n} ${n === 1 ? 'star' : 'stars'}`

/** One row of "Wheels to chase". */
export function wheelRow(t: WheelTarget): WheelRow {
  const floor = t.recommendedStarFloor ?? 0
  return {
    id: t.wheelId,
    name: t.name,
    rarity: WHEEL_RARITY_NAME[t.rarity as WheelRarityKey] ?? t.rarity,
    owned: t.owned,
    status: t.owned ? `Owned at ${starCount(t.starLevel)}` : 'Not owned',
    action: t.owned ? `Raise to ${starCount(floor)}.` : 'Get this wheel.',
    reason: `Best in slot for ${nameList(t.wantedBy.map((w) => w.name))}.`,
    floor: !t.owned && floor > 0 ? `Works best from ${starCount(floor)}.` : '',
    route: !t.owned && t.route ? `${t.route}.` : '',
    wantedBy: t.wantedBy,
  }
}

/* ---- Meta lineups -------------------------------------------------------- */

export interface LineupRow {
  name: string
  realm: string
  members: { id: string; name: string; owned: boolean }[]
  /** "Arachne, Castor, Daffodil and Jenkin". */
  names: string
  /** "3 of 4 owned." */
  ownedText: string
  /** "Ready to field.", or who is missing and who is below the step they need. */
  status: string
  ready: boolean
}

/**
 * One card of "Meta lineups". `held` gives what the player has of an Awakener,
 * so copies past a named step are counted in the wording.
 */
export function lineupRow(
  l: Pick<
    MetaLineupStatus,
    'name' | 'realm' | 'awakenerIds' | 'awakenerNames' | 'ownedCount' | 'missing' | 'belowFloor'
  >,
  held?: (awakenerId: string) => { slot: EnlightenSlot; copies: number } | undefined
): LineupRow {
  const gone = new Set(l.missing.map((m) => m.id))
  const members = l.awakenerIds.map((id, i) => ({
    id,
    name: l.awakenerNames[i] ?? id,
    owned: !gone.has(id),
  }))
  const parts: string[] = []
  if (l.missing.length) parts.push(`Missing ${nameList(l.missing.map((m) => m.name))}.`)
  for (const b of l.belowFloor) {
    const h = held?.(b.id)
    parts.push(`${b.name} is at ${h ? enlightenText(h.slot, h.copies) : b.current} and needs ${b.floor}.`)
  }
  return {
    name: l.name,
    realm: l.realm,
    members,
    names: nameList(members.map((m) => m.name)),
    ownedText: `${l.ownedCount} of ${members.length} owned.`,
    status: parts.length ? parts.join(' ') : 'Ready to field.',
    ready: parts.length === 0,
  }
}
