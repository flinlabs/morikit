import { describe, it, expect } from 'vitest'
import { buildCandidateTeam } from '@/lib/filter'
import { buildTeamRecommendation } from '@/lib/assign'
import { getAwakeners, getMetaTeams, getPosses } from '@/lib/db'
import { fullRoster, awakenerIdByName } from './helpers'

/* ---------------------------------------------------------------------------
   Score transparency.

   The score is what the generator ranks by, so surfacing it is only useful if
   the displayed number and the ranking number are the same one, and if the
   breakdown actually adds up. Both are pinned here — a breakdown that drifted
   from the total would be worse than showing nothing, because it would look
   authoritative while misattributing whichever term is misbehaving.
--------------------------------------------------------------------------- */

const awakeners = getAwakeners()
const roster = fullRoster()
const metaTeams = getMetaTeams().teams

describe('score breakdown', () => {
  it('sums to the reported score for every curated comp', () => {
    for (const team of metaTeams) {
      const candidate = buildCandidateTeam(team.awakenerIds, awakeners, roster)
      const sum = (candidate.scoreBreakdown ?? []).reduce((a, c) => a + c.value, 0)
      // The score is rounded to two places, so half a cent of slack is exactly
      // right — plus a float epsilon, since a sum landing precisely on the
      // rounding boundary (1.065 → 1.07) is a real and common case.
      expect(
        Math.abs(sum - candidate.score),
        `${team.name}: components sum to ${sum} but score is ${candidate.score}`
      ).toBeLessThanOrEqual(0.005 + 1e-9)
    }
  })

  it('names every term, so nothing is hidden in an unlabelled remainder', () => {
    const candidate = buildCandidateTeam(metaTeams[0].awakenerIds, awakeners, roster)
    const labels = (candidate.scoreBreakdown ?? []).map((c) => c.label)
    expect(labels).toEqual([
      'Investment',
      'Synergy',
      'Chaos splash',
      'Unmet conditions',
    ])
    for (const c of candidate.scoreBreakdown ?? []) {
      expect(c.detail.length, `${c.label} has no explanation`).toBeGreaterThan(40)
    }
  })

  it('takes nothing off for a main DPS with no teammate of their realm', () => {
    // Pollux is the only Ultra member here. That is the player's call, so it
    // costs no score and raises no warning.
    const alone = [
      awakenerIdByName('Pollux'),
      awakenerIdByName('Thais'),
      awakenerIdByName('Pickman'),
      awakenerIdByName('Faint'),
    ]
    const candidate = buildCandidateTeam(alone, awakeners, roster)
    const parts = candidate.scoreBreakdown!
    expect(parts.find((c) => c.label === 'Isolated carry')).toBeUndefined()
    const sum = parts.reduce((n, c) => n + c.value, 0)
    expect(Math.abs(sum - candidate.score)).toBeLessThanOrEqual(0.005 + 1e-9)
    expect(candidate.coverageGaps.some((g) => /is the only .* member/.test(g))).toBe(false)
  })

  it('takes nothing off for Ultra beside Aequor or Caro, and still says what the mix changes', () => {
    const ids = Object.keys(awakeners)
    const pick = (realm: string, n: number) => ids.filter((id) => awakeners[id].realm === realm).slice(0, n)
    for (const other of ['AEQUOR', 'CARO']) {
      const mixed = buildCandidateTeam([...pick('ULTRA', 2), ...pick(other, 2)], awakeners, roster)
      expect(mixed.scoreBreakdown!.find((c) => c.label === 'Realm mixing')).toBeUndefined()
      for (const c of mixed.scoreBreakdown!) {
        if (c.label !== 'Unmet conditions') expect(c.value, c.label).toBeGreaterThanOrEqual(0)
      }
      expect(mixed.mixingNote).toBe(
        'Ultra with Aequor or Caro on the team: effects in the Ultra Round are reduced by 25%.'
      )
    }
    // Ultra with Chaos is not that mix, so it carries no note.
    const withChaos = buildCandidateTeam([...pick('ULTRA', 2), ...pick('CHAOS', 2)], awakeners, roster)
    expect(withChaos.mixingNote).toBeUndefined()
  })

  it('scores a curated comp well above a thrown-together four', () => {
    // The calibration the explainer panel quotes. If this inverts, the numbers
    // in TeamScore.tsx are lying to the player.
    const curated = buildCandidateTeam(metaTeams[0].awakenerIds, awakeners, roster).score
    const arbitrary = buildCandidateTeam(
      Object.keys(awakeners).slice(0, 4),
      awakeners,
      roster
    ).score
    expect(curated).toBeGreaterThan(arbitrary)
    expect(curated).toBeGreaterThan(0.9)
  })
})

describe('score reaches the UI', () => {
  it('rides along on the recommendation rather than being recomputed', () => {
    // Same object, same number. A parallel calculation for display would be
    // free to disagree with the ranking, which is the one thing this feature
    // must not do.
    const candidate = buildCandidateTeam(metaTeams[0].awakenerIds, awakeners, roster)
    const rec = buildTeamRecommendation(candidate, 1, roster, awakeners, getPosses())
    expect(rec.score).toBe(candidate.score)
    expect(rec.scoreBreakdown).toEqual(candidate.scoreBreakdown)
  })

  it('still scores a partial board, since that is what a half-built team is', () => {
    const partial = [awakenerIdByName('Thais'), awakenerIdByName('Clementine')]
    const candidate = buildCandidateTeam(partial, awakeners, roster)
    expect(candidate.score).toBeGreaterThan(0)
    expect(candidate.scoreBreakdown?.length).toBe(4)
  })
})
