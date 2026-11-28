/**
 * Known bugs found by QA (Malik) on 28 Nov 2026, reported to Hirao. Each `it.fails` test describes the
 * behaviour the spec requires and currently fails. When a bug is fixed, vitest reports the test as an
 * unexpected pass: change `it.fails` to `it` and keep the test.
 */
import { describe, expect, it } from 'vitest'
import { calculateScore } from './calculateScore'
import { baseInput, exactHalfUpScore, pillar } from './testing'
import type { ScoringInput } from './types'

/**
 * Seven measured pillars (weights 15 + 15 + 10 + 6 + 6 + 3 + 13 = 68) whose fractions give an exact
 * score of 3774 / 68 = 55.5. Spec section 3: "Rounding: half up", so the score must be 56.
 */
const exactHalfInput: ScoringInput = {
  ...baseInput,
  activity: { stepDays: 7, avgDailySteps: 8560 }, // 6.08 of 8 = 0.76
  food: { loggedDays: 7, avgGoodGroups: 2.35, avgLimitGroups: 2 }, // 4.5 of 15 = 0.30
  fitness: { strengthDaysPerWeek: 0.7, weeksAnswered: 4 }, // 1.05 of 3 = 0.35
  body: { waistToHeight: 0.6 }, // 0 of 3 = 0
  mood: { taps30d: 0, who5Raw: 16 }, // 1.28 of 2 = 0.64
  purpose: { avgAnswer: 2.5 }, // 1.5 of 3 = 0.50
  tobacco: { status: 'never', smokingAtHome: false }, // 13 of 13 = 1
}

describe('bug A: overall score does not always round half up (spec section 3)', () => {
  it('precondition: the pillar fractions are the intended 2-decimal values', () => {
    const result = calculateScore(exactHalfInput)
    const fractions = result.pillars.filter((entry) => entry.measured).map((entry) => [entry.id, entry.fraction])
    expect(fractions).toEqual([
      ['activity', 0.76],
      ['food', 0.3],
      ['smokeFree', 1],
      ['fitness', 0.35],
      ['body', 0],
      ['mood', 0.64],
      ['purpose', 0.5],
    ])
    expect(exactHalfUpScore(result)).toBe(56)
  })

  // Actual: 55. Math.round(100 * weighted / weightSum) sees 55.49999999999999 because of floating-point error.
  it.fails('an exact score of 55.5 rounds up to 56', () => {
    expect(calculateScore(exactHalfInput).score).toBe(56)
  })
})

describe('bug B: level is taken from the unrounded fraction (spec sections 3 and 7)', () => {
  // Purpose 2.4 of 3 is exactly 0.80. Actual level: 'good', because 2.4 / 3 === 0.7999999999999999 in JavaScript.
  it.fails('a pillar at exactly 0.80 (Purpose 2.4 of 3) is Great', () => {
    const result = calculateScore({ ...baseInput, purpose: { avgAnswer: 3.4 } })
    expect(pillar(result, 'purpose').earned).toBe(2.4)
    expect(pillar(result, 'purpose').fraction).toBe(0.8)
    expect(pillar(result, 'purpose').level).toBe('great')
  })

  // Body 3 (BMI 23) + 1.8 (waist 0.54) = 4.8 of 6 = 0.80. Actual level: 'good'.
  it.fails('a pillar at exactly 0.80 (Body 4.8 of 6) is Great', () => {
    const result = calculateScore({ ...baseInput, body: { bmi: 23, waistToHeight: 0.54 } })
    expect(pillar(result, 'body').earned).toBe(4.8)
    expect(pillar(result, 'body').level).toBe('great')
  })

  // Purpose 2.39 of 3 is reported as fraction 0.80 but shown as 'good'; the score uses 0.80.
  it.fails('the level matches the 2-decimal fraction that is reported and used in the score', () => {
    const result = calculateScore({ ...baseInput, purpose: { avgAnswer: 3.39 } })
    expect(pillar(result, 'purpose').fraction).toBe(0.8)
    expect(pillar(result, 'purpose').level).toBe('great')
  })

  // Purpose 1.34 of 3 is reported as fraction 0.45 but shown as 'gettingStarted'.
  it.fails('a pillar reported at 0.45 is Good', () => {
    const result = calculateScore({ ...baseInput, purpose: { avgAnswer: 2.34 } })
    expect(pillar(result, 'purpose').fraction).toBe(0.45)
    expect(pillar(result, 'purpose').level).toBe('good')
  })
})
