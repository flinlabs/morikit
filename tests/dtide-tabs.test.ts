import { describe, expect, it } from 'vitest'
import { generateTeams, scoreBoard } from '../lib/generate'
import { fullRoster, randomRoster } from './helpers'

/* The D-Tide tabs show each team's score without drawing its board, so the
   score Generate gives a team has to be the one its board would work out. */
describe('D-Tide tab scores', () => {
  for (const [name, roster] of [
    ['a full roster', fullRoster()],
    ['a partial roster', randomRoster(9)],
    ['another partial roster', randomRoster(3)],
  ] as const) {
    it(`match the board's own score on ${name}`, async () => {
      const gen = await generateTeams({ roster, mode: 'dtide' })
      expect(gen.teams.length).toBeGreaterThan(0)
      const ranks = gen.teams.map((t) => t.rank)
      expect(new Set(ranks).size).toBe(ranks.length)
      for (const t of gen.teams) {
        expect(t.rank).toBeGreaterThanOrEqual(1)
        expect(t.rank).toBeLessThanOrEqual(5)
        const ids = t.composition.map((c) => c.awakenerId)
        expect(scoreBoard(ids, roster).candidate.score).toBeCloseTo(t.score as number, 9)
      }
    })
  }
})
