/** Covenant goals: which stats a character wants, per slot and per substat line.

Data lives in annotations/covenant-stats.json as ordered tiers per role. Tiers
become weights, the weights pick a main stat for each of the six slots, and the
same weights score a piece's substats (Fit %). Completion % is the game's own
stat-agnostic measure: piece level plus substat levels.

Client-safe: imports JSON directly, no fs. **/

import raw from '@/annotations/covenant-stats.json'
import { SUBSTAT_LABEL, type SubstatKey } from './substats'

export type CovenantRole = 'dps' | 'support'
export type Tiers = SubstatKey[][]

interface Entry {
  name: string
  dps?: Tiers
  support?: Tiers
  /**
   * From E1 these stats join the tier at `tier`. With `alone` they become a
   * tier of their own at that position, above the tier that was there.
   */
  e1?: { stats: SubstatKey[]; tier: number; alone?: boolean }
  pureChaos?: SubstatKey[]
  avoid?: SubstatKey[]
  note?: string
}

const DATA = raw as unknown as Record<string, Entry | string>

/** Main-stat options per slot (I–VI), as the game rolls them. */
export const SLOT_MAIN_STATS: Record<1 | 2 | 3 | 4 | 5 | 6, SubstatKey[]> = {
  1: ['CRIT_RATE', 'CRIT_DMG', 'ALIEMUS_REGEN', 'KEYFLARE_REGEN'],
  2: ['CRIT_RATE', 'CRIT_DMG', 'REALM_MASTERY', 'SIGIL_YIELD'],
  3: ['CRIT_RATE', 'CRIT_DMG', 'DMG_AMP', 'DEATH_RESISTANCE'],
  4: ['ALIEMUS_REGEN', 'KEYFLARE_REGEN', 'REALM_MASTERY', 'SIGIL_YIELD'],
  5: ['ALIEMUS_REGEN', 'KEYFLARE_REGEN', 'DMG_AMP', 'DEATH_RESISTANCE'],
  6: ['REALM_MASTERY', 'SIGIL_YIELD', 'DMG_AMP', 'DEATH_RESISTANCE'],
}
export type Slot = keyof typeof SLOT_MAIN_STATS
export const SLOTS: Slot[] = [1, 2, 3, 4, 5, 6]

/** Weight by tier position. Tier 1 = 1, falling off after that. */
export const TIER_WEIGHTS = [1, 0.6, 0.35, 0.2, 0.1]

/** Tie-break and fallback order when nothing in a slot is wanted. */
export const FILLER_ORDER: SubstatKey[] = [
  'KEYFLARE_REGEN',
  'DEATH_RESISTANCE',
  'DMG_AMP',
  'CRIT_DMG',
  'CRIT_RATE',
  'SIGIL_YIELD',
  'REALM_MASTERY',
  'ALIEMUS_REGEN',
]

export const MAX_PIECE_LEVEL = 12
export const MAX_SUBSTAT_LEVEL = 8
/** A +12 main stat is worth this many substat levels; binding adds half again. */
export const MAIN_STAT_UNITS = 20
export const BIND_MULTIPLIER = 1.5

export interface GoalContext {
  /** Enlighten level (E0 = 0). Unlocks e1 stats at 1+. */
  enlighten?: number
  /** Every member of the team is Chaos. */
  pureChaos?: boolean
}

export function covenantEntry(awakenerId: string): Entry | null {
  const e = DATA[awakenerId]
  return e && typeof e === 'object' ? e : null
}

/** Roles this awakener has stat data for. */
export function covenantRoles(awakenerId: string): CovenantRole[] {
  const e = covenantEntry(awakenerId)
  if (!e) return []
  return (['dps', 'support'] as const).filter((r) => e[r]?.length)
}

/** Ordered tiers after E1 and team rules. Falls back to the other role. */
export function statTiers(
  awakenerId: string,
  role: CovenantRole,
  ctx: GoalContext = {}
): Tiers {
  const e = covenantEntry(awakenerId)
  if (!e) return [['KEYFLARE_REGEN'], ['DEATH_RESISTANCE']]
  const base = e[role] ?? e[role === 'dps' ? 'support' : 'dps'] ?? []
  const tiers = base.map((t) => [...t])
  const place = (stats: SubstatKey[], tier: number) => {
    for (const s of stats) {
      for (const t of tiers) {
        const i = t.indexOf(s)
        if (i >= 0) t.splice(i, 1)
      }
    }
    const idx = Math.max(0, tier - 1)
    while (tiers.length <= idx) tiers.push([])
    tiers[idx].push(...stats)
  }
  if (e.e1 && (ctx.enlighten ?? 0) >= 1) {
    if (e.e1.alone) {
      for (const t of tiers) {
        for (const s of e.e1.stats) {
          const i = t.indexOf(s)
          if (i >= 0) t.splice(i, 1)
        }
      }
      tiers.splice(Math.max(0, e.e1.tier - 1), 0, [...e.e1.stats])
    } else {
      place(e.e1.stats, e.e1.tier)
    }
  }
  if (e.pureChaos && ctx.pureChaos) place(e.pureChaos, 1)
  return tiers.filter((t) => t.length)
}

/** Weight per stat, 0 for unwanted or avoided stats. */
export function statWeights(
  awakenerId: string,
  role: CovenantRole,
  ctx: GoalContext = {}
): Record<SubstatKey, number> {
  const w = Object.fromEntries(FILLER_ORDER.map((k) => [k, 0])) as Record<SubstatKey, number>
  statTiers(awakenerId, role, ctx).forEach((tier, i) => {
    for (const s of tier) w[s] = Math.max(w[s], TIER_WEIGHTS[i] ?? 0.05)
  })
  for (const s of covenantEntry(awakenerId)?.avoid ?? []) w[s] = 0
  return w
}

