import { describe, expect, it } from 'vitest'
import { awakenerIdByName } from './helpers'
import {
  covenantPlan,
  covenantWants,
  covenantRoleFor,
  enlightenText,
  nextStep,
} from '../lib/team-card'
import { getAwakeners } from '../lib/db'

describe('enlightenText', () => {
  it('names the six named levels', () => {
    expect(enlightenText('E0', 0)).toBe('E0')
    expect(enlightenText('E3', 0)).toBe('E3')
    expect(enlightenText('OE', 0)).toBe('OE')
    expect(enlightenText('AA', 0)).toBe('AA')
  })
  it('never says a level that is not on the track', () => {
    for (const slot of ['E0', 'E1', 'E2', 'E3', 'OE', 'AA'] as const) {
      for (let copies = 0; copies <= 12; copies++) {
        expect(enlightenText(slot, copies)).toMatch(/^(E[0-3]|OE|AA|\+([1-9]|1[0-1]))$/)
      }
    }
  })
})

describe('nextStep', () => {
  const base = { owned: true, slot: 'E0' as const }
  it('says nothing when nothing is due', () => {
    expect(nextStep(base)).toBe('')
    expect(nextStep({ ...base, slot: 'AA', floor: 'E2', breakpoints: ['E1', 'E3'] })).toBe('')
  })
  it('asks for the pull first', () => {
    expect(nextStep({ ...base, owned: false, floor: 'E2' })).toBe('Pull this Awakener.')
  })
  it('asks for the level they need before anything else they own', () => {
    expect(
      nextStep({ ...base, slot: 'E1', floor: 'E3', keySkillSlots: ['Exalt'], skillLevels: { Exalt: 1 } })
    ).toBe('Get to E3.')
  })
  it('then a key skill below 4, by its name in the game', () => {
    expect(nextStep({ ...base, keySkillSlots: ['Skill2'], skillLevels: { Skill2: 3 } })).toBe(
      'Level Skill 2 to 4.'
    )
    expect(nextStep({ ...base, keySkillSlots: ['Skill2'], skillLevels: { Skill2: 4 } })).toBe('')
  })
  it('then Madness Omen below 6, only where it is a key talent', () => {
    expect(nextStep({ ...base, madnessOmenKey: true, madnessOmen: 5 })).toBe('Raise Madness Omen to 6.')
    expect(nextStep({ ...base, madnessOmenKey: true, madnessOmen: 6 })).toBe('')
    expect(nextStep({ ...base, madnessOmen: 0 })).toBe('')
  })
  it('then the next enlighten level that matters, never one already passed', () => {
    expect(nextStep({ ...base, slot: 'E1', breakpoints: ['E1', 'E3', 'OE'] })).toBe('Get to E3.')
    expect(nextStep({ ...base, slot: 'E3', breakpoints: ['E1', 'E3', 'OE'] })).toBe('Get to OE.')
    expect(nextStep({ ...base, slot: 'OE', breakpoints: ['E1', 'E3', 'OE'] })).toBe('')
  })
  it('ends every line with a full stop and stays short', () => {
    const lines = [
      nextStep({ ...base, owned: false }),
      nextStep({ ...base, floor: 'E2' }),
      nextStep({ ...base, keySkillSlots: ['Exalt'], skillLevels: { Exalt: 2 } }),
      nextStep({ ...base, madnessOmenKey: true }),
      nextStep({ ...base, breakpoints: ['AA'] }),
    ]
    for (const l of lines) {
      expect(l).toMatch(/\.$/)
      expect(l.length).toBeLessThanOrEqual(26)
    }
  })
})

describe('covenantWants', () => {
  const clem = awakenerIdByName('Clementine')
  const saya = awakenerIdByName('Saya')
  it('follows the build for the role on this team', () => {
    expect(covenantRoleFor(clem, 'main_dps')).toBe('dps')
    expect(covenantRoleFor(clem, 'keyflare_support')).toBe('support')
    expect(covenantWants(clem, 'main_dps', 'AA', false)).toEqual(['Keyflare Regen'])
  })
  it('follows the enlighten level', () => {
    expect(covenantWants(saya, 'main_dps', 'E0', false)).not.toEqual(['Sigil Yield'])
    expect(covenantWants(saya, 'main_dps', 'E1', false)).toEqual(['Sigil Yield'])
  })
  it('shows nothing for an Awakener with no data', () => {
    expect(covenantWants('awakener-9999', 'main_dps', 'E0', false)).toEqual([])
  })
})

describe('covenantPlan', () => {
  const clem = awakenerIdByName('Clementine')
  it('gives the order in words, ties joined with "and"', () => {
    const plan = covenantPlan(clem, 'main_dps', 'AA', false)!
    expect(plan.build).toBe('dps')
    expect(plan.orderText).toBe('Keyflare Regen, then Crit Rate and Crit DMG')
  })
  it('names a main attribute for each of the six pieces, for every Awakener', () => {
    for (const id of Object.keys(getAwakeners())) {
      for (const role of ['main_dps', 'keyflare_support']) {
        const plan = covenantPlan(id, role, 'E3', false)
        expect(plan, id).toBeDefined()
        expect(plan!.pieces.map((p) => p.roman)).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI'])
        for (const p of plan!.pieces) expect(p.text.length, id).toBeGreaterThan(0)
        // The card's short line is the first group of the full order.
        expect(covenantWants(id, role, 'E3', false)).toEqual(plan!.tiers[0])
      }
    }
  })
  it('is undefined for an Awakener with no data', () => {
    expect(covenantPlan('awakener-9999', 'main_dps', 'E0', false)).toBeUndefined()
  })
})
