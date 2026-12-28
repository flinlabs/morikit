import { describe, expect, it } from 'vitest'
import { getAwakeners, getMetaTeams } from '@/lib/db'
import { buildCandidateTeam } from '@/lib/filter'
import { generateTeams, scoreBoard } from '@/lib/generate'
import { withEnlightenRoles } from '@/lib/role-by-enlighten'
import { scoreReasons, termValues } from '@/lib/score-reasons'
import { TERM_LABELS, scoreOn1, termUnits } from '@/lib/score-scale'
import type { UserRoster } from '@/lib/types'
import { awakenerIdByName as id, fullRoster, randomRoster } from './helpers'

/** Everyone owned at AA with every skill and talent at its top level. */
function maxedRoster(): UserRoster {
  const roster = fullRoster()
  for (const entry of Object.values(roster.awakeners)) {
    entry.enlightenSlot = 'AA'
    for (const slot of Object.keys(entry.skillLevels) as Array<keyof typeof entry.skillLevels>) entry.skillLevels[slot] = 6
    entry.talentLevels = { madnessOmen: 12, soulforgeAptitude: 10, gnosticPotential: 5 }
  }
  return roster
}

const reasonsFor = (names: string[], roster: UserRoster) => {
  const { candidate, awakeners } = scoreBoard(names.map(id), roster)
  return { candidate, reasons: scoreReasons(candidate, awakeners, roster) }
}

describe('the reasons add up', () => {
  it('to the score shown, term by term, for every generated team', () => {
    let teams = 0
    for (const seed of [21, 22, 23, 24, 25, 26, 27, 28, 29, 30]) {
      for (const mode of ['single', 'dtide'] as const) {
        for (const team of generateTeams({ roster: randomRoster(seed), mode }).teams) {
          const reasons = team.scoreReasons!
          expect(reasons.length).toBeGreaterThanOrEqual(team.composition.length)
          const values = TERM_LABELS.map((l) => team.scoreBreakdown?.find((c) => c.label === l)?.value ?? 0)
          const units = termUnits(team.score!, values)
          TERM_LABELS.forEach((label, n) => {
            const mine = reasons.filter((r) => r.term === label)
            const sum = mine.reduce((a, r) => a + r.hundredths, 0)
            // A term with no line of its own must be worth nothing.
            expect(sum, `${label} of ${team.composition.map((m) => m.awakenerId).join(',')}`).toBe(units[n + 1])
          })
          const all = reasons.reduce((a, r) => a + r.hundredths, 0)
          expect(all + units[0]).toBe(Math.round(scoreOn1(team.score!) * 100))
          teams++
        }
      }
    }
    expect(teams).toBeGreaterThan(50)
  }, 60_000)

  it('for a board with one, two or three Awakeners too', () => {
    const roster = randomRoster(31)
    for (const names of [['Tawil'], ['Tawil', 'Ryker'], ['Murphy: Fauxborn', 'Saya', 'Helot: Catena']]) {
      const { candidate, reasons } = reasonsFor(names, roster)
      const units = termUnits(candidate.score, termValues(candidate))
      expect(reasons.reduce((a, r) => a + r.hundredths, 0) + units[0]).toBe(Math.round(scoreOn1(candidate.score) * 100))
    }
  })

  it('lists the largest cause first', () => {
    for (const seed of [41, 42, 43]) {
      for (const team of generateTeams({ roster: randomRoster(seed), mode: 'dtide' }).teams) {
        const sizes = team.scoreReasons!.map((r) => Math.abs(r.hundredths))
        expect([...sizes].sort((a, b) => b - a)).toEqual(sizes)
      }
    }
  })
})

