// Test fixtures. A "full roster" owns every awakener, wheel, and covenant and
// has every posse unlocked, all maxed — the engine's best-case input. Built
// straight from the committed db/ snapshot so it tracks real data, not stubs.
import { getAwakeners, getWheels, getCovenants, getPosses } from '@/lib/db'
import type {
  UserRoster,
  AwakenerEntry,
  WheelEntry,
  CovenantEntry,
  PosseEntry,
} from '@/lib/types'

function ownedAwakener(): AwakenerEntry {
  return {
    owned: true,
    enlightenSlot: 'E0',
    enlightenCopies: 0,
    characterLevel: 80,
    skillLevels: {
      Strike: 1,
      Defense: 1,
      Skill1: 1,
      Skill2: 1,
      Rouse: 1,
      Exalt: 1,
      OverExalt: 0,
    },
    talentLevels: { madnessOmen: 0, soulforgeAptitude: 0, gnosticPotential: 0 },
  }
}

export function fullRoster(): UserRoster {
  const awakeners: Record<string, AwakenerEntry> = {}
  for (const id of Object.keys(getAwakeners())) awakeners[id] = ownedAwakener()

  const wheels: Record<string, WheelEntry> = {}
  for (const id of Object.keys(getWheels())) {
    wheels[id] = { owned: true, starLevel: 3, stackLevel: 12 }
  }

  const covenants: Record<string, CovenantEntry> = {}
  for (const id of Object.keys(getCovenants())) {
    covenants[id] = {
      owned: true,
      threePieceComplete: true,
      sixPieceComplete: true,
      completionPercent: 100,
    }
  }

  const posses: Record<string, PosseEntry> = {}
  for (const id of Object.keys(getPosses())) posses[id] = { unlocked: true }

  return {
    version: 1,
    lastUpdated: new Date('2026-01-01T00:00:00Z').toISOString(),
    keeperLevel: 80,
    awakeners,
    wheels,
    covenants,
    posses,
    settings: { arcRuleset: 'ASTRAL_REIGN' },
  }
}

/** Resolve an awakener id by its display name (throws if absent). */
export function awakenerIdByName(name: string): string {
  const awk = getAwakeners()
  const id = Object.keys(awk).find((k) => awk[k].name === name)
  if (!id) throw new Error(`No awakener named "${name}" in db snapshot`)
  return id
}

/**
 * A collection drawn from a seed: a random share of Awakeners and wheels
 * owned, with random enlighten, skill and talent levels and either ruleset.
 * The same seed always gives the same collection.
 */
export function randomRoster(seed: number): UserRoster {
  let s = seed >>> 0
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
  const slots = ['E0', 'E1', 'E2', 'E3', 'OE', 'AA'] as const
  const roster = fullRoster()
  const share = 0.25 + rnd() * 0.75
  for (const entry of Object.values(roster.awakeners)) {
    entry.owned = rnd() < share
    entry.enlightenSlot = slots[Math.floor(rnd() * slots.length)]
    const level = 1 + Math.floor(rnd() * 6)
    for (const slot of ['Strike', 'Defense', 'Skill1', 'Skill2', 'Rouse', 'Exalt'] as const) {
      entry.skillLevels[slot] = Math.max(1, Math.min(6, level + Math.floor(rnd() * 3) - 1))
    }
    entry.talentLevels = {
      madnessOmen: Math.floor(rnd() * 13),
      soulforgeAptitude: Math.floor(rnd() * 11),
      gnosticPotential: Math.floor(rnd() * 6),
    }
  }
  for (const wheel of Object.values(roster.wheels)) wheel.owned = rnd() < share
  roster.settings.arcRuleset = rnd() < 0.5 ? 'FADED_LEGACY' : 'ASTRAL_REIGN'
  return roster
}
