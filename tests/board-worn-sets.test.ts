import { describe, it, expect } from 'vitest'
import { buildTeamRecommendation, isTeamUniqueCovenant, recommendCovenant } from '@/lib/assign'
import { recommendedCovenantIds } from '@/lib/bis-client'
import { buildCandidateTeam } from '@/lib/filter'
import { covenantTodo, offListNote, pieceAdvice, wornTodo } from '@/lib/covenant-view'
import { getAwakeners, getCovenants } from '@/lib/db'
import {
  addCovenantCopy,
  copyProgress,
  copySubLevels,
  covenantCopies,
  getCovenantEntry,
  rankCopiesFor,
  setCovenantPiece,
  setAwakenerOwned,
  wearCovenant,
  wearSecondCovenant,
  wornCovenant,
  wornLoadout,
} from '@/lib/roster'
import { fullRoster } from './helpers'
import type { UserRoster } from '@/lib/types'

/* ---------------------------------------------------------------------------
   The board and the Covenants page agree.

   A set the player has put on an Awakener stays on them when a team is built,
   and the pieces entered for a copy count towards its set effects.
--------------------------------------------------------------------------- */

const awk = getAwakeners()
const idByName = (n: string) => Object.values(awk).find((a) => a.name === n)!.id
const setByName = (n: string) => Object.values(getCovenants()).find((c) => c.name === n)!.id
const TEAM = ['Mouchette', 'Helot', 'Aigis', 'Thais']
const build = (roster: UserRoster, names = TEAM) => {
  const ids = names.map(idByName)
  return buildTeamRecommendation(buildCandidateTeam(ids, awk, roster), 1, roster, awk)
}
const covOf = (roster: UserRoster, name: string, names = TEAM) =>
  build(roster, names).composition.find((c) => c.awakenerId === idByName(name))!
    .covenantRecommendation
/** A set that is not Team Unique and not on this Awakener's own lists. */
const offList = (name: string) => {
  const listed = new Set([
    ...recommendedCovenantIds(idByName(name), 'dps').ids,
    ...recommendedCovenantIds(idByName(name), 'support').ids,
  ])
  return Object.keys(getCovenants()).find((c) => !listed.has(c) && !isTeamUniqueCovenant(c))!
}

describe('the board keeps the set a member wears', () => {
  it('recommends from the lists when nothing is worn', () => {
    const rec = covOf(fullRoster(), 'Mouchette')
    expect(rec.covenantId).not.toBe('')
    expect(rec.worn).toBeUndefined()
  })

  it('shows the worn set, even one from outside the lists', () => {
    const set = offList('Mouchette')
    const before = covOf(fullRoster(), 'Mouchette')
    expect(before.covenantId).not.toBe(set)
    const roster = wearCovenant(fullRoster(), set, idByName('Mouchette'))
    const rec = covOf(roster, 'Mouchette')
    expect(rec).toMatchObject({ covenantId: set, worn: true })
    expect(rec.copyId).toBe(wornCovenant(roster, idByName('Mouchette'))!.copy.id)
  })

  it('does not hand a teammate the copy someone on the team wears', () => {
    // Thais would take Life Drain. With Aigis wearing the only copy, it stays on Aigis.
    const life = setByName('Life Drain')
    expect(covOf(fullRoster(), 'Thais').covenantId).toBe(life)
    const roster = wearCovenant(fullRoster(), life, idByName('Aigis'))
    expect(covOf(roster, 'Aigis')).toMatchObject({ covenantId: life, worn: true })
    const thais = covOf(roster, 'Thais')
    expect(thais.covenantId).not.toBe(life)
    expect(thais.teamUniqueFallback).toMatch(/Life Drain is Team Unique and already worn by Aigis/)
  })

  it('gives a second Team Unique set on the team a recommendation in its place', () => {
    const life = setByName('Life Drain')
    let roster = addCovenantCopy(fullRoster(), life)
    roster = wearCovenant(roster, life, idByName('Aigis'))
    roster = wearCovenant(roster, life, idByName('Thais'))
    const sets = [covOf(roster, 'Aigis'), covOf(roster, 'Thais')]
    expect(sets.filter((s) => s.covenantId === life)).toHaveLength(1)
    expect(sets.filter((s) => s.worn)).toHaveLength(1)
  })

  it('lets a team use a copy worn by someone who is not on it', () => {
    const life = setByName('Life Drain')
    const roster = wearCovenant(fullRoster(), life, idByName('Doll'))
    expect(covOf(roster, 'Thais').covenantId).toBe(life)
  })

  it('ignores a set left on an Awakener who is no longer owned', () => {
    const set = offList('Mouchette')
    const worn = wearCovenant(fullRoster(), set, idByName('Mouchette'))
    const roster: UserRoster = {
      ...worn,
      awakeners: {
        ...worn.awakeners,
        [idByName('Mouchette')]: { ...worn.awakeners[idByName('Mouchette')], owned: false },
      },
    }
    expect(covOf(roster, 'Mouchette').covenantId).not.toBe(set)
  })
})

