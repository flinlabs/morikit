// Roles follow the enlighten. An Awakener's role list used to be fixed, so a
// Murphy: Fauxborn at E0 was treated as the carry she is at E2, and a support
// who deals real damage at higher copies was never allowed to carry a team.
import { describe, it, expect } from 'vitest'
import { getAwakeners } from '@/lib/db'
import { generateTeams } from '@/lib/generate'
import { buildCandidateTeam } from '@/lib/filter'
import { buildTeamRecommendation } from '@/lib/assign'
import { enlightenRole, promoteFlexCarry, withEnlightenRoles } from '@/lib/role-by-enlighten'
import type { EnlightenSlot, TeamRole, UserRoster } from '@/lib/types'
import gates from '@/annotations/role-gates.json'
import { fullRoster, awakenerIdByName as id } from './helpers'

const awakeners = getAwakeners()
const SLOTS: EnlightenSlot[] = ['E0', 'E1', 'E2', 'E3', 'OE', 'AA']

function rosterAt(slots: Record<string, EnlightenSlot>, rest: EnlightenSlot = 'E0'): UserRoster {
  const roster = fullRoster()
  for (const key of Object.keys(roster.awakeners)) roster.awakeners[key].enlightenSlot = rest
  for (const [name, slot] of Object.entries(slots)) roster.awakeners[id(name)].enlightenSlot = slot
  return roster
}
const rolesOf = (name: string, slot: EnlightenSlot): TeamRole[] =>
  withEnlightenRoles(awakeners, rosterAt({ [name]: slot }))[id(name)].annotation!.teamRoles

describe('a main DPS below the enlighten their damage starts at', () => {
  it.each(['Tawil', 'Murphy: Fauxborn', 'Daffodil'])('%s plays support below E2 and carries from E2', (name) => {
    for (const slot of ['E0', 'E1'] as EnlightenSlot[]) {
      const roles = rolesOf(name, slot)
      expect(roles, `${name} at ${slot}`).not.toContain('main_dps')
      expect(roles.length).toBeGreaterThan(0)
    }
    for (const slot of ['E2', 'E3', 'OE', 'AA'] as EnlightenSlot[]) {
      expect(rolesOf(name, slot)[0], `${name} at ${slot}`).toBe('main_dps')
    }
  })

  it('leaves a main DPS who carries from E0 alone', () => {
    for (const slot of SLOTS) expect(rolesOf('Doresain', slot)[0]).toBe('main_dps')
  })
})

describe('a support who deals real damage at their enlighten', () => {
  it('marks Clementine as able to carry only at AA', () => {
    for (const slot of SLOTS) {
      const ann = withEnlightenRoles(awakeners, rosterAt({ Clementine: slot }))[id('Clementine')].annotation!
      expect(!!ann.flexCarry, `Clementine at ${slot}`).toBe(slot === 'AA')
      // Marking is not promoting: her first role stays Keyflare support.
      expect(ann.teamRoles[0]).toBe('keyflare_support')
    }
  })

  it('gives her the main DPS role on a team with no main DPS, and the damage build with it', () => {
    const roster = rosterAt({ Clementine: 'AA' }, 'E3')
    const live = withEnlightenRoles(awakeners, roster)
    const team = ['Clementine', 'Horla', 'Thais', 'Faint'].map(id)
    expect(team.some((x) => live[x].annotation?.teamRoles[0] === 'main_dps')).toBe(false)
    const rec = buildTeamRecommendation(buildCandidateTeam(team, live, roster), 1, roster, live)
    expect(rec.composition.find((m) => m.awakenerId === id('Clementine'))!.roleInThisTeam).toBe('main_dps')
    // The others keep their own first role.
    for (const m of rec.composition) {
      if (m.awakenerId !== id('Clementine')) expect(m.roleInThisTeam).toBe(live[m.awakenerId].annotation!.teamRoles[0])
    }
  })

  it('does not promote her beside a real main DPS', () => {
    const roster = rosterAt({ Clementine: 'AA' }, 'E3')
    const live = withEnlightenRoles(awakeners, roster)
    const team = ['Clementine', 'Doresain', 'Thais', 'Faint'].map(id)
    expect(promoteFlexCarry(team, live)).toBe(live)
    const rec = buildTeamRecommendation(buildCandidateTeam(team, live, roster), 1, roster, live)
    expect(rec.composition.find((m) => m.awakenerId === id('Clementine'))!.roleInThisTeam).toBe('keyflare_support')
  })

  it('promotes one member at most, the best rated', () => {
    const roster = rosterAt({}, 'AA')
    const live = withEnlightenRoles(awakeners, roster)
    const team = ['Clementine', 'Castor', 'Salvador', 'Horla'].map(id)
    const promoted = promoteFlexCarry(team, live)
    const carries = team.filter((x) => promoted[x].annotation!.teamRoles[0] === 'main_dps')
    expect(carries).toHaveLength(1)
    expect(live[carries[0]].annotation!.flexCarry).toBe(true)
  })

  it('never marks an Awakener with no damage rating', () => {
    for (const slot of SLOTS) {
      const live = withEnlightenRoles(awakeners, rosterAt({}, slot))
      for (const a of Object.values(live)) {
        if (!a.annotation?.flexCarry) continue
        expect(enlightenRole(awakeners[a.id], slot).carry, `${a.name} at ${slot}`).toBe(true)
      }
    }
  })
})

