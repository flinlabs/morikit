// Why a team has its score: one line for each thing that moved it, largest
// first, with its amount on the 0 to 1 scale.
//
// Every line is read from the values the scorer itself used: each member's
// investment score and its parts, the partner, key pairing and conflict
// listings of each pair, the Chaos splash, the Lemurian count and the known
// lineup bonus. The lines of one term add up to that term, so all of them add
// up to the score shown less where the scale starts.

import type { CandidateTeam, EnrichedAwakener, Realm, ScoreReason, SkillSlot, UserRoster } from './types'
import { getArcViabilityModifier } from './arc-rules'
import { getWheels } from './db'
import { getAwakenerEntry, getWheelEntry } from './roster'
import { PER_RAW, TERM_LABELS, shareOut, termUnits } from './score-scale'
import { meetsFloor, scoreViability } from './viability'

const SIX_SKILLS: SkillSlot[] = ['Strike', 'Defense', 'Skill1', 'Skill2', 'Rouse', 'Exalt']
const REALM_ORDER: Realm[] = ['CHAOS', 'AEQUOR', 'CARO', 'ULTRA']
const REALM_NAME: Record<Realm, string> = { CHAOS: 'Chaos', AEQUOR: 'Aequor', CARO: 'Caro', ULTRA: 'Ultra' }
/** How far apart the most and least invested members must be before the reasons say which is which. */
const BUILT_GAP = 0.15
const WHEEL_TIER_WEIGHT: Record<string, number> = { BIS_SSR: 1, ALT_SSR: 0.75, BIS_SR: 0.5, GOOD: 0.25 }

/** "A", "A and B", "A, B and C". */
function list(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]
}

/** The value of each term of a candidate's score, in TERM_LABELS order. A term the candidate lacks is 0. */
export function termValues(candidate: CandidateTeam): number[] {
  return TERM_LABELS.map((l) => candidate.scoreBreakdown?.find((c) => c.label === l)?.value ?? 0)
}

interface Line {
  group: number
  exact: number
  text: string
  units: number
}

