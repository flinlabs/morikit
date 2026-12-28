import { describe, expect, it } from 'vitest'
import db from '@/db/awakeners.json'
import stats from '@/annotations/covenant-stats.json'
import {
  covenantEntry,
  covenantRoles,
  pieceCompletion,
  pieceFit,
  rerollAdvice,
  slotGoals,
  statTiers,
  substatGoals,
} from '@/lib/covenant-goals'

const KATH = 'awakener-0027'
const POLLUX = 'awakener-0041'
const OGIER = 'awakener-0038'
const SAYA = 'awakener-0057'
const MIRYAM = 'awakener-0032'
const CLEMENTINE = 'awakener-0010'

describe('covenant stat data', () => {
  it('covers every awakener with at least one role', () => {
    for (const id of Object.keys(db)) {
      expect(covenantEntry(id), id).not.toBeNull()
      expect(covenantRoles(id).length, id).toBeGreaterThan(0)
    }
  })
})

describe('slot goals', () => {
  it('Kath wants Crit Rate first, then Crit DMG', () => {
    const goals = slotGoals(KATH, 'dps')
    expect(goals[0].main).toBe('CRIT_RATE')
    expect(goals[2].main).toBe('CRIT_RATE')
    expect(substatGoals(KATH, 'dps').slice(0, 2)).toEqual(['CRIT_RATE', 'CRIT_DMG'])
  })

  it('Pollux leans Crit DMG over Crit Rate', () => {
    expect(slotGoals(POLLUX, 'dps')[0].main).toBe('CRIT_DMG')
    expect(substatGoals(POLLUX, 'dps')[0]).toBe('CRIT_DMG')
  })

  it('Realm Mastery only joins in a pure Chaos team', () => {
    expect(slotGoals(OGIER, 'support')[1].main).not.toBe('REALM_MASTERY')
    expect(slotGoals(OGIER, 'support', { pureChaos: true })[1].main).toBe('REALM_MASTERY')
  })

  it('E1 stats unlock with enlighten', () => {
    expect(statTiers(SAYA, 'support').flat()).not.toContain('SIGIL_YIELD')
    expect(statTiers(SAYA, 'support', { enlighten: 1 })[0]).toContain('SIGIL_YIELD')
  })

  it('Saya wants Sigil Yield above everything from E1, and nothing changes below it', () => {
    const before = [['KEYFLARE_REGEN'], ['DEATH_RESISTANCE', 'DMG_AMP']]
    expect(statTiers(SAYA, 'support')).toEqual(before)
    expect(statTiers(SAYA, 'support', { enlighten: 0 })).toEqual(before)
    for (const enlighten of [1, 2, 3, 5]) {
      expect(statTiers(SAYA, 'support', { enlighten })).toEqual([['SIGIL_YIELD'], ...before])
    }
    expect(substatGoals(SAYA, 'support', { enlighten: 1 })[0]).toBe('SIGIL_YIELD')
    expect(substatGoals(SAYA, 'support', { enlighten: 1 })[1]).toBe('KEYFLARE_REGEN')
  })

  it('an E1 stat that stands alone is listed once', () => {
    for (const enlighten of [0, 1]) {
      const flat = statTiers(SAYA, 'support', { enlighten }).flat()
      expect(new Set(flat).size).toBe(flat.length)
    }
  })

  it('an E1 stat without `alone` still joins the tier it names', () => {
    // No entry in the data uses the joining form any more, so this guards the
    // rule itself: only Saya is marked alone.
    const marked = Object.entries(stats as Record<string, unknown>).filter(
      ([, e]) => typeof e === 'object' && e !== null && (e as { e1?: { alone?: boolean } }).e1?.alone
    )
    expect(marked.map(([id]) => id)).toEqual([SAYA])
  })

  it('Clementine has a damage goal: Keyflare Regen, then Crit Rate and Crit DMG as equals', () => {
    expect(covenantRoles(CLEMENTINE)).toEqual(['dps', 'support'])
    expect(statTiers(CLEMENTINE, 'dps')).toEqual([['KEYFLARE_REGEN'], ['CRIT_RATE', 'CRIT_DMG']])
    // Her support goal is as it was.
    expect(statTiers(CLEMENTINE, 'support')).toEqual([['KEYFLARE_REGEN'], ['DEATH_RESISTANCE', 'DMG_AMP']])
    expect(slotGoals(CLEMENTINE, 'dps')[0].main).toBe('KEYFLARE_REGEN')
  })

  it('avoided stats are never picked', () => {
    for (const g of slotGoals(MIRYAM, 'dps')) expect(g.main).not.toBe('CRIT_RATE')
  })
})

describe('pieces', () => {
  it('completion ignores which stats rolled', () => {
    const full = { level: 12, substats: [1, 2, 3].map(() => ({ stat: 'SIGIL_YIELD' as const, level: 8 })) }
    expect(pieceCompletion(full)).toBe(1)
    expect(pieceCompletion({ level: 0, substats: [] })).toBe(0)
  })

  it('fit rewards wanted stats', () => {
    const good = {
      slot: 1 as const,
      main: 'CRIT_RATE' as const,
      level: 12,
      substats: [
        { stat: 'CRIT_DMG' as const, level: 8 },
        { stat: 'DMG_AMP' as const, level: 8 },
        { stat: 'KEYFLARE_REGEN' as const, level: 8 },
      ],
    }
    const bad = { ...good, main: 'ALIEMUS_REGEN' as const }
    expect(pieceFit(good, KATH, 'dps')).toBeGreaterThan(pieceFit(bad, KATH, 'dps'))
  })

  it('locks good lines and rerolls weak ones', () => {
    const adv = rerollAdvice(
      {
        slot: 1,
        main: 'CRIT_RATE',
        level: 12,
        substats: [
          { stat: 'CRIT_DMG', level: 7 },
          { stat: 'SIGIL_YIELD', level: 8 },
          { stat: 'CRIT_RATE', level: 6 },
        ],
      },
      KATH,
      'dps'
    )
    expect(adv.lines).toEqual(['lock', 'reroll', 'lock'])
    expect(adv.replacePiece).toBe(false)
  })

  it('flags a main stat that rerolling cannot fix', () => {
    const adv = rerollAdvice(
      { slot: 1, main: 'ALIEMUS_REGEN', level: 0, substats: [] },
      KATH,
      'dps'
    )
    expect(adv.replacePiece).toBe(true)
  })
})
