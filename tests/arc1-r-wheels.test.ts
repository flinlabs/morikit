import { describe, it, expect } from 'vitest'
import { assignWheels } from '@/lib/assign'
import { getAwakeners, getWheels } from '@/lib/db'
import { fullRoster } from './helpers'
import { COSTCO_WHEEL_IDS, ARC1_PRIORITY_R_WHEEL_IDS } from '@/lib/arc-rules'
import type { UserRoster } from '@/lib/types'

/* ---------------------------------------------------------------------------
   Arc 1 wheel priorities.

   R wheels keep their abilities in Faded Legacy, so a support is worth giving
   one there. It must not cost them an SSR wheel they could hold, though: a
   support who can wear two SSR or Mythic wheels (one of them owned at +12)
   keeps both, and the R wheel only takes a slot that no SSR could fill.
--------------------------------------------------------------------------- */

const awakeners = getAwakeners()
const wheels = getWheels()

function rosterInArc(arc: UserRoster['settings']['arcRuleset']): UserRoster {
  const roster = fullRoster()
  return { ...roster, settings: { ...roster.settings, arcRuleset: arc } }
}

// Every wheel owned, none stacked to +12: nobody may hold two SSR or Mythic
// wheels, so a support's second slot is open to an R wheel.
function rosterWithoutPlus12(arc: UserRoster['settings']['arcRuleset']): UserRoster {
  const roster = rosterInArc(arc)
  for (const id of Object.keys(roster.wheels)) {
    roster.wheels[id] = { ...roster.wheels[id], stackLevel: 0 }
  }
  return roster
}

const isHighRarity = (id: string) => ['SSR', 'MYTHIC'].includes(String(wheels[id]?.rarity).toUpperCase())

// A support with no damage-side role — the profile the guides say should be
// holding R wheels in Faded Legacy.
const supportId = Object.values(awakeners).find(
  (a) => a.annotation?.teamRoles?.[0] === 'keyflare_support'
)!.id

const carryId = Object.values(awakeners).find(
  (a) => a.annotation?.teamRoles?.[0] === 'main_dps'
)!.id

describe('Arc 1 R wheels', () => {
  it('names the Costco trio the Compendium groups together', () => {
    const names = [...COSTCO_WHEEL_IDS].map((id) => wheels[id]?.name).sort()
    expect(names).toEqual(['Emerge', 'Frenzy', 'Greed'])
  })

  it('every priority R wheel is really an R wheel that still exists', () => {
    for (const id of ARC1_PRIORITY_R_WHEEL_IDS) {
      expect(wheels[id], `${id} is not in the wheel db`).toBeDefined()
      expect(wheels[id].rarity, `${wheels[id].name} is not R rarity`).toBe('R')
    }
  })

  it('keeps two SSR wheels on a support who can hold them in Faded Legacy', () => {
    const assigned = assignWheels(
      awakeners[supportId],
      rosterInArc('FADED_LEGACY'),
      new Set(),
      'keyflare_support'
    )
    expect(assigned).toHaveLength(2)
    expect(assigned.every((a) => isHighRarity(a.wheelId))).toBe(true)
  })

  it('puts an R wheel in the slot no SSR could take', () => {
    const assigned = assignWheels(
      awakeners[supportId],
      rosterWithoutPlus12('FADED_LEGACY'),
      new Set(),
      'keyflare_support'
    )
    expect(assigned).toHaveLength(2)
    expect(assigned.filter((a) => isHighRarity(a.wheelId))).toHaveLength(1)
    const priority = assigned.filter((a) => ARC1_PRIORITY_R_WHEEL_IDS.includes(a.wheelId))
    expect(priority).toHaveLength(1)
    expect(priority[0].slot).toBe(2)
  })

  it('does not put an R wheel on the carry, whose stats do matter', () => {
    const assigned = assignWheels(
      awakeners[carryId],
      rosterInArc('FADED_LEGACY'),
      new Set(),
      'main_dps'
    )
    const rarities = assigned.map((a) => wheels[a.wheelId]?.rarity)
    expect(rarities).not.toContain('R')
  })

  it('leaves Astral Reign gearing alone — R wheels lose their abilities there', () => {
    const assigned = assignWheels(
      awakeners[supportId],
      rosterInArc('ASTRAL_REIGN'),
      new Set(),
      'keyflare_support'
    )
    // Every priority R wheel is owned in a full roster, so if the arc gate were
    // leaking they would surface here too.
    const ids = assigned.map((a) => a.wheelId)
    expect(ids.some((id) => ARC1_PRIORITY_R_WHEEL_IDS.includes(id))).toBe(false)
  })

  it('spreads Team Unique R wheels across supports instead of stacking copies', () => {
    const roster = rosterInArc('FADED_LEGACY')
    const supports = Object.values(awakeners)
      .filter((a) => a.annotation?.teamRoles?.[0] === 'keyflare_support')
      .slice(0, 3)
    const used = new Set<string>()
    const picked: string[] = []
    for (const support of supports) {
      const assigned = assignWheels(support, roster, used, 'keyflare_support')
      picked.push(...assigned.map((a) => a.wheelId))
    }
    expect(new Set(picked).size).toBe(picked.length)
  })

  it('explains the Faded Legacy pick on the assignment', () => {
    const assigned = assignWheels(
      awakeners[supportId],
      rosterWithoutPlus12('FADED_LEGACY'),
      new Set(),
      'keyflare_support'
    )
    const rWheel = assigned.find((a) => wheels[a.wheelId]?.rarity === 'R')
    expect(rWheel?.arcNote).toBe('R wheel. It keeps its effect in Faded Legacy.')
  })
})
