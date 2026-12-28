// The team score as a player sees it: 0 to 1, with two decimals.
//
// The engine ranks teams by a raw sum of terms. Its lowest possible value is
// -1.1 (no investment, pairing credit -0.5 from two conflicts, unmet
// conditions -0.6) and its highest is 2.35 (investment 1, pairing credit
// capped at 0.7, Chaos splash 0.05, known lineup 0.6). The shown score is the
// raw one placed on that range. Ranking still uses the raw number, so this
// file changes what is displayed and nothing about which team comes first.
//
// tests/score-scale.test.ts recomputes both ends from the data. If a new
// conflict or condition moves them, that test fails and names the new value.

/** The terms of a score, in the order they are shown. */
export const TERM_LABELS = ['Investment', 'Synergy', 'Chaos splash', 'Unmet conditions', 'Known lineup'] as const

export const RAW_MIN = -1.1
export const RAW_MAX = 2.35

/** One raw point on the 0 to 1 scale. */
export const PER_RAW = 1 / (RAW_MAX - RAW_MIN)

/** A raw engine score on the 0 to 1 scale. */
export function scoreOn1(raw: number): number {
  return Math.max(0, Math.min(1, (raw - RAW_MIN) * PER_RAW))
}

/** The score as shown: "0.62". */
export function scoreText(raw: number): string {
  return scoreOn1(raw).toFixed(2)
}

/** Whole hundredths with a sign: 7 is "+0.07", -12 is "-0.12". */
export function signedHundredths(n: number): string {
  return (n < 0 ? '-' : '+') + (Math.abs(n) / 100).toFixed(2)
}

/** A difference between two raw scores, on the shown scale: "+0.09". */
export function gainText(rawDelta: number): string {
  return signedHundredths(Math.round(rawDelta * PER_RAW * 100))
}

/**
 * Whole numbers that add up to `total`. Each share is rounded down, then the
 * units still owed go to the shares with the largest remainders. A share that
 * is already whole takes one only when no other is left.
 */
export function shareOut(exact: number[], total: number): number[] {
  const out = exact.map(Math.floor)
  let left = total - out.reduce((a, n) => a + n, 0)
  const order = exact
    .map((e, i) => [e - out[i], i] as const)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
  for (const [rest, i] of order) {
    if (left > 0 && rest > 0) {
      out[i]++
      left--
    }
  }
  for (let k = 0; left > 0 && order.length; k = (k + 1) % order.length) {
    out[order[k][1]]++
    left--
  }
  // A share of minus nothing is nothing.
  return out.map((n) => n + 0)
}

/**
 * The terms of a score in whole hundredths of the shown scale: where the scale
 * starts, then one entry per term. They add up to the score shown.
 */
export function termUnits(raw: number, terms: number[]): number[] {
  return shareOut(
    [-RAW_MIN * PER_RAW * 100, ...terms.map((t) => t * PER_RAW * 100)],
    Math.round(scoreOn1(raw) * 100)
  )
}
