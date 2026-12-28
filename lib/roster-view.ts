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

/* ---------------------------------------------------------------------------
   Wheels tab: by rarity first, and SSR wheels by realm.
--------------------------------------------------------------------------- */

export const WHEEL_RARITIES = ['MYTHIC', 'SSR', 'SR', 'R', 'N'] as const
export type WheelRarityKey = (typeof WHEEL_RARITIES)[number]

export const WHEEL_RARITY_NAME: Record<WheelRarityKey, string> = {
  MYTHIC: 'Mythic',
  SSR: 'SSR',
  SR: 'SR',
  R: 'R',
  N: 'N',
}

export interface RosterWheel {
  id: string
  name: string
  rarity: string
  realm: string
}

export interface WheelGroup<T extends RosterWheel> {
  rarity: WheelRarityKey
  count: number
  /** SSR wheels come one realm at a time. Every other rarity is one list. */
  sub: { realm?: string; wheels: T[] }[]
}

/**
 * The wheels that match the search and filters, by rarity from Mythic down to
 * N. SSR wheels are split by realm in the order Chaos, Aequor, Caro, Ultra,
 * with any SSR wheel that has no realm last. By name inside each list.
 *
 * Only SSR wheels belong to a realm, so a realm filter shows just those, and
 * is ignored while a rarity that has no realms is picked.
 */
export function wheelGroups<T extends RosterWheel>(opts: {
  wheels: T[]
  isOwned: (id: string) => boolean
  query?: string
  realm?: Realm | 'ALL'
  rarity?: WheelRarityKey | 'ALL'
  ownedOnly?: boolean
}): WheelGroup<T>[] {
  const q = (opts.query ?? '').trim().toLowerCase()
  const rarity = opts.rarity ?? 'ALL'
  const realm = rarity === 'ALL' || rarity === 'SSR' ? (opts.realm ?? 'ALL') : 'ALL'
  const byName = (x: T, y: T) => x.name.localeCompare(y.name)
  const shown = opts.wheels.filter(
    (w) =>
      (rarity === 'ALL' || w.rarity === rarity) &&
      (realm === 'ALL' || w.realm === realm) &&
      (!q || w.name.toLowerCase().includes(q)) &&
      (!opts.ownedOnly || opts.isOwned(w.id))
  )
  const realms = MENU_REALMS as readonly string[]
  return WHEEL_RARITIES.map((r) => {
    const inRarity = shown.filter((w) => w.rarity === r).sort(byName)
    const sub =
      r === 'SSR'
        ? [
            ...realms.map((realm) => ({
              realm,
              wheels: inRarity.filter((w) => w.realm === realm),
            })),
            { realm: 'NEUTRAL', wheels: inRarity.filter((w) => !realms.includes(w.realm)) },
          ].filter((s) => s.wheels.length > 0)
        : [{ wheels: inRarity }]
    return { rarity: r, count: inRarity.length, sub }
  }).filter((g) => g.count > 0)
}

/** The short line under a wheel's name: its stars and + level, or that it is not owned. */
export function wheelLine(opts: { owned: boolean; stars: number; stack: number }): string {
  if (!opts.owned) return 'Not owned'
  return `${opts.stars} ${opts.stars === 1 ? 'star' : 'stars'} · +${opts.stack}`
}

/* ---------------------------------------------------------------------------
   Covenants tab: one list, by name.
--------------------------------------------------------------------------- */

