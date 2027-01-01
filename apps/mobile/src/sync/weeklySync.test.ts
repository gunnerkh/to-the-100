import { createFocusRepository } from '@tothe100/platform-storage'
import { localSyncTable, toFoodDaySyncRecord } from './syncAdapters'
import { openTestDatabase } from './testDatabase'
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

  it('periodic answers: only a weight keeps that its date was wrong, and only a yes (RF-286)', () => {
    const answer = { ...meta, answerType: 'weight', answeredOn: '2026-11-29', value: 72.4, itemAnswers: null, dateWasWrong: true }
    expect(toPeriodicAnswerSyncRecord(answer as never)).toMatchObject({ dateWasWrong: true })
    for (const fields of [{ dateWasWrong: null }, { answerType: 'waist' }, { deleted: true }]) {
      expect(toPeriodicAnswerSyncRecord({ ...answer, ...fields } as never)).not.toHaveProperty('dateWasWrong')
    }
  })

  it('focus: countsFrom is kept as a date, and anything else is stored as null (architecture 5.3.6)', () => {
    const focus = { ...meta, weekStart: '2026-12-01', pillar: 'activity', action: 'activity.walkAfterLunch', progressDays: 0, dismissedPillars: [] }
    expect(toFocusSyncRecord({ ...focus, countsFrom: '2026-12-03' } as never)?.countsFrom).toBe('2026-12-03')
    expect(toFocusSyncRecord({ ...focus, countsFrom: 'Wednesday' } as never)?.countsFrom).toBeNull()
    expect(toFocusSyncRecord(focus as never)?.countsFrom).toBeNull()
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
    ).toEqual({ ...meta, weekStart: '2026-12-01', pillar: 'activity', action: 'walkAfterLunch20', progressDays: 0, dismissedPillars: ['sleep'], countsFrom: null })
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

  it('food days: whether several phones logged is passed on; from an older server it stays missing', () => {
    const wire = { ...meta, day: '2026-11-30', source: 'photo', goodGroups: [], limitGroups: [] }
    for (const severalPhones of [true, false]) {
      const record = { ...wire, severalPhones }
      expect(toFoodDaySyncRecord(record)).toEqual(record)
    }
    for (const record of [wire, { ...wire, severalPhones: null }]) expect(toFoodDaySyncRecord(record)).not.toHaveProperty('severalPhones')
  })
})

// Architecture 5.3.5: the server sends tombstones with null in these columns. Null is allowed only on a tombstone, and a
// tombstone is stored empty whatever it carries.
describe('tombstones keep no content', () => {
  const tombstone = { ...meta, deleted: true }

  it('food days: a tombstone with a null source is stored, with no groups; a live one is not', () => {
    expect(toFoodDaySyncRecord({ ...tombstone, day: '2026-11-30', source: null, goodGroups: [], limitGroups: [] } as never)).toEqual({
      ...tombstone,
      day: '2026-11-30',
      source: null,
      goodGroups: [],
      limitGroups: [],
    })
    expect(toFoodDaySyncRecord({ ...tombstone, day: '2026-11-30', source: 'photo', goodGroups: ['fruit'] } as never)).toMatchObject({
      source: null,
      goodGroups: [],
    })
    expect(toFoodDaySyncRecord({ ...meta, day: '2026-11-30', source: null } as never)).toBeNull()
    expect(toFoodDaySyncRecord({ ...tombstone, day: null, source: null } as never)).toBeNull()
  })

  it('periodic answers: a tombstone with null type, date and value is stored; a live one is not', () => {
    const empty = { answerType: null, answeredOn: null, value: null, itemAnswers: null }
    expect(toPeriodicAnswerSyncRecord({ ...tombstone, ...empty } as never)).toEqual({ ...tombstone, ...empty })
    expect(toPeriodicAnswerSyncRecord({ ...tombstone, answerType: 'weight', answeredOn: '2026-11-29', value: 19.9 } as never)).toEqual({
      ...tombstone,
      ...empty,
    })
    expect(toPeriodicAnswerSyncRecord({ ...meta, ...empty } as never)).toBeNull()
    expect(toPeriodicAnswerSyncRecord({ ...meta, answerType: 'who5', answeredOn: '2026-11-29', value: null } as never)).toBeNull()
  })

  it('focus: a tombstone keeps its week only; a live focus still needs pillar and action', () => {
    expect(toFocusSyncRecord({ ...tombstone, weekStart: '2026-12-01', pillar: null, action: null, progressDays: 0, dismissedPillars: [] } as never)).toEqual({
      ...tombstone,
      weekStart: '2026-12-01',
      pillar: null,
      action: null,
      progressDays: 0,
      dismissedPillars: [],
      countsFrom: null,
    })
    expect(toFocusSyncRecord({ ...tombstone, weekStart: null, pillar: null, action: null } as never)).toBeNull()
    expect(toFocusSyncRecord({ ...meta, weekStart: '2026-12-01', pillar: null, action: null } as never)).toBeNull()
    expect(toFocusSyncRecord({ ...meta, weekStart: '2026-12-01', pillar: 'sleep', action: null } as never)).toBeNull()
  })
})

describe('focus without progressDays (RF-23 section 6)', () => {
  it('a pulled focus row with no progressDays is stored with 0', async () => {
    const db = await openTestDatabase()
    const focus = createFocusRepository(db)
    const record = { ...meta, id: 'f-1', weekStart: '2026-12-08', pillar: 'sleep', action: 'sleep.sameBedtime', dismissedPillars: [] }
    await localSyncTable(focus, toFocusSyncRecord).putWireRecords([record as never])
    expect(await focus.listFocus('2026-12-08', '2026-12-08')).toMatchObject([{ id: 'f-1', progressDays: 0 }])
  })
})
