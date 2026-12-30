import { compareSubstatFit } from './substats'
import type {
  UserRoster,
  AwakenerEntry,
  WheelEntry,
  CovenantEntry,
  CovenantCopy,
  PosseEntry,
  AppSettings,
  EnlightenSlot,
  SkillSlot,
  ArcRuleset,
  CovenantPiece,
} from './types'

/** Where the collection is saved in the browser. Never rename: it would orphan every saved collection. */
export const ROSTER_KEY = 'morimens_roster_v1'

// ---------------------------------------------------------------------------
// Default values
// ---------------------------------------------------------------------------

const DEFAULT_SKILL_LEVELS: Record<SkillSlot, number> = {
  Strike: 1,
  Defense: 1,
  Skill1: 1,
  Skill2: 1,
  Rouse: 1,
  Exalt: 1,
  OverExalt: 1,
}

export const DEFAULT_AWAKENER_ENTRY: AwakenerEntry = {
  owned: false,
  enlightenSlot: 'E0',
  enlightenCopies: 0,
  characterLevel: 1,
  skillLevels: { ...DEFAULT_SKILL_LEVELS },
  talentLevels: {
    madnessOmen: 0,
    soulforgeAptitude: 0,
    gnosticPotential: 0,
  },
}

const DEFAULT_WHEEL_ENTRY: WheelEntry = {
  owned: false,
  starLevel: 0,
  stackLevel: 0,
}

const DEFAULT_COVENANT_ENTRY: CovenantEntry = {
  owned: false,
  threePieceComplete: false,
  sixPieceComplete: false,
  completionPercent: 0,
}

const DEFAULT_POSSE_ENTRY: PosseEntry = {
  unlocked: false,
}

const DEFAULT_SETTINGS: AppSettings = {
  arcRuleset: 'FADED_LEGACY',
}

/** Current roster schema version. Bump when a migration is added below. */
export const ROSTER_VERSION = 3

/**
 * Characters every account has without pulling for them.
 *
 * These are exactly the four SR awakeners — Doll, Lotan, Ogier and Ramona, all
 * Chaos, all WELFARE availability — handed out through the story, so starting
 * a roster with them unowned makes every new player's first job to tick four
 * boxes they could never not have.
 *
 * Listed by id rather than derived at runtime because this module is loaded on
 * the client and cannot read db/awakeners.json. tests/starter-roster.test.ts
 * asserts the list is identical to the SR set, so shipping a fifth SR fails the
 * suite rather than silently leaving them out.
 */
export const STARTER_AWAKENER_IDS = [
  'awakener-0013', // Doll
  'awakener-0031', // Lotan
  'awakener-0038', // Ogier
  'awakener-0042', // Ramona
] as const

/** One of the four every player owns from the story. */
export function isStarterAwakener(id: string): boolean {
  return (STARTER_AWAKENER_IDS as readonly string[]).includes(id)
}

/**
 * The roster with all four starters owned. Every player has them, so they are
 * never shown as missing: a roster that has one unticked, from before they
 * were locked, gets it back with its levels untouched. Returns the same object
 * when nothing needs changing.
 */
export function ownStarters(roster: UserRoster): UserRoster {
  const awakeners = roster.awakeners ?? {}
  if (STARTER_AWAKENER_IDS.every((id) => awakeners[id]?.owned)) return roster
  const next = { ...awakeners }
  for (const id of STARTER_AWAKENER_IDS) {
    if (!next[id]?.owned) next[id] = { ...DEFAULT_AWAKENER_ENTRY, ...next[id], owned: true }
  }
  return { ...roster, awakeners: next }
}

/**
 * Bring a roster from any earlier schema version up to the current one.
 *
 * Shared by loadRoster and importRoster so a file exported before a migration
 * existed is upgraded on the way in — otherwise importing an old backup would
 * quietly hand the player a roster in a state the app no longer produces.
 */
export function migrateRoster(roster: UserRoster): UserRoster {
  if ((roster.version ?? 1) >= ROSTER_VERSION) return roster
  return {
    ...roster,
    // v1 → v2: seed the free story characters.
    awakeners: withStarters(roster.awakeners ?? {}),
    // v2 → v3: lift each owned covenant's single completion record into the
    // per-copy array 2.6.0 needs. Nothing is bound, since binding did not
    // exist yet, so a migrated roster behaves exactly as it did before.
    covenants: withCovenantCopies(roster.covenants ?? {}),
    version: ROSTER_VERSION,
  }
}

function withCovenantCopies(
  covenants: Record<string, CovenantEntry>
): Record<string, CovenantEntry> {
  const next: Record<string, CovenantEntry> = {}
  for (const [id, entry] of Object.entries(covenants)) {
    next[id] = entry.copies?.length ? entry : { ...entry, copies: covenantCopies(entry) }
  }
  return next
}

