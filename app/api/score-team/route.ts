/** POST /api/score-team
Scores an arbitrary lineup with the same function the generator ranks by.

Exists so a player can build a team by hand and see what the engine makes of
it — both to sanity-check their own comp and to catch the algorithm evaluating
something strangely. Deliberately the SAME code path as generation rather than
a parallel implementation, because a scorer that agreed with the generator only
most of the time would be worse than none: the whole point is to expose what
the ranking actually does.

A lineup the player rebuilt by hand gets the known-lineup bonus on the same
terms a generated one does (scoreBoard), so the two never disagree.

Request body:  { awakenerIds: (string|null)[], roster: UserRoster }
Response:      { score, scoreBreakdown, scoreReasons, coverageGaps,
                 realmComposition, mixingNote, memberCount }

`score` is the raw ranking score. Screens show it from 0 to 1 through
lib/score-scale.ts.

Empty slots are dropped rather than rejected, so a partially built board still
returns a score — that is how it behaves during generation too. **/

import { NextResponse } from 'next/server'
import { getAwakeners } from '@/lib/db'
import { scoreBoard } from '@/lib/generate'
import { scoreReasons } from '@/lib/score-reasons'
import type { UserRoster } from '@/lib/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  const { awakenerIds, roster } = (body ?? {}) as {
    awakenerIds?: (string | null)[]
    roster?: UserRoster
  }
  if (!Array.isArray(awakenerIds) || !roster?.awakeners) {
    return NextResponse.json({ error: 'Missing awakenerIds or roster.' }, { status: 400 })
  }

  const known = getAwakeners()
  const ids = awakenerIds.filter((id): id is string => !!id && !!known[id])
  if (ids.length === 0) {
    return NextResponse.json({ error: 'No characters on the board.' }, { status: 400 })
  }

  try {
    // Same roles Generate uses: they follow the enlighten of each Awakener.
    const { candidate, awakeners } = scoreBoard(ids, roster)
    return NextResponse.json({
      score: candidate.score,
      scoreBreakdown: candidate.scoreBreakdown ?? [],
      scoreReasons: scoreReasons(candidate, awakeners, roster),
      coverageGaps: candidate.coverageGaps,
      realmComposition: candidate.realmComposition,
      mixingNote: candidate.mixingNote,
      memberCount: ids.length,
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not score this team.' },
      { status: 500 }
    )
  }
}
