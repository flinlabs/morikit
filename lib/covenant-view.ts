// What the Covenants page says, worked out from the covenant goals. Pure, so it
// can be tested without a browser.

import type { CovenantCopy, CovenantPiece, EnlightenSlot, UserRoster } from './types'
import { MENU_REALMS } from './awakener-menu'
import {
  SLOT_MAIN_STATS,
  covenantEntry,
  covenantNote,
  covenantRoles,
  slotGoals,
  statTiers,
  substatGoals,
  type CovenantRole,
} from './covenant-goals'
import { SUBSTAT_LABEL, type SubstatKey } from './substats'
import { recommendedCovenantIds } from './bis-client'
import {
  covenantCopies,
  covenantHolders,
  getCovenantEntry,
  pieceIsBound,
  wearableCopy,
  wornCovenant,
  secondCovenant,
  type WornLoadout,
  copyLoadout,
  wornLoadout,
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
  pieces: { roman: string; text: string; filler: boolean; main: SubstatKey }[]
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
      main: g.main,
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
  /** Each copy, for a set the player has more than one of. */
  copies?: SetCopyRow[]
}

export interface SetCopyRow {
  copyId: string
  /** The player's label, or the set name with the copy's number. */
  title: string
  /** "5 of 6 pieces" */
  piecesText: string
  state: 'worn' | 'free' | 'taken'
  /** "Wearing", "Second set", "Worn by Karen", "Bound to Karen". Empty when it can be put on. */
  status: string
}

export interface CovenantSetsView {
  /** The set on the Awakener now. */
  worn?: SetRow
  /** The second set, for an Awakener who mixes pieces of two. */
  second?: SetRow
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
  const secondId = secondCovenant(roster, awakenerId)?.covenantId
  const rec = recommendedCovenantIds(awakenerId, build)
  const ids = rec.ids.filter((id) => byId.has(id))

  const copyRows = (id: string, name: string): SetCopyRow[] | undefined => {
    const all = covenantCopies(getCovenantEntry(roster, id))
    if (all.length < 2) return undefined
    return all.map((copy, i): SetCopyRow => {
      const pieces = copy.pieces?.length ?? 0
      const base = {
        copyId: copy.id,
        title: copy.label || `${name} ${i + 1}`,
        piecesText: `${pieces} of 6 pieces`,
      }
      const other = copy.wornBy && copy.wornBy !== awakenerId && roster.awakeners[copy.wornBy]?.owned
      if (copy.wornBy === awakenerId) {
        const status = id === secondId && id !== wornId ? 'Second set' : 'Wearing'
        return { ...base, state: 'worn', status }
      }
      if (copy.boundTo && copy.boundTo !== awakenerId) {
        return { ...base, state: 'taken', status: `Bound to ${awakenerName(copy.boundTo)}` }
      }
      if (other) return { ...base, state: 'taken', status: `Worn by ${awakenerName(copy.wornBy as string)}` }
      return { ...base, state: 'free', status: '' }
    })
  }

  const row = (id: string, rank?: number): SetRow => ({ ...plainRow(id, rank), copies: copyRows(id, byId.get(id) ?? id) })

  const plainRow = (id: string, rank?: number): SetRow => {
    const name = byId.get(id) ?? id
    if (id === wornId) return { id, name, rank, state: 'worn', status: 'Wearing' }
    if (id === secondId) return { id, name, rank, state: 'worn', status: 'Second set' }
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
    second: secondId ? (recommended.find((r) => r.id === secondId) ?? row(secondId)) : undefined,
    recommended,
    sharedList: rec.shared && covenantRoles(awakenerId).length > 1,
    others,
  }
}

/* ---- The six pieces ------------------------------------------------------- */

/** What one level of a sub attribute is worth. Each goes from 1/8 to 8/8. */
const SUB_STEP: Record<SubstatKey, { step: number; percent: boolean }> = {
  CRIT_RATE: { step: 0.2, percent: true },
  CRIT_DMG: { step: 0.3, percent: true },
  DMG_AMP: { step: 0.2, percent: true },
  DEATH_RESISTANCE: { step: 0.7, percent: true },
  SIGIL_YIELD: { step: 0.15, percent: true },
  KEYFLARE_REGEN: { step: 0.3, percent: false },
  ALIEMUS_REGEN: { step: 0.1, percent: false },
  REALM_MASTERY: { step: 0.5, percent: false },
}

const isStat = (key: string): key is SubstatKey => key in SUBSTAT_LABEL
const statName = (key: string) => (isStat(key) ? SUBSTAT_LABEL[key] : key)

