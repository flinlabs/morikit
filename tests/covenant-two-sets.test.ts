import { describe, expect, it } from 'vitest'
import { buildTeamRecommendation } from '@/lib/assign'
import { buildCandidateTeam } from '@/lib/filter'
import { getAwakeners, getCovenants } from '@/lib/db'
import {
  covenantGoal,
  covenantSets,
  covenantTodo,
  effectStatus,
  loadoutCards,
  pieceAdvice,
  positionsText,
  setTotals,
} from '@/lib/covenant-view'
import {
  SECOND_SET_SLOTS,
  bindCovenantCopy,
  covenantCopies,
  getCovenantEntry,
  secondCovenant,
  setCovenantPiece,
  setPieceBound,
  setPieceSet,
  takeOffCovenant,
  takeOffSet,
  wearCovenant,
  wearSecondCovenant,
  wornCovenant,
  wornLoadout,
} from '@/lib/roster'
import { fullRoster } from './helpers'
import type { UserRoster } from '@/lib/types'

/* ---------------------------------------------------------------------------
   Mixing two sets.

   An Awakener can wear pieces of two sets, for example three of each. Each of
   the six positions is filled from one set or the other, and a set's effects
   count only the pieces in the positions it fills.
--------------------------------------------------------------------------- */

const awk = getAwakeners()
const sets = Object.values(getCovenants()).map((c) => ({ id: c.id, name: c.name }))
const idByName = (n: string) => Object.values(awk).find((a) => a.name === n)!.id
const setByName = (n: string) => sets.find((c) => c.name === n)!.id
const nameOf = (id: string) => awk[id]?.name ?? id

const who = idByName('Kathigu-Ra')
const feast = setByName('Feast from Afar')
const rabbit = setByName('Cursed Rabbit')
const drain = setByName('Life Drain')

type Slot = 1 | 2 | 3 | 4 | 5 | 6
const piece = (slot: Slot, main = 'CRIT_RATE') => ({ slot, mainStatKey: main, level: 12, substats: [] })
const copyId = (r: UserRoster, set: string) =>
  covenantCopies(getCovenantEntry(r, set)).find((c) => c.wornBy === who)!.id
const put = (r: UserRoster, set: string, slot: Slot, main?: string) =>
  setCovenantPiece(r, set, copyId(r, set), piece(slot, main))
const start = () => wearSecondCovenant(wearCovenant(fullRoster(), feast, who), rabbit, who)
const slotsOf = (r: UserRoster, set: string) =>
  wornLoadout(r, who)!.slots.filter((s) => s.covenantId === set).map((s) => s.slot)

describe('putting on a second set', () => {
  it('starts it on pieces IV, V and VI and leaves the main set on the rest', () => {
    const r = start()
    expect(wornCovenant(r, who)?.covenantId).toBe(feast)
    expect(secondCovenant(r, who)?.covenantId).toBe(rabbit)
    expect(SECOND_SET_SLOTS).toEqual([4, 5, 6])
    expect(slotsOf(r, feast)).toEqual([1, 2, 3])
    expect(slotsOf(r, rabbit)).toEqual([4, 5, 6])
    expect(positionsText(wornLoadout(r, who)!, feast)).toBe('I, II and III')
    expect(positionsText(wornLoadout(r, who)!, rabbit)).toBe('IV, V and VI')
  })

  it('needs a main set first, and a different set', () => {
    expect(secondCovenant(wearSecondCovenant(fullRoster(), rabbit, who), who)).toBeUndefined()
    const one = wearCovenant(fullRoster(), feast, who)
    expect(wearSecondCovenant(one, feast, who)).toBe(one)
  })

  it('cannot take a copy somebody else wears or has bound', () => {
    const other = idByName('Karen')
    let r = wearCovenant(wearCovenant(fullRoster(), feast, who), rabbit, other)
    expect(wearSecondCovenant(r, rabbit, who)).toBe(r)
    r = bindCovenantCopy(wearCovenant(fullRoster(), feast, who), rabbit, 'copy-1', other)
    expect(wearSecondCovenant(r, rabbit, who)).toBe(r)
  })

  it('swaps the second set and keeps its positions', () => {
    let r = setPieceSet(start(), who, 3, rabbit)
    r = wearSecondCovenant(r, drain, who)
    expect(secondCovenant(r, who)?.covenantId).toBe(drain)
    expect(slotsOf(r, drain)).toEqual([3, 4, 5, 6])
    expect(covenantCopies(getCovenantEntry(r, rabbit)).some((c) => c.wornBy)).toBe(false)
  })

  it('keeps the second set when the main set is changed', () => {
    const r = wearCovenant(start(), drain, who)
    expect(wornCovenant(r, who)?.covenantId).toBe(drain)
    expect(secondCovenant(r, who)?.covenantId).toBe(rabbit)
    expect(slotsOf(r, drain)).toEqual([1, 2, 3])
  })

  it('makes the second set the main one when it is picked as the main set', () => {
    const r = wearCovenant(start(), rabbit, who)
    expect(wornCovenant(r, who)?.covenantId).toBe(rabbit)
    expect(secondCovenant(r, who)).toBeUndefined()
    expect(slotsOf(r, rabbit)).toEqual([1, 2, 3, 4, 5, 6])
  })
})