export interface SlotGoal {
  slot: Slot
  main: SubstatKey
  /** Other options in the slot that are equally good. */
  alternates: SubstatKey[]
  /** No option in this slot is wanted; main is a filler pick. */
  filler: boolean
}

function byWeight(w: Record<SubstatKey, number>) {
  return (a: SubstatKey, b: SubstatKey) =>
    w[b] - w[a] || FILLER_ORDER.indexOf(a) - FILLER_ORDER.indexOf(b)
}

/** Best main stat for each of the six slots. */
export function slotGoals(
  awakenerId: string,
  role: CovenantRole,
  ctx: GoalContext = {}
): SlotGoal[] {
  const w = statWeights(awakenerId, role, ctx)
  const avoid = covenantEntry(awakenerId)?.avoid ?? []
  return SLOTS.map((slot) => {
    const opts = [...SLOT_MAIN_STATS[slot]].sort(byWeight(w))
    const filler = w[opts[0]] === 0
    const pick = filler ? opts.find((o) => !avoid.includes(o)) ?? opts[0] : opts[0]
    return {
      slot,
      main: pick,
      alternates: opts.filter((o) => o !== pick && w[o] > 0 && w[o] === w[pick]),
      filler,
    }
  })
}

/** Substats worth rolling for, best first. */
export function substatGoals(
  awakenerId: string,
  role: CovenantRole,
  ctx: GoalContext = {}
): SubstatKey[] {
  const w = statWeights(awakenerId, role, ctx)
  return FILLER_ORDER.filter((k) => w[k] > 0).sort(byWeight(w))
}

// ── Pieces ──────────────────────────────────────────────────────────────────

export interface PieceInput {
  slot: Slot
  main: SubstatKey
  level: number
  substats: Array<{ stat: SubstatKey; level: number }>
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** The game's completion: piece level plus substat levels, stat-agnostic. */
export function pieceCompletion(p: Pick<PieceInput, 'level' | 'substats'>): number {
  const got =
    clamp(p.level, 0, MAX_PIECE_LEVEL) +
    p.substats.slice(0, 3).reduce((s, x) => s + clamp(x.level, 0, MAX_SUBSTAT_LEVEL), 0)
  return got / (MAX_PIECE_LEVEL + 3 * MAX_SUBSTAT_LEVEL)
}

export function setCompletion(pieces: Array<Pick<PieceInput, 'level' | 'substats'>>): number {
  if (!pieces.length) return 0
  return pieces.reduce((s, p) => s + pieceCompletion(p), 0) / 6
}

/** Fit: how well the stats suit the character, ignoring piece level. 0–1. */
export function pieceFit(
  p: PieceInput,
  awakenerId: string,
  role: CovenantRole,
  ctx: GoalContext = {},
  bound = false
): number {
  const w = statWeights(awakenerId, role, ctx)
  const mainUnits = MAIN_STAT_UNITS * (bound ? BIND_MULTIPLIER : 1)
  const bestMain = Math.max(...SLOT_MAIN_STATS[p.slot].map((s) => w[s]))
  const topSubs = Object.values(w)
    .sort((a, b) => b - a)
    .slice(0, 3)
  const max = bestMain * mainUnits + topSubs.reduce((s, x) => s + x * MAX_SUBSTAT_LEVEL, 0)
  if (max === 0) return 1
  const got =
    w[p.main] * mainUnits +
    p.substats.slice(0, 3).reduce((s, x) => s + w[x.stat] * clamp(x.level, 0, MAX_SUBSTAT_LEVEL), 0)
  return clamp(got / max, 0, 1)
}

export type LineAdvice = 'keep' | 'lock' | 'reroll'

export interface RerollAdvice {
  lines: LineAdvice[]
  /** Main stat is unwanted; rerolling cannot fix it. */
  replacePiece: boolean
  summary: string
}

/**
 * Lock up to two lines worth keeping and reroll the rest. A line is worth
 * keeping when its stat is wanted and its level is at least half the max.
 */
export function rerollAdvice(
  p: PieceInput,
  awakenerId: string,
  role: CovenantRole,
  ctx: GoalContext = {}
): RerollAdvice {
  const w = statWeights(awakenerId, role, ctx)
  const best = Math.max(...SLOT_MAIN_STATS[p.slot].map((s) => w[s]))
  const replacePiece = best > 0 && w[p.main] < best * 0.6
  const score = p.substats.map((x) => w[x.stat] * x.level)
  const good = p.substats.map((x) => w[x.stat] >= 0.35 && x.level >= MAX_SUBSTAT_LEVEL / 2)
  const lines: LineAdvice[] = p.substats.map(() => 'reroll')
  const keepIdx = good
    .map((g, i) => (g ? i : -1))
    .filter((i) => i >= 0)
    .sort((a, b) => score[b] - score[a])
  if (keepIdx.length === p.substats.length) {
    lines.fill('keep')
  } else {
    for (const i of keepIdx.slice(0, 2)) lines[i] = 'lock'
  }
  const rerolls = lines.filter((l) => l === 'reroll').length
  const summary = replacePiece
    ? `Main stat ${SUBSTAT_LABEL[p.main]} doesn't suit this build. Look for a different piece.`
    : rerolls === 0
      ? 'Substats are good. Keep this piece.'
      : `Reroll ${rerolls} line${rerolls > 1 ? 's' : ''}${
          lines.includes('lock') ? ` and lock ${lines.filter((l) => l === 'lock').length}` : ''
        }.`
  return { lines, replacePiece, summary }
}

export function covenantNote(awakenerId: string): string | undefined {
  return covenantEntry(awakenerId)?.note
}