function withStarters(
  awakeners: Record<string, AwakenerEntry>
): Record<string, AwakenerEntry> {
  const next = { ...awakeners }
  for (const id of STARTER_AWAKENER_IDS) {
    // Only fill in a starter the roster has never recorded. Entries are sparse
    // — a key exists only once the player has touched that character — so an
    // explicit `owned: false` is a deliberate choice and is left alone.
    if (!next[id]) next[id] = { ...DEFAULT_AWAKENER_ENTRY, owned: true }
  }
  return next
}

export function createEmptyRoster(): UserRoster {
  return {
    version: ROSTER_VERSION,
    lastUpdated: new Date().toISOString(),
    keeperLevel: 1,
    currencies: {},
    awakeners: withStarters({}),
    wheels: {},
    covenants: {},
    posses: {},
    settings: DEFAULT_SETTINGS,
  }
}

// ---------------------------------------------------------------------------
// Load / Save
// ---------------------------------------------------------------------------

export function loadRoster(): UserRoster {
  if (typeof window === 'undefined') return createEmptyRoster()
  try {
    const raw = localStorage.getItem(ROSTER_KEY)
    if (!raw) return createEmptyRoster()
    // Applied to existing rosters as well as new ones. The four starters are
    // owned by every player, so they come back owned however they were saved.
    return ownStarters(migrateRoster(JSON.parse(raw) as UserRoster))
  } catch {
    return createEmptyRoster()
  }
}

export function saveRoster(roster: UserRoster): void {
  if (typeof window === 'undefined') return
  const updated = { ...roster, lastUpdated: new Date().toISOString() }
  localStorage.setItem(ROSTER_KEY, JSON.stringify(updated))
}

// ---------------------------------------------------------------------------
// Awakener helpers
// ---------------------------------------------------------------------------

export function getAwakenerEntry(
  roster: UserRoster,
  awakenerId: string
): AwakenerEntry {
  return roster.awakeners[awakenerId] ?? { ...DEFAULT_AWAKENER_ENTRY }
}

export function setAwakenerEntry(
  roster: UserRoster,
  awakenerId: string,
  entry: Partial<AwakenerEntry>
): UserRoster {
  const current = getAwakenerEntry(roster, awakenerId)
  return {
    ...roster,
    awakeners: {
      ...roster.awakeners,
      [awakenerId]: { ...current, ...entry },
    },
  }
}

export function setAwakenerOwned(
  roster: UserRoster,
  awakenerId: string,
  owned: boolean
): UserRoster {
  // A starter cannot be marked as missing.
  if (!owned && isStarterAwakener(awakenerId)) return roster
  return setAwakenerEntry(roster, awakenerId, { owned })
}

export function setEnlightenLevel(
  roster: UserRoster,
  awakenerId: string,
  slot: EnlightenSlot,
  copies: number
): UserRoster {
  return setAwakenerEntry(roster, awakenerId, {
    enlightenSlot: slot,
    enlightenCopies: copies,
  })
}

export function setSkillLevel(
  roster: UserRoster,
  awakenerId: string,
  skillSlot: SkillSlot,
  level: number
): UserRoster {
  const current = getAwakenerEntry(roster, awakenerId)
  return setAwakenerEntry(roster, awakenerId, {
    skillLevels: { ...current.skillLevels, [skillSlot]: level },
  })
}

export function setTalentLevel(
  roster: UserRoster,
  awakenerId: string,
  talent: 'madnessOmen' | 'soulforgeAptitude' | 'gnosticPotential',
  level: number
): UserRoster {
  const current = getAwakenerEntry(roster, awakenerId)
  return setAwakenerEntry(roster, awakenerId, {
    talentLevels: { ...current.talentLevels, [talent]: level },
  })
}

export function getOwnedAwakenerIds(roster: UserRoster): string[] {
  return Object.entries(roster.awakeners)
    .filter(([, entry]) => entry.owned)
    .map(([id]) => id)
}

// ---------------------------------------------------------------------------
// Wheel helpers
// ---------------------------------------------------------------------------

export function getWheelEntry(
  roster: UserRoster,
  wheelId: string
): WheelEntry {
  return roster.wheels[wheelId] ?? { ...DEFAULT_WHEEL_ENTRY }
}

export function setWheelEntry(
  roster: UserRoster,
  wheelId: string,
  entry: Partial<WheelEntry>
): UserRoster {
  const current = getWheelEntry(roster, wheelId)
  return {
    ...roster,
    wheels: {
      ...roster.wheels,
      [wheelId]: { ...current, ...entry },
    },
  }
}