describe('taking a set off', () => {
  it('takes the second set off and gives all six positions back', () => {
    const r = takeOffSet(start(), who, rabbit)
    expect(secondCovenant(r, who)).toBeUndefined()
    expect(slotsOf(r, feast)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('turns the second set into the main one when the main set comes off', () => {
    const r = takeOffSet(start(), who, feast)
    expect(wornCovenant(r, who)?.covenantId).toBe(rabbit)
    expect(secondCovenant(r, who)).toBeUndefined()
    expect(slotsOf(r, rabbit)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('takes both off at once, and the copies keep their pieces', () => {
    let r = put(put(start(), feast, 1), rabbit, 4, 'SIGIL_YIELD')
    r = takeOffCovenant(r, who)
    expect(wornLoadout(r, who)).toBeUndefined()
    expect(covenantCopies(getCovenantEntry(r, feast))[0].pieces).toHaveLength(1)
    const second = covenantCopies(getCovenantEntry(r, rabbit))[0]
    expect(second.pieces).toHaveLength(1)
    expect(second.wornSlots).toBeUndefined()
  })
})

describe('moving a position between the two sets', () => {
  it('moves one position and back', () => {
    let r = setPieceSet(start(), who, 2, rabbit)
    expect(slotsOf(r, feast)).toEqual([1, 3])
    expect(slotsOf(r, rabbit)).toEqual([2, 4, 5, 6])
    r = setPieceSet(r, who, 2, feast)
    expect(slotsOf(r, feast)).toEqual([1, 2, 3])
  })

  it('can split the sets any way, such as 4 and 2', () => {
    const r = setPieceSet(start(), who, 4, feast)
    expect(slotsOf(r, feast)).toEqual([1, 2, 3, 4])
    expect(slotsOf(r, rabbit)).toEqual([5, 6])
  })

  it('does nothing with one set on, or for a set that is not worn', () => {
    const one = wearCovenant(fullRoster(), feast, who)
    expect(setPieceSet(one, who, 4, rabbit)).toBe(one)
    const two = start()
    expect(setPieceSet(two, who, 4, drain)).toBe(two)
  })

  it('shows the piece of whichever set fills the position', () => {
    let r = put(start(), rabbit, 4, 'SIGIL_YIELD')
    expect(wornLoadout(r, who)!.slots[3].piece?.mainStatKey).toBe('SIGIL_YIELD')
    r = setPieceSet(r, who, 4, feast)
    expect(wornLoadout(r, who)!.slots[3].piece).toBeUndefined()
    r = setPieceSet(r, who, 4, rabbit)
    expect(wornLoadout(r, who)!.slots[3].piece?.mainStatKey).toBe('SIGIL_YIELD')
  })
})

describe('set effects with two sets', () => {
  const three = () => {
    let r = start()
    for (const slot of [1, 2, 3] as const) r = put(r, feast, slot)
    for (const slot of [4, 5, 6] as const) r = put(r, rabbit, slot, 'DMG_AMP')
    return r
  }

  it('turns both 3 pieces effects on at three and three, and neither 6 pieces effect', () => {
    const worn = wornLoadout(three(), who)!
    for (const set of [feast, rabbit]) {
      const fx = effectStatus(worn, set)
      expect(fx.three).toEqual({ active: true, text: 'Active' })
      expect(fx.six).toEqual({ active: false, text: '3 of 6 pieces entered' })
    }
  })

  it('counts only the pieces in the positions a set fills', () => {
    // Four and two: the smaller set loses its 3 pieces effect.
    const r = put(setPieceSet(three(), who, 4, feast), feast, 4, 'DMG_AMP')
    const worn = wornLoadout(r, who)!
    expect(effectStatus(worn, feast).pieces).toBe(4)
    expect(effectStatus(worn, feast).three.active).toBe(true)
    expect(effectStatus(worn, rabbit).three).toEqual({ active: false, text: '2 of 3 pieces entered' })
  })

  it('still needs all six from one set for the 6 pieces effect', () => {
    let r = wearCovenant(fullRoster(), feast, who)
    for (const slot of [1, 2, 3, 4, 5, 6] as const) r = put(r, feast, slot)
    expect(effectStatus(wornLoadout(r, who)!, feast).six.active).toBe(true)
    r = wearSecondCovenant(r, rabbit, who)
    expect(effectStatus(wornLoadout(r, who)!, feast).six.active).toBe(false)
  })
})

describe('the six pieces across two sets', () => {
  const goal = covenantGoal(who, 'dps', 'E0')
  const name = (id: string) => sets.find((s) => s.id === id)!.name

  it('labels each card with its set and where to save it', () => {
    const r = put(start(), rabbit, 5, 'DMG_AMP')
    const cards = loadoutCards(wornLoadout(r, who)!, goal, name)
    expect(cards.map((c) => c.setName)).toEqual([
      'Feast from Afar',
      'Feast from Afar',
      'Feast from Afar',
      'Cursed Rabbit',
      'Cursed Rabbit',
      'Cursed Rabbit',
    ])
    expect(cards[4]).toMatchObject({ empty: false, covenantId: rabbit, copyId: copyId(r, rabbit) })
    expect(cards[0]).toMatchObject({ empty: true, covenantId: feast, copyId: copyId(r, feast) })
  })

  it('judges and adds up the worn pieces together', () => {
    let r = put(start(), feast, 1)
    r = put(r, rabbit, 5, 'DMG_AMP')
    // A piece of the main set in a position the second set fills is not worn.
    r = put(r, feast, 6, 'DMG_AMP')
    const merged = wornLoadout(r, who)!.merged
    expect(merged.pieces?.map((p) => p.slot)).toEqual([1, 5])
    expect(setTotals(merged, who, 'dps').entered).toBe(2)
    const advice = pieceAdvice(merged, who, 'dps')
    expect(advice.filter((a) => a.kind === 'empty').map((a) => a.roman)).toEqual(['II', 'III', 'IV', 'VI'])
    expect(covenantTodo(advice)[0]).toMatch(/^Fill /)
  })

  it('keeps a piece bound in the second set bound', () => {
    let r = put(start(), rabbit, 5, 'DMG_AMP')
    r = setPieceBound(r, rabbit, copyId(r, rabbit), 5, true, who)
    const worn = wornLoadout(r, who)!
    expect(worn.slots[4].bound).toBe(true)
    expect(worn.merged.pieces?.[0].bound).toBe(true)
  })
})

describe('the lists and the board with two sets', () => {
  it('marks both sets in the lists', () => {
    const view = covenantSets(who, 'dps', start(), sets, nameOf)
    expect(view.worn).toMatchObject({ id: feast, status: 'Wearing' })
    expect(view.second).toMatchObject({ id: rabbit, state: 'worn', status: 'Second set' })
    expect(covenantSets(who, 'dps', wearCovenant(fullRoster(), feast, who), sets, nameOf).second).toBeUndefined()
  })

  it('tells a teammate the second set is taken', () => {
    const other = idByName('Karen')
    const row = [
      ...covenantSets(other, 'dps', start(), sets, nameOf).recommended,
      ...covenantSets(other, 'dps', start(), sets, nameOf).others,
    ].find((r) => r.id === rabbit)!
    expect(row).toMatchObject({ state: 'taken', status: 'No free copy. Worn by Kathigu-Ra.' })
  })

  it('keeps the main set on the board and gives neither copy to a teammate', () => {
    const roster = start()
    const names = ['Kathigu-Ra', 'Karen', 'Aigis', 'Thais']
    const team = buildTeamRecommendation(
      buildCandidateTeam(names.map(idByName), awk, roster),
      1,
      roster,
      awk
    )
    const mine = team.composition.find((c) => c.awakenerId === who)!.covenantRecommendation
    expect(mine).toMatchObject({ covenantId: feast, worn: true, sixPieceAvailable: false })
    for (const c of team.composition) {
      if (c.awakenerId === who) continue
      expect([feast, rabbit]).not.toContain(c.covenantRecommendation.covenantId)
    }
  })
})
