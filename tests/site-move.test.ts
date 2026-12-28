// A collection is saved per address, so moving to morikit.org has to carry it
// across in the link. These tests cover the packing, the link, and what the new
// address does with a collection that arrives.
import { describe, it, expect } from 'vitest'
import {
  MAX_PACKED_LENGTH,
  NEW_ORIGIN,
  OLD_HOSTS,
  decideMove,
  isNewHost,
  isOldHost,
  looksLikeRoster,
  moveStamp,
  moveUrl,
  packMove,
  packedFromHash,
  seenFromHash,
  unpackMove,
  type MovePayload,
} from '@/lib/site-move'
import { createEmptyRoster, migrateRoster, addCovenantCopy } from '@/lib/roster'
import { getCovenants } from '@/lib/db'
import type { UserRoster } from '@/lib/types'
import { fullRoster } from './helpers'

/** The largest collection a player can realistically have saved. */
function heavyRoster(): UserRoster {
  let roster = migrateRoster({ ...fullRoster(), version: 2 } as UserRoster)
  for (const id of Object.keys(getCovenants())) {
    roster = addCovenantCopy(addCovenantCopy(roster, id), id)
  }
  return { ...roster, lastUpdated: '2026-12-01T10:00:00.000Z' }
}

describe('which address the page is at', () => {
  it('knows the old address and nothing else', () => {
    for (const host of OLD_HOSTS) expect(isOldHost(host)).toBe(true)
    expect(isOldHost('MORIMENS-TEAM-BUILDER.vercel.app')).toBe(true)
    expect(isOldHost('morikit.org')).toBe(false)
    expect(isOldHost('localhost')).toBe(false)
    // A preview deployment keeps its own data and must not send anyone away.
    expect(isOldHost('morimens-team-builder-git-main-someone.vercel.app')).toBe(false)
  })

  it('never treats the new address as an old one', () => {
    expect(isNewHost(new URL(NEW_ORIGIN).hostname)).toBe(true)
    for (const host of OLD_HOSTS) expect(isNewHost(host)).toBe(false)
  })
})

describe('the link to the new address', () => {
  it('keeps the page and the query', () => {
    expect(moveUrl('/', '')).toBe('https://morikit.org/')
    expect(moveUrl('/admin/annotations', '?x=1')).toBe('https://morikit.org/admin/annotations?x=1')
  })

  it('carries the collection and the guide flag after the #', () => {
    const url = moveUrl('/', '', 'gABC', true)
    expect(url).toBe('https://morikit.org/#move=gABC&seen=1')
    const hash = new URL(url).hash
    expect(packedFromHash(hash)).toBe('gABC')
    expect(seenFromHash(hash)).toBe(true)
  })

  it('reads nothing from a link that carries nothing', () => {
    expect(packedFromHash('')).toBeNull()
    expect(packedFromHash('#section')).toBeNull()
    expect(seenFromHash('#move=gABC')).toBe(false)
  })
})

describe('packing a collection into the link', () => {
  it.each([
    ['compressed', true],
    ['plain, for a browser that cannot compress', false],
  ])('comes back identical: %s', async (_label, compress) => {
    const payload: MovePayload = { v: 1, roster: heavyRoster() }
    const packed = await packMove(payload, compress)
    expect(packed[0]).toBe(compress ? 'g' : 'j')
    expect(packed).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(await unpackMove(packed)).toEqual(payload)
  })

  it('keeps names outside plain English letters', async () => {
    const roster = { ...createEmptyRoster(), lastUpdated: '東京 · ünïcode ✦' }
    expect((await unpackMove(await packMove({ v: 1, roster })))?.roster.lastUpdated).toBe('東京 · ünïcode ✦')
  })

  it('keeps the largest collection well inside the link limit when compressed', async () => {
    const packed = await packMove({ v: 1, roster: heavyRoster() }, true)
    expect(packed.length).toBeLessThan(MAX_PACKED_LENGTH / 2)
  })

  it('survives the trip through a real link', async () => {
    const payload: MovePayload = { v: 1, roster: heavyRoster() }
    const url = new URL(moveUrl('/', '', await packMove(payload), true))
    expect(await unpackMove(packedFromHash(url.hash)!)).toEqual(payload)
  })

  it('rejects anything that is not a sound collection', async () => {
    const pack = (value: unknown) => packMove(value as MovePayload, false)
    expect(await unpackMove('')).toBeNull()
    expect(await unpackMove('gnot-gzip-at-all')).toBeNull()
    expect(await unpackMove('x' + (await pack({ v: 1, roster: createEmptyRoster() })).slice(1))).toBeNull()
    expect(await unpackMove(await pack({ v: 2, roster: createEmptyRoster() }))).toBeNull()
    expect(await unpackMove(await pack({ v: 1, roster: null }))).toBeNull()
    expect(await unpackMove(await pack({ v: 1, roster: { awakeners: {} } }))).toBeNull()
    expect(await unpackMove(await pack('<script>alert(1)</script>'))).toBeNull()
  })
})

describe('looksLikeRoster', () => {
  it('accepts a collection and refuses other shapes', () => {
    expect(looksLikeRoster(createEmptyRoster())).toBe(true)
    expect(looksLikeRoster(fullRoster())).toBe(true)
    expect(looksLikeRoster(null)).toBe(false)
    expect(looksLikeRoster('roster')).toBe(false)
    expect(looksLikeRoster({ awakeners: {}, wheels: {}, covenants: {} })).toBe(false)
    expect(looksLikeRoster({ awakeners: [], wheels: {}, covenants: {}, posses: {} })).toBe(false)
  })
})

describe('what the new address does with a collection that arrives', () => {
  const carried: MovePayload = { v: 1, roster: heavyRoster() }

  it('saves it when nothing is saved here', () => {
    expect(decideMove(carried, null, null)).toBe('adopt')
  })

  it('asks before replacing a different collection saved here', () => {
    const here = JSON.stringify({ ...createEmptyRoster(), lastUpdated: '2026-12-20T08:00:00.000Z' })
    expect(decideMove(carried, here, null)).toBe('ask')
  })

  it('does nothing once that collection has been dealt with', () => {
    const here = JSON.stringify({ ...carried.roster, lastUpdated: '2026-12-27T09:00:00.000Z' })
    expect(decideMove(carried, here, moveStamp(carried.roster))).toBe('ignore')
    expect(decideMove(carried, null, moveStamp(carried.roster))).toBe('ignore')
  })

  it('does nothing when the same collection is already saved here', () => {
    expect(decideMove(carried, JSON.stringify(carried.roster), null)).toBe('ignore')
  })

  it('replaces something saved here that cannot be read', () => {
    expect(decideMove(carried, '{not json', null)).toBe('adopt')
  })

  it('still asks when an older, different collection was handled before', () => {
    const here = JSON.stringify({ ...createEmptyRoster(), lastUpdated: '2026-12-20T08:00:00.000Z' })
    expect(decideMove(carried, here, '2025-01-01T00:00:00.000Z')).toBe('ask')
  })
})