export function setWheelOwned(
  roster: UserRoster,
  wheelId: string,
  owned: boolean
): UserRoster {
  return setWheelEntry(roster, wheelId, { owned })
}

export function isDualSSRUnlocked(
  roster: UserRoster,
  wheelId: string
): boolean {
  const entry = getWheelEntry(roster, wheelId)
  return entry.owned && entry.stackLevel >= 12
}

export function getOwnedWheelIds(roster: UserRoster): string[] {
  return Object.entries(roster.wheels)
    .filter(([, entry]) => entry.owned)
    .map(([id]) => id)
}

// ---------------------------------------------------------------------------
// Covenant helpers
// ---------------------------------------------------------------------------

export function getCovenantEntry(
  roster: UserRoster,
  covenantId: string
): CovenantEntry {
  return roster.covenants[covenantId] ?? { ...DEFAULT_COVENANT_ENTRY }
}

/** Keeper level at which covenant pieces can be bound to an Awakener. */
export const COVENANT_BINDING_LEVEL = 60

export function canBindCovenants(roster: UserRoster): boolean {
  return (roster.keeperLevel ?? 0) >= COVENANT_BINDING_LEVEL
}

/**
 * Every copy of a set the player holds, normalised.
 *
 * An entry written before 2.6.0 has no `copies` array and describes one copy
 * through the legacy top-level fields; an entry written after has the array
 * and the legacy fields are stale. This is the only place that difference is
 * allowed to matter — everything else reads through here.
 *
 * An unowned set has no copies at all, so callers can treat length as the
 * count of physical sets available to assign.
 */
export function covenantCopies(entry: CovenantEntry): CovenantCopy[] {
  if (!entry.owned) return []
  if (entry.copies?.length) return entry.copies
  return [
    {
      id: 'copy-1',
      threePieceComplete: entry.threePieceComplete,
      sixPieceComplete: entry.sixPieceComplete,
      completionPercent: entry.completionPercent,
      pieces: entry.pieces,
      substatTotals: entry.substatTotals,
    },
  ]
}

/** Copies of a set that `awakenerId` is allowed to wear. */
export function copiesAvailableTo(
  entry: CovenantEntry,
  awakenerId: string
): CovenantCopy[] {
  return covenantCopies(entry).filter((c) => !c.boundTo || c.boundTo === awakenerId)
}

/**
 * How far a copy has come, for picking between duplicate copies: the pieces
 * entered on the Covenants page. Three entered pieces count as the 3-piece
 * effect and six as the 6-piece effect. A collection saved before pieces
 * existed may still carry the old "complete" marks, and those keep counting.
 */
export function copyProgress(copy: CovenantCopy): { pieces: number; three: boolean; six: boolean } {
  const pieces = copy.pieces?.length ?? 0
  return {
    pieces,
    three: copy.threePieceComplete || pieces >= 3,
    six: copy.sixPieceComplete || pieces >= 6,
  }
}

/**
 * The sub attribute levels on a copy's entered pieces, added up by stat. A
 * copy with no pieces falls back to totals saved before pieces existed.
 */
export function copySubLevels(copy: CovenantCopy): Record<string, number> | undefined {
  if (!copy.pieces?.length) return copy.substatTotals
  const out: Record<string, number> = {}
  for (const piece of copy.pieces) {
    for (const sub of piece.substats) out[sub.statKey] = (out[sub.statKey] ?? 0) + sub.level
  }
  return out
}

/**
 * Copies this awakener can wear, best first: their own bound copy, then the
 * copy they already wear, then set completion, then the sub attributes on the
 * entered pieces against `substatPriority` (their wanted substats in order),
 * then how many pieces are entered. Substats sit below the set bonus on
 * purpose: a finished 6-piece beats a better-rolled 3-piece.
 *
 * A copy bound to this awakener has a main attribute 50% higher and can never
 * be taken by anyone else, so it outranks a better-rolled free copy.
 */
export function rankCopiesFor(
  entry: CovenantEntry,
  awakenerId: string,
  substatPriority: readonly string[] = []
): CovenantCopy[] {
  return [...copiesAvailableTo(entry, awakenerId)].sort((a, b) => {
    const bound = Number(b.boundTo === awakenerId) - Number(a.boundTo === awakenerId)
    if (bound) return bound
    const worn = Number(b.wornBy === awakenerId) - Number(a.wornBy === awakenerId)
    if (worn) return worn
    const pa = copyProgress(a)
    const pb = copyProgress(b)
    const six = Number(pb.six) - Number(pa.six)
    if (six) return six
    const three = Number(pb.three) - Number(pa.three)
    if (three) return three
    const fit = compareSubstatFit(copySubLevels(a), copySubLevels(b), substatPriority)
    if (fit) return fit
    if (pb.pieces !== pa.pieces) return pb.pieces - pa.pieces
    return (b.completionPercent ?? 0) - (a.completionPercent ?? 0)
  })
}