/** "+1%" for Crit Rate at 5/8, "+2.4" for Keyflare Regen at 8/8. */
export function subValueText(statKey: string, level: number): string {
  if (!isStat(statKey)) return ''
  const { step, percent } = SUB_STEP[statKey]
  return `+${Math.round(step * level * 100) / 100}${percent ? '%' : ''}`
}

export interface PieceCard {
  slot: CovenantPiece['slot']
  roman: string
  empty: boolean
  /** Key and name of the main attribute. Empty strings for an empty position. */
  mainKey: string
  main: string
  level: number
  /** "+12" */
  levelText: string
  subs: { statKey: string; name: string; level: number; levelText: string; value: string }[]
  bound: boolean
  /** "Wants Crit Rate or Crit DMG", "Any main attribute", or '' with no goal. */
  wants: string
  /** The main attributes this position can roll, with the wanted ones marked. */
  options: { value: SubstatKey; label: string; wanted: boolean }[]
  /** The set this position is filled from, and which copy. Empty strings when built from a bare copy. */
  covenantId: string
  copyId: string
  setName: string
}

/** The six positions of a copy, entered or not, beside what the build wants. */
export function pieceCards(copy: CovenantCopy, goal?: CovenantGoalView): PieceCard[] {
  return ([1, 2, 3, 4, 5, 6] as const).map((slot) => {
    const piece = copy.pieces?.find((p) => p.slot === slot)
    return pieceCard(slot, piece, piece ? pieceIsBound(copy, piece) : false, goal)
  })
}

/**
 * The six positions of what an Awakener wears, each from the set that fills
 * it. With two sets on, a card says which set it belongs to.
 */
export function loadoutCards(
  loadout: WornLoadout,
  goal: CovenantGoalView | undefined,
  setName: (covenantId: string) => string
): PieceCard[] {
  return loadout.slots.map((s) => ({
    ...pieceCard(s.slot, s.piece, s.bound, goal),
    covenantId: s.covenantId,
    copyId: s.copyId,
    setName: setName(s.covenantId),
  }))
}

function pieceCard(
  slot: CovenantPiece['slot'],
  piece: CovenantPiece | undefined,
  bound: boolean,
  goal?: CovenantGoalView
): PieceCard {
  const want = goal?.pieces[slot - 1]
  const wanted = want && !want.filler ? want.text.split(' or ') : []
  const level = piece?.level ?? 0
  return {
    slot,
    roman: ROMAN[slot - 1],
    empty: !piece,
    mainKey: piece?.mainStatKey ?? '',
    main: piece ? statName(piece.mainStatKey) : '',
    level,
    levelText: `+${level}`,
    subs: (piece?.substats ?? []).map((s) => ({
      statKey: s.statKey,
      name: statName(s.statKey),
      level: s.level,
      levelText: `${s.level}/8`,
      value: subValueText(s.statKey, s.level),
    })),
    bound,
    wants: !want ? '' : want.filler ? 'Any main attribute' : `Wants ${want.text}`,
    options: SLOT_MAIN_STATS[slot].map((value) => ({
      value,
      label: SUBSTAT_LABEL[value],
      wanted: wanted.includes(SUBSTAT_LABEL[value]),
    })),
    covenantId: '',
    copyId: '',
    setName: '',
  }
}

/** "4 of 6 entered" */
export function enteredText(cards: PieceCard[]): string {
  return `${cards.filter((c) => !c.empty).length} of 6 entered`
}

/** Every sub attribute a line can hold, in the app's usual order. */
export const SUB_OPTIONS: { value: SubstatKey; label: string }[] = (
  Object.keys(SUBSTAT_LABEL) as SubstatKey[]
).map((value) => ({ value, label: SUBSTAT_LABEL[value] }))

/* ---- Advice for each piece ------------------------------------------------ */

/** A sub attribute at this level or above is a roll worth locking. */
export const KEEP_LEVEL = 4

export type LineVerdict = 'keep' | 'low' | 'reroll' | 'optional'
export type PieceKind = 'empty' | 'replace' | 'subs' | 'level' | 'reroll' | 'done'

const LINE_TEXT: Record<LineVerdict, string> = {
  keep: 'Keep',
  low: 'Low roll',
  reroll: 'Reroll',
  optional: 'All-Chaos teams only',
}