/** The covenant sets that match the search and "Owned only", in alphabetical order. */
export function covenantList<T extends { id: string; name: string }>(opts: {
  covenants: T[]
  isOwned: (id: string) => boolean
  query?: string
  ownedOnly?: boolean
}): T[] {
  const q = (opts.query ?? '').trim().toLowerCase()
  return opts.covenants
    .filter((c) => (!q || c.name.toLowerCase().includes(q)) && (!opts.ownedOnly || opts.isOwned(c.id)))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** How many copies of a set the player holds, in words. */
export function copiesText(copies: number): string {
  if (copies <= 0) return 'Not owned'
  return copies === 1 ? '1 copy' : `${copies} copies`
}

/* ---------------------------------------------------------------------------
   Posses tab: by realm, then by name.
--------------------------------------------------------------------------- */

export interface RosterPosse {
  id: string
  name: string
  realm: string
}

export interface PosseGroup<T extends RosterPosse> {
  /** One of the four realms, or NEUTRAL for a posse that belongs to none. */
  realm: string
  posses: T[]
}

/**
 * The posses that match the search and filters, by realm in the order Chaos,
 * Aequor, Caro, Ultra, then the posses that belong to no realm. By name inside
 * each group. A realm filter shows only that realm's posses.
 */
export function posseGroups<T extends RosterPosse>(opts: {
  posses: T[]
  isOwned: (id: string) => boolean
  query?: string
  realm?: Realm | 'ALL'
  ownedOnly?: boolean
}): PosseGroup<T>[] {
  const q = (opts.query ?? '').trim().toLowerCase()
  const realm = opts.realm ?? 'ALL'
  const realms = MENU_REALMS as readonly string[]
  const shown = opts.posses
    .filter(
      (p) =>
        (realm === 'ALL' || p.realm === realm) &&
        (!q || p.name.toLowerCase().includes(q)) &&
        (!opts.ownedOnly || opts.isOwned(p.id))
    )
    .sort((a, b) => a.name.localeCompare(b.name))
  return [
    ...realms.map((r) => ({ realm: r, posses: shown.filter((p) => p.realm === r) })),
    { realm: 'NEUTRAL', posses: shown.filter((p) => !realms.includes(p.realm)) },
  ].filter((g) => g.posses.length > 0)
}

/** The short line under a posse's name: the Awakener it has a bonus for, if any. */
export function posseLine(bonusFor?: string): string {
  return bonusFor ? `Bonus for ${bonusFor}` : ''
}

/* ---- Selectors ---------------------------------------------------------- */

export interface RosterSelector {
  slug: string
  name: string
  grants: 'awakener' | 'wheel'
  selection: 'choose' | 'random'
  realm?: string
  ownedOnly?: boolean
  pool?: string[]
  synthesis?: { from: string; count: number }
}

export interface SelectorGroup<T extends RosterSelector> {
  label: string
  items: T[]
}

/**
 * Selectors in three groups. Items that work across the whole collection
 * (a copy of something already owned, or a core made from shards) come first,
 * then the Awakener selectors, then the wheel selectors. Inside a group the
 * order of the data is kept.
 */
export function selectorGroups<T extends RosterSelector>(items: T[]): SelectorGroup<T>[] {
  const universal = (i: T) => Boolean(i.ownedOnly || i.synthesis)
  return [
    { label: 'Universal', items: items.filter(universal) },
    {
      label: 'Awakener selectors',
      items: items.filter((i) => !universal(i) && i.grants === 'awakener'),
    },
    {
      label: 'Wheel selectors',
      items: items.filter((i) => !universal(i) && i.grants === 'wheel'),
    },
  ].filter((g) => g.items.length > 0)
}

/** One line on what a selector gives. */
export function selectorLine(item: RosterSelector): string {
  const realm = item.realm
    ? `${item.realm.charAt(0)}${item.realm.slice(1).toLowerCase()} `
    : ''
  const thing = item.grants === 'awakener' ? 'Awakener' : 'wheel'
  const article = realm ? (/^[AEIOU]/.test(realm) ? 'an' : 'a') : thing === 'Awakener' ? 'an' : 'a'
  let line =
    item.selection === 'random'
      ? `A random ${realm}${thing}`
      : `Choose ${article} ${realm}${thing}`
  if (item.ownedOnly) line += ' you already own'
  else if (item.pool?.length) line += ` from a list of ${item.pool.length}`
  line += '.'
  if (item.synthesis) line += ` Made from ${item.synthesis.count} ${item.synthesis.from}s.`
  return line
}

/** "3 selectors held", "1 selector held", "None held". */
export function selectorsHeldText(counts: Record<string, number> | undefined): string {
  const held = Object.values(counts ?? {}).reduce((a, b) => a + b, 0)
  return held === 0 ? 'None held' : `${held} selector${held === 1 ? '' : 's'} held`
}

/* ---- The row above a list ------------------------------------------------ */

/** "21 shown, 26 of 63 owned": what the filters leave, and the whole collection. */
export function shownLine(shown: number, owned: number, total: number): string {
  return `${shown} shown, ${owned} of ${total} owned`
}

/** The label of the button that owns everything the filters leave. */
export function ownAllText(shown: number, covenants = false): string {
  return covenants ? `Own one copy of all ${shown} listed` : `Own all ${shown} listed`
}