/** The longest label a copy can carry. */
export const MAX_COPY_LABEL = 24

/** Names a copy, such as who it is for. An empty label clears it. */
export function setCopyLabel(
  roster: UserRoster,
  covenantId: string,
  copyId: string,
  label: string
): UserRoster {
  const clean = label.replace(/\s+/g, ' ').trimStart().slice(0, MAX_COPY_LABEL)
  return updateCovenantCopy(roster, covenantId, copyId, { label: clean || undefined })
}

/**
 * Starts a new, empty copy of a set and says which one it is. A set that was
 * not owned becomes owned with its first copy.
 */
export function newCovenantCopy(
  roster: UserRoster,
  covenantId: string
): { roster: UserRoster; copyId: string } {
  const before = new Set(covenantCopies(getCovenantEntry(roster, covenantId)).map((c) => c.id))
  const next = before.size
    ? addCovenantCopy(roster, covenantId)
    : setCovenantEntry(roster, covenantId, { owned: true })
  const made = covenantCopies(getCovenantEntry(next, covenantId)).find((c) => !before.has(c.id))
  return { roster: next, copyId: made?.id ?? 'copy-1' }
}

/** Add an empty copy of a set (the player pulled a duplicate). */
export function addCovenantCopy(roster: UserRoster, covenantId: string): UserRoster {
  const entry = getCovenantEntry(roster, covenantId)
  const copies = covenantCopies(entry)
  const next: CovenantCopy = {
    id: `copy-${nextCopyOrdinal(copies)}`,
    threePieceComplete: false,
    sixPieceComplete: false,
    completionPercent: 0,
  }
  return setCovenantEntry(roster, covenantId, { owned: true, copies: [...copies, next] })
}

export function removeCovenantCopy(
  roster: UserRoster,
  covenantId: string,
  copyId: string
): UserRoster {
  // A copy someone wears comes off them first.
  const base = wearCopy(roster, covenantId, copyId, undefined)
  const copies = covenantCopies(getCovenantEntry(base, covenantId)).filter((c) => c.id !== copyId)
  return setCovenantEntry(base, covenantId, { copies, owned: copies.length > 0 })
}

export function updateCovenantCopy(
  roster: UserRoster,
  covenantId: string,
  copyId: string,
  patch: Partial<CovenantCopy>
): UserRoster {
  const entry = getCovenantEntry(roster, covenantId)
  const copies = covenantCopies(entry).map((c) => (c.id === copyId ? { ...c, ...patch } : c))
  return setCovenantEntry(roster, covenantId, { copies })
}

/**
 * Bind a copy to an awakener, or unbind it when `awakenerId` is undefined.
 *
 * One awakener can hold at most one bound copy of a given set — binding a
 * second would leave the first permanently deactivated for no benefit — so any
 * existing binding to the same awakener within this set is released first.
 * Binding across different sets is unrestricted, matching the game.
 */
export function bindCovenantCopy(
  roster: UserRoster,
  covenantId: string,
  copyId: string,
  awakenerId?: string
): UserRoster {
  const entry = getCovenantEntry(roster, covenantId)
  const copies = covenantCopies(entry).map((c) => {
    if (c.id === copyId) {
      // A copy bound to someone can no longer stay on somebody else.
      const wornBy = awakenerId && c.wornBy !== awakenerId ? undefined : c.wornBy
      return { ...c, boundTo: awakenerId, wornBy, wornSlots: wornBy ? c.wornSlots : undefined }
    }
    if (awakenerId && c.boundTo === awakenerId) return { ...c, boundTo: undefined }
    return c
  })
  return setCovenantEntry(roster, covenantId, { copies })
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

export const MAX_MAIN_LEVEL = 12
export const MAX_SUB_LEVEL = 8
export const MAX_SUB_LINES = 3

const within = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)))

/**
 * Whether a piece is bound. A copy bound as a whole before binding was per
 * piece has no flag on its pieces, so every one of them counts as bound.
 */
export function pieceIsBound(copy: CovenantCopy, piece: CovenantPiece): boolean {
  return piece.bound ?? !!copy.boundTo
}

function withPieces(
  roster: UserRoster,
  covenantId: string,
  copyId: string,
  change: (copy: CovenantCopy) => CovenantCopy
): UserRoster {
  const entry = getCovenantEntry(roster, covenantId)
  const copies = covenantCopies(entry)
  if (!copies.some((c) => c.id === copyId)) return roster
  return setCovenantEntry(roster, covenantId, {
    copies: copies.map((c) => (c.id === copyId ? change(c) : c)),
  })
}

