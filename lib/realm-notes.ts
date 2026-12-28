/* What the realms on a team change in the game, as short facts.

   Each line restates the realm's own text in the game. Nothing here moves a
   score: a realm mix is the player's call, and this only tells them what it
   switches on or off. Lines are given in the order Chaos, Aequor, Caro, Ultra. */

type RealmKey = 'CHAOS' | 'AEQUOR' | 'CARO' | 'ULTRA'

const ORDER: RealmKey[] = ['CHAOS', 'AEQUOR', 'CARO', 'ULTRA']
const NAME: Record<RealmKey, string> = {
  CHAOS: 'Chaos',
  AEQUOR: 'Aequor',
  CARO: 'Caro',
  ULTRA: 'Ultra',
}

export interface RealmMember {
  realm: string
  /** The realm this member turns their own realm into, for example "Benthos: Aequor". */
  realmRewrite?: string
}

// "When X is on the team, the {Aequor Realm} transforms into {overlay:Benthos: Aequor} Realm."
// "When X is in the party, replace the {Caro} Realm with the {overlay:Propagation: Caro} Realm."
const REWRITE =
  /(?:the \{[^}]+\} transforms into \{overlay:([^}|]+)\} Realm|replace the \{[^}]+\} Realm with the \{overlay:([^}|]+)\} Realm)/

/** The realm an Awakener's talent turns their own realm into, read from the talent's first line. */
export function rewrittenRealm(
  talents: { descriptionTemplate?: string }[] | undefined
): string | undefined {
  for (const t of talents ?? []) {
    const first = (t.descriptionTemplate ?? '').split('\n')[0]
    const m = REWRITE.exec(first)
    if (m) return (m[1] || m[2]).trim()
  }
  return undefined
}

// What a realm's Pure state gives, and what the team has without it.
const PURE: Record<Exclude<RealmKey, 'CHAOS'>, [string, string]> = {
  AEQUOR: [
    '2 Tentacles and Tentacle Limit +1 at battle start, and the effects of Aequor Mastery are doubled.',
    '1 Tentacle at battle start, and the effects of Aequor Mastery are not doubled.',
  ],
  CARO: [
    'the Caro Mastery effect is doubled, and Crimson Furnace accumulates 6% Max HP at turn start.',
    'Crimson Furnace accumulates 3% Max HP at turn start, and the Caro Mastery effect is not doubled.',
  ],
  ULTRA: [
    'the Ultra Mastery effect is doubled, and 1 stack of Dimension Shuttle is gained at the start of each battle.',
    'the Ultra Mastery effect is not doubled, and no stack of Dimension Shuttle is gained at the start of each battle.',
  ],
}

// What a Chaos member adds for a partner realm. n is the number of Chaos members.
const SYMBIOSIS: Record<Exclude<RealmKey, 'CHAOS'>, (n: number) => string> = {
  AEQUOR: (n) =>
    `Aequor Symbiosis: base Tentacle DMG increases by ${n}% of Max HP. After a Chaos Awakener uses Exalt, gain 1 additional stack of Tentacle Gathering and all Aequor Awakeners gain 10 Aliemus.`,
  CARO: () => 'Caro Symbiosis: after a Chaos Awakener uses Exalt, Embryo Fusion +35.',
  ULTRA: () =>
    'Ultra Symbiosis: at battle start, for every Chaos Awakener on the team, STR permanently increases by 1% of Max HP, and the Crit. DMG of all Ultra Awakeners increases by 10%.',
}

const list = (words: string[]) =>
  words.length <= 1
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`

export function realmNotes(members: RealmMember[]): string[] {
  if (!members.length) return []
  const on = ORDER.filter((r) => members.some((m) => m.realm === r))
  const out: string[] = []

  // A realm one of the members rewrites, by the realm named in the new realm's own name.
  const rewritten: Partial<Record<RealmKey, string>> = {}
  for (const m of members) {
    if (!m.realmRewrite) continue
    const named = m.realmRewrite.split(': ')[1]
    const key = ORDER.find((r) => NAME[r] === named)
    if (key && !rewritten[key]) rewritten[key] = m.realmRewrite
  }

  const rest = on.filter((r): r is Exclude<RealmKey, 'CHAOS'> => r !== 'CHAOS')
  const chaos = members.filter((m) => m.realm === 'CHAOS').length

  const rewrittenLine = (r: RealmKey, pure: boolean, why: string) =>
    pure
      ? `Pure ${NAME[r]} is active: 250 Realm Mastery at exploration start, and the Mastery effect and the DMG Amplification of ${rewritten[r]} are doubled.` +
        (r === 'AEQUOR' ? ' No extra Tentacles are gained at battle start.' : '')
      : `Pure ${NAME[r]} is not active with ${why} on the team: no 250 Realm Mastery at exploration start, and the Mastery effect and the DMG Amplification of ${rewritten[r]} are not doubled.`

  if (chaos && rewritten.CHAOS) {
    out.push(rewrittenLine('CHAOS', !rest.length, list(rest.map((r) => NAME[r]))))
    if (rest.length) {
      out.push(
        'Indivisible Realm: the Pure Realm, doubled Realm Mastery and doubled DMG Amplification effects of other Realms do not trigger.'
      )
    }
  } else if (chaos && !rest.length) {
    out.push(
      'Every member is Chaos, so Silver Key Resonance, Omniscient Relics and Chaos Mastery take effect.'
    )
    out.push(
      'Silver Key Resonance: at turn end, gain 250 Keyflare. The second Posse becomes Unforgotten Twilight: choose 1 unlocked Posse to unleash and activate it 2 times.'
    )
    out.push('A Chaos Awakener is on the team: Death Resistance +100%.')
  } else if (chaos) {
    out.push(
      `Chaos is mixed with ${list(rest.map((r) => NAME[r]))}, so Silver Key Resonance, Omniscient Relics and Chaos Mastery do not take effect.`
    )
    out.push('A Chaos Awakener is on the team: Death Resistance +100%.')
    for (const r of rest) if (!rewritten[r]) out.push(SYMBIOSIS[r](chaos))
  }

  for (const r of rest) {
    const others = rest.filter((x) => x !== r)
    const why = list([
      ...others.map((x) => NAME[x]),
      ...(chaos && rewritten.CHAOS ? [rewritten.CHAOS] : []),
    ])
    const pure = !why
    if (rewritten[r]) {
      out.push(rewrittenLine(r, pure, why))
    } else {
      out.push(
        pure
          ? `Pure ${NAME[r]}${chaos ? ' stays active with Chaos on the team: ' : ' is active: '}${PURE[r][0]}`
          : `Pure ${NAME[r]} is not active with ${why} on the team: ${PURE[r][1]}`
      )
    }
    const cut = others.filter((x) => x === 'AEQUOR' || x === 'CARO')
    if (r === 'ULTRA' && !rewritten.ULTRA && cut.length) {
      out.push(
        `With ${list(cut.map((x) => NAME[x]))} on the team, effects in the Ultra Round are reduced by 25%.`
      )
    }
  }
  return out
}