export interface PieceAdvice {
  slot: CovenantPiece['slot']
  roman: string
  /** The first thing this piece needs. */
  kind: PieceKind
  /** "Replace", "Add sub attributes", "Raise to +12", "Reroll 2 lines", "Done". Empty for an empty position. */
  text: string
  /** How the main attribute suits the build. Empty for an empty position. */
  main: 'good' | 'works' | 'replace' | ''
  /** A sentence when the main attribute is not the best one here. */
  mainNote: string
  /** What the build wants here, as on the goal: "Crit Rate or Crit DMG", or '' for any. */
  want: string
  lines: { verdict: LineVerdict; text: string }[]
  /** Sub attributes this build has no use for. */
  rerolls: number
  needsSubs: boolean
  needsLevel: boolean
  /** "Lock Crit DMG, then reroll." Empty when nothing needs rerolling. */
  rerollText: string
  /** What that reroll costs in Remembrance Quills. Empty with no line locked. */
  costText: string
}

/**
 * What each of the six positions needs, in the order to deal with it: a piece
 * with the wrong main attribute is replaced before anything is spent on it,
 * sub attributes are added before the main attribute is raised, and rerolls
 * come last.
 */
export function pieceAdvice(
  copy: CovenantCopy,
  awakenerId: string,
  build: CovenantRole,
  slot: EnlightenSlot = 'E0'
): PieceAdvice[] {
  const ctx = { enlighten: Math.max(0, SLOT_ORDER.indexOf(slot)) }
  const wanted = substatGoals(awakenerId, build, ctx)
  const chaosOnly = covenantEntry(awakenerId)?.pureChaos ?? []
  const goals = slotGoals(awakenerId, build, ctx)

  return goals.map((g) => {
    const roman = ROMAN[g.slot - 1]
    const best = g.filler ? [] : [g.main, ...g.alternates]
    const want = names(best).join(' or ')
    const piece = copy.pieces?.find((p) => p.slot === g.slot)
    if (!piece) {
      return {
        slot: g.slot,
        roman,
        kind: 'empty',
        text: '',
        main: '',
        mainNote: '',
        want,
        lines: [],
        rerolls: 0,
        needsSubs: false,
        needsLevel: false,
        rerollText: '',
        costText: '',
      }
    }

    const mainKey = piece.mainStatKey as SubstatKey
    const main = !best.length || best.includes(mainKey) ? 'good' : wanted.includes(mainKey) ? 'works' : 'replace'
    const mainNote =
      main === 'works'
        ? `${want} would be a little better here.`
        : main === 'replace'
          ? `${statName(mainKey)} does nothing for this build. A main attribute cannot be changed, so look for a ${want} piece.`
          : ''

    const verdicts: LineVerdict[] = piece.substats.map((x) => {
      const key = x.statKey as SubstatKey
      if (wanted.includes(key)) return x.level >= KEEP_LEVEL ? 'keep' : 'low'
      return chaosOnly.includes(key) ? 'optional' : 'reroll'
    })
    const rerolls = verdicts.filter((v) => v === 'reroll').length
    const needsSubs = piece.substats.length < 3
    const needsLevel = (piece.level ?? 0) < 12

    // The lines worth locking: kept ones, the build's higher priority first.
    const locks = piece.substats
      .map((x, i) => ({ x, i }))
      .filter(({ i }) => verdicts[i] === 'keep')
      .sort(
        (a, b) =>
          wanted.indexOf(a.x.statKey as SubstatKey) - wanted.indexOf(b.x.statKey as SubstatKey) ||
          b.x.level - a.x.level
      )
      .slice(0, 2)
      .map(({ x }) => statName(x.statKey))

    const kind: PieceKind =
      main === 'replace'
        ? 'replace'
        : needsSubs
          ? 'subs'
          : needsLevel
            ? 'level'
            : rerolls
              ? 'reroll'
              : 'done'
    const text = {
      empty: '',
      replace: 'Replace',
      subs: 'Add sub attributes',
      level: 'Raise to +12',
      reroll: `Reroll ${rerolls} ${rerolls > 1 ? 'lines' : 'line'}`,
      done: 'Done',
    }[kind]
    const rerolling = main !== 'replace' && !needsSubs && rerolls > 0

    return {
      slot: g.slot,
      roman,
      kind,
      text,
      main,
      mainNote,
      want,
      lines: verdicts.map((verdict) => ({ verdict, text: LINE_TEXT[verdict] })),
      rerolls,
      needsSubs,
      needsLevel,
      rerollText: !rerolling
        ? ''
        : locks.length
          ? `Lock ${list(locks)}, then reroll.`
          : 'Reroll with no line locked.',
      costText: !rerolling
        ? ''
        : locks.length === 1
          ? 'A reroll with 1 line locked costs 1 Remembrance Quill.'
          : locks.length === 2
            ? 'A reroll with 2 lines locked costs 10 Remembrance Quills.'
            : '',
    }
  })
}

