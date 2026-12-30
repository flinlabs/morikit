import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { getAwakeners, getWheelStarFloors } from '@/lib/db'
import { publicNote, hasInternalSource } from '@/lib/public-text'

/* ---------------------------------------------------------------------------
   Public annotation prose.

   annotation.notes and the wheel star-floor notes are rendered verbatim in the
   detail modal. They kept picking up working-notebook provenance ("Felix's
   call", "per Lyra", "Flagged in LYRA-NOTES", "the guides stress"), which is
   fine in private notes and wrong on the site. Write them as plain statements
   about the character; keep sources in annotations/LYRA-NOTES.md, which is not
   committed.
--------------------------------------------------------------------------- */

// Broader than the runtime filter on purpose: the filter only drops sentences
// that name a source outright, while this also catches the softer hearsay
// framing that should be rewritten rather than deleted.
const HEARSAY =
  /\b(?:the guides?|guides? (?:say|stress|advise|call|rate|note)|the community|players report|reported working|per [A-Z][a-z]+:)/i

describe('public annotation prose', () => {
  const awakeners = getAwakeners()

  it('no awakener note names an internal source or relays hearsay', () => {
    const offenders = Object.values(awakeners)
      .filter((a) => {
        const n = a.annotation?.notes ?? ''
        return hasInternalSource(n) || HEARSAY.test(n)
      })
      .map((a) => a.name)
    expect(offenders).toEqual([])
  })

  it('no wheel star-floor note names an internal source', () => {
    const offenders = Object.entries(getWheelStarFloors())
      .filter(([, f]) => hasInternalSource(f?.note) || HEARSAY.test(f?.note ?? ''))
      .map(([id]) => id)
    expect(offenders).toEqual([])
  })
})

describe('publicNote', () => {
  it('drops sentences that name who made a call', () => {
    expect(
      publicNote("Floor is E2. Felix's call from in-game use. Flagged in LYRA-NOTES.")
    ).toBe('Floor is E2.')
  })

  it('drops an internal parenthetical but keeps the sentence around it', () => {
    expect(publicNote('E1 first (per Lyra), then E3.')).toBe('E1 first, then E3.')
  })

  it('leaves clean text and paragraph breaks alone', () => {
    const clean = 'Shields the team.\n\nAt E3 she also heals.'
    expect(publicNote(clean)).toBe(clean)
  })

  it('returns null when nothing public is left', () => {
    expect(publicNote('Transcribed from the Mythag Compendium.')).toBeNull()
    expect(publicNote(null)).toBeNull()
  })
})


describe('meta and pull suggestions', () => {
  it('curated lineup notes carry no names, sources or hearsay', async () => {
    const { getMetaTeams } = await import('@/lib/db')
    const offenders = getMetaTeams()
      .teams.filter((t) => hasInternalSource(t.notes) || HEARSAY.test(t.notes) || /Source:/i.test(t.notes))
      .map((t) => t.name)
    expect(offenders).toEqual([])
  })

  it('meta lineup output never exposes where a lineup came from', async () => {
    const db = await import('@/lib/db')
    const { buildMetaAdvice } = await import('@/lib/pull-advice')
    const { fullRoster } = await import('./helpers')
    const advice = buildMetaAdvice(
      db.getAwakeners(),
      db.getWheels(),
      db.getBisData(),
      db.getMetaTeams().teams,
      fullRoster(),
      db.getWheelStarFloors(),
      db.getPosses(),
      db.getAcquisitionCatalog()
    )
    const json = JSON.stringify(advice)
    expect(json).not.toMatch(/"source"\s*:/)
    expect(json).not.toMatch(/"metaSource"\s*:/)
    expect(hasInternalSource(json)).toBe(false)
    expect(json).not.toMatch(/Community rank/)
  })
})

/* ---------------------------------------------------------------------------
   Data files that are bundled into the site reach every browser whole, shown
   or not. None of their text may name where a figure came from.
--------------------------------------------------------------------------- */
describe('data bundled into the site names no source', () => {
  const strings = (value: unknown, out: string[] = []): string[] => {
    if (typeof value === 'string') out.push(value)
    else if (Array.isArray(value)) value.forEach((v) => strings(v, out))
    else if (value && typeof value === 'object') Object.values(value).forEach((v) => strings(v, out))
    return out
  }
  const read = (file: string) =>
    strings(JSON.parse(readFileSync(join(process.cwd(), file), 'utf8'))).filter(
      (s) => !/^https?:/.test(s)
    )
  const PEOPLE = /\b(?:felix|lyra|zekiel|kaly|cheri)\b/i
  const SOURCES =
    /\b(?:mythag|compendium|skeydb|discord|community|hand-authored|transcribed|the guides?|my (?:earlier )?guess|rebuilt \d{4})\b/i

  // Hand-written notes: no people and no sources.
  for (const file of ['db/bis.json', 'annotations/covenant-stats.json', 'annotations/team-plays.json']) {
    it(file, () => {
      for (const s of read(file)) {
        expect(s, s).not.toMatch(PEOPLE)
        expect(s, s).not.toMatch(SOURCES)
      }
    })
  }

  // Game text: it may say "community" or "guide" in its own right, never a person.
  for (const file of ['db/wheels.json', 'db/covenants.json', 'db/posses.json', 'db/gameplay-math.json']) {
    it(file, () => {
      for (const s of read(file)) expect(s, s).not.toMatch(PEOPLE)
    })
  }
})