describe('entered pieces count towards a copy', () => {
  const set = setByName("Burial Ground's Sighs")
  const who = idByName('Faint')
  const withPieces = (roster: UserRoster, copyId: string, n: number) => {
    let r = roster
    for (let slot = 1; slot <= n; slot++) {
      r = setCovenantPiece(r, set, copyId, {
        slot: slot as 1 | 2 | 3 | 4 | 5 | 6,
        mainStatKey: 'DEATH_RESISTANCE',
        level: 0,
        substats: [],
      })
    }
    return r
  }
  /** Two copies with no switch on, so only the pieces can tell them apart. */
  const twoBare = (): UserRoster => {
    const bare = (id: string) => ({
      id,
      threePieceComplete: false,
      sixPieceComplete: false,
      completionPercent: 0,
    })
    const r = fullRoster()
    return {
      ...r,
      covenants: {
        ...r.covenants,
        [set]: { ...getCovenantEntry(r, set), owned: true, copies: [bare('a'), bare('b')] },
      },
    }
  }

  it('turns the set effects on at three and six pieces', () => {
    const copyOf = (r: UserRoster) => covenantCopies(getCovenantEntry(r, set)).find((c) => c.id === 'b')!
    expect(copyProgress(copyOf(twoBare()))).toEqual({ pieces: 0, three: false, six: false })
    expect(copyProgress(copyOf(withPieces(twoBare(), 'b', 2)))).toMatchObject({ three: false })
    expect(copyProgress(copyOf(withPieces(twoBare(), 'b', 3)))).toEqual({
      pieces: 3,
      three: true,
      six: false,
    })
    expect(copyProgress(copyOf(withPieces(twoBare(), 'b', 6)))).toMatchObject({ three: true, six: true })
  })

  it('still counts the marks on a collection saved before pieces existed', () => {
    const copy = covenantCopies(getCovenantEntry(fullRoster(), set))[0]
    expect(copyProgress(copy)).toMatchObject({ pieces: 0, three: true, six: true })
  })

  it('ranks the copy with more pieces entered first', () => {
    expect(rankCopiesFor(getCovenantEntry(twoBare(), set), who)[0].id).toBe('a')
    const three = withPieces(twoBare(), 'b', 3)
    expect(rankCopiesFor(getCovenantEntry(three, set), who)[0].id).toBe('b')
    const both = withPieces(withPieces(twoBare(), 'b', 3), 'a', 6)
    expect(rankCopiesFor(getCovenantEntry(both, set), who)[0].id).toBe('a')
  })

  it('adds up the sub attributes on the entered pieces', () => {
    const r = setCovenantPiece(withPieces(twoBare(), 'b', 2), set, 'b', {
      slot: 3,
      mainStatKey: 'CRIT_DMG',
      level: 12,
      substats: [
        { statKey: 'CRIT_RATE', level: 5 },
        { statKey: 'KEYFLARE_REGEN', level: 2 },
      ],
    })
    const more = setCovenantPiece(r, set, 'b', {
      slot: 4,
      mainStatKey: 'SIGIL_YIELD',
      level: 0,
      substats: [{ statKey: 'CRIT_RATE', level: 3 }],
    })
    const copy = covenantCopies(getCovenantEntry(more, set)).find((c) => c.id === 'b')!
    expect(copySubLevels(copy)).toEqual({ CRIT_RATE: 8, KEYFLARE_REGEN: 2 })
  })

  it('falls back to old saved totals only for a copy with no pieces', () => {
    const old = { id: 'x', threePieceComplete: false, sixPieceComplete: false, completionPercent: 0, substatTotals: { CRIT_RATE: 9 } }
    expect(copySubLevels(old)).toEqual({ CRIT_RATE: 9 })
    expect(
      copySubLevels({ ...old, pieces: [{ slot: 1, mainStatKey: 'CRIT_RATE', level: 0, substats: [] }] })
    ).toEqual({})
  })

  it('ranks duplicate copies by the sub attributes the Awakener wants', () => {
    const sub = (roster: UserRoster, copyId: string, statKey: string, level: number) =>
      setCovenantPiece(roster, set, copyId, {
        slot: 1,
        mainStatKey: 'CRIT_RATE',
        level: 0,
        substats: [{ statKey, level }],
      })
    const r = sub(sub(twoBare(), 'a', 'SIGIL_YIELD', 8), 'b', 'KEYFLARE_REGEN', 4)
    const entry = getCovenantEntry(r, set)
    expect(rankCopiesFor(entry, who, ['KEYFLARE_REGEN'])[0].id).toBe('b')
    expect(rankCopiesFor(entry, who, ['SIGIL_YIELD'])[0].id).toBe('a')
  })

  it('ranks the copy an Awakener already wears ahead of a fuller one', () => {
    const base = withPieces(twoBare(), 'a', 6)
    const entry = getCovenantEntry(base, set)
    const worn: UserRoster = {
      ...base,
      covenants: {
        ...base.covenants,
        [set]: {
          ...entry,
          copies: entry.copies!.map((c) => (c.id === 'b' ? { ...c, wornBy: who } : c)),
        },
      },
    }
    expect(rankCopiesFor(getCovenantEntry(worn, set), who)[0].id).toBe('b')
    expect(rankCopiesFor(getCovenantEntry(worn, set), idByName('Doll'))[0].id).toBe('a')
  })

  it('reports the 6-piece effect from entered pieces', () => {
    const r = withPieces(twoBare(), 'a', 6)
    const rec = recommendCovenant(awk[who], r, 'death_resist')
    if (rec.covenantId === set) expect(rec.sixPieceAvailable).toBe(true)
  })
})

