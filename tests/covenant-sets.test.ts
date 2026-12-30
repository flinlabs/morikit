import { describe, expect, it } from 'vitest'
import { getAwakeners, getCovenants } from '@/lib/db'
import {
  EMPTY_FILTER_TEXT,
  SET_FILTERS,
  copyEffects,
  covenantSets,
  filterSets,
  ownedSets,
} from '@/lib/covenant-view'
import {
  MAX_COPY_LABEL,
  addCovenantCopy,
  copyLoadout,
  covenantCopies,
  createEmptyRoster,
  freeCopies,
  getCovenantEntry,
  newCovenantCopy,
  removeCovenantCopy,
  secondCovenant,
  setAwakenerOwned,
  setCopyLabel,
  setCovenantEntry,
  setCovenantPiece,
  setPieceBound,
  wearCopy,
  wearCovenant,
  wearSecondCovenant,
  wornCovenant,
  wornLoadout,
} from '@/lib/roster'
import { fullRoster } from './helpers'
import type { UserRoster } from '@/lib/types'

/* ---------------------------------------------------------------------------
   Sets on their own.

   A copy of a set can be started, labelled and filled with pieces with nobody
   wearing it, then put on an Awakener as that exact copy.
--------------------------------------------------------------------------- */

const awk = getAwakeners()
const sets = Object.values(getCovenants()).map((c) => ({ id: c.id, name: c.name }))
const idByName = (n: string) => Object.values(awk).find((a) => a.name === n)!.id
const setByName = (n: string) => sets.find((c) => c.name === n)!.id
const nameOf = (id: string) => awk[id]?.name ?? id

const kathi = idByName('Kathigu-Ra')
const karen = idByName('Karen')
const feast = setByName('Feast from Afar')
const rabbit = setByName('Cursed Rabbit')
const copiesOf = (r: UserRoster, set: string) => covenantCopies(getCovenantEntry(r, set))
const piece = (slot: 1 | 2 | 3 | 4 | 5 | 6) => ({ slot, mainStatKey: 'CRIT_RATE', level: 12, substats: [] })

describe('starting a set', () => {
  it('makes a set owned with its first copy', () => {
    const made = newCovenantCopy(createEmptyRoster(), feast)
    expect(getCovenantEntry(made.roster, feast).owned).toBe(true)
    expect(copiesOf(made.roster, feast).map((c) => c.id)).toEqual([made.copyId])
  })

  it('starts another copy of a set already owned', () => {
    const first = newCovenantCopy(createEmptyRoster(), feast)
    const second = newCovenantCopy(first.roster, feast)
    expect(second.copyId).not.toBe(first.copyId)
    expect(copiesOf(second.roster, feast)).toHaveLength(2)
    expect(copiesOf(second.roster, feast)[1].pieces ?? []).toHaveLength(0)
  })

  it('takes pieces with nobody wearing it', () => {
    const made = newCovenantCopy(createEmptyRoster(), feast)
    let r = made.roster
    for (const slot of [1, 2, 3] as const) r = setCovenantPiece(r, feast, made.copyId, piece(slot))
    const copy = copiesOf(r, feast)[0]
    expect(copy.wornBy).toBeUndefined()
    expect(copy.pieces).toHaveLength(3)
    expect(copyLoadout(feast, copy).slots.map((s) => !!s.piece)).toEqual([true, true, true, false, false, false])
    expect(copyEffects(r, feast, made.copyId).three).toEqual({ active: true, text: 'Active' })
    expect(copyEffects(r, feast, made.copyId).six.text).toBe('3 of 6 pieces entered')
  })
})