/**
 * The work left on a set, most pressing first, one short sentence each.
 * Positions that need the same thing share a sentence.
 */
export function covenantTodo(advice: PieceAdvice[]): string[] {
  const todo: string[] = []
  const romans = (rows: PieceAdvice[]) => list(rows.map((r) => r.roman))
  const article = (want: string) => (/^[AEIOU]/.test(want) ? 'an' : 'a')

  // Grouped by what the position wants, in the order the positions come.
  const byWant = (rows: PieceAdvice[], say: (group: PieceAdvice[], want: string) => string) => {
    for (const want of [...new Set(rows.map((r) => r.want))]) {
      todo.push(say(rows.filter((r) => r.want === want), want))
    }
  }

  byWant(
    advice.filter((a) => a.kind === 'empty'),
    (group, want) =>
      !want
        ? `Fill ${romans(group)} with any ${group.length > 1 ? 'pieces' : 'piece'}.`
        : group.length > 1
          ? `Fill ${romans(group)} with ${want} pieces.`
          : `Fill ${romans(group)} with ${article(want)} ${want} piece.`
  )
  byWant(
    advice.filter((a) => a.kind === 'replace'),
    (group, want) =>
      group.length > 1
        ? `Replace ${romans(group)} with ${want} pieces.`
        : `Replace ${romans(group)} with ${article(want)} ${want} piece.`
  )

  const live = advice.filter((a) => a.kind !== 'empty' && a.kind !== 'replace')
  const subs = live.filter((a) => a.needsSubs)
  if (subs.length) todo.push(`Add sub attributes to ${romans(subs)}.`)
  const level = live.filter((a) => a.needsLevel)
  if (level.length) todo.push(`Raise ${romans(level)} to +12.`)
  for (const n of [3, 2, 1]) {
    const rows = live.filter((a) => !a.needsSubs && a.rerolls === n)
    if (rows.length) {
      todo.push(
        `Reroll ${n} ${n > 1 ? 'lines' : 'line'}${rows.length > 1 ? ' each' : ''} on ${romans(rows)}.`
      )
    }
  }

  if (!todo.length && advice.every((a) => a.kind === 'done')) {
    todo.push('All six pieces are finished.')
  }
  return todo
}

/* ---- What the pieces add up to -------------------------------------------- */

export interface SetTotals {
  /** Pieces entered, 0 to 6. */
  entered: number
  /** One row a stat: the build's wanted stats first, then any other stat found. */
  rows: {
    statKey: SubstatKey
    name: string
    wanted: boolean
    /** Where the stat is a main attribute: "I +12 bound, II +12 and III +7". */
    mains: string
    /** How many pieces carry it as their main attribute, and how many of those are bound. */
    mainCount: number
    boundCount: number
    /** The sub attributes added up: "+4.2%". Empty with none. */
    subs: string
    subLevels: number
  }[]
}

/**
 * The set's pieces added up by stat. Sub attributes are summed into a value.
 * Main attributes are listed by position and level, with no value.
 */
export function setTotals(
  copy: CovenantCopy,
  awakenerId: string,
  build: CovenantRole,
  slot: EnlightenSlot = 'E0'
): SetTotals {
  const pieces = copy.pieces ?? []
  const wanted = substatGoals(awakenerId, build, {
    enlighten: Math.max(0, SLOT_ORDER.indexOf(slot)),
  })
  const order = [...wanted, ...(Object.keys(SUBSTAT_LABEL) as SubstatKey[]).filter((k) => !wanted.includes(k))]

  const rows = order
    .map((statKey) => {
      const mains = pieces.filter((p) => p.mainStatKey === statKey)
      const subLevels = pieces
        .flatMap((p) => p.substats)
        .filter((x) => x.statKey === statKey)
        .reduce((sum, x) => sum + x.level, 0)
      return {
        statKey,
        name: SUBSTAT_LABEL[statKey],
        wanted: wanted.includes(statKey),
        mains: list(
          mains.map(
            (p) => `${ROMAN[p.slot - 1]} +${p.level ?? 0}${pieceIsBound(copy, p) ? ' bound' : ''}`
          )
        ),
        mainCount: mains.length,
        boundCount: mains.filter((p) => pieceIsBound(copy, p)).length,
        subs: subLevels ? subValueText(statKey, subLevels) : '',
        subLevels,
      }
    })
    .filter((r) => r.wanted || r.mainCount > 0 || r.subLevels > 0)

  return { entered: pieces.length, rows }
}