describe('Clementine as the damage dealer', () => {
  const clem = id('Clementine')
  const gearFor = (slot: EnlightenSlot, mates: string[]) => {
    const roster = rosterAt({ Clementine: slot }, 'E3')
    const live = withEnlightenRoles(awakeners, roster)
    const team = ['Clementine', ...mates].map(id)
    const rec = buildTeamRecommendation(buildCandidateTeam(team, live, roster), 1, roster, live)
    return rec.composition.find((m) => m.awakenerId === clem)!
  }

  it('wears Ring of Chamber 36 and looks for Keyflare Regen, then Crit Rate and Crit DMG', () => {
    const carry = gearFor('AA', ['Horla', 'Thais', 'Faint'])
    expect(carry.roleInThisTeam).toBe('main_dps')
    expect(carry.covenantRecommendation.covenantId).toBe('covenant-0012')
    expect(carry.covenantRecommendation.prioritySubstats).toEqual(['KEYFLARE_REGEN', 'CRIT_RATE', 'CRIT_DMG'])
  })

  it('keeps her support build below AA and beside a real main DPS', () => {
    for (const support of [gearFor('E3', ['Horla', 'Thais', 'Faint']), gearFor('AA', ['Doresain', 'Thais', 'Faint'])]) {
      expect(support.roleInThisTeam).toBe('keyflare_support')
      expect(support.covenantRecommendation.covenantId).toBe('covenant-0013')
      expect(support.covenantRecommendation.prioritySubstats).toEqual(['KEYFLARE_REGEN'])
    }
  })

  it('holds the same wheels in both builds', () => {
    const wheels = (m: ReturnType<typeof gearFor>) => m.wheelAssignments.map((w) => w.wheelId)
    expect(wheels(gearFor('AA', ['Horla', 'Thais', 'Faint']))).toEqual(wheels(gearFor('E3', ['Horla', 'Thais', 'Faint'])))
  })
})

describe('roles an enlighten grants', () => {
  it('only lists Awakeners and enlightens that exist', () => {
    for (const [key, list] of Object.entries(gates)) {
      if (key.startsWith('_')) continue
      expect(awakeners[key], key).toBeDefined()
      for (const gate of list as { role: string; from: string }[]) {
        expect(SLOTS).toContain(gate.from)
        // The enlighten that grants it has to be in the game data.
        const slots = (awakeners[key].enlightens ?? []).map((e: { slot: string }) => e.slot)
        expect(slots, `${awakeners[key].name} ${gate.role}`).toContain(gate.from)
      }
    }
  })

  it.each([
    ['"24"', 'weak_applier', 'E2'],
    ['"24"', 'vuln_applier', 'E2'],
    ['Horla', 'weak_applier', 'E1'],
    ['Horla', 'vuln_applier', 'E1'],
    ['Clementine', 'sub_dps', 'E2'],
    ['Corposant', 'weak_applier', 'E2'],
    ['Corposant', 'vuln_applier', 'E3'],
    ['Doll: Inferno', 'weak_applier', 'E1'],
    ['Doll: Inferno', 'vuln_applier', 'E1'],
  ] as [string, TeamRole, EnlightenSlot][])('%s has %s from %s and not before', (name, role, from) => {
    for (const slot of SLOTS) {
      const has = rolesOf(name, slot).includes(role)
      expect(has, `${name} at ${slot}`).toBe(SLOTS.indexOf(slot) >= SLOTS.indexOf(from))
    }
  })

  it('never leaves an Awakener without a role', () => {
    for (const slot of SLOTS) {
      const live = withEnlightenRoles(awakeners, rosterAt({}, slot))
      for (const a of Object.values(live)) {
        if (awakeners[a.id].annotation?.teamRoles.length) {
          expect(a.annotation!.teamRoles.length, `${a.name} at ${slot}`).toBeGreaterThan(0)
        }
      }
    }
  })
})

describe('the game data itself is not touched', () => {
  it('returns the same object for an Awakener whose roles do not change', () => {
    const live = withEnlightenRoles(awakeners, rosterAt({}, 'E3'))
    expect(live[id('Doresain')]).toBe(awakeners[id('Doresain')])
  })

  it('leaves the shared data as it was after a run', () => {
    const before = JSON.stringify(awakeners[id('Clementine')].annotation)
    generateTeams({ roster: rosterAt({ Clementine: 'AA' }, 'E0'), mode: 'dtide' })
    expect(JSON.stringify(awakeners[id('Clementine')].annotation)).toBe(before)
    expect(awakeners[id('Clementine')].annotation!.flexCarry).toBeUndefined()
  })
})

describe('generated teams', () => {
  it('give every member the role their enlighten supports', () => {
    for (const rest of ['E0', 'E3'] as EnlightenSlot[]) {
      const roster = rosterAt({}, rest)
      const live = withEnlightenRoles(awakeners, roster)
      for (const mode of ['single', 'dtide'] as const) {
        const res = generateTeams({ roster, mode })
        expect(res.teams.length).toBeGreaterThan(0)
        for (const team of res.teams) {
          const mains = team.composition.filter((m) => m.roleInThisTeam === 'main_dps')
          for (const m of mains) {
            const ann = live[m.awakenerId].annotation!
            expect(ann.teamRoles[0] === 'main_dps' || ann.flexCarry, awakeners[m.awakenerId].name).toBeTruthy()
          }
          for (const m of team.composition) {
            if (rest === 'E0') {
              expect(['Tawil', 'Murphy: Fauxborn', 'Daffodil'].includes(awakeners[m.awakenerId].name) && m.roleInThisTeam === 'main_dps').toBe(false)
            }
          }
        }
      }
    }
  })
})
