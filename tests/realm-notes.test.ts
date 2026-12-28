import { describe, expect, it } from 'vitest'
import { realmNotes, rewrittenRealm } from '../lib/realm-notes'
import { getAwakeners } from '../lib/db'

const M = (realm: string, realmRewrite?: string) => ({ realm, realmRewrite })

describe('rewrittenRealm', () => {
  it('reads the new realm from the talent of each Awakener who rewrites one', () => {
    const byName: Record<string, string | undefined> = {}
    for (const a of Object.values(getAwakeners())) byName[a.name] = rewrittenRealm(a.talents)
    expect(byName['Murphy: Fauxborn']).toBe('Benthos: Aequor')
    expect(byName['Vortice']).toBe('Benthos: Aequor')
    expect(byName['Tulu: Godking']).toBe('Benthos: Aequor')
    expect(byName['Saya']).toBe('Propagation: Caro')
    expect(byName['Caraboo']).toBe('Propagation: Caro')
    expect(byName['Arachne']).toBe('Singularity: Ultra')
    expect(byName['Vivian']).toBe('Primordia: Chaos')
    expect(byName['Ogier: Oathbound']).toBe('Primordia: Chaos')
    expect(byName['Lotan: Cetarchon']).toBe('Primordia: Chaos')
    expect(byName['Ramona']).toBeUndefined()
  })
  it('names a realm that the notes know, for everyone it finds', () => {
    for (const a of Object.values(getAwakeners())) {
      const r = rewrittenRealm(a.talents)
      if (!r) continue
      expect(r, a.name).toMatch(/: (Chaos|Aequor|Caro|Ultra)$/)
      // The new realm is a form of the Awakener's own realm.
      expect(r.split(': ')[1].toUpperCase(), a.name).toBe(a.realm)
    }
  })
})

describe('realmNotes', () => {
  it('says nothing for an empty board', () => {
    expect(realmNotes([])).toEqual([])
  })

  it('one realm alone is pure', () => {
    expect(realmNotes([M('AEQUOR'), M('AEQUOR')])).toEqual([
      'Pure Aequor is active: 2 Tentacles and Tentacle Limit +1 at battle start, and the effects of Aequor Mastery are doubled.',
    ])
  })

  it('Chaos keeps the other realm pure and adds its Symbiosis, counting the Chaos members', () => {
    const n = realmNotes([M('CHAOS'), M('CHAOS'), M('AEQUOR'), M('AEQUOR')])
    expect(n).toEqual([
      'Chaos is mixed with Aequor, so Silver Key Resonance, Omniscient Relics and Chaos Mastery do not take effect.',
      'A Chaos Awakener is on the team: Death Resistance +100%.',
      'Aequor Symbiosis: base Tentacle DMG increases by 2% of Max HP. After a Chaos Awakener uses Exalt, gain 1 additional stack of Tentacle Gathering and all Aequor Awakeners gain 10 Aliemus.',
      'Pure Aequor stays active with Chaos on the team: 2 Tentacles and Tentacle Limit +1 at battle start, and the effects of Aequor Mastery are doubled.',
    ])
  })

  it('all Chaos', () => {
    const n = realmNotes([M('CHAOS'), M('CHAOS')])
    expect(n[0]).toBe(
      'Every member is Chaos, so Silver Key Resonance, Omniscient Relics and Chaos Mastery take effect.'
    )
    expect(n).toHaveLength(3)
  })

  it('two realms other than Chaos both lose Pure, in the order Aequor, Caro, Ultra', () => {
    const n = realmNotes([M('ULTRA'), M('AEQUOR')])
    expect(n).toEqual([
      'Pure Aequor is not active with Ultra on the team: 1 Tentacle at battle start, and the effects of Aequor Mastery are not doubled.',
      'Pure Ultra is not active with Aequor on the team: the Ultra Mastery effect is not doubled, and no stack of Dimension Shuttle is gained at the start of each battle.',
      'With Aequor on the team, effects in the Ultra Round are reduced by 25%.',
    ])
  })

  it('a rewritten realm has its own Pure line, and no Symbiosis line', () => {
    const n = realmNotes([M('CHAOS'), M('AEQUOR', 'Benthos: Aequor'), M('AEQUOR')])
    expect(n).toEqual([
      'Chaos is mixed with Aequor, so Silver Key Resonance, Omniscient Relics and Chaos Mastery do not take effect.',
      'A Chaos Awakener is on the team: Death Resistance +100%.',
      'Pure Aequor is active: 250 Realm Mastery at exploration start, and the Mastery effect and the DMG Amplification of Benthos: Aequor are doubled. No extra Tentacles are gained at battle start.',
    ])
  })

  it('the Ultra Round line is left out when Ultra is rewritten', () => {
    const n = realmNotes([M('ULTRA', 'Singularity: Ultra'), M('CARO')])
    expect(n.some((l) => l.includes('Ultra Round'))).toBe(false)
    expect(n[1]).toBe(
      'Pure Ultra is not active with Caro on the team: no 250 Realm Mastery at exploration start, and the Mastery effect and the DMG Amplification of Singularity: Ultra are not doubled.'
    )
  })

  it('Primordia: Chaos beside another realm switches Pure off for both', () => {
    const n = realmNotes([M('CHAOS', 'Primordia: Chaos'), M('CARO')])
    expect(n).toEqual([
      'Pure Chaos is not active with Caro on the team: no 250 Realm Mastery at exploration start, and the Mastery effect and the DMG Amplification of Primordia: Chaos are not doubled.',
      'Indivisible Realm: the Pure Realm, doubled Realm Mastery and doubled DMG Amplification effects of other Realms do not trigger.',
      'Pure Caro is not active with Primordia: Chaos on the team: Crimson Furnace accumulates 3% Max HP at turn start, and the Caro Mastery effect is not doubled.',
    ])
  })

  it('Primordia: Chaos alone is pure', () => {
    expect(realmNotes([M('CHAOS', 'Primordia: Chaos'), M('CHAOS')])).toEqual([
      'Pure Chaos is active: 250 Realm Mastery at exploration start, and the Mastery effect and the DMG Amplification of Primordia: Chaos are doubled.',
    ])
  })

  it('never names a source, and every line ends with a full stop', () => {
    const realms = ['CHAOS', 'AEQUOR', 'CARO', 'ULTRA']
    const rw: Record<string, string> = {
      CHAOS: 'Primordia: Chaos',
      AEQUOR: 'Benthos: Aequor',
      CARO: 'Propagation: Caro',
      ULTRA: 'Singularity: Ultra',
    }
    for (const a of realms)
      for (const b of realms)
        for (const wa of [false, true])
          for (const wb of [false, true]) {
            const lines = realmNotes([M(a, wa ? rw[a] : undefined), M(b, wb ? rw[b] : undefined)])
            expect(lines.length).toBeGreaterThan(0)
            for (const l of lines) {
              expect(l).toMatch(/\.$/)
              expect(l).not.toMatch(/undefined|—|players|community|guide/i)
            }
          }
  })
})