/* ---- Wording shared with the details dialog -------------------------------- */

/** "1 star", "3 stars". */
export function starsText(stars: number): string {
  return `${stars} ${stars === 1 ? 'star' : 'stars'}`
}

export interface CopyBinding {
  /** "None", "Piece I", "Pieces I and III", "All six pieces", or "Whole set". */
  pieces: string
  /** Who they are bound to. Empty with nothing bound. */
  who: string
  /**
   * Bound as a whole before pieces could be entered. Nothing on the Covenants
   * page can undo that, so the dialog offers to remove it.
   */
  whole: boolean
}

/** A copy's binding, read piece by piece. */
export function copyBinding(copy: CovenantCopy, nameOf: (id: string) => string): CopyBinding {
  const who = copy.boundTo ? nameOf(copy.boundTo) : ''
  const pieces = copy.pieces ?? []
  if (!pieces.length) {
    return copy.boundTo
      ? { pieces: 'Whole set', who, whole: true }
      : { pieces: 'None', who: '', whole: false }
  }
  const bound = pieces.filter((p) => pieceIsBound(copy, p))
  if (!bound.length) return { pieces: 'None', who: '', whole: false }
  const romans = bound.map((p) => ROMAN[p.slot - 1])
  return {
    pieces:
      bound.length === 6
        ? 'All six pieces'
        : `${bound.length > 1 ? 'Pieces' : 'Piece'} ${list(romans)}`,
    who,
    whole: false,
  }
}

/* ---- One set or two -------------------------------------------------------- */

export interface EffectStatus {
  /** How many of the six positions hold an entered piece of this set. */
  pieces: number
  /** "Active", or "1 of 3 pieces entered" while the effect still waits. */
  three: { active: boolean; text: string }
  six: { active: boolean; text: string }
}

/**
 * Whether a worn set's effects are on. A set counts the entered pieces in the
 * positions it fills, so two sets with three pieces each both have their
 * 3 pieces effect on and neither has its 6 pieces effect.
 */
export function effectStatus(loadout: WornLoadout, covenantId: string): EffectStatus {
  const pieces = loadout.slots.filter((s) => s.covenantId === covenantId && s.piece).length
  const effect = (need: number) => ({
    active: pieces >= need,
    text: pieces >= need ? 'Active' : `${pieces} of ${need} pieces entered`,
  })
  return { pieces, three: effect(3), six: effect(6) }
}

/**
 * The next steps for the pieces an Awakener wears, for a team that shows them
 * in `covenantId`. Undefined when they do not wear that set, so nothing is
 * said about pieces that are not on them. With two sets on, the steps cover
 * all six worn pieces.
 */
export function wornTodo(
  roster: UserRoster,
  awakenerId: string,
  covenantId: string,
  build: CovenantRole,
  slot: EnlightenSlot = 'E0'
): string[] | undefined {
  if (!roster.awakeners[awakenerId]?.owned) return undefined
  const worn = wornLoadout(roster, awakenerId)
  if (!worn || ![worn.main, worn.second].some((set) => set?.covenantId === covenantId)) {
    return undefined
  }
  return covenantTodo(pieceAdvice(worn.merged, awakenerId, build, slot))
}

/**
 * A note for a worn set that is on neither of the Awakener's recommended
 * lists, with the first sets that are recommended for the build in use.
 * Undefined when the set is on a list, when they do not wear it, or when the
 * data has no list for them. It is a note and nothing more: any set can be
 * worn, a team keeps it, and the score does not read it.
 */
export function offListNote(
  roster: UserRoster,
  awakenerId: string,
  covenantId: string,
  build: CovenantRole,
  awakenerName: string,
  setName: (id: string) => string | undefined
): { text: string; recommended?: string } | undefined {
  if (!roster.awakeners[awakenerId]?.owned) return undefined
  const worn = wornLoadout(roster, awakenerId)
  if (!worn || ![worn.main, worn.second].some((set) => set?.covenantId === covenantId)) {
    return undefined
  }
  const forBuild = recommendedCovenantIds(awakenerId, build).ids
  const other = recommendedCovenantIds(awakenerId, build === 'dps' ? 'support' : 'dps').ids
  const listed = [...forBuild, ...other]
  if (!listed.length || listed.includes(covenantId)) return undefined
  const names = (forBuild.length ? forBuild : other)
    .map(setName)
    .filter((n): n is string => !!n)
    .slice(0, 2)
  return {
    text: `Not a recommended set for ${awakenerName}.`,
    recommended: names.length ? `Recommended: ${names.join(', then ')}.` : undefined,
  }
}

