import { describe, expect, it } from 'vitest'
import { pillarOrder } from './calculateScore'
import { scoringConfigV1, type ScoringConfig } from './consts/scoringConfig'
import { pastLevelFor } from './pastLevel'

// The level of an area in an opened past week (docs/design/home-and-pillars.md, Progress tab).
const v1 = scoringConfigV1.version
const older: ScoringConfig = { ...scoringConfigV1, version: 'v0', levels: { good: 0.3, great: 0.6 } }
const history = [older, scoringConfigV1]

describe('pastLevelFor', () => {
  it.each([
    [0, 'gettingStarted'],
    [0.44, 'gettingStarted'],
    [0.45, 'good'],
    [0.79, 'good'],
    [0.8, 'great'],
    [1, 'great'],
  ])('a stored %s is %s', (fraction, level) => {
    expect(pastLevelFor('activity', fraction, v1, history)).toBe(level)
  })

  it('an area that is not in the stored row was not measured, also Smoke-free', () => {
    for (const id of pillarOrder) expect(pastLevelFor(id, undefined, v1, history)).toBe('notMeasured')
  })

  it("uses the limits of the week's own version, never today's", () => {
    expect([0.29, 0.3, 0.59, 0.6].map((fraction) => pastLevelFor('food', fraction, 'v0', history))).toEqual(['gettingStarted', 'good', 'good', 'great'])
    expect(pastLevelFor('food', 0.6, v1, history)).toBe('good')
  })

  it('a version this app does not know gives null, whatever is stored', () => {
    for (const fraction of [undefined, 0, 0.5, 1]) {
      expect(pastLevelFor('food', fraction, 'v9', history)).toBeNull()
      expect(pastLevelFor('smokeFree', fraction, 'v9', history)).toBeNull()
    }
  })

  it('knows every shipped version without a history', () => {
    expect(pastLevelFor('food', 0.5, v1)).toBe('good')
  })

  it.each([
    ['0', 0, 'quitPlan'],
    ['1/13', 1 / 13, 'noWord'],
    ['3/13', 3 / 13, 'noWord'],
    ['4/13', 4 / 13, 'noWord'],
    ['6/13', 6 / 13, 'noWord'],
    ['9/13', 9 / 13, 'noWord'],
    ['11/13', 11 / 13, 'great'],
    ['13/13', 1, 'great'],
  ])('Smoke-free stored as %s', (_points, fraction, level) => {
    expect(pastLevelFor('smokeFree', fraction, v1, history)).toBe(level)
  })

  it("Smoke-free is great from the limit of the week's own version", () => {
    expect([0.59, 0.6].map((fraction) => pastLevelFor('smokeFree', fraction, 'v0', history))).toEqual(['noWord', 'great'])
  })
})
