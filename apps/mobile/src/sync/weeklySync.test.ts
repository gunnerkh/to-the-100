import { toFoodDaySyncRecord } from './syncAdapters'
import { toFocusSyncRecord, toPeriodicAnswerSyncRecord, toWeeklyAnswersSyncRecord } from './weeklySync'

const meta = { id: 'a', updatedAt: '2026-11-30T10:00:01.000000+00:00', deleted: false, deviceId: 'phone' }

describe('weekly review wire records', () => {
  it('weekly answers: null stays null (never 0 or "no"), 0 stays 0', () => {
    expect(toWeeklyAnswersSyncRecord({ ...meta, weekStart: '2026-11-24', socialDays: 0, callShare: null, tvHours: 2.5, extra: 'x' } as never)).toEqual({
      ...meta,
      weekStart: '2026-11-24',
      socialDays: 0,
      callShare: null,
      strengthDays: null,
      sittingHours: null,
      tvHours: 2.5,
      cigarettes: null,
      completedAt: null,
    })
    expect(toWeeklyAnswersSyncRecord({ ...meta, weekStart: 'last week' } as never)).toBeNull()
  })

  it('periodic answers: known types only, item answers as numbers', () => {
    expect(toPeriodicAnswerSyncRecord({ ...meta, answerType: 'who5', answeredOn: '2026-11-29', value: 17, itemAnswers: [3, 4, 3, 4, 3] } as never)).toEqual({
      ...meta,
      answerType: 'who5',
      answeredOn: '2026-11-29',
      value: 17,
      itemAnswers: [3, 4, 3, 4, 3],
    })
    expect(toPeriodicAnswerSyncRecord({ ...meta, answerType: 'waist', answeredOn: '2026-11-29', value: 88.5, itemAnswers: null } as never)).toMatchObject({
      itemAnswers: null,
    })
    expect(toPeriodicAnswerSyncRecord({ ...meta, answerType: 'mood_label', answeredOn: '2026-11-29', value: 1 } as never)).toBeNull()
    expect(toPeriodicAnswerSyncRecord({ ...meta, answerType: 'who5', answeredOn: '2026-11-29' } as never)).toBeNull()
  })

  it('periodic answers: typed weight in kg (H4), only inside the 20-400 range the local table accepts', () => {
    const weight = { ...meta, answerType: 'weight', answeredOn: '2026-11-29', itemAnswers: null }
    expect(toPeriodicAnswerSyncRecord({ ...weight, value: 72.4 } as never)).toMatchObject({ answerType: 'weight', value: 72.4 })
    expect(toPeriodicAnswerSyncRecord({ ...weight, value: 19.9 } as never)).toBeNull()
    expect(toPeriodicAnswerSyncRecord({ ...weight, value: 400.1 } as never)).toBeNull()
  })

  it('focus: progress days stay within the longest focus week (H8, 10 days)', () => {
    const focus = { ...meta, weekStart: '2026-12-01', pillar: 'activity', action: 'walkAfterLunch20', dismissedPillars: [] }
    expect(toFocusSyncRecord({ ...focus, progressDays: 10 } as never)?.progressDays).toBe(10)
    expect(toFocusSyncRecord({ ...focus, progressDays: 12 } as never)?.progressDays).toBe(10)
    expect(toFocusSyncRecord({ ...focus, progressDays: -1 } as never)?.progressDays).toBe(0)
  })

  it('focus: a known pillar and a library id; unknown dismissed pillars are dropped', () => {
    expect(
      toFocusSyncRecord({ ...meta, weekStart: '2026-12-01', pillar: 'activity', action: 'walkAfterLunch20', progressDays: 0, dismissedPillars: ['sleep', 'astrology'] } as never),
    ).toEqual({ ...meta, weekStart: '2026-12-01', pillar: 'activity', action: 'walkAfterLunch20', progressDays: 0, dismissedPillars: ['sleep'] })
    expect(toFocusSyncRecord({ ...meta, weekStart: '2026-12-01', pillar: 'luck', action: 'x' } as never)).toBeNull()
  })

  it('food days: day and a known source required; groups default to none', () => {
    expect(toFoodDaySyncRecord({ ...meta, day: '2026-11-30', source: 'photo', goodGroups: ['fruit'] } as never)).toEqual({
      ...meta,
      day: '2026-11-30',
      source: 'photo',
      goodGroups: ['fruit'],
      limitGroups: [],
    })
    expect(toFoodDaySyncRecord({ ...meta, day: '2026-11-30', source: 'guess' } as never)).toBeNull()
  })
})
