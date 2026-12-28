/* What the Awakener menu on a team board lists, and in what order.
   Pure, so the board and the tests share one answer.

   The menu shows the people who can join first, grouped by realm. Anyone who
   cannot join is kept apart at the bottom with the reason, never mixed in. */

export const MENU_REALMS = ['CHAOS', 'AEQUOR', 'CARO', 'ULTRA'] as const

export const TOO_MANY_REALMS = "Too many realms. A team can't have more than 2 different realms."
export const ON_ANOTHER_TEAM = 'On another team.'

export interface MenuPerson {
  id: string
  name: string
  realm: string
}

export interface MenuInput<T extends MenuPerson> {
  /** Everyone the player owns. */
  owned: T[]
  /** The four slots of this board. */
  slots: (string | null)[]
  /** The slot being filled or replaced. */
  slotIndex: number
  /** Realm of anyone on the board, by id. */
  realmOf: (id: string) => string | undefined
  /** Ids on the other boards, where teams may not share a member. */
  elsewhere?: ReadonlySet<string>
  /** Text typed into the search box. */
  query?: string
  /** One realm to show, or none for all. */
  realm?: string | null
}

export interface MenuList<T extends MenuPerson> {
  /** Who can join, by realm, in the order Chaos, Aequor, Caro, Ultra. */
  groups: { realm: string; people: T[] }[]
  /** Who cannot, by reason. */
  blocked: { reason: string; people: T[] }[]
  /** How many can join, and how many cannot. */
  canJoin: number
  cannotJoin: number
}

const rank = (realm: string) => {
  const i = (MENU_REALMS as readonly string[]).indexOf(realm)
  return i < 0 ? MENU_REALMS.length : i
}

export function awakenerMenu<T extends MenuPerson>(input: MenuInput<T>): MenuList<T> {
  const { owned, slots, slotIndex, realmOf, elsewhere } = input
  const onBoard = new Set(slots.filter((s): s is string => !!s))
  // The member in the slot being replaced leaves, so their realm does not count.
  const staying = new Set<string>()
  slots.forEach((id, i) => {
    const r = id && i !== slotIndex ? realmOf(id) : undefined
    if (r) staying.add(r)
  })
  const q = (input.query ?? '').trim().toLowerCase()

  const listed = owned
    .filter((a) => !onBoard.has(a.id))
    .filter((a) => (input.realm ? a.realm === input.realm : true))
    .filter((a) => (q ? a.name.toLowerCase().includes(q) : true))
    .sort((a, b) => rank(a.realm) - rank(b.realm) || a.name.localeCompare(b.name))

  const groups: MenuList<T>['groups'] = []
  const blocked: MenuList<T>['blocked'] = []

  for (const a of listed) {
    const reason = elsewhere?.has(a.id)
      ? ON_ANOTHER_TEAM
      : new Set([...staying, a.realm]).size > 2
        ? TOO_MANY_REALMS
        : ''
    if (reason) {
      const g = blocked.find((x) => x.reason === reason)
      if (g) g.people.push(a)
      else blocked.push({ reason, people: [a] })
    } else {
      const g = groups.find((x) => x.realm === a.realm)
      if (g) g.people.push(a)
      else groups.push({ realm: a.realm, people: [a] })
    }
  }

  return {
    groups,
    blocked,
    canJoin: groups.reduce((n, g) => n + g.people.length, 0),
    cannotJoin: blocked.reduce((n, g) => n + g.people.length, 0),
  }
}

/**
 * Where the menu goes after a pick: the next empty slot, so a team can be
 * filled without reopening it. Undefined when the pick replaced someone or
 * the board is now full, which is when the menu closes.
 */
export function nextSlotAfterPick(
  before: (string | null)[],
  slotIndex: number
): number | undefined {
  if (before[slotIndex]) return undefined
  for (let step = 1; step < before.length; step++) {
    const i = (slotIndex + step) % before.length
    if (!before[i]) return i
  }
  return undefined
}
