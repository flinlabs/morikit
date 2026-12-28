// Faded Legacy and Astral Reign are two rule sets, not two rosters. A lineup of
// Awakeners released in Astral Reign still works under Faded Legacy rules, so no
// known lineup may be named, flagged or filtered as belonging to one arc.
import { describe, it, expect } from 'vitest'
import { generateTeams } from '@/lib/generate'
import { getMetaTeams } from '@/lib/db'
import type { UserRoster } from '@/lib/types'
import { fullRoster, awakenerIdByName } from './helpers'

const ARCS: UserRoster['settings']['arcRuleset'][] = ['FADED_LEGACY', 'ASTRAL_REIGN']

function rosterInArc(arc: UserRoster['settings']['arcRuleset']): UserRoster {
  const roster = fullRoster()
  return { ...roster, settings: { ...roster.settings, arcRuleset: arc } }
}

describe('known lineups are not tied to an arc', () => {
  const teams = getMetaTeams().teams

  it('no lineup name says it belongs to one arc', () => {
    const offenders = teams.filter((t) => /only|faded legacy|astral reign|arc ?[12]/i.test(t.name)).map((t) => t.name)
    expect(offenders).toEqual([])
  })

  it('no lineup carries an arc flag', () => {
    const offenders = teams.filter((t) => 'arcContext' in t).map((t) => t.name)
    expect(offenders).toEqual([])
  })

  it('no lineup note calls the team Astral Reign only or Faded Legacy only', () => {
    const offenders = teams
      .filter((t) => /(astral reign|faded legacy|arc[- ]?[12])[- ]only/i.test(t.notes))
      .map((t) => t.name)
    expect(offenders).toEqual([])
  })

  it.each([
    ['Murphy: Fauxborn · Lemurian', ['Murphy: Fauxborn', 'Goliath']],
    ['Tulu: Godking · Lemurian', ['Tulu: Godking', 'Tulu']],
  ])('offers "%s" under both rule sets', (name, pins) => {
    const pinnedIds = pins.map(awakenerIdByName)
    for (const arc of ARCS) {
      const res = generateTeams({ roster: rosterInArc(arc), mode: 'single', options: { pinnedIds, maxResults: 6 } })
      expect(res.teams.map((t) => t.metaName), arc).toContain(name)
    }
  })
})
