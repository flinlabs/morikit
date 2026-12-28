import { describe, it, expect } from 'vitest'
import { getAcquisitionCatalog, getAwakeners, getCovenants, getPosses, getWheels } from '@/lib/db'
import {
  awakenerGroups,
  copiesText,
  covenantList,
  posseGroups,
  posseLine,
  selectorGroups,
  selectorLine,
  selectorsHeldText,
  ownAllText,
  shownLine,
  stepCopy,
  stoppingPoint,
  tileLines,
  wheelGroups,
  wheelLine,
} from '@/lib/roster-view'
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

/* ---------------------------------------------------------------------------
   The Wheels tab: by rarity first, and SSR wheels by realm.
--------------------------------------------------------------------------- */

const wheels = Object.values(getWheels()).map((w) => ({
  id: w.id,
  name: w.name,
  rarity: w.rarity as string,
  realm: w.realm as string,
}))

describe('wheel groups', () => {
  const all = wheelGroups({ wheels, isOwned: none })

  it('lists the rarities from Mythic down to N', () => {
    expect(all.map((g) => g.rarity)).toEqual(['MYTHIC', 'SSR', 'SR', 'R', 'N'])
  })

  it('splits SSR wheels by realm in the order Chaos, Aequor, Caro, Ultra, then no realm', () => {
    const ssr = all.find((g) => g.rarity === 'SSR')!
    expect(ssr.sub.map((s) => s.realm)).toEqual(['CHAOS', 'AEQUOR', 'CARO', 'ULTRA', 'NEUTRAL'])
    for (const s of ssr.sub) expect(s.wheels.every((w) => w.realm === s.realm)).toBe(true)
  })

  it('keeps every other rarity as one list with no realm heading', () => {
    for (const g of all.filter((g) => g.rarity !== 'SSR')) {
      expect(g.sub.length).toBe(1)
      expect(g.sub[0].realm).toBeUndefined()
    }
  })

  it('lists every wheel once, by name inside each list', () => {
    const ids = all.flatMap((g) => g.sub.flatMap((s) => s.wheels.map((w) => w.id)))
    expect(ids.length).toBe(wheels.length)
    expect(new Set(ids).size).toBe(wheels.length)
    for (const g of all) {
      expect(g.count).toBe(g.sub.reduce((n, s) => n + s.wheels.length, 0))
      for (const s of g.sub) {
        expect(s.wheels.every((w) => w.rarity === g.rarity)).toBe(true)
        const names = s.wheels.map((w) => w.name)
        expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
      }
    }
  })

  it('narrows by rarity, search and owned', () => {
    const sr = wheelGroups({ wheels, isOwned: none, rarity: 'SR' })
    expect(sr.map((g) => g.rarity)).toEqual(['SR'])

    const first = wheels[0]
    const owned = wheelGroups({ wheels, isOwned: (id) => id === first.id, ownedOnly: true })
    expect(owned.flatMap((g) => g.sub.flatMap((s) => s.wheels))).toEqual([first])

    const q = first.name.slice(0, 5).toUpperCase()
    const found = wheelGroups({ wheels, isOwned: none, query: q })
    const names = found.flatMap((g) => g.sub.flatMap((s) => s.wheels.map((w) => w.name)))
    expect(names).toContain(first.name)
    expect(names.every((n) => n.toUpperCase().includes(q))).toBe(true)

    expect(wheelGroups({ wheels, isOwned: none, query: 'zzzz' })).toEqual([])
  })

  it('shows only that realm for a realm filter, and ignores it for a rarity with no realms', () => {
    const caro = wheelGroups({ wheels, isOwned: none, realm: 'CARO' })
    expect(caro.map((g) => g.rarity)).toEqual(['SSR'])
    expect(caro[0].sub.map((s) => s.realm)).toEqual(['CARO'])

    const srAll = wheelGroups({ wheels, isOwned: none, rarity: 'SR' })
    const srCaro = wheelGroups({ wheels, isOwned: none, rarity: 'SR', realm: 'CARO' })
    expect(srCaro).toEqual(srAll)
    expect(srCaro[0].count).toBeGreaterThan(0)
  })
})

