import { describe, expect, it } from 'vitest'
import { activityFromDailySteps, sleepFromNightlyHours, tobaccoStatusFor, yearsSinceQuitFor } from './inputs'
import { stepGoalFor } from './pillars'

describe('activityFromDailySteps', () => {
  it('averages the 7 full days before today', () => {
    const days = [1, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 99_999]

    expect(activityFromDailySteps(days, { lastDayIsToday: true })).toEqual({ stepDays: 7, avgDailySteps: 4000 })
  })

  it('counts only days with data', () => {
    expect(activityFromDailySteps([null, 6000, null, 8000], { lastDayIsToday: false })).toEqual({ stepDays: 2, avgDailySteps: 7000 })
  })

  it('leaves activity unmeasured without any step data', () => {
    expect(activityFromDailySteps([null, null, 5000], { lastDayIsToday: true })).toBeUndefined()
    expect(activityFromDailySteps([], { lastDayIsToday: false })).toBeUndefined()
  })
})

describe('sleepFromNightlyHours', () => {
  it('uses the last 7 nights, including last night', () => {
    expect(sleepFromNightlyHours([2, 7, 7, 7, 7, 7, 7, 8])).toEqual({ nights: 7, avgHours: 50 / 7 })
  })

  it('leaves sleep unmeasured without any night recorded', () => {
    expect(sleepFromNightlyHours([null, null])).toBeUndefined()
  })
})

describe('yearsSinceQuitFor', () => {
  it.each([
    ['under1', 0],
    ['1to5', 1],
    ['5to15', 5],
    ['over15', 15],
  ] as const)('%s starts the band at %i years', (answer, years) => {
    expect(yearsSinceQuitFor(answer)).toBe(years)
  })
})

describe('tobaccoStatusFor', () => {
  it('scores vape-only use apart from smoking', () => {
    expect(tobaccoStatusFor('current', ['vape'])).toBe('vapeOnly')
    expect(tobaccoStatusFor('current', ['vape', 'hookah'])).toBe('current')
    expect(tobaccoStatusFor('current', [])).toBe('current')
  })

  it('maps never and former use', () => {
    expect(tobaccoStatusFor('never', ['vape'])).toBe('never')
    expect(tobaccoStatusFor('former', [])).toBe('formerSmoker')
  })
})

describe('stepGoalFor', () => {
  it('uses the older full-points value from 60, and the general adult value without an age', () => {
    expect(stepGoalFor(60)).toBe(8000)
    expect(stepGoalFor(59)).toBe(10000)
    expect(stepGoalFor(null)).toBe(10000)
  })
})
