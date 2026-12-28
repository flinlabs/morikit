import { describe, expect, it } from 'vitest'
import * as db from '@/lib/db'
import { covenantRoles } from '@/lib/covenant-goals'
import { covenantGoal, covenantList, covenantSets, firstBuild } from '@/lib/covenant-view'
import { MENU_REALMS } from '@/lib/awakener-menu'
import { recommendedCovenantIds } from '@/lib/bis-client'
import {
  addCovenantCopy,
  bindCovenantCopy,
  covenantCopies,
  createEmptyRoster,
  getCovenantEntry,
  setAwakenerOwned,
  setCovenantEntry,
  takeOffCovenant,
  wearCovenant,
  wornCovenant,
} from '@/lib/roster'
import { awakenerIdByName, fullRoster } from './helpers'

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

const sets = Object.values(db.getCovenants()).map((c) => ({ id: c.id, name: c.name }))
const setId = (name: string) => sets.find((c) => c.name === name)!.id
const nameOf = (x: string) => all.find((a) => a.id === x)?.name ?? x

describe('wearing a set', () => {
  it('puts a set on, and takes the old one off when another is put on', () => {
    let r = wearCovenant(fullRoster(), setId('Life Drain'), id('Doll'))
    expect(wornCovenant(r, id('Doll'))?.covenantId).toBe(setId('Life Drain'))
    r = wearCovenant(r, setId('Paradox'), id('Doll'))
    expect(wornCovenant(r, id('Doll'))?.covenantId).toBe(setId('Paradox'))
    expect(covenantCopies(getCovenantEntry(r, setId('Life Drain'))).some((c) => c.wornBy)).toBe(
      false
    )
  })

  it('takes a set off and leaves the copy in the collection', () => {
    const before = covenantCopies(getCovenantEntry(fullRoster(), setId('Life Drain'))).length
    const r = takeOffCovenant(wearCovenant(fullRoster(), setId('Life Drain'), id('Doll')), id('Doll'))
    expect(wornCovenant(r, id('Doll'))).toBeUndefined()
    expect(covenantCopies(getCovenantEntry(r, setId('Life Drain'))).length).toBe(before)
  })

  it('does nothing for a set that is not owned', () => {
    const r = wearCovenant(createEmptyRoster(), setId('Life Drain'), id('Doll'))
    expect(wornCovenant(r, id('Doll'))).toBeUndefined()
  })

  it('refuses the only copy when someone else wears it, and takes a second copy', () => {
    const one = wearCovenant(fullRoster(), setId('Life Drain'), id('Doll'))
    const refused = wearCovenant(one, setId('Life Drain'), id('Ramona'))
    expect(wornCovenant(refused, id('Ramona'))).toBeUndefined()
    expect(wornCovenant(refused, id('Doll'))?.covenantId).toBe(setId('Life Drain'))

    const two = wearCovenant(addCovenantCopy(one, setId('Life Drain')), setId('Life Drain'), id('Ramona'))
    expect(wornCovenant(two, id('Ramona'))?.covenantId).toBe(setId('Life Drain'))
    expect(wornCovenant(two, id('Doll'))?.copy.id).not.toBe(wornCovenant(two, id('Ramona'))?.copy.id)
  })

  it('prefers the copy bound to the Awakener, and never takes one bound to another', () => {
    let r = addCovenantCopy(fullRoster(), setId('Life Drain'))
    const [first, second] = covenantCopies(getCovenantEntry(r, setId('Life Drain')))
    r = bindCovenantCopy(r, setId('Life Drain'), second.id, id('Doll'))
    expect(wornCovenant(wearCovenant(r, setId('Life Drain'), id('Doll')), id('Doll'))?.copy.id).toBe(
      second.id
    )
    expect(wornCovenant(wearCovenant(r, setId('Life Drain'), id('Ramona')), id('Ramona'))?.copy.id).toBe(
      first.id
    )
  })

  it('comes off when the copy is bound to somebody else', () => {
    let r = wearCovenant(fullRoster(), setId('Life Drain'), id('Doll'))
    const copy = wornCovenant(r, id('Doll'))!.copy
    r = bindCovenantCopy(r, setId('Life Drain'), copy.id, id('Ramona'))
    expect(wornCovenant(r, id('Doll'))).toBeUndefined()
  })

  it('frees a copy left on an Awakener who is no longer owned', () => {
    let r = wearCovenant(fullRoster(), setId('Life Drain'), id('Agrippa'))
    r = setAwakenerOwned(r, id('Agrippa'), false)
    r = wearCovenant(r, setId('Life Drain'), id('Ramona'))
    expect(wornCovenant(r, id('Ramona'))?.covenantId).toBe(setId('Life Drain'))
  })

  it('stops counting a set as worn once it is no longer owned', () => {
    let r = wearCovenant(fullRoster(), setId('Life Drain'), id('Doll'))
    r = setCovenantEntry(r, setId('Life Drain'), { owned: false })
    expect(wornCovenant(r, id('Doll'))).toBeUndefined()
  })
})