describe('labelling a set', () => {
  it('keeps a label, trims it and clears it', () => {
    let r = setCopyLabel(fullRoster(), feast, 'copy-1', '  Kathi crit  set ')
    expect(copiesOf(r, feast)[0].label).toBe('Kathi crit set ')
    r = setCopyLabel(r, feast, 'copy-1', 'x'.repeat(60))
    expect(copiesOf(r, feast)[0].label).toHaveLength(MAX_COPY_LABEL)
    r = setCopyLabel(r, feast, 'copy-1', '   ')
    expect(copiesOf(r, feast)[0].label).toBeUndefined()
  })

  it('titles a row by its label, else by the set name, numbered when there are several', () => {
    let r = addCovenantCopy(fullRoster(), feast)
    const rows = (x: UserRoster) => ownedSets(x, sets, nameOf).filter((s) => s.covenantId === feast)
    expect(rows(r).map((s) => s.title)).toEqual(['Feast from Afar 1', 'Feast from Afar 2'])
    r = setCopyLabel(r, feast, 'copy-2', 'Spare')
    expect(rows(r).map((s) => s.title)).toEqual(['Feast from Afar 1', 'Spare'])
    expect(ownedSets(r, sets, nameOf).find((s) => s.covenantId === rabbit)?.title).toBe('Cursed Rabbit')
  })
})

describe('the list of sets', () => {
  it('lists every owned copy by set name, and nothing that is not owned', () => {
    const rows = ownedSets(fullRoster(), sets, nameOf)
    expect(rows).toHaveLength(sets.length)
    const names = rows.map((r) => r.setName)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
    expect(ownedSets(createEmptyRoster(), sets, nameOf)).toEqual([])
  })

  it('says how many pieces are entered and who wears it', () => {
    let r = wearCovenant(fullRoster(), feast, kathi)
    r = setCovenantPiece(r, feast, 'copy-1', piece(1))
    const row = ownedSets(r, sets, nameOf).find((s) => s.covenantId === feast)!
    expect(row).toMatchObject({ pieces: 1, piecesText: '1 of 6 pieces', wearerId: kathi, wornText: 'Kathigu-Ra' })
    expect(ownedSets(r, sets, nameOf).find((s) => s.covenantId === rabbit)).toMatchObject({
      wearerId: '',
      wornText: 'Not worn',
    })
  })

  it('marks a second set, and ignores a wearer who is not owned', () => {
    let r = wearSecondCovenant(wearCovenant(fullRoster(), feast, kathi), rabbit, kathi)
    expect(ownedSets(r, sets, nameOf).find((s) => s.covenantId === rabbit)?.wornText).toBe(
      'Kathigu-Ra, second set'
    )
    r = setAwakenerOwned(r, kathi, false)
    expect(ownedSets(r, sets, nameOf).find((s) => s.covenantId === feast)?.wornText).toBe('Not worn')
  })
})

