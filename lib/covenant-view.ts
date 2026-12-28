// What the Covenants page says, worked out from the covenant goals. Pure, so it
// can be tested without a browser.

import type { EnlightenSlot, UserRoster } from './types'
import { MENU_REALMS } from './awakener-menu'
import {
  covenantEntry,
  covenantNote,
  covenantRoles,
  slotGoals,
  statTiers,
  type CovenantRole,
} from './covenant-goals'
import { SUBSTAT_LABEL, type SubstatKey } from './substats'
import { recommendedCovenantIds } from './bis-client'
import {
  covenantCopies,
  covenantHolders,
  getCovenantEntry,
  wearableCopy,
  wornCovenant,
} from './roster'

/** Keeper level at which covenants open. */
export const COVENANT_KEEPER_LEVEL = 25

export const BUILD_NAME: Record<CovenantRole, string> = { dps: 'DPS', support: 'Support' }

const SLOT_ORDER: EnlightenSlot[] = ['E0', 'E1', 'E2', 'E3', 'OE', 'AA']
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']

const names = (keys: readonly SubstatKey[]) => keys.map((k) => SUBSTAT_LABEL[k])

const list = (xs: string[]) =>
  xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`

/* ---- The list of Awakeners ------------------------------------------------ */

export interface CovenantListRow {
  id: string
  name: string
  realm: string
  owned: boolean
  /** "DPS · Support", or one of them. */
  builds: string
  /** Name of the set they wear, when they wear one. */
  set?: string
}

/**
 * The Awakeners to pick from: by realm in the order Chaos, Aequor, Caro, Ultra,
 * and by name inside a realm.
 */
export function covenantList<T extends { id: string; name: string; realm: string }>(
  awakeners: T[],
  owned: (id: string) => boolean,
  opts: { ownedOnly: boolean; search: string; wornSet?: (id: string) => string | undefined }
): { realm: string; rows: CovenantListRow[] }[] {
  const q = opts.search.trim().toLowerCase()
  const rows = awakeners
    .map((a) => ({
      id: a.id,
      name: a.name,
      realm: a.realm,
      owned: owned(a.id),
      builds: covenantRoles(a.id)
        .map((r) => BUILD_NAME[r])
        .join(' · '),
      set: opts.wornSet?.(a.id),
    }))
    .filter((r) => (!opts.ownedOnly || r.owned) && (!q || r.name.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name))
  return (MENU_REALMS as readonly string[])
    .map((realm) => ({ realm, rows: rows.filter((r) => r.realm === realm) }))
    .filter((g) => g.rows.length > 0)
}

/** The build to open first: the one their first role calls for, if they have it. */
export function firstBuild(awakenerId: string, firstRole?: string): CovenantRole {
  const want: CovenantRole = firstRole === 'main_dps' || firstRole === 'sub_dps' ? 'dps' : 'support'
  const has = covenantRoles(awakenerId)
  return has.includes(want) || !has.length ? want : has[0]
}

/* ---- One Awakener's goal -------------------------------------------------- */

export interface CovenantGoalView {
  /** Builds this Awakener has a goal for. */
  builds: { key: CovenantRole; label: string }[]
  build: CovenantRole
  /** Stats in the order to chase them. Stats in one group are equally good. */
  tiers: string[][]
  /** "Crit Rate and Crit DMG, then Keyflare Regen" */
  orderText: string
  /** Main attribute to look for on each of the six pieces. */
  pieces: { roman: string; text: string; filler: boolean }[]
  /** Short side notes: what changes at E1, in an all-Chaos team, and what to avoid. */
  extras: string[]
  /** Why, in a sentence or two. Empty when nothing is recorded. */
  note: string
}

/** The game's words in place of the shorthand the notes were written in. */
function spellOut(note: string): string {
  return note
    .replace(/\bDMG Amp\b(?!lification)/g, 'DMG Amplification')
    .replace(/\bDR\b/g, 'Death Resistance')
}

/**
 * What an Awakener's covenant should have for one build. Undefined when there
 * is no goal recorded for them, so the page shows nothing instead of a guess.
 */
export function covenantGoal(
  awakenerId: string,
  build: CovenantRole,
  slot: EnlightenSlot = 'E0'
): CovenantGoalView | undefined {
  const entry = covenantEntry(awakenerId)
  const roles = covenantRoles(awakenerId)
  if (!entry || !roles.length) return undefined
  const use = roles.includes(build) ? build : roles[0]
  const enlighten = Math.max(0, SLOT_ORDER.indexOf(slot))
  const ctx = { enlighten }
  const tiers = statTiers(awakenerId, use, ctx).map(names)

  const extras: string[] = []
  if (entry.e1?.stats.length) {
    const stats = list(names(entry.e1.stats))
    extras.push(
      enlighten >= 1
        ? `${stats} ${entry.e1.stats.length > 1 ? 'count' : 'counts'} from E1.`
        : `From E1, ${stats} ${entry.e1.stats.length > 1 ? 'become' : 'becomes'} priority ${entry.e1.tier}.`
    )
  }
  if (entry.pureChaos?.length) {
    extras.push(
      `In an all-Chaos team, ${list(names(entry.pureChaos))} ${
        entry.pureChaos.length > 1 ? 'join' : 'joins'
      } priority 1.`
    )
  }
  if (entry.avoid?.length) extras.push(`Avoid ${list(names(entry.avoid))}.`)

  return {
    builds: roles.map((key) => ({ key, label: BUILD_NAME[key] })),
    build: use,
    tiers,
    orderText: tiers.map((t) => t.join(' and ')).join(', then '),
    pieces: slotGoals(awakenerId, use, ctx).map((g) => ({
      roman: ROMAN[g.slot - 1],
      text: g.filler ? 'Any' : names([g.main, ...g.alternates]).join(' or '),
      filler: g.filler,
    })),
    extras,
    note: spellOut(covenantNote(awakenerId) ?? ''),
  }
}

/* ---- The set they wear ---------------------------------------------------- */

export type SetState = 'worn' | 'free' | 'taken' | 'unowned'

export interface SetRow {
  id: string
  name: string
  /** Place in the recommended list, from 1. Absent for a set that is not on it. */
  rank?: number
  state: SetState
  /** "Wearing", "Not owned", "No free copy. Worn by Doll." Empty when it can be put on. */
  status: string
}

export interface CovenantSetsView {
  /** The set on the Awakener now. */
  worn?: SetRow
  /** Recommended sets for the build, best first. */
  recommended: SetRow[]
  /** True when one list stands for both of the Awakener's builds. */
  sharedList: boolean
  /** Every other set the player owns, by name. */
  others: SetRow[]
}

/**
 * The sets an Awakener can wear, with what stands in the way of each. Sets the
 * catalogue does not know are left out.
 */
export function covenantSets(
  awakenerId: string,
  build: CovenantRole,
  roster: UserRoster,
  covenants: { id: string; name: string }[],
  awakenerName: (id: string) => string
): CovenantSetsView {
  const byId = new Map(covenants.map((c) => [c.id, c.name]))
  const wornId = wornCovenant(roster, awakenerId)?.covenantId
  const rec = recommendedCovenantIds(awakenerId, build)
  const ids = rec.ids.filter((id) => byId.has(id))

  const row = (id: string, rank?: number): SetRow => {
    const name = byId.get(id) ?? id
    if (id === wornId) return { id, name, rank, state: 'worn', status: 'Wearing' }
    if (!covenantCopies(getCovenantEntry(roster, id)).length) {
      return { id, name, rank, state: 'unowned', status: 'Not owned' }
    }
    if (wearableCopy(roster, id, awakenerId)) return { id, name, rank, state: 'free', status: '' }
    const held = covenantHolders(roster, id, awakenerId)
    const parts = [
      held.worn.length ? `worn by ${list(held.worn.map(awakenerName))}` : '',
      held.bound.length ? `bound to ${list(held.bound.map(awakenerName))}` : '',
    ].filter(Boolean)
    const why = parts.join(', ')
    return {
      id,
      name,
      rank,
      state: 'taken',
      status: `No free copy. ${why.charAt(0).toUpperCase()}${why.slice(1)}.`,
    }
  }

  const recommended = ids.map((id, i) => row(id, i + 1))
  const others = covenants
    .filter((c) => !ids.includes(c.id) && covenantCopies(getCovenantEntry(roster, c.id)).length)
    .map((c) => row(c.id))
    .sort((a, b) => a.name.localeCompare(b.name))
  const worn = wornId ? (recommended.find((r) => r.id === wornId) ?? row(wornId)) : undefined
  return {
    worn,
    recommended,
    sharedList: rec.shared && covenantRoles(awakenerId).length > 1,
    others,
  }
}
