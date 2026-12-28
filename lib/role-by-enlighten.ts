/** Roles by enlighten.

The tier lists rate an Awakener as a damage dealer and as a support
separately, and print the enlighten each rating applies from ("Clementine
(E3)"). The annotation's teamRoles list is fixed, so the engine treated a
Murphy: Fauxborn at E0 as the same carry she is at E2, and never let a support
who becomes a real damage dealer at higher copies play that part.

Two adjustments, both read from annotations/tier-lists.json and the player's
current enlighten:

  - Stand down. A primary main DPS whose DPS ratings all start at an enlighten
    they have not reached, and who is rated as a support at their current
    enlighten, plays their first support role instead. They no longer count as
    the team's carry.
  - Step up. An Awakener who is not a primary main DPS but is rated as a DPS at
    their current enlighten is marked flexCarry. A team with no primary main
    DPS gives the best flexCarry the main DPS role (promoteFlexCarry), which
    changes their wheels, covenant and stat goals to the damage build.
  - Gated roles. annotations/role-gates.json lists roles an Awakener's own
    enlighten text grants only from some enlighten (Clementine deals damage as
    a Sub DPS from E2; Horla inflicts Weakness and Vulnerable from E1). Below
    it the role is taken off their list, from it the role is on the list. **/

import type { EnlightenSlot, EnrichedAwakener, TeamRole, UserRoster } from './types'
import { meetsFloor } from './viability'
import { getAwakenerEntry } from './roster'
import gatesRaw from '@/annotations/role-gates.json'

const GATES = gatesRaw as unknown as Record<string, { role: TeamRole; from: EnlightenSlot }[] | string>

const DPS_OK = ['S', 'A', 'B+', 'B']
const ENDGAME_DPS_OK = ['A', 'B']
const SUPPORT_OK = ['S', 'A', 'B+', 'B']

export interface EnlightenRole {
  /** Rated as a main DPS at this enlighten. */
  carry: boolean
  /** Rated as a support at this enlighten. */
  support: boolean
  /** Lowest enlighten at which a DPS rating applies, or null when never rated. */
  carryFrom: EnlightenSlot | null
  supportFrom: EnlightenSlot | null
}

const SLOTS: EnlightenSlot[] = ['E0', 'E1', 'E2', 'E3', 'OE', 'AA']
const lowest = (floors: (EnlightenSlot | null)[]): EnlightenSlot | null => {
  const have = floors.filter((f): f is EnlightenSlot => !!f)
  return have.length ? SLOTS.filter((s) => have.includes(s))[0] : null
}

export function enlightenRole(awakener: EnrichedAwakener | undefined, slot: EnlightenSlot): EnlightenRole {
  const ann = awakener?.annotation
  if (!ann) return { carry: false, support: false, carryFrom: null, supportFrom: null }
  const carryFrom = lowest([
    DPS_OK.includes(ann.dpsRank ?? '') ? ann.dpsFloor ?? 'E0' : null,
    ENDGAME_DPS_OK.includes(ann.endgameDpsRank ?? '') ? ann.endgameDpsFloor ?? 'E0' : null,
  ])
  const supportFrom = lowest([
    SUPPORT_OK.includes(ann.supportRank ?? '') ? ann.supportFloor ?? 'E0' : null,
    SUPPORT_OK.includes(ann.endgameSupportRank ?? '') ? ann.endgameSupportFloor ?? 'E0' : null,
  ])
  return {
    carry: !!carryFrom && meetsFloor(slot, carryFrom),
    support: !!supportFrom && meetsFloor(slot, supportFrom),
    carryFrom,
    supportFrom,
  }
}

/**
 * The awakener map with each unit's roles set for the enlighten the player has
 * them at. Units whose roles do not change keep their original object.
 */
export function withEnlightenRoles(
  awakeners: Record<string, EnrichedAwakener>,
  roster: UserRoster
): Record<string, EnrichedAwakener> {
  const out: Record<string, EnrichedAwakener> = {}
  for (const id of Object.keys(awakeners)) {
    const a = awakeners[id]
    const ann = a.annotation
    out[id] = a
    if (!ann) continue
    const slot = getAwakenerEntry(roster, id).enlightenSlot
    const r = enlightenRole(a, slot)
    let roles = ann.teamRoles
    const gates = GATES[id]
    if (Array.isArray(gates)) {
      for (const g of gates) {
        const open = meetsFloor(slot, g.from)
        if (!open && roles.includes(g.role) && roles.length > 1) roles = roles.filter((x) => x !== g.role)
        else if (open && !roles.includes(g.role)) roles = [...roles, g.role]
      }
      if (roles !== ann.teamRoles) out[id] = { ...a, annotation: { ...ann, teamRoles: roles } }
    }
    if (roles[0] === 'main_dps') {
      const rest = roles.filter((x) => x !== 'main_dps')
      if (!r.carry && r.carryFrom && r.support && rest.length) {
        out[id] = { ...a, annotation: { ...ann, teamRoles: rest, roleByEnlighten: 'support' } }
      }
    } else if (r.carry && !ann.neverCarry) {
      const withDps: TeamRole[] = roles.includes('main_dps') || roles.includes('sub_dps') ? roles : [...roles, 'sub_dps']
      out[id] = { ...a, annotation: { ...ann, teamRoles: withDps, flexCarry: true, roleByEnlighten: 'carry' } }
    }
  }
  return out
}

/**
 * For one team: when nobody is a primary main DPS, the best-rated flexCarry
 * takes the main DPS role for this team.
 */
export function promoteFlexCarry(
  awakenerIds: string[],
  awakeners: Record<string, EnrichedAwakener>
): Record<string, EnrichedAwakener> {
  if (awakenerIds.some((id) => awakeners[id]?.annotation?.teamRoles?.[0] === 'main_dps')) return awakeners
  const rank = (id: string): number => {
    const ann = awakeners[id]?.annotation
    const n = DPS_OK.indexOf(ann?.dpsRank ?? '')
    if (n >= 0) return n
    const e = ENDGAME_DPS_OK.indexOf(ann?.endgameDpsRank ?? '')
    return e >= 0 ? DPS_OK.length + e : 99
  }
  const flex = awakenerIds.filter((id) => awakeners[id]?.annotation?.flexCarry)
  if (!flex.length) return awakeners
  const pick = [...flex].sort((a, b) => rank(a) - rank(b))[0]
  const a = awakeners[pick]
  const ann = a.annotation!
  return {
    ...awakeners,
    [pick]: { ...a, annotation: { ...ann, teamRoles: ['main_dps', ...ann.teamRoles.filter((x) => x !== 'main_dps')] } },
  }
}