describe('putting one exact copy on an Awakener', () => {
  const two = () => addCovenantCopy(fullRoster(), feast)

  it('puts on the copy asked for, not the first free one', () => {
    const r = wearCopy(two(), feast, 'copy-2', kathi)
    expect(wornCovenant(r, kathi)).toMatchObject({ covenantId: feast, copy: { id: 'copy-2' } })
    expect(copiesOf(r, feast)[0].wornBy).toBeUndefined()
  })

  it('swaps copies of the same set on one Awakener', () => {
    const r = wearCopy(wearCopy(two(), feast, 'copy-1', kathi), feast, 'copy-2', kathi)
    expect(copiesOf(r, feast).map((c) => c.wornBy)).toEqual([undefined, kathi])
  })

  it('replaces the main set the Awakener wore and keeps their second set', () => {
    let r = wearSecondCovenant(wearCovenant(fullRoster(), feast, kathi), rabbit, kathi)
    const drain = setByName('Life Drain')
    r = wearCopy(r, drain, 'copy-1', kathi)
    expect(wornCovenant(r, kathi)?.covenantId).toBe(drain)
    expect(secondCovenant(r, kathi)?.covenantId).toBe(rabbit)
    expect(copiesOf(r, feast)[0].wornBy).toBeUndefined()
  })

  it('moves a copy from one Awakener to another', () => {
    const r = wearCopy(wearCovenant(fullRoster(), feast, kathi), feast, 'copy-1', karen)
    expect(wornCovenant(r, karen)?.covenantId).toBe(feast)
    expect(wornCovenant(r, kathi)).toBeUndefined()
  })

  it('leaves the first wearer on their second set when their main set moves away', () => {
    let r = wearSecondCovenant(wearCovenant(fullRoster(), feast, kathi), rabbit, kathi)
    r = wearCopy(r, feast, 'copy-1', karen)
    expect(wornCovenant(r, kathi)?.covenantId).toBe(rabbit)
    expect(secondCovenant(r, kathi)).toBeUndefined()
    expect(wornLoadout(r, kathi)!.slots.every((s) => s.covenantId === rabbit)).toBe(true)
  })

  it('takes a copy off with no Awakener given', () => {
    const r = wearCopy(wearCovenant(fullRoster(), feast, kathi), feast, 'copy-1', undefined)
    expect(wornCovenant(r, kathi)).toBeUndefined()
  })

  it('refuses an Awakener who is not owned, and a copy bound to somebody else', () => {
    const base = setAwakenerOwned(fullRoster(), karen, false)
    expect(wearCopy(base, feast, 'copy-1', karen)).toBe(base)
    let r = wearCovenant(fullRoster(), feast, kathi)
    r = setCovenantPiece(r, feast, 'copy-1', piece(1))
    r = setPieceBound(r, feast, 'copy-1', 1, true, kathi)
    expect(wearCopy(r, feast, 'copy-1', karen)).toBe(r)
    expect(ownedSets(r, sets, nameOf).find((s) => s.covenantId === feast)?.boundTo).toBe(kathi)
  })
})

describe('deleting a set', () => {
  it('takes it off its wearer first', () => {
    let r = wearSecondCovenant(wearCovenant(addCovenantCopy(fullRoster(), feast), feast, kathi), rabbit, kathi)
    r = removeCovenantCopy(r, feast, 'copy-1')
    expect(copiesOf(r, feast).map((c) => c.id)).toEqual(['copy-2'])
    expect(wornCovenant(r, kathi)?.covenantId).toBe(rabbit)
    expect(secondCovenant(r, kathi)).toBeUndefined()
  })

  it('makes the set not owned when its last copy goes', () => {
    const r = removeCovenantCopy(fullRoster(), feast, 'copy-1')
    expect(getCovenantEntry(r, feast).owned).toBe(false)
    expect(ownedSets(r, sets, nameOf).some((s) => s.covenantId === feast)).toBe(false)
  })
})

describe('a second set left on its own', () => {
  it('counts as the main set when the main set is marked not owned', () => {
    let r = wearSecondCovenant(wearCovenant(fullRoster(), feast, kathi), rabbit, kathi)
    r = setCovenantEntry(r, feast, { owned: false })
    expect(wornCovenant(r, kathi)?.covenantId).toBe(rabbit)
    expect(secondCovenant(r, kathi)).toBeUndefined()
    expect(wornLoadout(r, kathi)!.slots.map((s) => s.covenantId)).toEqual(Array(6).fill(rabbit))
  })
})