/** Adds a piece to a copy, or replaces the one in the same position. */
export function setCovenantPiece(
  roster: UserRoster,
  covenantId: string,
  copyId: string,
  piece: CovenantPiece
): UserRoster {
  return withPieces(roster, covenantId, copyId, (copy) => {
    const others = (copy.pieces ?? []).filter((p) => p.slot !== piece.slot)
    const flagged = others.some((p) => p.bound !== undefined)
    const clean: CovenantPiece = {
      slot: piece.slot,
      mainStatKey: piece.mainStatKey,
      level: within(piece.level ?? 0, 0, MAX_MAIN_LEVEL),
      substats: piece.substats.slice(0, MAX_SUB_LINES).map((s) => ({
        statKey: s.statKey,
        level: within(s.level, 1, MAX_SUB_LEVEL),
      })),
      // A new piece on a copy whose pieces are bound one by one starts unbound.
      bound: piece.bound ?? (flagged ? false : undefined),
    }
    return { ...copy, pieces: [...others, clean].sort((a, b) => a.slot - b.slot) }
  })
}

/** Removes the piece in one position. A binding with no bound piece left ends. */
export function removeCovenantPiece(
  roster: UserRoster,
  covenantId: string,
  copyId: string,
  slot: CovenantPiece['slot']
): UserRoster {
  return withPieces(roster, covenantId, copyId, (copy) => {
    const before = copy.pieces ?? []
    const pieces = before.filter((p) => p.slot !== slot)
    const flagged = before.some((p) => p.bound !== undefined)
    const stillBound = pieces.some((p) => pieceIsBound(copy, p))
    return { ...copy, pieces, boundTo: flagged && !stillBound ? undefined : copy.boundTo }
  })
}

/**
 * Binds one piece to the Awakener wearing it, or unbinds it. The copy counts
 * as bound to that Awakener for as long as one of its pieces is.
 */
export function setPieceBound(
  roster: UserRoster,
  covenantId: string,
  copyId: string,
  slot: CovenantPiece['slot'],
  bound: boolean,
  awakenerId: string
): UserRoster {
  return withPieces(roster, covenantId, copyId, (copy) => {
    if (!(copy.pieces ?? []).some((p) => p.slot === slot)) return copy
    const pieces = (copy.pieces ?? []).map((p) => ({
      ...p,
      bound: p.slot === slot ? bound : pieceIsBound(copy, p),
    }))
    return { ...copy, pieces, boundTo: pieces.some((p) => p.bound) ? awakenerId : undefined }
  })
}

// ---------------------------------------------------------------------------
// Wearing a set
// ---------------------------------------------------------------------------

/** Whether `copy` is on an owned Awakener other than `awakenerId`. */
function onSomeoneElse(roster: UserRoster, copy: CovenantCopy, awakenerId: string): boolean {
  return !!copy.wornBy && copy.wornBy !== awakenerId && !!roster.awakeners[copy.wornBy]?.owned
}

/** A copy worn as a second set, beside the wearer's main set. */
const isSecond = (copy: CovenantCopy): boolean => copy.wornSlots !== undefined

function wornCopy(
  roster: UserRoster,
  awakenerId: string,
  second: boolean
): { covenantId: string; copy: CovenantCopy } | undefined {
  for (const [covenantId, entry] of Object.entries(roster.covenants)) {
    const copy = copiesAvailableTo(entry, awakenerId).find(
      (c) => c.wornBy === awakenerId && isSecond(c) === second
    )
    if (copy) return { covenantId, copy }
  }
  return undefined
}

/**
 * The set an Awakener wears, and which copy of it. With two sets on, the main
 * one. A second set left without a main set counts as the main one.
 */
export function wornCovenant(
  roster: UserRoster,
  awakenerId: string
): { covenantId: string; copy: CovenantCopy } | undefined {
  return wornCopy(roster, awakenerId, false) ?? wornCopy(roster, awakenerId, true)
}

/** The second set of an Awakener who mixes two, and which copy of it. */
export function secondCovenant(
  roster: UserRoster,
  awakenerId: string
): { covenantId: string; copy: CovenantCopy } | undefined {
  return wornCopy(roster, awakenerId, false) ? wornCopy(roster, awakenerId, true) : undefined
}

/** The copies of a set an Awakener could put on: not bound to or worn by somebody else. */
export function freeCopies(
  roster: UserRoster,
  covenantId: string,
  awakenerId: string
): CovenantCopy[] {
  return copiesAvailableTo(getCovenantEntry(roster, covenantId), awakenerId).filter(
    (c) => !onSomeoneElse(roster, c, awakenerId)
  )
}