describe('the recommended sets for a build', () => {
  const names = (awk: string, build: 'dps' | 'support') =>
    recommendedCovenantIds(id(awk), build).ids.map((x) => sets.find((c) => c.id === x)?.name)

  it('follows the build when the Awakener has a list for each', () => {
    expect(names('Agrippa', 'dps')).toEqual(['Dream of Medicine', 'Crimson Pulse', 'Steppenwolf'])
    expect(names('Agrippa', 'support')[0]).toBe("Burial Ground's Sighs")
    expect(names('Clementine', 'dps')[0]).toBe('Ring of Chamber 36')
    expect(names('Clementine', 'support')[0]).toBe('Life Drain')
    expect(names('Castor', 'support')).toContain('Photosynthesis Ritual')
  })

  it('says when one list stands for both builds', () => {
    expect(recommendedCovenantIds(id('Tawil'), 'dps').shared).toBe(true)
    expect(recommendedCovenantIds(id('Tawil'), 'support').ids).toEqual(
      recommendedCovenantIds(id('Tawil'), 'dps').ids
    )
    expect(recommendedCovenantIds(id('Agrippa'), 'dps').shared).toBe(false)
  })

  it('only names sets the catalogue knows, for every Awakener and build', () => {
    for (const a of all) {
      for (const build of covenantRoles(a.id)) {
        const rec = recommendedCovenantIds(a.id, build)
        expect(rec.ids.length, `${a.name} ${build}`).toBeGreaterThan(0)
        expect(new Set(rec.ids).size).toBe(rec.ids.length)
        for (const x of rec.ids) expect(sets.some((c) => c.id === x), `${a.name} ${x}`).toBe(true)
      }
    }
  })
})

describe('the sets shown for an Awakener', () => {
  it('ranks the recommended sets and offers every owned one to wear', () => {
    const v = covenantSets(id('Agrippa'), 'dps', fullRoster(), sets, nameOf)
    expect(v.worn).toBeUndefined()
    expect(v.recommended.map((r) => `${r.rank} ${r.name}`)).toEqual([
      '1 Dream of Medicine',
      '2 Crimson Pulse',
      '3 Steppenwolf',
    ])
    expect(v.recommended.every((r) => r.state === 'free' && r.status === '')).toBe(true)
    expect(v.sharedList).toBe(false)
    expect(v.others.length).toBe(sets.length - 3)
    const names = v.others.map((r) => r.name)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
  })

  it('marks sets that are not owned and leaves them out of the other sets', () => {
    const v = covenantSets(id('Agrippa'), 'dps', createEmptyRoster(), sets, nameOf)
    expect(v.recommended.every((r) => r.state === 'unowned' && r.status === 'Not owned')).toBe(true)
    expect(v.others).toEqual([])
  })

  it('shows the set worn, whether or not it is recommended', () => {
    const rec = covenantSets(
      id('Agrippa'),
      'dps',
      wearCovenant(fullRoster(), setId('Crimson Pulse'), id('Agrippa')),
      sets,
      nameOf
    )
    expect(rec.worn).toMatchObject({ name: 'Crimson Pulse', rank: 2, state: 'worn', status: 'Wearing' })
    expect(rec.recommended[1].state).toBe('worn')

    const other = covenantSets(
      id('Agrippa'),
      'dps',
      wearCovenant(fullRoster(), setId('Life Drain'), id('Agrippa')),
      sets,
      nameOf
    )
    expect(other.worn).toMatchObject({ name: 'Life Drain', state: 'worn' })
    expect(other.worn?.rank).toBeUndefined()
  })

  it('says who holds a set with no free copy', () => {
    let r = wearCovenant(fullRoster(), setId('Dream of Medicine'), id('Doll'))
    expect(covenantSets(id('Agrippa'), 'dps', r, sets, nameOf).recommended[0]).toMatchObject({
      state: 'taken',
      status: 'No free copy. Worn by Doll.',
    })
    const copy = covenantCopies(getCovenantEntry(r, setId('Crimson Pulse')))[0]
    r = bindCovenantCopy(r, setId('Crimson Pulse'), copy.id, id('Ramona'))
    expect(covenantSets(id('Agrippa'), 'dps', r, sets, nameOf).recommended[1].status).toBe(
      'No free copy. Bound to Ramona.'
    )
  })

  it('notes a list shared by both builds', () => {
    expect(covenantSets(id('Tawil'), 'support', fullRoster(), sets, nameOf).sharedList).toBe(true)
    expect(covenantSets(id('Aigis'), 'support', fullRoster(), sets, nameOf).sharedList).toBe(false)
  })

  it('carries the worn set into the list of Awakeners', () => {
    const r = wearCovenant(fullRoster(), setId('Life Drain'), id('Doll'))
    const rows = covenantList(all, () => true, {
      ownedOnly: false,
      search: '',
      wornSet: (x) => sets.find((c) => c.id === wornCovenant(r, x)?.covenantId)?.name,
    }).flatMap((g) => g.rows)
    expect(rows.find((x) => x.name === 'Doll')?.set).toBe('Life Drain')
    expect(rows.find((x) => x.name === 'Ramona')?.set).toBeUndefined()
  })
})
