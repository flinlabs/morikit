import { describe, it, expect } from 'vitest'
import { KEEPER_MAX, KEEPER_MIN, keeperStep } from '@/lib/stats'

/* ---------------------------------------------------------------------------
   The Keeper level stepper in the header.
--------------------------------------------------------------------------- */

describe('keeper level steps', () => {
  it('moves by one', () => {
    expect(keeperStep(57, 1)).toBe(58)
    expect(keeperStep(57, -1)).toBe(56)
  })

  it('goes to the next round ten on a ten step', () => {
    expect(keeperStep(57, 10)).toBe(60)
    expect(keeperStep(57, -10)).toBe(50)
    expect(keeperStep(60, 10)).toBe(70)
    expect(keeperStep(60, -10)).toBe(50)
    expect(keeperStep(1, 10)).toBe(10)
  })

  it('stays between the lowest and highest level', () => {
    expect(keeperStep(KEEPER_MIN, -1)).toBe(KEEPER_MIN)
    expect(keeperStep(KEEPER_MIN, -10)).toBe(KEEPER_MIN)
    expect(keeperStep(7, -10)).toBe(KEEPER_MIN)
    expect(keeperStep(KEEPER_MAX, 1)).toBe(KEEPER_MAX)
    expect(keeperStep(KEEPER_MAX, 10)).toBe(KEEPER_MAX)
    expect(keeperStep(95, 10)).toBe(KEEPER_MAX)
  })

  it('reaches every level from the lowest by single steps', () => {
    let at = KEEPER_MIN
    for (let i = KEEPER_MIN; i < KEEPER_MAX; i++) at = keeperStep(at, 1)
    expect(at).toBe(KEEPER_MAX)
  })
})