/** The positions a set fills, in words: "I, II and III", or "None". */
export function positionsText(loadout: WornLoadout, covenantId: string): string {
  const romans = loadout.slots.filter((s) => s.covenantId === covenantId).map((s) => ROMAN[s.slot - 1])
  return romans.length ? list(romans) : 'None'
}

/* ---- Every set a player owns ------------------------------------------------ */

export interface OwnedSetRow {
  covenantId: string
  copyId: string
  setName: string
  /** The player's label, or '' when the copy has none. */
  label: string
  /** The label when there is one, else the set name, numbered when a set has several copies. */
  title: string
  pieces: number
  /** "5 of 6 pieces" */
  piecesText: string
  /** The owned Awakener who wears it, and their name. Empty strings when free. */
  wearerId: string
  wearer: string
  /** "Kathigu-Ra" or "Not worn", with "second set" added when it is mixed in. */
  wornText: string
  /** The Awakener its pieces are bound to, or ''. Only they can wear it. */
  boundTo: string
}

/** Every copy of every set the player owns, by set name and then in the order added. */
export function ownedSets(
  roster: UserRoster,
  covenants: { id: string; name: string }[],
  awakenerName: (id: string) => string
): OwnedSetRow[] {
  return [...covenants]
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((set) => {
      const copies = covenantCopies(getCovenantEntry(roster, set.id))
      return copies.map((copy, i): OwnedSetRow => {
        const wearerId = copy.wornBy && roster.awakeners[copy.wornBy]?.owned ? copy.wornBy : ''
        const wearer = wearerId ? awakenerName(wearerId) : ''
        const mixed = wearerId ? secondCovenant(roster, wearerId) : undefined
        const second = mixed?.covenantId === set.id && mixed.copy.id === copy.id
        const pieces = copy.pieces?.length ?? 0
        const label = copy.label ?? ''
        return {
          covenantId: set.id,
          copyId: copy.id,
          setName: set.name,
          label,
          title: label || (copies.length > 1 ? `${set.name} ${i + 1}` : set.name),
          pieces,
          piecesText: `${pieces} of 6 pieces`,
          wearerId,
          wearer,
          wornText: !wearer ? 'Not worn' : second ? `${wearer}, second set` : wearer,
          boundTo: copy.boundTo ?? '',
        }
      })
    })
}

export type SetFilter = 'all' | 'pieces' | 'free'

/** The choices for narrowing the list of sets. */
export const SET_FILTERS: { value: SetFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pieces', label: 'With pieces' },
  { value: 'free', label: 'Not worn' },
]

/** The sets a filter leaves: every set, those with a piece entered, or those nobody wears. */
export function filterSets(rows: OwnedSetRow[], filter: SetFilter): OwnedSetRow[] {
  if (filter === 'pieces') return rows.filter((r) => r.pieces > 0)
  if (filter === 'free') return rows.filter((r) => !r.wearerId)
  return rows
}

/** What to say when a filter leaves nothing. */
export const EMPTY_FILTER_TEXT: Record<SetFilter, string> = {
  all: 'No sets yet. Start one with New set.',
  pieces: 'No set has pieces entered yet.',
  free: 'Every set you own is worn.',
}

/**
 * Whether one copy's set effects are on. A worn copy counts the pieces in the
 * positions it fills on its wearer, and a free copy counts all its pieces.
 */
export function copyEffects(roster: UserRoster, covenantId: string, copyId: string): EffectStatus {
  const copy = covenantCopies(getCovenantEntry(roster, covenantId)).find((c) => c.id === copyId)
  const wearer = copy?.wornBy && roster.awakeners[copy.wornBy]?.owned ? copy.wornBy : undefined
  const worn = wearer ? wornLoadout(roster, wearer) : undefined
  if (worn && [worn.main, worn.second].some((s) => s?.covenantId === covenantId && s.copy.id === copyId)) {
    return effectStatus(worn, covenantId)
  }
  const bare = { id: copyId, threePieceComplete: false, sixPieceComplete: false, completionPercent: 0 }
  return effectStatus(copyLoadout(covenantId, copy ?? bare), covenantId)
}
