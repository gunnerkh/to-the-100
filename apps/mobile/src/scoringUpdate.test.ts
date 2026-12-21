import { calculateScore, currentScoringConfig, type ScoringConfig } from '@tothe100/core-scoring'
import { addDays } from './checkInAnswers'
import { checkInHistoryFor, checkInScoringInputFor } from './checkInScore'
import { checkInRecord } from './checkInTestHarness'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { isScoringUpdated } from './scoringUpdate'
import { olderScoringConfig, sameScoreConfig } from './scoringUpdateTestConfigs'

// Score display rules row 6 (RF-113 item 8): worked out in memory from the versioned configs (Hirao, #423 answer 1).

const today = '2026-12-03'
const answers: OnboardingAnswers = {
  ...emptyAnswers,
  alcohol: 'yes',
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'never' },
  baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
}
const records = Array.from({ length: 30 }, (_, index) =>
  checkInRecord(addDays(today, index - 29), { mood: 2 + (index % 4), drinks: index % 3, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }),
)
const input = checkInScoringInputFor(answers, records, { now: new Date(2026, 11, 3, 15, 0), country: 'GB', dateKeys: checkInHistoryFor(today), health: null })
const score = calculateScore(input).score

// The current config, released on 2 December 2026 (v1's `releasedOn`).
const current: ScoringConfig = currentScoringConfig
const check = (change: Partial<Parameters<typeof isScoringUpdated>[0]> = {}) =>
  isScoringUpdated({ input, score, today, current, previous: olderScoringConfig, ...change })

describe('isScoringUpdated (row 6)', () => {
  it('the test data has a number, and the older config gives it another one', () => {
    expect(score).not.toBeNull()
    expect(Math.abs(score! - calculateScore(input, olderScoringConfig).score!)).toBeGreaterThanOrEqual(1)
  })

  it('true on the release day and the 6 days after it when the update moved the score', () => {
    expect(check({ today: current.releasedOn })).toBe(true)
    expect(check({ today: addDays(current.releasedOn, 6) })).toBe(true)
  })

  it('false from day 8 and before the release day', () => {
    expect(check({ today: addDays(current.releasedOn, 7) })).toBe(false)
    expect(check({ today: addDays(current.releasedOn, -1) })).toBe(false)
  })

  it('false with no earlier config version (v1 today)', () => {
    expect(check({ previous: null })).toBe(false)
  })

  it('false when the update did not change this user\'s score', () => {
    expect(calculateScore(input, sameScoreConfig).score).toBe(score)
    expect(check({ previous: sameScoreConfig })).toBe(false)
  })

  it('false with no number today, or none under the older config', () => {
    expect(check({ score: null })).toBe(false)
    expect(check({ previous: { ...olderScoringConfig, minPillarsForScore: 12 } })).toBe(false)
  })
})
