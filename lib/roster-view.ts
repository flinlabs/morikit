/* What the Roster's Awakeners tab lists: who is shown, in which realm group,
   and the short lines under each name. Pure, so the order and the wording are
   tested without drawing anything. */

import type { EnlightenSlot, Realm } from './types'
import { MENU_REALMS } from './awakener-menu'
import { copiesForSlot, fromTotal, toTotal } from './enlighten'

export interface RosterPerson {
  id: string
  name: string
  realm: Realm
}

export interface RosterGroup<T extends RosterPerson> {
  realm: Realm
  people: T[]
}

/**
 * The Awakeners that match the search and filters, grouped by realm in the
 * order Chaos, Aequor, Caro, Ultra, by name inside each group. A realm with
 * nobody to show is left out.
 */
export function awakenerGroups<T extends RosterPerson>(opts: {
  awakeners: T[]
  isOwned: (id: string) => boolean
  query?: string
  realm?: Realm | 'ALL'
  ownedOnly?: boolean
}): RosterGroup<T>[] {
  const q = (opts.query ?? '').trim().toLowerCase()
  const realm = opts.realm ?? 'ALL'
  const shown = opts.awakeners.filter(
    (a) =>
      (realm === 'ALL' || a.realm === realm) &&
      (!q || a.name.toLowerCase().includes(q)) &&
      (!opts.ownedOnly || opts.isOwned(a.id))
  )
  return MENU_REALMS.map((r) => ({
    realm: r as Realm,
    people: shown.filter((a) => a.realm === r).sort((x, y) => x.name.localeCompare(y.name)),
  })).filter((g) => g.people.length > 0)
}

/** One copy more or fewer, kept between E0 and AA. */
export function stepCopy(
  slot: EnlightenSlot,
  copies: number,
  by: 1 | -1
): { slot: EnlightenSlot; copies: number } {
  return fromTotal(toTotal(slot, copies) + by)
}

/** The last enlighten that adds something for them. Further copies go elsewhere. */
export function stoppingPoint(breakpoints: EnlightenSlot[] | undefined): EnlightenSlot | undefined {
  let last: EnlightenSlot | undefined
  for (const b of breakpoints ?? []) {
    if (!last || copiesForSlot(b) > copiesForSlot(last)) last = b
  }
  return last
}

export interface TileLines {
  /** Their level, or that they are not owned. */
  line: string
  /** The one thing worth knowing at a glance, or nothing. */
  mark: string
  /** warn: below the enlighten they need. done: at their stopping point. */
  tone: 'none' | 'warn' | 'done'
  /** The longer sentence behind the mark. */
  hint: string
}

/** The two short lines under an Awakener's name on a Roster tile. */
export function tileLines(opts: {
  owned: boolean
  slot: EnlightenSlot
  copies: number
  level: number
  floor?: EnlightenSlot
  breakpoints?: EnlightenSlot[]
}): TileLines {
  if (!opts.owned) return { line: 'Not owned', mark: '', tone: 'none', hint: '' }
  const line = `Lv ${opts.level}`
  const at = toTotal(opts.slot, opts.copies)
  if (opts.floor && at < copiesForSlot(opts.floor)) {
    return { line, mark: `Get to ${opts.floor}`, tone: 'warn', hint: `Works from ${opts.floor}.` }
  }
  const stop = stoppingPoint(opts.breakpoints)
  if (stop && at >= copiesForSlot(stop)) {
    return {
      line,
      mark: 'At stop',
      tone: 'done',
      hint: `Stopping point: ${stop}. Spend further copies elsewhere.`,
    }
  }
  return { line, mark: '', tone: 'none', hint: '' }
}
