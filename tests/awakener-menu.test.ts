import { describe, expect, it } from 'vitest'
import {
  awakenerMenu,
  nextSlotAfterPick,
  ON_ANOTHER_TEAM,
  TOO_MANY_REALMS,
} from '../lib/awakener-menu'

const P = (id: string, realm: string, name = id) => ({ id, name, realm })
const owned = [
  P('u1', 'ULTRA', 'Uma'),
  P('c2', 'CHAOS', 'Bea'),
  P('c1', 'CHAOS', 'Abe'),
  P('k1', 'CARO', 'Kit'),
  P('a1', 'AEQUOR', 'Ada'),
  P('a2', 'AEQUOR', 'Ava'),
]
const realmOf = (id: string) => owned.find((a) => a.id === id)?.realm

describe('awakenerMenu', () => {
  it('groups by realm in the order Chaos, Aequor, Caro, Ultra, names in order inside', () => {
    const m = awakenerMenu({ owned, slots: [null, null, null, null], slotIndex: 0, realmOf })
    expect(m.groups.map((g) => g.realm)).toEqual(['CHAOS', 'AEQUOR', 'CARO', 'ULTRA'])
    expect(m.groups[0].people.map((a) => a.name)).toEqual(['Abe', 'Bea'])
    expect(m.blocked).toEqual([])
    expect(m.canJoin).toBe(6)
  })

  it('leaves out anyone already on the board', () => {
    const m = awakenerMenu({ owned, slots: ['c1', null, null, null], slotIndex: 1, realmOf })
    expect(m.groups.flatMap((g) => g.people.map((a) => a.id))).not.toContain('c1')
  })

  it('keeps a third realm apart, with the reason', () => {
    const m = awakenerMenu({ owned, slots: ['c1', 'a1', null, null], slotIndex: 2, realmOf })
    expect(m.groups.map((g) => g.realm)).toEqual(['CHAOS', 'AEQUOR'])
    expect(m.blocked).toHaveLength(1)
    expect(m.blocked[0].reason).toBe(TOO_MANY_REALMS)
    expect(m.blocked[0].people.map((a) => a.id)).toEqual(['k1', 'u1'])
    expect(m.cannotJoin).toBe(2)
  })

  it('does not count the realm of the member being replaced', () => {
    // Chaos and Aequor on the board. Replacing the only Aequor member frees that place.
    const m = awakenerMenu({ owned, slots: ['c1', 'a1', null, null], slotIndex: 1, realmOf })
    expect(m.blocked).toEqual([])
    expect(m.groups.map((g) => g.realm)).toEqual(['CHAOS', 'AEQUOR', 'CARO', 'ULTRA'])
  })

  it('keeps members of another team apart, and says so before the realm reason', () => {
    const m = awakenerMenu({
      owned,
      slots: ['c1', 'a1', null, null],
      slotIndex: 2,
      realmOf,
      elsewhere: new Set(['c2', 'k1']),
    })
    const by = Object.fromEntries(m.blocked.map((g) => [g.reason, g.people.map((a) => a.id)]))
    expect(by[ON_ANOTHER_TEAM]).toEqual(['c2', 'k1'])
    expect(by[TOO_MANY_REALMS]).toEqual(['u1'])
    expect(m.groups.flatMap((g) => g.people.map((a) => a.id))).toEqual(['a2'])
  })

  it('searches by name and filters by realm, for both lists', () => {
    const base = { owned, slots: ['c1', 'a1', null, null], slotIndex: 2, realmOf }
    expect(awakenerMenu({ ...base, query: ' av' }).groups[0].people.map((a) => a.id)).toEqual(['a2'])
    const caro = awakenerMenu({ ...base, realm: 'CARO' })
    expect(caro.canJoin).toBe(0)
    expect(caro.cannotJoin).toBe(1)
  })
})

describe('nextSlotAfterPick', () => {
  it('moves to the next empty slot after filling one', () => {
    expect(nextSlotAfterPick([null, null, null, null], 0)).toBe(1)
    expect(nextSlotAfterPick(['a', null, 'b', null], 1)).toBe(3)
    expect(nextSlotAfterPick([null, 'a', 'b', null], 3)).toBe(0)
  })
  it('closes when the board is full or someone was replaced', () => {
    expect(nextSlotAfterPick(['a', 'b', 'c', null], 3)).toBeUndefined()
    expect(nextSlotAfterPick(['a', null, null, null], 0)).toBeUndefined()
  })
})