describe('picking a copy from an Awakener\'s page', () => {
  const two = () => setCopyLabel(addCovenantCopy(fullRoster(), feast), feast, 'copy-2', 'Spare')
  const rowOf = (r: UserRoster, who: string) => {
    const view = covenantSets(who, 'dps', r, sets, nameOf)
    return [...view.recommended, ...view.others].find((x) => x.id === feast)!
  }

  it('lists no copies for a set the player has one of', () => {
    expect(rowOf(fullRoster(), kathi).copies).toBeUndefined()
  })

  it('lists each copy with its title and pieces', () => {
    const r = setCovenantPiece(two(), feast, 'copy-2', piece(1))
    expect(rowOf(r, kathi).copies).toEqual([
      { copyId: 'copy-1', title: 'Feast from Afar 1', piecesText: '0 of 6 pieces', state: 'free', status: '' },
      { copyId: 'copy-2', title: 'Spare', piecesText: '1 of 6 pieces', state: 'free', status: '' },
    ])
  })

  it('says which copy is worn, by whom, and which is bound', () => {
    let r = wearCopy(two(), feast, 'copy-2', karen)
    expect(rowOf(r, kathi).copies?.map((c) => [c.state, c.status])).toEqual([
      ['free', ''],
      ['taken', 'Worn by Karen'],
    ])
    expect(rowOf(r, karen).copies?.map((c) => [c.state, c.status])).toEqual([
      ['free', ''],
      ['worn', 'Wearing'],
    ])
    r = setCovenantPiece(r, feast, 'copy-2', piece(1))
    r = setPieceBound(r, feast, 'copy-2', 1, true, karen)
    r = wearCopy(r, feast, 'copy-2', undefined)
    expect(rowOf(r, kathi).copies?.[1]).toMatchObject({ state: 'taken', status: 'Bound to Karen' })
    expect(freeCopies(r, feast, kathi).map((c) => c.id)).toEqual(['copy-1'])
    expect(freeCopies(r, feast, karen).map((c) => c.id)).toEqual(['copy-1', 'copy-2'])
  })

  it('marks a copy worn as the second set', () => {
    const r = wearSecondCovenant(wearCovenant(two(), rabbit, kathi), feast, kathi, 'copy-2')
    expect(rowOf(r, kathi).copies?.map((c) => c.status)).toEqual(['', 'Second set'])
  })

  it('puts on one exact copy as the second set and keeps its positions on a swap', () => {
    let r = wearSecondCovenant(wearCovenant(two(), rabbit, kathi), feast, kathi, 'copy-2')
    expect(secondCovenant(r, kathi)).toMatchObject({ covenantId: feast, copy: { id: 'copy-2' } })
    r = wearSecondCovenant(r, feast, kathi, 'copy-1')
    expect(secondCovenant(r, kathi)?.copy).toMatchObject({ id: 'copy-1', wornSlots: [4, 5, 6] })
    expect(copiesOf(r, feast)[1].wornBy).toBeUndefined()
  })

  it('refuses a copy that is not free as the second set', () => {
    const base = wearCovenant(wearCopy(two(), feast, 'copy-2', karen), rabbit, kathi)
    expect(wearSecondCovenant(base, feast, kathi, 'copy-2')).toBe(base)
    expect(wearSecondCovenant(base, feast, kathi, 'nope')).toBe(base)
  })
})

describe('narrowing the list of sets', () => {
  // Feast has a piece and is worn, Cursed Rabbit has a piece and is free, the rest are empty and free.
  const mixed = () => {
    let r = wearCovenant(fullRoster(), feast, kathi)
    r = setCovenantPiece(r, feast, 'copy-1', piece(1))
    return setCovenantPiece(r, rabbit, 'copy-1', piece(2))
  }
  const rows = () => ownedSets(mixed(), sets, nameOf)

  it('shows every set by default', () => {
    expect(filterSets(rows(), 'all')).toHaveLength(sets.length)
  })

  it('keeps only the sets with a piece entered', () => {
    expect(filterSets(rows(), 'pieces').map((r) => r.setName)).toEqual(['Cursed Rabbit', 'Feast from Afar'])
  })

  it('keeps only the sets nobody wears', () => {
    const free = filterSets(rows(), 'free')
    expect(free).toHaveLength(sets.length - 1)
    expect(free.some((r) => r.covenantId === feast)).toBe(false)
  })

  it('offers the three choices in order', () => {
    expect(SET_FILTERS.map((f) => f.label)).toEqual(['All', 'With pieces', 'Not worn'])
  })

  it('has plain words for an empty list', () => {
    expect(filterSets(ownedSets(fullRoster(), sets, nameOf), 'pieces')).toEqual([])
    for (const text of Object.values(EMPTY_FILTER_TEXT)) expect(text).not.toMatch(/undefined|—|–/)
  })
})