export function scoreReasons(
  candidate: CandidateTeam,
  awakeners: Record<string, EnrichedAwakener>,
  roster: UserRoster
): ScoreReason[] {
  const ids = candidate.awakenerIds.filter((id) => awakeners[id])
  if (!ids.length) return []
  const arc = roster.settings.arcRuleset
  const terms = termValues(candidate)
  const units = termUnits(candidate.score, terms)
  const lines: Line[] = []
  const push = (group: number, exact: number, text: string) => lines.push({ group, exact, text, units: 0 })
  const name = (id: string) => awakeners[id].name
  const ann = (id: string) => awakeners[id].annotation

  // Investment: the average of the members' own scores, so each member carries a share.
  const inv = ids.map((id) => {
    const entry = getAwakenerEntry(roster, id)
    return { id, entry, v: scoreViability(id, entry, awakeners[id], roster, arc) }
  })
  const top = Math.max(...inv.map((m) => m.v.score))
  const low = Math.min(...inv.map((m) => m.v.score))
  const shared = (score: number) => inv.filter((m) => m.v.score === score).length > 1
  for (const m of inv) {
    const a = awakeners[m.id]
    let text: string
    if (!m.entry.owned) {
      text = `${a.name} is not owned, so nothing is counted for them.`
    } else {
      const levels = SIX_SKILLS.map((s) => m.entry.skillLevels[s] ?? 1)
      const mn = Math.min(...levels)
      const mx = Math.max(...levels)
      const skills = mn === mx ? `every skill at Lv ${mn}` : `skills from Lv ${mn} to Lv ${mx}`
      // "Most built" and "least built" are said only when the two ends are
      // clearly apart. Between near-equal members the words would point at a
      // difference of a hundredth and read as a contradiction (an AA member
      // called least built beside an E0 one with higher skills).
      let tag = ''
      if (inv.length > 1 && top - low >= BUILT_GAP) {
        if (m.v.score === low) tag = shared(low) ? ' is among the least built members: ' : ' is the least built member: '
        else if (m.v.score === top) tag = shared(top) ? ' is among the most built members: ' : ' is the most built member: '
      }
      const floor = ann(m.id)?.viabilityFloor ?? 'E0'
      const enlighten = m.entry.enlightenSlot + (meetsFloor(m.entry.enlightenSlot, floor) ? '' : ` of the ${floor} they need`)
      text = a.name + (tag || ' is at ') + enlighten + (tag ? ', ' : ' with ') + skills + '.'

      // The other parts of their own score, when one moves it by 0.05 or more:
      // recommended wheels owned, a key talent, and the scorer's adjustment for
      // the ruleset. The two largest are told.
      const more: Array<[number, string]> = []
      const builds = a.build?.builds ?? []
      if (builds.length) {
        const wheels = getWheels()
        const owned = builds
          .flatMap((b) => b.recommendedWheels ?? [])
          .filter((r) => (r.wheelIds ?? []).some((w) => getWheelEntry(roster, w).owned))
          .sort((x, y) => (WHEEL_TIER_WEIGHT[y.tier] ?? 0.1) - (WHEEL_TIER_WEIGHT[x.tier] ?? 0.1))
          .map((r) => {
            const id = (r.wheelIds ?? []).find((w) => getWheelEntry(roster, w).owned)!
            return wheels[id]?.name ?? ''
          })
          .filter((n, k, all) => n && all.indexOf(n) === k)
        more.push([
          0.15 * (1 - m.v.subscores.wheel),
          owned.length
            ? `Of their recommended wheels, ${list(owned.slice(0, 2))} ${owned.length === 1 ? 'is' : 'are'} owned.`
            : 'None of their recommended wheels is owned.',
        ])
      }
      const omen = m.entry.talentLevels.madnessOmen
      if (omen < 12 && (ann(m.id)?.keyTalents ?? []).includes('madness_omen')) {
        more.push([0.15 * (1 - m.v.subscores.talent), `Madness Omen is at ${omen}.`])
      }
      const shift = getArcViabilityModifier(m.id, arc)
      if (shift) {
        more.push([
          Math.abs(shift),
          `${arc === 'ASTRAL_REIGN' ? 'Astral Reign' : 'Faded Legacy'} rules ${shift > 0 ? 'add to' : 'take from'} this share.`,
        ])
      }
      more
        .filter((x) => x[0] >= 0.05 - 1e-9)
        .sort((x, y) => y[0] - x[0])
        .slice(0, 2)
        .forEach((x) => {
          text += ' ' + x[1]
        })
    }
    push(1, m.v.score / inv.length, text)
  }

  // Synergy: every pair, with what the two list about each other. The credit
  // of all pairs together stops at 0.7.
  const pairs: Array<{ v: number; text: string; both: string }> = []
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i]
      const b = ids[j]
      const aLists = ann(a)?.synergizesWith?.includes(b) ?? false
      const bLists = ann(b)?.synergizesWith?.includes(a) ?? false
      const key =
        (ann(a)?.keyPairings?.some((p) => p.partnerId === b) ?? false) ||
        (ann(b)?.keyPairings?.some((p) => p.partnerId === a) ?? false)
      const bad = (ann(a)?.conflictsWith?.includes(b) ?? false) || (ann(b)?.conflictsWith?.includes(a) ?? false)
      if (!aLists && !bLists && !key && !bad) continue
      const v = (aLists && bLists ? 0.2 : aLists || bLists ? 0.12 : 0) + (key ? 0.15 : 0) - (bad ? 0.25 : 0)
      const both = `${name(a)} and ${name(b)}`
      const said: string[] = []
      if (aLists && bLists) said.push(`${both} each list the other as a partner.`)
      else if (aLists) said.push(`${name(a)} lists ${name(b)} as a partner.`)
      else if (bLists) said.push(`${name(b)} lists ${name(a)} as a partner.`)
      if (key) said.push(said.length ? 'They are a key pairing.' : `${both} are a key pairing.`)
      if (bad) said.push(said.length ? 'They are listed as a conflict.' : `${both} are listed as a conflict.`)
      pairs.push({ v, text: said.join(' '), both: `${name(a)} with ${name(b)}` })
    }
  }
  pairs.sort((a, b) => b.v - a.v)
  const sum = pairs.reduce((n, q) => n + q.v, 0)
  let room = sum > 0.7 ? 0.7 - pairs.filter((q) => q.v < 0).reduce((n, q) => n + q.v, 0) : Infinity
  const spare: string[] = []
  for (const q of pairs) {
    if (q.v <= 0) {
      push(2, q.v, q.text)
      continue
    }
    const got = Math.min(q.v, Math.max(0, room))
    room -= got
    if (got <= 1e-9) spare.push(q.both)
    else push(2, got, q.text + (got < q.v - 1e-9 ? ' Pairing credit reaches its cap here.' : ''))
  }
  if (spare.length) {
    push(2, 0, `Pairing credit is at its cap, so ${list(spare)} ${spare.length === 1 ? 'adds' : 'add'} nothing more.`)
  }

  // Chaos splash
  if (terms[2]) {
    const chaos = ids.filter((id) => awakeners[id].realm === 'CHAOS')
    const rest = REALM_ORDER.filter((r) => r !== 'CHAOS' && ids.some((id) => awakeners[id].realm === r))
    push(
      3,
      terms[2],
      `${list(chaos.map(name))} ${chaos.length === 1 ? 'is a Chaos member' : 'are Chaos members'} beside ${list(rest.map((r) => REALM_NAME[r]))}.`
    )
  }

  // Unmet conditions: a member whose talent counts three other Lemurians.
  for (const id of ids) {
    if (ann(id)?.requiresCondition !== 'lemurian_team_arc2') continue
    const n = Math.min(3, ids.filter((o) => o !== id && awakeners[o].isLemurian).length)
    if (n < 3) push(4, -(3 - n) * 0.2, `${name(id)} has ${n} of 3 other Lemurians on the team.`)
  }

  // Known lineup
  if (terms[4]) {
    push(5, terms[4], `This is a known lineup. Its bonus follows the investment of ${list(ids.map(name))}.`)
  }

  // Hundredths: the lines of a term share that term's hundredths.
  for (let g = 1; g <= TERM_LABELS.length; g++) {
    const mine = lines.filter((l) => l.group === g)
    if (!mine.length) continue
    shareOut(mine.map((l) => l.exact * PER_RAW * 100), units[g]).forEach((n, k) => {
      mine[k].units = n
    })
  }

  return lines
    .map((l, k) => ({ l, k }))
    .sort((a, b) => Math.abs(b.l.units) - Math.abs(a.l.units) || a.k - b.k)
    .map(({ l }) => ({ term: TERM_LABELS[l.group - 1], hundredths: l.units, text: l.text }))
}