describe('next steps for worn pieces, on the board', () => {
  const who = idByName('Kathigu-Ra')
  const feast = setByName('Feast from Afar')
  const rabbit = setByName('Cursed Rabbit')
  const put = (r: UserRoster, set: string, slot: 1 | 2 | 3 | 4 | 5 | 6, main: string) =>
    setCovenantPiece(r, set, 'copy-1', { slot, mainStatKey: main, level: 12, substats: [] })

  it('says nothing for a set the member does not wear', () => {
    expect(wornTodo(fullRoster(), who, feast, 'dps')).toBeUndefined()
    expect(wornTodo(wearCovenant(fullRoster(), feast, who), who, rabbit, 'dps')).toBeUndefined()
  })

  it('says nothing for a member who is not owned', () => {
    const r = setAwakenerOwned(wearCovenant(fullRoster(), feast, who), who, false)
    expect(wornTodo(r, who, feast, 'dps')).toBeUndefined()
  })

  it('gives the same steps as the Covenants page for the worn set', () => {
    const r = put(wearCovenant(fullRoster(), feast, who), feast, 1, 'CRIT_RATE')
    const page = covenantTodo(pieceAdvice(wornCovenant(r, who)!.copy, who, 'dps', 'E2'))
    expect(wornTodo(r, who, feast, 'dps', 'E2')).toEqual(page)
    expect(page[0]).toMatch(/^Fill /)
  })

  it('judges by the build the team uses', () => {
    const karen = idByName('Karen')
    const r = put(wearCovenant(fullRoster(), feast, karen), feast, 4, 'KEYFLARE_REGEN')
    const copy = wornCovenant(r, karen)!.copy
    for (const build of ['dps', 'support'] as const) {
      expect(wornTodo(r, karen, feast, build)).toEqual(covenantTodo(pieceAdvice(copy, karen, build)))
    }
  })

  it('covers all six worn pieces when two sets are mixed, from either set', () => {
    let r = wearSecondCovenant(wearCovenant(fullRoster(), feast, who), rabbit, who)
    r = put(r, feast, 1, 'CRIT_RATE')
    r = put(r, rabbit, 5, 'DMG_AMP')
    const merged = covenantTodo(pieceAdvice(wornLoadout(r, who)!.merged, who, 'dps'))
    expect(wornTodo(r, who, feast, 'dps')).toEqual(merged)
    expect(wornTodo(r, who, rabbit, 'dps')).toEqual(merged)
  })

  it('says so when the worn pieces are finished', () => {
    let r = wearCovenant(fullRoster(), feast, who)
    const mains = ['CRIT_RATE', 'CRIT_RATE', 'CRIT_RATE', 'KEYFLARE_REGEN', 'DMG_AMP', 'DMG_AMP']
    mains.forEach((main, i) => {
      r = setCovenantPiece(r, feast, 'copy-1', {
        slot: (i + 1) as 1 | 2 | 3 | 4 | 5 | 6,
        mainStatKey: main,
        level: 12,
        substats: [
          { statKey: 'CRIT_DMG', level: 8 },
          { statKey: main === 'DMG_AMP' ? 'CRIT_RATE' : 'DMG_AMP', level: 8 },
          { statKey: main === 'KEYFLARE_REGEN' ? 'CRIT_RATE' : 'KEYFLARE_REGEN', level: 8 },
        ],
      })
    })
    expect(wornTodo(r, who, feast, 'dps')).toEqual(['All six pieces are finished.'])
  })
})