describe('the line on a wheel tile', () => {
  it('gives the stars and the + level of an owned wheel', () => {
    expect(wheelLine({ owned: true, stars: 3, stack: 12 })).toBe('3 stars · +12')
    expect(wheelLine({ owned: true, stars: 1, stack: 3 })).toBe('1 star · +3')
    expect(wheelLine({ owned: true, stars: 0, stack: 0 })).toBe('0 stars · +0')
  })

  it('says only that a wheel is not owned', () => {
    expect(wheelLine({ owned: false, stars: 3, stack: 12 })).toBe('Not owned')
  })
})

/* ---------------------------------------------------------------------------
   The Covenants tab: one list, by name.
--------------------------------------------------------------------------- */

const covenants = Object.values(getCovenants()).map((c) => ({ id: c.id, name: c.name }))

describe('covenant list', () => {
  it('lists every set once, in alphabetical order', () => {
    const list = covenantList({ covenants, isOwned: none })
    expect(list.length).toBe(covenants.length)
    expect(new Set(list.map((c) => c.id)).size).toBe(covenants.length)
    const names = list.map((c) => c.name)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
    expect(names[0]).toBe('April Tribute')
  })

  it('does not reorder the list it was given', () => {
    const before = covenants.map((c) => c.id)
    covenantList({ covenants, isOwned: none })
    expect(covenants.map((c) => c.id)).toEqual(before)
  })

  it('narrows by search and owned', () => {
    const twins = covenantList({ covenants, isOwned: none, query: ' twisted ' })
    expect(twins.map((c) => c.name)).toEqual(['Twisted Twins: Black', 'Twisted Twins: White'])

    const one = covenants[3]
    const owned = covenantList({ covenants, isOwned: (id) => id === one.id, ownedOnly: true })
    expect(owned).toEqual([one])

    expect(covenantList({ covenants, isOwned: none, query: 'zzzz' })).toEqual([])
  })
})

describe('the copies line on a covenant row', () => {
  it('counts copies in words', () => {
    expect(copiesText(0)).toBe('Not owned')
    expect(copiesText(1)).toBe('1 copy')
    expect(copiesText(2)).toBe('2 copies')
  })
})

/* ---------------------------------------------------------------------------
   The Posses tab: by realm, then by name.
--------------------------------------------------------------------------- */

const posses = Object.values(getPosses()).map((p) => ({
  id: p.id,
  name: p.name,
  realm: p.realm as string,
}))

describe('posse groups', () => {
  const all = posseGroups({ posses, isOwned: none })

  it('lists the realms in the order Chaos, Aequor, Caro, Ultra, then the posses of no realm', () => {
    expect(all.map((g) => g.realm)).toEqual(['CHAOS', 'AEQUOR', 'CARO', 'ULTRA', 'NEUTRAL'])
  })

  it('lists every posse once, by name inside each group', () => {
    const ids = all.flatMap((g) => g.posses.map((p) => p.id))
    expect(ids.length).toBe(posses.length)
    expect(new Set(ids).size).toBe(posses.length)
    for (const g of all) {
      const names = g.posses.map((p) => p.name)
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
      if (g.realm !== 'NEUTRAL') expect(g.posses.every((p) => p.realm === g.realm)).toBe(true)
    }
  })

  it('keeps every posse outside the four realms in the last group', () => {
    const four = ['CHAOS', 'AEQUOR', 'CARO', 'ULTRA']
    const last = all[all.length - 1]
    expect(last.posses.length).toBe(posses.filter((p) => !four.includes(p.realm)).length)
    expect(last.posses.length).toBeGreaterThan(0)
    expect(last.posses.every((p) => !four.includes(p.realm))).toBe(true)
  })

  it('narrows by realm, search and owned', () => {
    const aequor = posseGroups({ posses, isOwned: none, realm: 'AEQUOR' })
    expect(aequor.map((g) => g.realm)).toEqual(['AEQUOR'])

    const one = posses[5]
    const owned = posseGroups({ posses, isOwned: (id) => id === one.id, ownedOnly: true })
    expect(owned.flatMap((g) => g.posses)).toEqual([one])

    const found = posseGroups({ posses, isOwned: none, query: ' UNDYING ' })
    expect(found.flatMap((g) => g.posses.map((p) => p.name)).sort()).toEqual([
      'Undying Sun',
      'Undying Thunder',
    ])

    expect(posseGroups({ posses, isOwned: none, query: 'zzzz' })).toEqual([])
  })
})

