/* What the Plan section shows, worked out from the advice the engine gives.
   Pure functions, so the wording can be tested without a browser. */

import type { EnlightenSlot } from './types'
import type { PullTarget } from './pull-advice'
import { copiesForSlot, toTotal } from './enlighten'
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