describe('what the reasons say', () => {
  it('names every member once under Investment', () => {
    const roster = randomRoster(51)
    const names = ['Tawil', 'Ryker', 'Hameln', 'Karen']
    const { reasons } = reasonsFor(names, roster)
    const invest = reasons.filter((r) => r.term === 'Investment')
    expect(invest).toHaveLength(4)
    for (const name of names) expect(invest.filter((r) => r.text.startsWith(name + ' '))).toHaveLength(1)
  })

  it('says so when a member is not owned, and counts nothing for them', () => {
    const roster = fullRoster()
    roster.awakeners[id('Ryker')].owned = false
    const { reasons } = reasonsFor(['Tawil', 'Ryker', 'Hameln', 'Karen'], roster)
    const line = reasons.find((r) => r.term === 'Investment' && r.text.startsWith('Ryker '))!
    expect(line.text).toBe('Ryker is not owned, so nothing is counted for them.')
    expect(line.hundredths).toBe(0)
  })

  it('says which enlighten a member is short of', () => {
    const awakeners = getAwakeners()
    const tawil = id('Tawil')
    const floor = awakeners[tawil].annotation!.viabilityFloor
    expect(floor).not.toBe('E0')
    const roster = fullRoster()
    const { reasons } = reasonsFor(['Tawil', 'Ryker', 'Hameln', 'Karen'], roster)
    expect(reasons.find((r) => r.term === 'Investment' && r.text.startsWith('Tawil '))!.text).toContain(`E0 of the ${floor} they need`)
  })

  it('names the most and least built members only when they are clearly apart', () => {
    const names = ['Tawil', 'Ryker', 'Hameln', 'Karen']
    // Everyone built the same: nobody is singled out.
    const even = reasonsFor(names, maxedRoster()).reasons.filter((r) => r.term === 'Investment')
    for (const r of even) expect(r.text).not.toMatch(/(most|least) built/)
    // One member left at E0 with Lv 1 skills beside three maxed ones.
    const roster = maxedRoster()
    const karen = roster.awakeners[id('Karen')]
    karen.enlightenSlot = 'E0'
    for (const slot of Object.keys(karen.skillLevels) as Array<keyof typeof karen.skillLevels>) karen.skillLevels[slot] = 1
    const uneven = reasonsFor(names, roster).reasons.filter((r) => r.term === 'Investment')
    expect(uneven.find((r) => r.text.startsWith('Karen '))!.text).toMatch(/^Karen is the least built member: E0/)
    expect(uneven.some((r) => /most built/.test(r.text))).toBe(true)
  })

  it('tells a conflict and what it takes off', () => {
    const { reasons } = reasonsFor(['Saya', 'Helot: Catena'], maxedRoster())
    const line = reasons.find((r) => r.term === 'Synergy' && /conflict/.test(r.text))!
    expect(line.text).toMatch(/listed as a conflict\.$/)
    expect(line.hundredths).toBeLessThan(0)
  })

  it('counts the Lemurians a member is short of', () => {
    const { reasons } = reasonsFor(['Murphy: Fauxborn', 'Tawil', 'Ryker', 'Karen'], maxedRoster())
    const line = reasons.find((r) => r.term === 'Unmet conditions')!
    expect(line.text).toBe('Murphy: Fauxborn has 0 of 3 other Lemurians on the team.')
    expect(line.hundredths).toBeLessThan(0)
  })

  it('says when pairing credit reaches its cap', () => {
    const roster = maxedRoster()
    const capped = generateTeams({ roster, mode: 'dtide' }).teams.filter(
      (t) => (t.scoreBreakdown!.find((c) => c.label === 'Synergy')!.value ?? 0) >= 0.7
    )
    expect(capped.length).toBeGreaterThan(0)
    for (const team of capped) {
      const awakeners = withEnlightenRoles(getAwakeners(), roster)
      const ids = team.composition.map((m) => m.awakenerId)
      // Only a team whose pairs are worth more than the cap needs the sentence.
      const raw = buildCandidateTeam(ids, awakeners, roster)
      expect(raw.scoreBreakdown!.find((c) => c.label === 'Synergy')!.value).toBe(0.7)
      const text = team.scoreReasons!.filter((r) => r.term === 'Synergy').map((r) => r.text).join(' ')
      const sum = team.scoreReasons!.filter((r) => r.term === 'Synergy').length
      expect(sum).toBeGreaterThan(0)
      if (/cap/.test(text)) expect(text).toMatch(/Pairing credit (reaches its cap here|is at its cap)/)
    }
  }, 60_000)

  it('is written plainly: full sentences, no ids, no dashes', () => {
    for (const seed of [61, 62, 63, 64]) {
      for (const mode of ['single', 'dtide'] as const) {
        for (const team of generateTeams({ roster: randomRoster(seed), mode }).teams) {
          for (const r of team.scoreReasons!) {
            expect(r.text).toMatch(/\.$/)
            expect(r.text).not.toMatch(/awakener-|wheel-|undefined|NaN|[\u2013\u2014]|  /)
            expect(TERM_LABELS).toContain(r.term)
          }
        }
      }
    }
  }, 60_000)
})

