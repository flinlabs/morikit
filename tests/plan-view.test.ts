import { describe, it, expect } from 'vitest'
import * as db from '@/lib/db'
import { buildMetaAdvice, type PullTarget } from '@/lib/pull-advice'
import { copyCount, nameList, pullRow, roleGapText } from '@/lib/plan-view'
import { randomRoster } from './helpers'

/* ---------------------------------------------------------------------------
   Plan: the wording of "Pull or enlighten next".
--------------------------------------------------------------------------- */

const target = (over: Partial<PullTarget>): PullTarget => ({
  kind: 'enlighten',
  targetSlot: 'OE',
  currentSlot: 'E1',
  awakenerId: 'awakener-x',
  name: 'Aurita',
  realm: 'AEQUOR',
  type: 'ASSAULT',
  tier: 'A',
  delta: 0.3,
  entryPoint: 'E0',
  stoppingPoint: 'OE',
  bestTeam: {
    awakenerIds: ['awakener-x', 'b', 'c', 'd'],
    awakenerNames: ['Aurita', 'Corposant', 'Faros', 'Doll: Inferno'],
    score: 1.6,
  },
  reasons: [],
  ...over,
})

describe('small wording helpers', () => {
  it('lists names', () => {
    expect(nameList([])).toBe('')
    expect(nameList(['A'])).toBe('A')
    expect(nameList(['A', 'B'])).toBe('A and B')
    expect(nameList(['A', 'B', 'C'])).toBe('A, B and C')
  })

  it('counts copies', () => {
    expect(copyCount(1)).toBe('1 copy')
    expect(copyCount(6)).toBe('6 copies')
  })

  it('names the roles nobody covers', () => {
    expect(roleGapText([])).toBe('')
    expect(roleGapText([{ label: 'healer' }, { label: 'shielder' }])).toBe(
      'No built Awakener in your roster covers: healer, shielder.'
    )
  })
})

describe('a row for an Awakener you own', () => {
  it('says the step and how many copies it takes', () => {
    const row = pullRow(target({}), { slot: 'E1', copies: 0 })
    expect(row.owned).toBe(true)
    expect(row.action).toBe('Enlighten from E1 to OE, 6 copies.')
    expect(row.reasons).toEqual([
      'One breakpoint away.',
      'Plays with Corposant, Faros and Doll: Inferno.',
    ])
    expect(row.stop).toBe('Stopping point: OE.')
  })

  it('counts from the copies held past a named step', () => {
    const row = pullRow(target({ currentSlot: 'E3' }), { slot: 'E3', copies: 2 })
    expect(row.action).toBe('Enlighten from +2 to OE, 2 copies.')
  })

  it('says so when they are below the step they need', () => {
    const row = pullRow(target({ currentSlot: 'E0', targetSlot: 'E3', entryPoint: 'E3' }), {
      slot: 'E0',
      copies: 0,
    })
    expect(row.action).toBe('Enlighten from E0 to E3, 3 copies.')
    expect(row.reasons[0]).toBe('At E0, below the E3 they need.')
  })
})

describe('a row for an Awakener you would pull', () => {
  it('counts the copies from none', () => {
    const row = pullRow(
      target({ kind: 'acquire', currentSlot: undefined, targetSlot: 'E2', entryPoint: 'E2' })
    )
    expect(row.owned).toBe(false)
    expect(row.action).toBe('Pull to E2, 3 copies.')
    expect(row.reasons).toEqual([
      'Fits a team with Corposant, Faros and Doll: Inferno.',
      'Needs E2 to work well.',
    ])
  })

  it('is one copy when they work at E0', () => {
    const row = pullRow(
      target({ kind: 'acquire', currentSlot: undefined, targetSlot: 'E0', entryPoint: 'E0' })
    )
    expect(row.action).toBe('Pull, 1 copy.')
    expect(row.reasons.at(-1)).toBe('Works at E0.')
  })

  it('keeps the role it would cover, in the game’s word for a character', () => {
    const row = pullRow(
      target({
        kind: 'acquire',
        targetSlot: 'E0',
        reasons: ['Covers healer, which no built character in your roster covers'],
      })
    )
    expect(row.reasons).toContain('Covers healer, which no built Awakener in your roster covers.')
  })
})

describe('the gain and the route', () => {
  it('shows the gain on the 0 to 1 scale, and nothing when it rounds to zero', () => {
    expect(pullRow(target({ delta: 0.3 })).gain).toBe('+0.09')
    expect(pullRow(target({ delta: 0.01 })).gain).toBe('')
    expect(pullRow(target({ delta: 0 })).gain).toBe('')
    expect(pullRow(target({ delta: -3 })).gain).toBe('')
  })

  it('ends the route as a sentence, and leaves it out when there is none', () => {
    expect(pullRow(target({ route: 'You hold 1× Prototype Horizon' })).route).toBe(
      'You hold 1× Prototype Horizon.'
    )
    expect(pullRow(target({})).route).toBe('')
    expect(pullRow(target({ stoppingPoint: undefined })).stop).toBe('')
  })
})

describe('rows built from real advice', () => {
  const advice = (seed: number) => {
    const roster = randomRoster(seed)
    return {
      roster,
      targets: buildMetaAdvice(
        db.getAwakeners(),
        db.getWheels(),
        db.getBisData(),
        db.getMetaTeams().teams,
        roster,
        db.getWheelStarFloors(),
        db.getPosses(),
        db.getAcquisitionCatalog()
      ).pullTargets,
    }
  }

  it('never show a tier or where a note came from', () => {
    for (const seed of [3, 9, 21]) {
      const { roster, targets } = advice(seed)
      expect(targets.length).toBeGreaterThan(0)
      for (const t of targets) {
        const e = roster.awakeners[t.awakenerId]
        const row = pullRow(
          t,
          e?.owned ? { slot: e.enlightenSlot ?? 'E0', copies: e.enlightenCopies ?? 0 } : undefined
        )
        const text = [row.action, row.stop, row.route, ...row.reasons].join(' ')
        expect(text).not.toMatch(/\bRanked\b|\btier\b|\bcommunity\b|\b[SABC] as\b|—/i)
        expect(row.action).toMatch(/^(Enlighten from \S+ to \S+|Pull( to \S+)?), \d+ cop(y|ies)\.$/)
        expect(row.owned).toBe(Boolean(e?.owned))
      }
    }
  })

  it('never ask for a step at or below the one held', () => {
    for (const seed of [3, 9, 21]) {
      const { roster, targets } = advice(seed)
      for (const t of targets.filter((x) => x.kind === 'enlighten')) {
        const e = roster.awakeners[t.awakenerId]
        const row = pullRow(t, { slot: e.enlightenSlot ?? 'E0', copies: e.enlightenCopies ?? 0 })
        const copies = Number(row.action.match(/, (\d+) cop/)?.[1])
        expect(copies).toBeGreaterThanOrEqual(1)
        expect(copies).toBeLessThanOrEqual(15)
      }
    }
  })
})
