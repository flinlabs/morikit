import { describe, expect, it } from 'vitest'
import * as db from '@/lib/db'
import { covenantRoles } from '@/lib/covenant-goals'
import {
  covenantGoal,
  covenantList,
  covenantSets,
  covenantTodo,
  effectStatus,
  enteredText,
  firstBuild,
  pieceAdvice,
  copyBinding,
  pieceCards,
  setTotals,
  starsText,
  subValueText,
} from '@/lib/covenant-view'
import { MENU_REALMS } from '@/lib/awakener-menu'
import { recommendedCovenantIds } from '@/lib/bis-client'
import {
  addCovenantCopy,
  bindCovenantCopy,
  covenantCopies,
  createEmptyRoster,
  getCovenantEntry,
  pieceIsBound,
  removeCovenantPiece,
  setAwakenerOwned,
  setCovenantPiece,
  setPieceBound,
  setCovenantEntry,
  takeOffCovenant,
  wearCovenant,
  wornCovenant,
  wornLoadout,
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
    expect(g.pieces[5]).toMatchObject({ roman: 'VI', text: 'Any', filler: true })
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

describe('entering pieces', () => {
  const life = () => setId('Life Drain')
  const start = () => wearCovenant(fullRoster(), life(), id('Doll'))
  const copyOf = (r: ReturnType<typeof fullRoster>) => wornCovenant(r, id('Doll'))!.copy
  const add = (r: ReturnType<typeof fullRoster>, slot: 1 | 2 | 3 | 4 | 5 | 6, level = 0) =>
    setCovenantPiece(r, life(), copyOf(r).id, {
      slot,
      mainStatKey: 'KEYFLARE_REGEN',
      level,
      substats: [],
    })

  it('adds a piece, keeps the pieces in order and replaces one in the same position', () => {
    let r = add(add(start(), 4), 1)
    expect(copyOf(r).pieces?.map((p) => p.slot)).toEqual([1, 4])
    r = setCovenantPiece(r, life(), copyOf(r).id, {
      slot: 4,
      mainStatKey: 'SIGIL_YIELD',
      level: 7,
      substats: [{ statKey: 'CRIT_RATE', level: 5 }],
    })
    expect(copyOf(r).pieces?.length).toBe(2)
    expect(copyOf(r).pieces?.[1]).toMatchObject({ mainStatKey: 'SIGIL_YIELD', level: 7 })
  })

  it('keeps levels inside what the game allows, and at most three sub attributes', () => {
    const r = setCovenantPiece(start(), life(), copyOf(start()).id, {
      slot: 2,
      mainStatKey: 'CRIT_RATE',
      level: 40,
      substats: [
        { statKey: 'CRIT_DMG', level: 0 },
        { statKey: 'DMG_AMP', level: 99 },
        { statKey: 'SIGIL_YIELD', level: 3 },
        { statKey: 'REALM_MASTERY', level: 3 },
      ],
    })
    const piece = copyOf(r).pieces![0]
    expect(piece.level).toBe(12)
    expect(piece.substats.map((x) => x.level)).toEqual([1, 8, 3])
  })

  it('removes a piece', () => {
    const r = removeCovenantPiece(add(add(start(), 1), 2), life(), copyOf(start()).id, 1)
    expect(copyOf(r).pieces?.map((p) => p.slot)).toEqual([2])
  })

  it('leaves the other copies and the other sets alone', () => {
    const two = addCovenantCopy(start(), life())
    const r = add(two, 3)
    const others = covenantCopies(getCovenantEntry(r, life())).filter((c) => c.id !== copyOf(r).id)
    expect(others.every((c) => !c.pieces?.length)).toBe(true)
    expect(getCovenantEntry(r, setId('Paradox'))).toEqual(getCovenantEntry(two, setId('Paradox')))
  })

  it('binds one piece at a time, and the copy stays with the Awakener while one is bound', () => {
    let r = add(add(start(), 1), 2)
    r = setPieceBound(r, life(), copyOf(r).id, 1, true, id('Doll'))
    expect(copyOf(r).pieces?.map((p) => p.bound)).toEqual([true, false])
    expect(copyOf(r).boundTo).toBe(id('Doll'))
    // Nobody else can put the copy on, even once Doll takes it off.
    const off = takeOffCovenant(r, id('Doll'))
    expect(wornCovenant(wearCovenant(off, life(), id('Ramona')), id('Ramona'))).toBeUndefined()

    r = setPieceBound(r, life(), copyOf(r).id, 1, false, id('Doll'))
    expect(copyOf(r).boundTo).toBeUndefined()
  })

  it('starts a new piece unbound beside bound ones', () => {
    let r = add(start(), 1)
    r = setPieceBound(r, life(), copyOf(r).id, 1, true, id('Doll'))
    r = add(r, 2)
    const copy = copyOf(r)
    expect(copy.pieces!.map((p) => pieceIsBound(copy, p))).toEqual([true, false])
  })

  it('ends the binding when the last bound piece is removed', () => {
    let r = add(add(start(), 1), 2)
    r = setPieceBound(r, life(), copyOf(r).id, 1, true, id('Doll'))
    r = removeCovenantPiece(r, life(), copyOf(r).id, 1)
    expect(copyOf(r).boundTo).toBeUndefined()
  })

  it('reads every piece of a copy bound as a whole as bound', () => {
    let r = start()
    r = bindCovenantCopy(r, life(), copyOf(r).id, id('Doll'))
    r = add(r, 1)
    const copy = copyOf(r)
    expect(pieceIsBound(copy, copy.pieces![0])).toBe(true)
    // Unbinding that one piece leaves nothing bound, so the copy is free again.
    r = setPieceBound(r, life(), copy.id, 1, false, id('Doll'))
    expect(copyOf(r).boundTo).toBeUndefined()
  })

  it('ignores a piece that is not there when binding', () => {
    const r = start()
    expect(setPieceBound(r, life(), copyOf(r).id, 5, true, id('Doll'))).toEqual(r)
  })
})

describe('the piece cards', () => {
  const life = setId('Life Drain')
  const worn = () => wearCovenant(fullRoster(), life, id('Kathigu-Ra'))
  const copyOf = (r: ReturnType<typeof fullRoster>) => wornCovenant(r, id('Kathigu-Ra'))!.copy
  const goal = covenantGoal(id('Kathigu-Ra'), 'dps')

  it('shows six empty positions with what the build wants on each', () => {
    const cards = pieceCards(copyOf(worn()), goal)
    expect(cards.map((c) => c.roman)).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI'])
    expect(cards.every((c) => c.empty && !c.bound)).toBe(true)
    expect(cards[0].wants).toBe('Wants Crit Rate')
    expect(cards[3].wants).toBe('Wants Keyflare Regen')
    expect(enteredText(cards)).toBe('0 of 6 entered')
  })

  it('offers the four main attributes of a position and marks the wanted ones', () => {
    const cards = pieceCards(copyOf(worn()), goal)
    expect(cards[0].options.map((o) => o.label)).toEqual([
      'Crit Rate',
      'Crit DMG',
      'Aliemus Regen',
      'Keyflare Regen',
    ])
    expect(cards[0].options.filter((o) => o.wanted).map((o) => o.label)).toEqual(['Crit Rate'])
    const tied = pieceCards(copyOf(worn()), covenantGoal(id('Agrippa'), 'dps'))
    expect(tied[0].options.filter((o) => o.wanted).map((o) => o.label)).toEqual([
      'Crit Rate',
      'Crit DMG',
    ])
    expect(tied[5].wants).toBe('Any main attribute')
    expect(tied[5].options.some((o) => o.wanted)).toBe(false)
  })

  it('writes an entered piece out in full', () => {
    let r = worn()
    r = setCovenantPiece(r, life, copyOf(r).id, {
      slot: 3,
      mainStatKey: 'CRIT_RATE',
      level: 12,
      substats: [
        { statKey: 'CRIT_DMG', level: 5 },
        { statKey: 'SIGIL_YIELD', level: 5 },
        { statKey: 'KEYFLARE_REGEN', level: 8 },
      ],
    })
    r = setPieceBound(r, life, copyOf(r).id, 3, true, id('Kathigu-Ra'))
    const cards = pieceCards(copyOf(r), goal)
    expect(cards[2]).toMatchObject({ empty: false, main: 'Crit Rate', levelText: '+12', bound: true })
    expect(cards[2].subs.map((s) => `${s.name} ${s.levelText} ${s.value}`)).toEqual([
      'Crit DMG 5/8 +1.5%',
      'Sigil Yield 5/8 +0.75%',
      'Keyflare Regen 8/8 +2.4',
    ])
    expect(enteredText(cards)).toBe('1 of 6 entered')
  })

  it('gives each sub attribute its value at the top level', () => {
    expect(
      (
        [
          'CRIT_RATE',
          'CRIT_DMG',
          'KEYFLARE_REGEN',
          'DMG_AMP',
          'SIGIL_YIELD',
          'DEATH_RESISTANCE',
          'ALIEMUS_REGEN',
          'REALM_MASTERY',
        ] as const
      ).map((k) => subValueText(k, 8))
    ).toEqual(['+1.6%', '+2.4%', '+2.4', '+1.6%', '+1.2%', '+5.6%', '+0.8', '+4'])
    expect(subValueText('CRIT_RATE', 1)).toBe('+0.2%')
    expect(subValueText('NOT_A_STAT', 3)).toBe('')
  })

  it('works without a goal', () => {
    const cards = pieceCards(copyOf(worn()))
    expect(cards.every((c) => c.wants === '' && !c.options.some((o) => o.wanted))).toBe(true)
  })
})

describe('advice for each piece', () => {
  // Kathigu-Ra, DPS: Crit Rate, then Crit DMG, then DMG Amplification, then Keyflare Regen.
  // Pieces I to III want Crit Rate, IV Keyflare Regen, V and VI DMG Amplification.
  const who = id('Kathigu-Ra')
  const feast = setId('Feast from Afar')
  type R = ReturnType<typeof fullRoster>
  type Sub = [string, number]
  const copyOf = (r: R) => wornCovenant(r, who)!.copy
  const put = (r: R, slot: 1 | 2 | 3 | 4 | 5 | 6, main: string, level: number, subs: Sub[]) =>
    setCovenantPiece(r, feast, copyOf(r).id, {
      slot,
      mainStatKey: main,
      level,
      substats: subs.map(([statKey, lv]) => ({ statKey, level: lv })),
    })
  const start = () => wearCovenant(fullRoster(), feast, who)
  const good: Sub[] = [
    ['CRIT_DMG', 6],
    ['DMG_AMP', 4],
    ['KEYFLARE_REGEN', 8],
  ]
  const advise = (r: R) => pieceAdvice(copyOf(r), who, 'dps')

  it('has nothing to say about an empty position except what it wants', () => {
    const a = advise(start())
    expect(a.every((x) => x.kind === 'empty' && x.text === '')).toBe(true)
    expect(a.map((x) => x.want)).toEqual([
      'Crit Rate',
      'Crit Rate',
      'Crit Rate',
      'Keyflare Regen',
      'DMG Amplification',
      'DMG Amplification',
    ])
  })

  it('calls a piece done at +12 with three sub attributes the build wants', () => {
    const a = advise(put(start(), 1, 'CRIT_RATE', 12, good))[0]
    expect(a).toMatchObject({ kind: 'done', text: 'Done', main: 'good', mainNote: '', rerolls: 0 })
    expect(a.lines.map((l) => l.text)).toEqual(['Keep', 'Keep', 'Keep'])
    expect(a.rerollText).toBe('')
  })

  it('says to replace a piece whose main attribute does nothing for the build', () => {
    const a = advise(put(start(), 4, 'SIGIL_YIELD', 12, good))[3]
    expect(a).toMatchObject({ kind: 'replace', text: 'Replace', main: 'replace' })
    expect(a.mainNote).toBe(
      'Sigil Yield does nothing for this build. A main attribute cannot be changed, so look for a Keyflare Regen piece.'
    )
    expect(a.rerollText).toBe('')
  })

  it('accepts a main attribute from lower in the priority list, with a note', () => {
    const a = advise(put(start(), 1, 'CRIT_DMG', 12, good))[0]
    expect(a).toMatchObject({ kind: 'done', main: 'works' })
    expect(a.mainNote).toBe('Crit Rate would be a little better here.')
  })

  it('asks for sub attributes first, then the level, then rerolls', () => {
    const bad: Sub[] = [
      ['CRIT_DMG', 6],
      ['SIGIL_YIELD', 8],
      ['REALM_MASTERY', 2],
    ]
    expect(advise(put(start(), 1, 'CRIT_RATE', 3, []))[0]).toMatchObject({
      kind: 'subs',
      text: 'Add sub attributes',
      needsLevel: true,
    })
    expect(advise(put(start(), 1, 'CRIT_RATE', 3, bad))[0]).toMatchObject({
      kind: 'level',
      text: 'Raise to +12',
      rerolls: 2,
    })
    expect(advise(put(start(), 1, 'CRIT_RATE', 12, bad))[0]).toMatchObject({
      kind: 'reroll',
      text: 'Reroll 2 lines',
    })
  })

  it('judges each sub attribute by the priority list and its level', () => {
    const a = advise(
      put(start(), 1, 'CRIT_RATE', 12, [
        ['CRIT_DMG', 4],
        ['KEYFLARE_REGEN', 3],
        ['ALIEMUS_REGEN', 8],
      ])
    )[0]
    expect(a.lines.map((l) => l.text)).toEqual(['Keep', 'Low roll', 'Reroll'])
    expect(a.text).toBe('Reroll 1 line')
  })

  it('names the lines to lock, the higher priority first, and what the reroll costs', () => {
    const one = advise(
      put(start(), 1, 'CRIT_RATE', 12, [
        ['SIGIL_YIELD', 8],
        ['CRIT_DMG', 5],
        ['REALM_MASTERY', 8],
      ])
    )[0]
    expect(one.rerollText).toBe('Lock Crit DMG, then reroll.')
    expect(one.costText).toBe('A reroll with 1 line locked costs 1 Remembrance Quill.')

    const two = advise(
      put(start(), 1, 'CRIT_RATE', 12, [
        ['KEYFLARE_REGEN', 8],
        ['SIGIL_YIELD', 8],
        ['CRIT_DMG', 4],
      ])
    )[0]
    expect(two.rerollText).toBe('Lock Crit DMG and Keyflare Regen, then reroll.')
    expect(two.costText).toBe('A reroll with 2 lines locked costs 10 Remembrance Quills.')

    const none = advise(
      put(start(), 1, 'CRIT_RATE', 12, [
        ['SIGIL_YIELD', 8],
        ['CRIT_DMG', 2],
        ['REALM_MASTERY', 8],
      ])
    )[0]
    expect(none.rerollText).toBe('Reroll with no line locked.')
    expect(none.costText).toBe('')
  })

  it('sets a stat that only an all-Chaos team wants apart from the rerolls', () => {
    const r = wearCovenant(fullRoster(), feast, id('Ogier'))
    const copy = wornCovenant(r, id('Ogier'))!.copy
    const withPiece = setCovenantPiece(r, feast, copy.id, {
      slot: 2,
      mainStatKey: 'CRIT_RATE',
      level: 12,
      substats: [
        { statKey: 'REALM_MASTERY', level: 8 },
        { statKey: 'KEYFLARE_REGEN', level: 8 },
        { statKey: 'KEYFLARE_REGEN', level: 8 },
      ],
    })
    const a = pieceAdvice(wornCovenant(withPiece, id('Ogier'))!.copy, id('Ogier'), 'support')[1]
    expect(a.lines[0]).toEqual({ verdict: 'optional', text: 'All-Chaos teams only' })
    expect(a.rerolls).toBe(0)
  })

  it('follows what changes at E1', () => {
    const r = wearCovenant(fullRoster(), feast, id('Arachne'))
    const copy = wornCovenant(r, id('Arachne'))!.copy
    const withPiece = setCovenantPiece(r, feast, copy.id, {
      slot: 1,
      mainStatKey: 'KEYFLARE_REGEN',
      level: 12,
      substats: [
        { statKey: 'REALM_MASTERY', level: 8 },
        { statKey: 'KEYFLARE_REGEN', level: 8 },
        { statKey: 'KEYFLARE_REGEN', level: 8 },
      ],
    })
    const c = wornCovenant(withPiece, id('Arachne'))!.copy
    expect(pieceAdvice(c, id('Arachne'), 'support', 'E0')[0].lines[0].verdict).toBe('reroll')
    expect(pieceAdvice(c, id('Arachne'), 'support', 'E2')[0].lines[0].verdict).toBe('keep')
  })
})

describe('what to do next', () => {
  const who = id('Kathigu-Ra')
  const feast = setId('Feast from Afar')
  type R = ReturnType<typeof fullRoster>
  type Sub = [string, number]
  const copyOf = (r: R) => wornCovenant(r, who)!.copy
  const put = (r: R, slot: 1 | 2 | 3 | 4 | 5 | 6, main: string, level: number, subs: Sub[]) =>
    setCovenantPiece(r, feast, copyOf(r).id, {
      slot,
      mainStatKey: main,
      level,
      substats: subs.map(([statKey, lv]) => ({ statKey, level: lv })),
    })
  const start = () => wearCovenant(fullRoster(), feast, who)
  const good: Sub[] = [
    ['CRIT_DMG', 6],
    ['DMG_AMP', 4],
    ['KEYFLARE_REGEN', 8],
  ]
  const todo = (r: R) => covenantTodo(pieceAdvice(copyOf(r), who, 'dps'))

  it('groups the empty positions by what they want', () => {
    expect(todo(start())).toEqual([
      'Fill I, II and III with Crit Rate pieces.',
      'Fill IV with a Keyflare Regen piece.',
      'Fill V and VI with DMG Amplification pieces.',
    ])
  })

  it('says any piece where nothing on the position helps, and joins equal stats', () => {
    const r = wearCovenant(fullRoster(), feast, id('Agrippa'))
    const t = covenantTodo(pieceAdvice(wornCovenant(r, id('Agrippa'))!.copy, id('Agrippa'), 'dps'))
    expect(t[0]).toBe('Fill I, II and III with Crit DMG or Crit Rate pieces.')
    expect(t).toContain('Fill VI with any piece.')
  })

  it('orders the work: fill, replace, sub attributes, level, then the most rerolls first', () => {
    let r = start()
    r = put(r, 1, 'CRIT_RATE', 12, [
      ['SIGIL_YIELD', 8],
      ['REALM_MASTERY', 8],
      ['ALIEMUS_REGEN', 8],
    ])
    r = put(r, 2, 'CRIT_RATE', 12, [
      ['CRIT_DMG', 8],
      ['REALM_MASTERY', 8],
      ['DMG_AMP', 8],
    ])
    r = put(r, 3, 'CRIT_RATE', 7, good)
    r = put(r, 4, 'SIGIL_YIELD', 12, good)
    r = put(r, 5, 'DMG_AMP', 12, [])
    expect(todo(r)).toEqual([
      'Fill VI with a DMG Amplification piece.',
      'Replace IV with a Keyflare Regen piece.',
      'Add sub attributes to V.',
      'Raise III to +12.',
      'Reroll 3 lines on I.',
      'Reroll 1 line on II.',
    ])
  })

  it('shares a sentence between pieces that need the same number of rerolls', () => {
    let r = start()
    const bad: Sub[] = [
      ['CRIT_DMG', 8],
      ['REALM_MASTERY', 8],
      ['SIGIL_YIELD', 8],
    ]
    for (const slot of [1, 2, 3] as const) r = put(r, slot, 'CRIT_RATE', 12, bad)
    expect(todo(r)).toContain('Reroll 2 lines each on I, II and III.')
  })

  it('says so when all six pieces are finished', () => {
    let r = start()
    for (const slot of [1, 2, 3] as const) r = put(r, slot, 'CRIT_RATE', 12, good)
    r = put(r, 4, 'KEYFLARE_REGEN', 12, good)
    for (const slot of [5, 6] as const) r = put(r, slot, 'DMG_AMP', 12, good)
    expect(todo(r)).toEqual(['All six pieces are finished.'])
  })

  it('stays short and plain for every Awakener and build', () => {
    for (const a of all) {
      for (const build of covenantRoles(a.id)) {
        const r = wearCovenant(fullRoster(), feast, a.id)
        const t = covenantTodo(pieceAdvice(wornCovenant(r, a.id)!.copy, a.id, build))
        expect(t.length, a.name).toBeGreaterThan(0)
        expect(t.length).toBeLessThanOrEqual(6)
        for (const line of t) {
          expect(line, a.name).toMatch(/^Fill [IV, and]+ with (any pieces?|an? .+ piece|.+ pieces)\.$/)
          expect(line).not.toMatch(/undefined|—|–|_/)
        }
      }
    }
  })
})

describe('what the pieces give', () => {
  // Kathigu-Ra, DPS: Crit Rate, then Crit DMG, then DMG Amplification, then Keyflare Regen.
  const who = id('Kathigu-Ra')
  const feast = setId('Feast from Afar')
  type R = ReturnType<typeof fullRoster>
  type Sub = [string, number]
  const copyOf = (r: R) => wornCovenant(r, who)!.copy
  const put = (r: R, slot: 1 | 2 | 3 | 4 | 5 | 6, main: string, level: number, subs: Sub[]) =>
    setCovenantPiece(r, feast, copyOf(r).id, {
      slot,
      mainStatKey: main,
      level,
      substats: subs.map(([statKey, lv]) => ({ statKey, level: lv })),
    })
  const start = () => wearCovenant(fullRoster(), feast, who)
  const totals = (r: R) => setTotals(copyOf(r), who, 'dps')

  it('lists the wanted stats in the build order even with nothing entered', () => {
    const t = totals(start())
    expect(t.entered).toBe(0)
    expect(t.rows.map((r) => r.name)).toEqual([
      'Crit Rate',
      'Crit DMG',
      'DMG Amplification',
      'Keyflare Regen',
    ])
    expect(t.rows.every((r) => r.wanted && r.mains === '' && r.subs === '')).toBe(true)
  })

  it('counts the pieces towards the set effects', () => {
    const fx = (x: R) => effectStatus(wornLoadout(x, who)!, feast)
    expect(fx(start()).three).toEqual({ active: false, text: '0 of 3 pieces entered' })
    let r = put(put(start(), 1, 'CRIT_RATE', 12, []), 2, 'CRIT_RATE', 12, [])
    expect(fx(r).three.text).toBe('2 of 3 pieces entered')
    r = put(r, 3, 'CRIT_RATE', 12, [])
    expect(fx(r).three).toEqual({ active: true, text: 'Active' })
    expect(fx(r).six).toEqual({ active: false, text: '3 of 6 pieces entered' })
    for (const slot of [4, 5, 6] as const) r = put(r, slot, 'DMG_AMP', 0, [])
    expect(fx(r).six).toEqual({ active: true, text: 'Active' })
  })

  it('says where each main attribute sits and adds the sub attributes up', () => {
    let r = put(start(), 1, 'CRIT_RATE', 12, [
      ['CRIT_DMG', 5],
      ['SIGIL_YIELD', 8],
      ['KEYFLARE_REGEN', 3],
    ])
    r = put(r, 2, 'CRIT_RATE', 7, [
      ['CRIT_DMG', 8],
      ['CRIT_RATE', 4],
      ['SIGIL_YIELD', 2],
    ])
    r = put(r, 3, 'CRIT_DMG', 0, [])
    const rows = Object.fromEntries(totals(r).rows.map((x) => [x.name, x]))
    expect(rows['Crit Rate']).toMatchObject({ mains: 'I +12 and II +7', mainCount: 2, subs: '+0.8%' })
    expect(rows['Crit DMG']).toMatchObject({ mains: 'III +0', subs: '+3.9%', subLevels: 13 })
    expect(rows['Keyflare Regen']).toMatchObject({ mains: '', subs: '+0.9' })
    expect(rows['DMG Amplification']).toMatchObject({ mains: '', subs: '' })
    // A stat the build does not want shows only because a piece carries it.
    expect(rows['Sigil Yield']).toMatchObject({ wanted: false, subs: '+1.5%' })
    expect(rows['Realm Mastery']).toBeUndefined()
  })

  it('puts the wanted stats first', () => {
    const r = put(start(), 6, 'SIGIL_YIELD', 12, [['ALIEMUS_REGEN', 8]])
    expect(totals(r).rows.map((x) => x.name)).toEqual([
      'Crit Rate',
      'Crit DMG',
      'DMG Amplification',
      'Keyflare Regen',
      'Sigil Yield',
      'Aliemus Regen',
    ])
  })

  it('counts the bound main attributes', () => {
    let r = put(put(start(), 1, 'CRIT_RATE', 12, []), 2, 'CRIT_RATE', 12, [])
    r = setPieceBound(r, feast, copyOf(r).id, 1, true, who)
    expect(totals(r).rows[0]).toMatchObject({
      mains: 'I +12 bound and II +12',
      mainCount: 2,
      boundCount: 1,
    })
  })
})

describe('wording shared with the details dialog', () => {
  const who = id('Kathigu-Ra')
  const feast = setId('Feast from Afar')
  type R = ReturnType<typeof fullRoster>
  const copyOf = (r: R) => wornCovenant(r, who)!.copy
  const put = (r: R, slot: 1 | 2 | 3 | 4 | 5 | 6) =>
    setCovenantPiece(r, feast, copyOf(r).id, { slot, mainStatKey: 'CRIT_RATE', level: 0, substats: [] })
  const bind = (r: R, slot: 1 | 2 | 3 | 4 | 5 | 6) =>
    setPieceBound(r, feast, copyOf(r).id, slot, true, who)
  const nameOf = (x: string) => all.find((a) => a.id === x)?.name ?? x
  const start = () => wearCovenant(fullRoster(), feast, who)

  it('counts stars in words', () => {
    expect([0, 1, 2, 3].map(starsText)).toEqual(['0 stars', '1 star', '2 stars', '3 stars'])
  })

  it('reads a copy with nothing bound', () => {
    expect(copyBinding(copyOf(start()), nameOf)).toEqual({ pieces: 'None', who: '', whole: false })
    expect(copyBinding(copyOf(put(start(), 1)), nameOf).pieces).toBe('None')
  })

  it('names the bound pieces and who they are bound to', () => {
    let r = put(put(put(start(), 1), 3), 5)
    r = bind(r, 3)
    expect(copyBinding(copyOf(r), nameOf)).toEqual({
      pieces: 'Piece III',
      who: 'Kathigu-Ra',
      whole: false,
    })
    r = bind(r, 1)
    expect(copyBinding(copyOf(r), nameOf).pieces).toBe('Pieces I and III')
  })

  it('says so when all six pieces are bound', () => {
    let r = start()
    for (const slot of [1, 2, 3, 4, 5, 6] as const) r = bind(put(r, slot), slot)
    expect(copyBinding(copyOf(r), nameOf)).toMatchObject({ pieces: 'All six pieces', who: 'Kathigu-Ra' })
  })

  it('marks a copy bound as a whole before any piece was entered', () => {
    const r = bindCovenantCopy(start(), feast, copyOf(start()).id, who)
    expect(copyBinding(copyOf(r), nameOf)).toEqual({
      pieces: 'Whole set',
      who: 'Kathigu-Ra',
      whole: true,
    })
    // Once pieces are entered, the old whole-set binding reads piece by piece.
    expect(copyBinding(copyOf(put(put(r, 1), 2)), nameOf)).toMatchObject({
      pieces: 'Pieces I and II',
      whole: false,
    })
  })
})