/**
 * The copy of a set an Awakener would put on: the one they already wear, then
 * one bound to them, then a free one. Undefined when the set is not owned or
 * every copy is worn by or bound to someone else.
 */
export function wearableCopy(
  roster: UserRoster,
  covenantId: string,
  awakenerId: string
): CovenantCopy | undefined {
  const open = freeCopies(roster, covenantId, awakenerId)
  return (
    open.find((c) => c.wornBy === awakenerId) ??
    open.find((c) => c.boundTo === awakenerId) ??
    open[0]
  )
}

/** Who holds the copies of a set that `awakenerId` cannot put on. */
export function covenantHolders(
  roster: UserRoster,
  covenantId: string,
  awakenerId: string
): { worn: string[]; bound: string[] } {
  const worn: string[] = []
  const bound: string[] = []
  for (const c of covenantCopies(getCovenantEntry(roster, covenantId))) {
    if (c.boundTo && c.boundTo !== awakenerId) bound.push(c.boundTo)
    else if (onSomeoneElse(roster, c, awakenerId)) worn.push(c.wornBy as string)
  }
  return { worn, bound }
}

/** Changes the copies an Awakener wears, across every set. The copies keep their pieces. */
function mapWorn(
  roster: UserRoster,
  awakenerId: string,
  change: (copy: CovenantCopy, covenantId: string) => CovenantCopy
): UserRoster {
  let next = roster
  for (const [covenantId, entry] of Object.entries(roster.covenants)) {
    const copies = covenantCopies(entry)
    if (!copies.some((c) => c.wornBy === awakenerId)) continue
    next = setCovenantEntry(next, covenantId, {
      copies: copies.map((c) => (c.wornBy === awakenerId ? change(c, covenantId) : c)),
    })
  }
  return next
}

const off = (copy: CovenantCopy): CovenantCopy => ({ ...copy, wornBy: undefined, wornSlots: undefined })

/** Takes off everything an Awakener wears. The copies keep their pieces. */
export function takeOffCovenant(roster: UserRoster, awakenerId: string): UserRoster {
  return mapWorn(roster, awakenerId, off)
}

/**
 * Takes one set off an Awakener. With the main set gone, a second set becomes
 * the main one and fills all six positions.
 */
export function takeOffSet(roster: UserRoster, awakenerId: string, covenantId: string): UserRoster {
  const wasMain = wornCovenant(roster, awakenerId)?.covenantId === covenantId
  return mapWorn(roster, awakenerId, (c, id) =>
    id === covenantId ? off(c) : wasMain ? { ...c, wornSlots: undefined } : c
  )
}

/**
 * Puts a set on an Awakener as their main set, taking off the main set they
 * wore. A second set stays on, unless it is the set being put on, which then
 * becomes the main one. Nothing changes when no copy of the set is free for
 * them.
 */
export function wearCovenant(
  roster: UserRoster,
  covenantId: string,
  awakenerId: string
): UserRoster {
  const copy = wearableCopy(roster, covenantId, awakenerId)
  if (!copy) return roster
  return putOn(roster, covenantId, copy.id, awakenerId)
}

/** Makes one copy an Awakener's main set. A second set of another kind stays on. */
function putOn(
  roster: UserRoster,
  covenantId: string,
  copyId: string,
  awakenerId: string
): UserRoster {
  const cleared = mapWorn(roster, awakenerId, (c, id) =>
    isSecond(c) && id !== covenantId ? c : off(c)
  )
  const copies = covenantCopies(getCovenantEntry(cleared, covenantId)).map((c) =>
    c.id === copyId ? { ...c, wornBy: awakenerId, wornSlots: undefined } : c
  )
  return setCovenantEntry(cleared, covenantId, { copies })
}

/**
 * Puts one exact copy on an Awakener as their main set, moving it off whoever
 * wore it, or takes it off with no Awakener given. Nothing changes for an
 * Awakener who is not owned, or for a copy bound to somebody else.
 */
export function wearCopy(
  roster: UserRoster,
  covenantId: string,
  copyId: string,
  awakenerId: string | undefined
): UserRoster {
  const copy = covenantCopies(getCovenantEntry(roster, covenantId)).find((c) => c.id === copyId)
  if (!copy || copy.wornBy === awakenerId) return roster
  const freed = copy.wornBy ? takeOffSet(roster, copy.wornBy, covenantId) : roster
  if (!awakenerId) return freed
  if (!roster.awakeners[awakenerId]?.owned) return roster
  if (copy.boundTo && copy.boundTo !== awakenerId) return roster
  return putOn(freed, covenantId, copyId, awakenerId)
}

/** The positions a second set starts on. Any position can be moved afterwards. */
export const SECOND_SET_SLOTS = [4, 5, 6]

