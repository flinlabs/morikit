import { describe, expect, it } from 'vitest'
import annotations from '../annotations/awakeners.json'
import { getAwakeners } from '../lib/db'
import { generateTeams } from '../lib/generate'
import { promoteFlexCarry, withEnlightenRoles } from '../lib/role-by-enlighten'
import type { EnlightenSlot, UserRoster } from '../lib/types'
import { awakenerIdByName, fullRoster } from './helpers'

/* The first role in an Awakener's list is the one a team card shows, so it has
   to be what their guide calls them. These are the ones that were off. */

const awakeners = getAwakeners()
const id = awakenerIdByName
const firstRole = (name: string) => awakeners[id(name)].annotation?.teamRoles?.[0]

function rosterAt(slot: EnlightenSlot): UserRoster {
  const roster = fullRoster()
  for (const e of Object.values(roster.awakeners)) e.enlightenSlot = slot
  return roster
}

describe('first roles follow the guides', () => {
  it('a support is not listed first as a damage dealer', () => {
    expect(firstRole('Arachne')).toBe('shielder')
    expect(firstRole('Pickman')).toBe('str_support')
    expect(firstRole('Ryker')).toBe('card_cycler')
    expect(firstRole('Wanda')).toBe('shielder')
    expect(firstRole('Karen')).toBe('weak_applier')
  })

  it('both copies of the annotations list the same roles', () => {
    const file = annotations as unknown as Record<string, { teamRoles: string[] }>
    for (const a of Object.values(awakeners)) {
      expect(file[a.id]?.teamRoles, a.name).toEqual(a.annotation?.teamRoles)
    }
  })
})

describe('Arachne is never the main DPS', () => {
  it('has no main DPS role at any enlighten', () => {
    for (const slot of ['E0', 'E1', 'E2', 'E3', 'OE', 'AA'] as EnlightenSlot[]) {
      const a = withEnlightenRoles(awakeners, rosterAt(slot))[id('Arachne')]
      expect(a.annotation?.teamRoles, slot).not.toContain('main_dps')
      expect(a.annotation?.flexCarry, slot).toBeFalsy()
    }
  })

  it('is not promoted on a team with no one else to carry', () => {
    const team = ['Arachne', 'Castor', 'Horla', 'Winkle'].map(id)
    const out = promoteFlexCarry(team, withEnlightenRoles(awakeners, rosterAt('E3')))
    expect(out[id('Arachne')].annotation?.teamRoles?.[0]).toBe('shielder')
  })

  it('is shown as a support on every generated team', () => {
    let seen = 0
    for (const slot of ['E0', 'E3'] as EnlightenSlot[]) {
      const roster = rosterAt(slot)
      const keys: string[] = []
      for (let press = 0; press < 4; press++) {
        const gen = generateTeams({ roster, mode: 'single', options: { excludeTeamKeys: [...keys] } })
        for (const t of gen.teams) {
          keys.push(t.composition.map((c) => c.awakenerId).sort().join('|'))
          const her = t.composition.find((c) => c.awakenerId === id('Arachne'))
          if (!her) continue
          seen++
          expect(her.roleInThisTeam).not.toBe('main_dps')
          expect(her.roleInThisTeam).not.toBe('sub_dps')
        }
      }
    }
    expect(seen).toBeGreaterThan(0)
  })
})
