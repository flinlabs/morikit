import { describe, expect, it } from 'vitest'
import data from '../annotations/team-plays.json'
import { teamPlays } from '../lib/team-plays'
import { getAwakeners } from '../lib/db'
import { awakenerIdByName } from './helpers'

const id = awakenerIdByName
const awakeners = getAwakeners()

describe('team plays data', () => {
  it('has lines for every Awakener, under the right name', () => {
    for (const a of Object.values(awakeners)) {
      const p = (data.awakeners as Record<string, { name: string; does: string[] }>)[a.id]
      expect(p, a.name).toBeDefined()
      expect(p.name).toBe(a.name)
      expect(p.does.length, a.name).toBeGreaterThan(0)
    }
    expect(Object.keys(data.awakeners)).toHaveLength(Object.keys(awakeners).length)
  })

  it('every plan is four known Awakeners, listed once', () => {
    const seen = new Set<string>()
    for (const p of data.plans) {
      expect(p.members).toHaveLength(4)
      for (const m of p.members) expect(awakeners[m], m).toBeDefined()
      expect(p.names).toEqual(p.members.map((m) => awakeners[m].name))
      const k = p.members.join('+')
      expect(seen.has(k)).toBe(false)
      seen.add(k)
    }
  })

  it('every line is short, ends with a full stop and names no source', () => {
    const lines = [
      ...Object.values(data.awakeners).flatMap((a) => [...a.does, ...('when' in a && a.when ? [a.when] : [])]),
      ...data.plans.flatMap((p) => p.lines),
      ...Object.values(data.forms).flatMap((f) => f.lines),
    ]
    expect(lines.length).toBeGreaterThan(350)
    for (const l of lines) {
      expect(l.length, l).toBeLessThanOrEqual(120)
      expect(l, l).toMatch(/\.$/)
      expect(l, l).not.toMatch(/—|–|Felix|Lyra|community|players report|guide|handbook|SKeyDB|tier/i)
    }
  })
})

describe('teamPlays', () => {
  it('gives each member their own lines, in board order', () => {
    const ids = ['Ramona', 'Ogier', 'Doll', 'Lotan'].map(id)
    const t = teamPlays(ids)
    expect(t.members.map((m) => m.id)).toEqual(ids)
    for (const m of t.members) expect(m.does.length).toBeGreaterThan(0)
  })

  it('adds the plan only for the exact four, in any order', () => {
    const four = ['Tulu', 'Miryam', 'Murphy: Fauxborn', 'Goliath'].map(id)
    expect(teamPlays(four).plan.length).toBeGreaterThan(5)
    expect(teamPlays([...four].reverse()).plan).toEqual(teamPlays(four).plan)
    expect(teamPlays(four.slice(0, 3)).plan).toEqual([])
    expect(teamPlays([...four.slice(0, 3), id('Ramona')]).plan).toEqual([])
  })

  it('tells Tulu: Theophany once: in the plan when there is one, else as its own block', () => {
    const lineup = ['Tulu: Godking', 'Murphy: Fauxborn', 'Miryam', 'Tulu'].map(id)
    const withPlan = teamPlays(lineup)
    expect(withPlan.plan.some((l) => l.includes('Tulu: Theophany'))).toBe(true)
    expect(withPlan.form).toBeUndefined()

    const other = teamPlays(['Tulu: Godking', 'Ramona'].map(id))
    expect(other.plan).toEqual([])
    expect(other.form?.name).toBe('Tulu: Theophany')
    expect(other.form?.lines.length).toBeGreaterThan(3)
  })

  it('says nothing for an empty board, and skips an unknown id', () => {
    expect(teamPlays([])).toEqual({ members: [], plan: [], form: undefined })
    expect(teamPlays(['awakener-9999']).members).toEqual([])
  })
})
