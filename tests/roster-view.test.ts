import { describe, it, expect } from 'vitest'
import { getAwakeners } from '@/lib/db'
import { awakenerGroups, stepCopy, stoppingPoint, tileLines } from '@/lib/roster-view'
import { MENU_REALMS } from '@/lib/awakener-menu'

/* ---------------------------------------------------------------------------
   The Roster's Awakeners tab: who is listed, in what order, and the short
   lines under each name.
--------------------------------------------------------------------------- */

const everyone = Object.values(getAwakeners()).map((a) => ({
  id: a.id,
  name: a.name,
  realm: a.realm,
}))
const none = () => false

describe('awakener groups', () => {
  it('lists the realms in the order Chaos, Aequor, Caro, Ultra', () => {
    const groups = awakenerGroups({ awakeners: everyone, isOwned: none })
    expect(groups.map((g) => g.realm)).toEqual(['CHAOS', 'AEQUOR', 'CARO', 'ULTRA'])
  })

  it('takes that order from the one list the filter buttons and sorts use', () => {
    expect([...MENU_REALMS]).toEqual(['CHAOS', 'AEQUOR', 'CARO', 'ULTRA'])
  })

  it('lists every Awakener once, by name inside each realm', () => {
    const groups = awakenerGroups({ awakeners: everyone, isOwned: none })
    const ids = groups.flatMap((g) => g.people.map((p) => p.id))
    expect(ids.length).toBe(everyone.length)
    expect(new Set(ids).size).toBe(everyone.length)
    for (const g of groups) {
      expect(g.people.every((p) => p.realm === g.realm)).toBe(true)
      const names = g.people.map((p) => p.name)
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
    }
  })

  it('narrows by search, realm and owned, and drops a realm with nobody left', () => {
    const tulu = awakenerGroups({ awakeners: everyone, isOwned: none, query: '  TULU ' })
    expect(tulu.flatMap((g) => g.people).every((p) => /tulu/i.test(p.name))).toBe(true)
    expect(tulu.flatMap((g) => g.people).length).toBeGreaterThan(1)

    const caro = awakenerGroups({ awakeners: everyone, isOwned: none, realm: 'CARO' })
    expect(caro.map((g) => g.realm)).toEqual(['CARO'])

    const first = everyone[0]
    const owned = awakenerGroups({
      awakeners: everyone,
      isOwned: (id) => id === first.id,
      ownedOnly: true,
    })
    expect(owned).toEqual([{ realm: first.realm, people: [first] }])

    expect(awakenerGroups({ awakeners: everyone, isOwned: none, query: 'zzzz' })).toEqual([])
  })
})

describe('stepping the enlighten from a tile', () => {
  it('moves one copy at a time and stops at E0 and AA', () => {
    expect(stepCopy('E0', 0, -1)).toEqual({ slot: 'E0', copies: 0 })
    expect(stepCopy('E0', 0, 1)).toEqual({ slot: 'E1', copies: 0 })
    expect(stepCopy('E3', 0, 1)).toEqual({ slot: 'E3', copies: 1 })
    expect(stepCopy('E3', 3, 1)).toEqual({ slot: 'OE', copies: 0 })
    expect(stepCopy('OE', 0, -1)).toEqual({ slot: 'E3', copies: 3 })
    expect(stepCopy('OE', 7, 1)).toEqual({ slot: 'AA', copies: 0 })
    expect(stepCopy('AA', 0, 1)).toEqual({ slot: 'AA', copies: 0 })
  })

  it('reaches AA from E0 in fifteen steps', () => {
    let at = { slot: 'E0' as const, copies: 0 } as ReturnType<typeof stepCopy>
    for (let i = 0; i < 15; i++) at = stepCopy(at.slot, at.copies, 1)
    expect(at).toEqual({ slot: 'AA', copies: 0 })
  })
})

describe('the lines on a tile', () => {
  it('says only that an Awakener is not owned', () => {
    expect(tileLines({ owned: false, slot: 'E0', copies: 0, level: 1, floor: 'E2' })).toEqual({
      line: 'Not owned',
      mark: '',
      tone: 'none',
      hint: '',
    })
  })

  it('shows the level, and nothing more when nothing is due', () => {
    const t = tileLines({ owned: true, slot: 'E1', copies: 0, level: 60, breakpoints: ['E3'] })
    expect(t.line).toBe('Lv 60')
    expect(t.mark).toBe('')
  })

  it('names the enlighten they need while they are below it', () => {
    const t = tileLines({ owned: true, slot: 'E1', copies: 0, level: 60, floor: 'E2' })
    expect(t.mark).toBe('Get to E2')
    expect(t.tone).toBe('warn')
    expect(tileLines({ owned: true, slot: 'E2', copies: 0, level: 60, floor: 'E2' }).mark).toBe('')
  })

  it('marks the stopping point at and past it, with the fixed sentence', () => {
    expect(stoppingPoint(['E3', 'E1'])).toBe('E3')
    expect(stoppingPoint([])).toBeUndefined()
    const at = tileLines({ owned: true, slot: 'E3', copies: 0, level: 60, breakpoints: ['E1', 'E3'] })
    expect(at.mark).toBe('At stop')
    expect(at.tone).toBe('done')
    expect(at.hint).toBe('Stopping point: E3. Spend further copies elsewhere.')
    const past = tileLines({ owned: true, slot: 'OE', copies: 2, level: 60, breakpoints: ['E3'] })
    expect(past.mark).toBe('At stop')
  })
})