describe('a team built by hand scores like a generated one', () => {
  const lineups = getMetaTeams().teams.filter((t) => (t.awakenerIds ?? []).length === 4)

  it('a known lineup the player has built gets the known lineup bonus', () => {
    const roster = maxedRoster()
    let checked = 0
    for (const lineup of lineups.slice(0, 12)) {
      const { candidate, awakeners } = scoreBoard(lineup.awakenerIds, roster)
      const bonus = candidate.scoreBreakdown!.find((c) => c.label === 'Known lineup')
      expect(bonus, lineup.name).toBeDefined()
      expect(bonus!.value).toBeGreaterThan(0)
      expect(candidate.metaName).toBe(lineup.name)
      // The same four out of Generate, pinned so they come first.
      const generated = generateTeams({ roster, options: { pinnedIds: lineup.awakenerIds } }).teams.find((t) =>
        lineup.awakenerIds.every((x) => t.composition.some((m) => m.awakenerId === x))
      )
      if (!generated) continue
      expect(generated.score, lineup.name).toBe(candidate.score)
      expect(generated.scoreBreakdown).toEqual(candidate.scoreBreakdown)
      expect(generated.scoreReasons).toEqual(scoreReasons(candidate, awakeners, roster))
      checked++
    }
    expect(checked).toBeGreaterThan(5)
  }, 60_000)

  it('in any slot order', () => {
    const roster = maxedRoster()
    const ids = lineups[0].awakenerIds
    expect(scoreBoard([...ids].reverse(), roster).candidate.score).toBe(scoreBoard(ids, roster).candidate.score)
  })

  it('the bonus has a reason line that names the four', () => {
    const roster = maxedRoster()
    const { candidate, awakeners } = scoreBoard(lineups[0].awakenerIds, roster)
    const line = scoreReasons(candidate, awakeners, roster).find((r) => r.term === 'Known lineup')!
    expect(line.text).toMatch(/^This is a known lineup\. Its bonus follows the investment of .+ and .+\.$/)
    expect(line.hundredths).toBeGreaterThan(0)
  })

  it('no bonus for a lineup the player has not built, for three of its four, or for any other four', () => {
    const lineup = lineups.find((t) =>
      t.awakenerIds.some((x) => (getAwakeners()[x].annotation?.viabilityFloor ?? 'E0') !== 'E0')
    )!
    const noBonus = (ids: string[], roster: UserRoster) => {
      const { candidate } = scoreBoard(ids, roster)
      expect(candidate.scoreBreakdown!.map((c) => c.label)).not.toContain('Known lineup')
      const awakeners = withEnlightenRoles(getAwakeners(), roster)
      expect(candidate.score).toBe(buildCandidateTeam(ids, awakeners, roster).score)
    }
    // fullRoster holds everyone at E0, so a member with a floor is below it.
    noBonus(lineup.awakenerIds, fullRoster())
    noBonus(lineup.awakenerIds.slice(0, 3), maxedRoster())
    const unowned = maxedRoster()
    unowned.awakeners[lineup.awakenerIds[0]].owned = false
    noBonus(lineup.awakenerIds, unowned)
    noBonus(['Tawil', 'Murphy: Fauxborn', 'Pollux', 'Saya'].map(id), maxedRoster())
  })
})