describe('a note for a worn set that is on no recommended list', () => {
  const who = idByName('Mouchette')
  const nameOf = (id: string) => getCovenants()[id]?.name
  const note = (r: UserRoster, set: string, b: 'dps' | 'support' = 'dps') =>
    offListNote(r, who, set, b, 'Mouchette', nameOf)
  const listed = recommendedCovenantIds(who, 'dps').ids

  it('says nothing for a recommended set', () => {
    expect(listed.length).toBeGreaterThan(0)
    expect(note(wearCovenant(fullRoster(), listed[0], who), listed[0])).toBeUndefined()
  })

  it('says nothing for a set on the list of the other build', () => {
    for (const a of Object.values(awk)) {
      const dps = recommendedCovenantIds(a.id, 'dps').ids
      const sup = recommendedCovenantIds(a.id, 'support').ids
      const only = sup.find((c) => !dps.includes(c))
      if (!only || !dps.length) continue
      const r = wearCovenant(fullRoster(), only, a.id)
      expect(offListNote(r, a.id, only, 'dps', a.name, nameOf), a.name).toBeUndefined()
    }
  })

  it('says nothing for a set that is not worn', () => {
    expect(note(fullRoster(), offList('Mouchette'))).toBeUndefined()
  })

  it('names the set as off the list, with the first two that are recommended', () => {
    const set = offList('Mouchette')
    const got = note(wearCovenant(fullRoster(), set, who), set)!
    expect(got.text).toBe('Not a recommended set for Mouchette.')
    const first = listed.slice(0, 2).map(nameOf)
    expect(got.recommended).toBe(`Recommended: ${first.join(', then ')}.`)
  })

  it('says nothing for an Awakener with no lists at all', () => {
    const set = Object.keys(getCovenants())[0]
    for (const a of Object.values(awk)) {
      const any = [...recommendedCovenantIds(a.id, 'dps').ids, ...recommendedCovenantIds(a.id, 'support').ids]
      if (any.length) continue
      const r = wearCovenant(fullRoster(), set, a.id)
      expect(offListNote(r, a.id, set, 'dps', a.name, nameOf), a.name).toBeUndefined()
    }
  })

  it('locks nothing: the team keeps the set and scores the same', () => {
    const set = offList('Mouchette')
    const plain = build(fullRoster())
    const worn = build(wearCovenant(fullRoster(), set, who))
    const rec = worn.composition.find((c) => c.awakenerId === who)!.covenantRecommendation
    expect(rec.covenantId).toBe(set)
    expect(rec.worn).toBe(true)
    expect(worn.score).toBe(plain.score)
    expect(worn.investmentWarnings).toEqual(plain.investmentWarnings)
  })
})
