import { describe, expect, it } from 'vitest'
import { getAwakeners } from '@/lib/db'
import { buildCandidateTeam } from '@/lib/filter'
import { generateTeams } from '@/lib/generate'
import {
  PER_RAW,
  RAW_MAX,
  RAW_MIN,
  TERM_LABELS,
  gainText,
  scoreOn1,
  scoreText,
  shareOut,
  signedHundredths,
  termUnits,
} from '@/lib/score-scale'
import { fullRoster, randomRoster } from './helpers'

describe('the 0 to 1 scale', () => {
  it('puts the lowest raw score at 0 and the highest at 1', () => {
    expect(scoreOn1(RAW_MIN)).toBe(0)
    expect(scoreOn1(RAW_MAX)).toBeCloseTo(1, 10)
    expect(scoreText(RAW_MIN)).toBe('0.00')
    expect(scoreText(RAW_MAX)).toBe('1.00')
  })

  it('never leaves the scale', () => {
    expect(scoreOn1(RAW_MIN - 5)).toBe(0)
    expect(scoreOn1(RAW_MAX + 5)).toBe(1)
  })

  it('shows two decimals and keeps the order of the raw scores', () => {
    expect(scoreText(1.08)).toMatch(/^\d\.\d\d$/)
    const raws = [-1.1, -0.4, 0, 0.31, 0.47, 1.03, 1.37, 2.01, 2.35]
    const shown = raws.map(scoreOn1)
    expect([...shown].sort((a, b) => a - b)).toEqual(shown)
  })

  it('writes amounts and gains with a sign', () => {
    expect(signedHundredths(7)).toBe('+0.07')
    expect(signedHundredths(-12)).toBe('-0.12')
    expect(signedHundredths(0)).toBe('+0.00')
    expect(gainText(0.345)).toBe('+0.10')
    expect(gainText(0.001)).toBe('+0.00')
  })
})

describe('the ends of the scale, recomputed from the data', () => {
  const awakeners = getAwakeners()
  const ids = Object.keys(awakeners)

  it(`the lowest score any 1 to 4 Awakeners can get is ${RAW_MIN}`, () => {
    // With nobody owned the investment is 0, so what is left is the pairing
    // credit, the Chaos splash and the unmet conditions. Only a set holding a
    // member with a conflict or a condition can go below 0.
    const roster = fullRoster()
    for (const entry of Object.values(roster.awakeners)) entry.owned = false
    const canGoBelow = new Set(
      ids.filter(
        (id) =>
          awakeners[id].annotation?.requiresCondition ||
          (awakeners[id].annotation?.conflictsWith ?? []).length ||
          ids.some((o) => (awakeners[o].annotation?.conflictsWith ?? []).includes(id))
      )
    )
    let lowest = Infinity
    const walk = (start: number, set: string[]) => {
      if (set.some((id) => canGoBelow.has(id))) {
        lowest = Math.min(lowest, buildCandidateTeam(set, awakeners, roster).score)
      }
      if (set.length === 4) return
      for (let i = start; i < ids.length; i++) walk(i + 1, [...set, ids[i]])
    }
    walk(0, [])
    expect(lowest, 'RAW_MIN in lib/score-scale.ts needs this value').toBe(RAW_MIN)
  }, 60_000)

  it(`the highest is ${RAW_MAX}: every term at its cap`, () => {
    // Investment 1, pairing credit 0.7, Chaos splash 0.05, known lineup 0.6.
    expect(1 + 0.7 + 0.05 + 0.6).toBeCloseTo(RAW_MAX, 10)
  })

  it('no generated team scores outside the scale', () => {
    const rosters = [fullRoster(), ...[1, 2, 3, 4, 5, 6].map(randomRoster)]
    const maxed = fullRoster()
    for (const entry of Object.values(maxed.awakeners)) {
      entry.enlightenSlot = 'AA'
      for (const slot of Object.keys(entry.skillLevels) as Array<keyof typeof entry.skillLevels>) entry.skillLevels[slot] = 6
      entry.talentLevels = { madnessOmen: 12, soulforgeAptitude: 10, gnosticPotential: 5 }
    }
    rosters.push(maxed)
    for (const roster of rosters) {
      for (const mode of ['single', 'dtide'] as const) {
        for (const team of generateTeams({ roster, mode }).teams) {
          expect(team.score!).toBeGreaterThanOrEqual(RAW_MIN)
          expect(team.score!).toBeLessThanOrEqual(RAW_MAX)
        }
      }
    }
  }, 60_000)
})

describe('whole hundredths that add up', () => {
  it('shares out the hundredths still owed to the largest remainders', () => {
    expect(shareOut([1.5, 1.5, 1.2], 4)).toEqual([2, 1, 1])
    expect(shareOut([0.9, 0.9, 0.9], 3)).toEqual([1, 1, 1])
    expect(shareOut([-5.8, 2.3], -4)).toEqual([-6, 2])
    expect(Object.is(shareOut([-0, 1], 1)[0], 0)).toBe(true)
  })

  it('gives a whole share nothing extra while another share has a remainder', () => {
    expect(shareOut([2, 0, 0.4], 3)).toEqual([2, 0, 1])
  })

  it('the terms of every generated team add up to the score shown', () => {
    let teams = 0
    for (const seed of [11, 12, 13, 14, 15, 16, 17, 18]) {
      for (const mode of ['single', 'dtide'] as const) {
        for (const team of generateTeams({ roster: randomRoster(seed), mode }).teams) {
          const values = TERM_LABELS.map((l) => team.scoreBreakdown?.find((c) => c.label === l)?.value ?? 0)
          const units = termUnits(team.score!, values)
          expect(units).toHaveLength(TERM_LABELS.length + 1)
          expect(units.reduce((a, n) => a + n, 0)).toBe(Math.round(scoreOn1(team.score!) * 100))
          // No term is more than a hundredth away from its exact amount.
          values.forEach((v, n) => expect(Math.abs(units[n + 1] - v * PER_RAW * 100)).toBeLessThan(1.5))
          teams++
        }
      }
    }
    expect(teams).toBeGreaterThan(40)
  }, 60_000)
})
