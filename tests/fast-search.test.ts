// The team search scores every legal four from per-unit tables and only builds
// the full candidate for the teams it returns. These tests hold it to the
// original search, which builds a full candidate for every combination: same
// teams, same scores, same order, on rosters of different shapes.
import { describe, it, expect } from 'vitest'
import { generateCandidateTeams, type FilterOptions } from '@/lib/filter'
import { getAwakeners } from '@/lib/db'
import type { EnlightenSlot, UserRoster } from '@/lib/types'
import { fullRoster, awakenerIdByName } from './helpers'

const awakeners = getAwakeners()
const allIds = Object.keys(awakeners)
const SLOTS: EnlightenSlot[] = ['E0', 'E1', 'E2', 'E3', 'OE', 'AA']

/** Small seeded generator, so a failure can be reproduced. */
function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A roster that owns `count` Awakeners at mixed enlightens and levels. */
function mixedRoster(seed: number, count: number, arc: UserRoster['settings']['arcRuleset']): UserRoster {
  const next = rng(seed)
  const roster = fullRoster()
  roster.settings = { ...roster.settings, arcRuleset: arc }
  const order = [...allIds].sort(() => next() - 0.5)
  order.forEach((id, i) => {
    const entry = roster.awakeners[id]
    entry.owned = i < count
    entry.enlightenSlot = SLOTS[Math.floor(next() * SLOTS.length)]
    entry.characterLevel = [1, 40, 60, 80][Math.floor(next() * 4)]
  })
  return roster
}

function ownedIds(roster: UserRoster): string[] {
  return allIds.filter((id) => roster.awakeners[id].owned)
}

function expectSameSearch(roster: UserRoster, options: FilterOptions): number {
  const fast = generateCandidateTeams(roster, awakeners, options)
  const reference = generateCandidateTeams(roster, awakeners, { ...options, referenceSearch: true })
  expect(fast.map((c) => c.awakenerIds)).toEqual(reference.map((c) => c.awakenerIds))
  expect(fast).toEqual(reference)
  return fast.length
}

describe('fast team search matches the reference search', () => {
  it('on mixed rosters under both arcs', () => {
    let teams = 0
    for (let seed = 1; seed <= 12; seed++) {
      const arc = seed % 2 ? 'FADED_LEGACY' : 'ASTRAL_REIGN'
      const roster = mixedRoster(seed, 14 + seed * 2, arc)
      teams += expectSameSearch(roster, { maxResults: 12 })
    }
    expect(teams).toBeGreaterThan(0)
  })

  it('with pinned Awakeners', () => {
    for (let seed = 21; seed <= 28; seed++) {
      const roster = mixedRoster(seed, 30, seed % 2 ? 'FADED_LEGACY' : 'ASTRAL_REIGN')
      const owned = ownedIds(roster)
      expectSameSearch(roster, { pinnedIds: owned.slice(0, 1), maxResults: 8 })
      expectSameSearch(roster, { pinnedIds: owned.slice(2, 4), maxResults: 8 })
      expectSameSearch(roster, { pinnedIds: owned.slice(4, 7), maxResults: 8 })
    }
  })

  it('with a preferred realm, exclusions and the lowest viability tier', () => {
    for (let seed = 31; seed <= 36; seed++) {
      const roster = mixedRoster(seed, 28, 'ASTRAL_REIGN')
      const owned = ownedIds(roster)
      for (const preferredRealm of ['CHAOS', 'AEQUOR', 'CARO', 'ULTRA'] as const) {
        expectSameSearch(roster, { preferredRealm, maxResults: 6 })
      }
      expectSameSearch(roster, { excludeIds: owned.slice(0, 6), maxResults: 6 })
      expectSameSearch(roster, { minViabilityTier: 1, maxResults: 6 })
    }
  })

  it('with the D-Tide last-resort rules', () => {
    for (let seed = 41; seed <= 46; seed++) {
      const roster = mixedRoster(seed, 20, 'ASTRAL_REIGN')
      expectSameSearch(roster, { relaxCoverage: true, minViabilityTier: 1, maxResults: 10 })
    }
  })

  it('with Murphy: Fauxborn pinned, who needs a Lemurian team', () => {
    const roster = fullRoster()
    const murphy = awakenerIdByName('Murphy: Fauxborn')
    const rest = allIds.filter((id) => id !== murphy)
    rest.slice(30).forEach((id) => { roster.awakeners[id].owned = false })
    expectSameSearch(roster, { pinnedIds: [murphy], maxResults: 10 })
  })

  it('on a full collection', () => {
    expectSameSearch(fullRoster(), { maxResults: 20 })
  }, 120_000)
})