/**
 * Puts a second set on an Awakener, for mixing pieces of two sets. It takes
 * over the positions of the second set they wore, or IV, V and VI. Nothing
 * changes without a main set, for the main set itself, or when no copy is free.
 * With `copyId` it is that exact copy, as long as it is free for them.
 */
export function wearSecondCovenant(
  roster: UserRoster,
  covenantId: string,
  awakenerId: string,
  copyId?: string
): UserRoster {
  const main = wornCovenant(roster, awakenerId)
  if (!main || main.covenantId === covenantId) return roster
  const copy = copyId
    ? freeCopies(roster, covenantId, awakenerId).find((c) => c.id === copyId)
    : wearableCopy(roster, covenantId, awakenerId)
  if (!copy) return roster
  const slots = secondCovenant(roster, awakenerId)?.copy.wornSlots ?? SECOND_SET_SLOTS
  const cleared = mapWorn(roster, awakenerId, (c) => (isSecond(c) ? off(c) : c))
  const copies = covenantCopies(getCovenantEntry(cleared, covenantId)).map((c) =>
    c.id === copy.id ? { ...c, wornBy: awakenerId, wornSlots: slots } : c
  )
  return setCovenantEntry(cleared, covenantId, { copies })
}

/**
 * Says which of an Awakener's two sets fills a position. Nothing changes for
 * an Awakener who wears one set, or for a set they do not wear.
 */
export function setPieceSet(
  roster: UserRoster,
  awakenerId: string,
  slot: number,
  covenantId: string
): UserRoster {
  const main = wornCovenant(roster, awakenerId)
  const second = secondCovenant(roster, awakenerId)
  if (!main || !second || (covenantId !== main.covenantId && covenantId !== second.covenantId)) {
    return roster
  }
  const others = (second.copy.wornSlots ?? []).filter((s) => s !== slot)
  const wornSlots = covenantId === second.covenantId ? [...others, slot].sort((a, b) => a - b) : others
  const copies = covenantCopies(getCovenantEntry(roster, second.covenantId)).map((c) =>
    c.id === second.copy.id ? { ...c, wornSlots } : c
  )
  return setCovenantEntry(roster, second.covenantId, { copies })
}

export interface WornSlot {
  slot: CovenantPiece['slot']
  /** The set that fills this position, and which copy of it. */
  covenantId: string
  copyId: string
  /** The piece entered there, if any. */
  piece?: CovenantPiece
  bound: boolean
}

export interface WornLoadout {
  main: { covenantId: string; copy: CovenantCopy }
  second?: { covenantId: string; copy: CovenantCopy }
  /** The six positions, each from the set that fills it. */
  slots: WornSlot[]
  /** A stand-in copy holding the worn pieces, for anything that judges six pieces together. */
  merged: CovenantCopy
}

/** One copy on its own as six positions, for entering its pieces with nobody wearing it. */
export function copyLoadout(covenantId: string, copy: CovenantCopy): WornLoadout {
  const slots = ([1, 2, 3, 4, 5, 6] as const).map((slot): WornSlot => {
    const piece = copy.pieces?.find((p) => p.slot === slot)
    return {
      slot,
      covenantId,
      copyId: copy.id,
      piece,
      bound: piece ? pieceIsBound(copy, piece) : false,
    }
  })
  return { main: { covenantId, copy }, slots, merged: copy }
}

/** What an Awakener wears, position by position, across one set or two. */
export function wornLoadout(roster: UserRoster, awakenerId: string): WornLoadout | undefined {
  const main = wornCovenant(roster, awakenerId)
  if (!main) return undefined
  const second = secondCovenant(roster, awakenerId)
  const slots = ([1, 2, 3, 4, 5, 6] as const).map((slot): WornSlot => {
    const from = second?.copy.wornSlots?.includes(slot) ? second : main
    const piece = from.copy.pieces?.find((p) => p.slot === slot)
    return {
      slot,
      covenantId: from.covenantId,
      copyId: from.copy.id,
      piece,
      bound: piece ? pieceIsBound(from.copy, piece) : false,
    }
  })
  return {
    main,
    second,
    slots,
    merged: {
      id: main.copy.id,
      threePieceComplete: false,
      sixPieceComplete: false,
      completionPercent: 0,
      pieces: slots.flatMap((s) => (s.piece ? [{ ...s.piece, bound: s.bound }] : [])),
    },
  }
}

function nextCopyOrdinal(copies: CovenantCopy[]): number {
  const used = copies
    .map((c) => Number(/copy-(\d+)$/.exec(c.id)?.[1] ?? 0))
    .filter((n) => Number.isFinite(n))
  return (used.length ? Math.max(...used) : 0) + 1
}

