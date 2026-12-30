import { describe, expect, it } from 'vitest'
import { buildTeamRecommendation, compositionNote } from '@/lib/assign'
import { buildCandidateTeam } from '@/lib/filter'
import { getAwakeners } from '@/lib/db'
import { generateTeams } from '@/lib/generate'
import { ROLE_LABEL, roleLabel } from '@/lib/role-labels'
import { awakenerIdByName, fullRoster } from './helpers'

const awakeners = getAwakeners()
const ids = (...names: string[]) => names.map(awakenerIdByName)
const noteFor = (...names: string[]) => {
  const roster = fullRoster()
  const candidate = buildCandidateTeam(ids(...names), awakeners, roster)
  return buildTeamRecommendation(candidate, 1, roster, awakeners).compositionNote
}

describe('the one-line team note', () => {
  it('names the realms, the main DPS and the supports in plain words', () => {
    expect(noteFor('Mouchette', 'Helot', 'Aigis', 'Thais')).toBe(
      'Chaos and Caro team built around Mouchette, supported by Helot, Aigis and Thais.'
    )
  })

  it('says so when nobody is a main DPS', () => {
    expect(noteFor('Aigis', 'Thais', 'Karen', 'Doll')).toBe(
      'Chaos and Caro team without a main DPS: Aigis, Thais, Karen and Doll.'
    )
  })

  it("puts a lineup's name in front as its own sentence", () => {
    const team = { awakenerIds: ids('Mouchette', 'Helot'), realmComposition: ['CARO' as const] }
    expect(compositionNote({ ...team, metaName: 'Embryo Rush' }, awakeners)).toBe(
      'Embryo Rush. Caro team built around Mouchette, supported by Helot.'
    )
    expect(compositionNote({ ...team, metaName: 'Embryo Rush.' }, awakeners)).toMatch(/^Embryo Rush\. Caro/)
  })

  it('never shows a raw key or a long dash on a generated team', () => {
    const res = generateTeams({ roster: fullRoster(), mode: 'single' })
    expect(res.teams.length).toBeGreaterThan(0)
    for (const t of res.teams) {
      expect(t.compositionNote).not.toMatch(/[—–_&]|CHAOS|AEQUOR|CARO|ULTRA|mixed/)
      expect(t.compositionNote.endsWith('.')).toBe(true)
      if (t.metaName) expect(t.compositionNote.startsWith(`${t.metaName.replace(/[.:]+$/, '')}. `)).toBe(true)
    }
  })
})

describe('role names', () => {
  it('has a name for every role an Awakener is given', () => {
    const used = new Set(Object.values(awakeners).flatMap((a) => a.annotation?.teamRoles ?? []))
    expect(used.size).toBeGreaterThan(10)
    for (const role of used) expect(ROLE_LABEL[role], role).toBeTruthy()
  })

  it('reads a key with no entry without underscores', () => {
    expect(roleLabel('main_dps')).toBe('Main DPS')
    expect(roleLabel('some_new_role')).toBe('some new role')
  })
})
