import { describe, expect, it } from 'vitest'
import * as db from '@/lib/db'
import { covenantRoles } from '@/lib/covenant-goals'
import { covenantGoal, covenantList, firstBuild } from '@/lib/covenant-view'
import { MENU_REALMS } from '@/lib/awakener-menu'
import { awakenerIdByName } from './helpers'

const all = Object.values(db.getAwakeners()).map((a) => ({ id: a.id, name: a.name, realm: a.realm }))
const id = (name: string) => awakenerIdByName(name)

describe('the list of Awakeners on the Covenants page', () => {
  it('lists everyone by realm in the set order, and by name inside a realm', () => {
    const groups = covenantList(all, () => true, { ownedOnly: false, search: '' })
    expect(groups.map((g) => g.realm)).toEqual([...MENU_REALMS])
    expect(groups.flatMap((g) => g.rows).length).toBe(all.length)
    for (const g of groups) {
      const names = g.rows.map((r) => r.name)
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
      expect(g.rows.every((r) => r.realm === g.realm)).toBe(true)
    }
  })

  it('keeps only owned Awakeners when asked, and drops empty realms', () => {
    const mine = new Set([id('Ramona'), id('Doll')])
    const groups = covenantList(all, (x) => mine.has(x), { ownedOnly: true, search: '' })
    const rows = groups.flatMap((g) => g.rows)
    expect(rows.map((r) => r.name).sort()).toEqual(['Doll', 'Ramona'])
    expect(groups.every((g) => g.rows.length > 0)).toBe(true)
  })

  it('searches by name without minding capitals', () => {
    const rows = covenantList(all, () => true, { ownedOnly: false, search: ' mURphy ' }).flatMap(
      (g) => g.rows
    )
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((r) => /murphy/i.test(r.name))).toBe(true)
  })

  it('names the builds each Awakener has a goal for', () => {
    const rows = covenantList(all, () => true, { ownedOnly: false, search: '' }).flatMap(
      (g) => g.rows
    )
    const of = (name: string) => rows.find((r) => r.name === name)?.builds
    expect(of('Agrippa')).toBe('DPS · Support')
    expect(of('Aigis')).toBe('Support')
    expect(of('Kathigu-Ra')).toBe('DPS')
  })
})

describe('the build opened first', () => {
  it('follows the first role when the Awakener has that build', () => {
    expect(firstBuild(id('Agrippa'), 'main_dps')).toBe('dps')
    expect(firstBuild(id('Agrippa'), 'healer')).toBe('support')
  })

  it('falls back to the only build they have', () => {
    expect(firstBuild(id('Aigis'), 'main_dps')).toBe('support')
    expect(firstBuild(id('Kathigu-Ra'), 'shielder')).toBe('dps')
  })
})

describe("an Awakener's covenant goal", () => {
  it('gives the order and the main attribute for each piece', () => {
    const g = covenantGoal(id('Kathigu-Ra'), 'dps')!
    expect(g.orderText).toBe('Crit Rate, then Crit DMG, then DMG Amplification, then Keyflare Regen')
    expect(g.pieces.map((p) => `${p.roman} ${p.text}`)).toEqual([
      'I Crit Rate',
      'II Crit Rate',
      'III Crit Rate',
      'IV Keyflare Regen',
      'V DMG Amplification',
      'VI DMG Amplification',
    ])
    expect(g.builds).toEqual([{ key: 'dps', label: 'DPS' }])
  })

  it('joins stats that are equally good, in the order and on a piece', () => {
    const g = covenantGoal(id('Agrippa'), 'dps')!
    expect(g.tiers[0]).toEqual(['Crit Rate', 'Crit DMG'])
    expect(g.orderText).toBe('Crit Rate and Crit DMG, then Keyflare Regen')
    expect(g.pieces[0].text).toBe('Crit DMG or Crit Rate')
  })

  it('says Any where no main attribute on a piece helps', () => {
    const g = covenantGoal(id('Agrippa'), 'dps')!
    expect(g.pieces[5]).toEqual({ roman: 'VI', text: 'Any', filler: true })
  })

  it('switches build, and uses the build they have when asked for one they lack', () => {
    expect(covenantGoal(id('Agrippa'), 'support')!.orderText).toBe(
      'Keyflare Regen, then Sigil Yield and DMG Amplification'
    )
    expect(covenantGoal(id('Aigis'), 'dps')!.build).toBe('support')
  })

  it('says what changes at E1, before and after', () => {
    const before = covenantGoal(id('Arachne'), 'support', 'E0')!
    expect(before.extras).toContain('From E1, Realm Mastery becomes priority 3.')
    expect(before.orderText).not.toMatch(/Realm Mastery/)
    const after = covenantGoal(id('Arachne'), 'support', 'E2')!
    expect(after.extras).toContain('Realm Mastery counts from E1.')
    expect(after.tiers[2]).toContain('Realm Mastery')
  })

  it('notes all-Chaos teams and stats to avoid', () => {
    expect(covenantGoal(id('Ogier'), 'support')!.extras).toContain(
      'In an all-Chaos team, Realm Mastery joins priority 1.'
    )
    expect(covenantGoal(id('Aurita'), 'dps')!.extras).toContain('Avoid Aliemus Regen.')
  })

  it('writes the note in the game’s words', () => {
    const note = covenantGoal(id('Alva'), 'dps')!.note
    expect(note).toMatch(/Crit DMG and Death Resistance come before Crit Rate/)
    expect(covenantGoal(id('Castor'), 'dps')!.note).toMatch(/^DMG Amplification increases/)
  })

  it('has a goal with six pieces for every Awakener and build, in plain words', () => {
    for (const a of all) {
      const roles = covenantRoles(a.id)
      expect(roles.length, a.name).toBeGreaterThan(0)
      for (const role of roles) {
        for (const slot of ['E0', 'E2'] as const) {
          const g = covenantGoal(a.id, role, slot)!
          expect(g.build).toBe(role)
          expect(g.pieces.length).toBe(6)
          expect(g.tiers.length).toBeGreaterThan(0)
          const text = [g.orderText, ...g.pieces.map((p) => p.text), ...g.extras, g.note].join(' ')
          expect(text, a.name).not.toMatch(/undefined|—|–|\bDR\b|DMG Amp\b(?!lification)|_/)
        }
      }
    }
  })
})