export function setCovenantEntry(
  roster: UserRoster,
  covenantId: string,
  entry: Partial<CovenantEntry>
): UserRoster {
  const current = getCovenantEntry(roster, covenantId)
  return {
    ...roster,
    covenants: {
      ...roster.covenants,
      [covenantId]: { ...current, ...entry },
    },
  }
}

export function getOwnedCovenantIds(roster: UserRoster): string[] {
  return Object.entries(roster.covenants)
    .filter(([, entry]) => entry.owned)
    .map(([id]) => id)
}

// ---------------------------------------------------------------------------
// Posse helpers
// ---------------------------------------------------------------------------

export function getPosseEntry(
  roster: UserRoster,
  posseId: string
): PosseEntry {
  return roster.posses[posseId] ?? { ...DEFAULT_POSSE_ENTRY }
}

export function setPosseEntry(
  roster: UserRoster,
  posseId: string,
  entry: Partial<PosseEntry>
): UserRoster {
  const current = getPosseEntry(roster, posseId)
  return {
    ...roster,
    posses: {
      ...roster.posses,
      [posseId]: { ...current, ...entry },
    },
  }
}

export function setPosseUnlocked(
  roster: UserRoster,
  posseId: string,
  unlocked: boolean
): UserRoster {
  return setPosseEntry(roster, posseId, { unlocked })
}

export function getUnlockedPosseIds(roster: UserRoster): string[] {
  return Object.entries(roster.posses)
    .filter(([, entry]) => entry.unlocked)
    .map(([id]) => id)
}

export function getUnlockedPosseCount(roster: UserRoster): number {
  return getUnlockedPosseIds(roster).length
}

// ---------------------------------------------------------------------------
// Settings helpers
// ---------------------------------------------------------------------------

export function setArcRuleset(
  roster: UserRoster,
  arcRuleset: ArcRuleset
): UserRoster {
  return {
    ...roster,
    settings: { ...roster.settings, arcRuleset },
  }
}

export function setKeeperLevel(
  roster: UserRoster,
  keeperLevel: number
): UserRoster {
  return { ...roster, keeperLevel }
}

/** Set how many of an acquisition item the player holds. */
export function setCurrency(
  roster: UserRoster,
  slug: string,
  count: number
): UserRoster {
  const next = { ...(roster.currencies ?? {}) }
  // Drop zeroes rather than storing them, so an exported roster stays small
  // and a future rename of a slug leaves no dead keys behind.
  if (count > 0) next[slug] = count
  else delete next[slug]
  return { ...roster, currencies: next }
}

// ---------------------------------------------------------------------------
// Stats / summary
// ---------------------------------------------------------------------------

export function getRosterSummary(roster: UserRoster) {
  const ownedAwakeners = getOwnedAwakenerIds(roster).length
  const ownedWheels = getOwnedWheelIds(roster).length
  const ownedCovenants = getOwnedCovenantIds(roster).length
  const unlockedPosses = getUnlockedPosseCount(roster)

  return {
    ownedAwakeners,
    ownedWheels,
    ownedCovenants,
    unlockedPosses,
  }
}
// ---------------------------------------------------------------------------
// Bulk ownership (own all / own none) — used by the roster tab toggles.
// Set `owned` for an explicit list of ids, leaving every other field intact.
// ---------------------------------------------------------------------------

export function setAllAwakenersOwned(
  roster: UserRoster,
  ids: string[],
  owned: boolean
): UserRoster {
  const awakeners = { ...roster.awakeners }
  for (const id of ids) {
    // "Own none" leaves the four starters owned.
    if (!owned && isStarterAwakener(id)) continue
    awakeners[id] = { ...getAwakenerEntry(roster, id), owned }
  }
  return { ...roster, awakeners }
}

export function setAllWheelsOwned(
  roster: UserRoster,
  ids: string[],
  owned: boolean
): UserRoster {
  const wheels = { ...roster.wheels }
  for (const id of ids) {
    wheels[id] = { ...getWheelEntry(roster, id), owned }
  }
  return { ...roster, wheels }
}

export function setAllCovenantsOwned(
  roster: UserRoster,
  ids: string[],
  owned: boolean
): UserRoster {
  const covenants = { ...roster.covenants }
  for (const id of ids) {
    covenants[id] = { ...getCovenantEntry(roster, id), owned }
  }
  return { ...roster, covenants }
}

export function setAllPossesUnlocked(
  roster: UserRoster,
  ids: string[],
  unlocked: boolean
): UserRoster {
  const posses = { ...roster.posses }
  for (const id of ids) {
    posses[id] = { ...getPosseEntry(roster, id), unlocked }
  }
  return { ...roster, posses }
}