describe('the line on a posse tile', () => {
  it('names the Awakener a posse has a bonus for, and is empty otherwise', () => {
    expect(posseLine('Liz')).toBe('Bonus for Liz')
    expect(posseLine(undefined)).toBe('')
  })
})

describe('selector groups', () => {
  const items = getAcquisitionCatalog().items

  it('puts every selector in exactly one group, universal ones first', () => {
    const groups = selectorGroups(items)
    expect(groups.map((g) => g.label)).toEqual([
      'Universal',
      'Awakener selectors',
      'Wheel selectors',
    ])
    const slugs = groups.flatMap((g) => g.items.map((i) => i.slug))
    expect(slugs.length).toBe(items.length)
    expect(new Set(slugs).size).toBe(items.length)
  })

  it('files copies of owned things and shard cores under Universal', () => {
    const universal = selectorGroups(items)[0].items.map((i) => i.name)
    expect(universal).toEqual([
      'Prototype Horizon',
      'Timeloop Copy',
      'Soul Rewind Core',
      'Fate Rewind Core',
    ])
  })

  it('keeps Awakener and wheel selectors apart', () => {
    const [, awakener, wheel] = selectorGroups(items)
    expect(awakener.items.every((i) => i.grants === 'awakener')).toBe(true)
    expect(wheel.items.every((i) => i.grants === 'wheel')).toBe(true)
  })

  it('leaves out a group with nothing in it', () => {
    const wheelsOnly = items.filter((i) => i.grants === 'wheel' && !i.ownedOnly && !i.synthesis)
    expect(selectorGroups(wheelsOnly).map((g) => g.label)).toEqual(['Wheel selectors'])
  })
})

describe('the line on a selector row', () => {
  const bySlug = (slug: string) => {
    const item = getAcquisitionCatalog().items.find((i) => i.slug === slug)
    if (!item) throw new Error(`no selector ${slug}`)
    return item
  }

  it('says what the selector gives', () => {
    expect(selectorLine(bySlug('prototype-horizon'))).toBe('Choose an Awakener you already own.')
    expect(selectorLine(bySlug('timeloop-copy'))).toBe('Choose a wheel you already own.')
    expect(selectorLine(bySlug('soul-rewind-core'))).toBe(
      'Choose an Awakener. Made from 10 Soul Rewind Shards.'
    )
    expect(selectorLine(bySlug('protoparadise'))).toBe('Choose an Awakener from a list of 20.')
    expect(selectorLine(bySlug('sepirot-captures-fl'))).toBe('A random Awakener.')
    expect(selectorLine(bySlug('fated-captures-fl'))).toBe('A random wheel.')
    expect(selectorLine(bySlug('ultra-mapping-ar'))).toBe('Choose an Ultra Awakener.')
    expect(selectorLine(bySlug('caro-whisper-fl'))).toBe('Choose a Caro wheel.')
    expect(selectorLine(bySlug('aequor-codex-ar'))).toBe('Choose an Aequor wheel.')
  })

  it('counts what is held', () => {
    expect(selectorsHeldText(undefined)).toBe('None held')
    expect(selectorsHeldText({})).toBe('None held')
    expect(selectorsHeldText({ 'chaos-echo-fl': 1 })).toBe('1 selector held')
    expect(selectorsHeldText({ 'chaos-echo-fl': 2, 'timeloop-copy': 3 })).toBe('5 selectors held')
  })
})

describe('the row above a list', () => {
  it('says how many are listed and how much of the tab is owned', () => {
    expect(shownLine(21, 26, 63)).toBe('21 shown, 26 of 63 owned')
    expect(shownLine(0, 0, 57)).toBe('0 shown, 0 of 57 owned')
  })

  it('names how many the own-all button covers', () => {
    expect(ownAllText(21)).toBe('Own all 21 listed')
    expect(ownAllText(24, true)).toBe('Own one copy of all 24 listed')
  })
})
