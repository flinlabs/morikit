/* "How this team works", from lines that were each checked against the
   Awakener's own cards, Exalt, talents and enlightens.

   A board gets one short block for each member. When the four members are a
   lineup with a written plan, the plan is added. Nothing here is worked out
   from tags or scores: a member with no checked line is left out. */

import data from '@/annotations/team-plays.json'

interface PlaysFile {
  awakeners: Record<string, { name: string; does: string[]; when?: string }>
  plans: { members: string[]; names: string[]; lines: string[] }[]
  forms: Record<string, { name: string; lines: string[] }>
}

const PLAYS = data as unknown as PlaysFile

const key = (ids: string[]) => [...ids].sort().join('+')
const PLAN_BY_KEY = new Map(PLAYS.plans.map((p) => [key(p.members), p.lines]))

export interface MemberPlay {
  id: string
  /** What the member does, a line for each thing. */
  does: string[]
  /** Something that only holds from an enlighten or in a condition. */
  when?: string
}

export interface TeamPlays {
  members: MemberPlay[]
  /** The plan for this exact lineup of four, when one is written. */
  plan: string[]
  /** An alternate form one of the members changes into, when the plan does not already tell it. */
  form?: { name: string; lines: string[] }
}

export function teamPlays(ids: string[]): TeamPlays {
  const members: MemberPlay[] = []
  for (const id of ids) {
    const p = PLAYS.awakeners[id]
    if (p?.does?.length) members.push({ id, does: p.does, when: p.when || undefined })
  }
  const plan = PLAN_BY_KEY.get(key(ids)) ?? []

  // The form's own lines are left out when the plan already tells them, so nothing is said twice.
  const formId = ids.find((id) => PLAYS.forms[id])
  const form = formId ? PLAYS.forms[formId] : undefined
  const told = !!form && plan.some((l) => l.includes(form.name))

  return { members, plan, form: form && !told ? form : undefined }
}

/** How many plan lines are shown before "Show the full plan". */
export const PLAN_FOLD = 6
