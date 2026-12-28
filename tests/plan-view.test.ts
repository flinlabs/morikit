import { describe, it, expect } from 'vitest'
import * as db from '@/lib/db'
import { buildMetaAdvice, type BreakpointAdvice, type PullTarget } from '@/lib/pull-advice'
import {
  copyCount,
  nameList,
  pullRow,
  roleGapText,
  stopGroups,
  stopRow,
} from '@/lib/plan-view'
import { MENU_REALMS } from '@/lib/awakener-menu'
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

/* ---------------------------------------------------------------------------
   Plan: "Where to stop".
--------------------------------------------------------------------------- */

const stop = (over: Partial<BreakpointAdvice>): BreakpointAdvice => ({
  awakenerId: 'awakener-x',
  name: 'Faros',
  realm: 'AEQUOR',
  tier: 'B',
  owned: true,
  currentSlot: 'E1',
  viabilityFloor: 'E2',
  breakpoints: ['E2', 'E3'],
  stoppingPoint: 'E3',
  nextBreakpoint: 'E2',
  status: 'below_floor',
  note: '',
  keySkillSlots: [],
  keyTalents: [],
  ...over,
})

describe('the 16-step track', () => {
  const row = stopRow(stop({}), { slot: 'E1', copies: 0 })

  it('has one cell per copy, named on the six named steps', () => {
    expect(row.track.length).toBe(16)
    expect(row.track.map((c) => c.label).filter(Boolean)).toEqual([
      'E0',
      'E1',
      'E2',
      'E3',
      'OE',
      'AA',
    ])
    expect(row.track[7].label).toBe('OE')
    expect(row.track[15].label).toBe('AA')
  })

  it('marks where the player is, what is behind them, the floor, the breakpoints and the stop', () => {
    const marks = (k: 'current' | 'reached' | 'floor' | 'breakpoint' | 'stop') =>
      row.track.filter((c) => c[k]).map((c) => c.total)
    expect(marks('current')).toEqual([2])
    expect(marks('reached')).toEqual([1])
    expect(marks('floor')).toEqual([3])
    expect(marks('breakpoint')).toEqual([3, 4])
    expect(marks('stop')).toEqual([4])
  })

  it('puts copies past a named step on their own cell', () => {
    const plus = stopRow(stop({ currentSlot: 'E3' }), { slot: 'E3', copies: 2 })
    expect(plus.now).toBe('Now +2')
    expect(plus.track.filter((c) => c.current).map((c) => c.total)).toEqual([6])
  })

  it('shows no floor mark when they work at E0, and no current cell when not owned', () => {
    const free = stopRow(stop({ viabilityFloor: 'E0' }), { slot: 'E0', copies: 0 })
    expect(free.track.some((c) => c.floor)).toBe(false)
    const none = stopRow(stop({ owned: false }))
    expect(none.track.some((c) => c.current || c.reached)).toBe(false)
  })
})

describe('the status line', () => {
  it('says when they are below the step they need', () => {
    const row = stopRow(stop({}), { slot: 'E1', copies: 0 })
    expect(row.status).toBe('At E1, below the E2 they need.')
    expect(row.tone).toBe('warn')
  })

  it('names the next breakpoint on the way up', () => {
    const row = stopRow(stop({ currentSlot: 'E2' }), { slot: 'E2', copies: 0 })
    expect(row.status).toBe('Next breakpoint: E3.')
    expect(row.tone).toBe('none')
  })

  it('uses the fixed sentence at the stopping point', () => {
    const row = stopRow(stop({ currentSlot: 'E3' }), { slot: 'E3', copies: 0 })
    expect(row.status).toBe('Stopping point: E3. Spend further copies elsewhere.')
    expect(row.tone).toBe('done')
  })

  it('says when they are past it, counting copies past a named step', () => {
    const row = stopRow(stop({ currentSlot: 'E3' }), { slot: 'E3', copies: 1 })
    expect(row.status).toBe('At +1, past the E3 stopping point.')
    expect(row.tone).toBe('past')
  })

  it('says where an Awakener not owned starts to work', () => {
    expect(stopRow(stop({ owned: false })).status).toBe('Not owned. Works from E2.')
    expect(stopRow(stop({ owned: false, viabilityFloor: 'E0' })).status).toBe(
      'Not owned. Works at E0.'
    )
    expect(stopRow(stop({ owned: false })).now).toBe('Not owned')
  })

  it('says so when no stopping point is recorded', () => {
    const row = stopRow(
      stop({ viabilityFloor: 'E0', breakpoints: [], stoppingPoint: undefined }),
      { slot: 'E1', copies: 0 }
    )
    expect(row.status).toBe('No stopping point set.')
    expect(row.track.some((c) => c.stop)).toBe(false)
  })

  it('names what to level first in the game’s words', () => {
    const row = stopRow(
      stop({ keySkillSlots: ['Exalt', 'Skill1'], keyTalents: ['madness_omen'] }),
      { slot: 'E1', copies: 0 }
    )
    expect(row.levelFirst).toBe('Level first: Exalt, Skill 1, Madness Omen.')
    expect(stopRow(stop({}), { slot: 'E1', copies: 0 }).levelFirst).toBe('')
  })
})

describe('where to stop, built from real advice', () => {
  const roster = randomRoster(9)
  const breakpoints = buildMetaAdvice(
    db.getAwakeners(),
    db.getWheels(),
    db.getBisData(),
    db.getMetaTeams().teams,
    roster,
    db.getWheelStarFloors(),
    db.getPosses(),
    db.getAcquisitionCatalog()
  ).breakpoints
  const rows = breakpoints.map((b) => {
    const e = roster.awakeners[b.awakenerId]
    return stopRow(
      b,
      e?.owned ? { slot: e.enlightenSlot ?? 'E0', copies: e.enlightenCopies ?? 0 } : undefined
    )
  })

  it('lists every Awakener once, by realm in the set order and by name', () => {
    const groups = stopGroups(rows, false)
    expect(groups.map((g) => g.realm)).toEqual([...MENU_REALMS])
    const ids = groups.flatMap((g) => g.rows.map((r) => r.id))
    expect(ids.length).toBe(Object.keys(db.getAwakeners()).length)
    expect(new Set(ids).size).toBe(ids.length)
    for (const g of groups) {
      const names = g.rows.map((r) => r.name)
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
      expect(g.rows.every((r) => r.realm === g.realm)).toBe(true)
    }
  })

  it('keeps only owned Awakeners when asked', () => {
    const owned = stopGroups(rows, true).flatMap((g) => g.rows)
    expect(owned.length).toBeGreaterThan(0)
    expect(owned.every((r) => r.owned)).toBe(true)
    expect(owned.length).toBe(rows.filter((r) => r.owned).length)
  })

  it('never shows a tier, and marks at most one stop and one current step', () => {
    for (const r of rows) {
      expect(`${r.status} ${r.levelFirst}`).not.toMatch(/\bRanked\b|\btier\b|\bcommunity\b|—/i)
      expect(r.track.filter((c) => c.stop).length).toBeLessThanOrEqual(1)
      expect(r.track.filter((c) => c.current).length).toBe(r.owned ? 1 : 0)
      expect(r.status.length).toBeGreaterThan(0)
    }
  })
})
