import { checkInDayFor } from '@tothe100/core-scoring'
import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { syncedUserIdKey } from './accountBinding'
import { createCheckInRepository } from './checkInRepository'
import { migrations } from './consts/migrations'
import { firstFullPullKey } from './firstFullPull'
import { createPeriodicAnswersRepository, toPeriodicAnswerSyncRecord } from './periodicAnswersRepository'
import { runMigrations } from './runMigrations'
import { clearScoreChanges, isChangeOnDay, isDeletionOnDay, readScoreChanges } from './scoreChanges'
import { createSyncStateRepository } from './syncStateRepository'
import type { PeriodicAnswerSyncRecord, SqlDatabase, WeeklyAnswersSyncRecord } from './types'
import { createWeeklyAnswersRepository } from './weeklyAnswersRepository'

// Answers that count on past days, on the list of changes past scores follow (RF-243; scoring spec 8.1).

const now = '2026-12-16T12:00:00.000Z'
const today = checkInDayFor(new Date(now))
const daysAgo = (count: number) => new Date(Date.parse(`${today}T00:00:00Z`) - count * 86_400_000).toISOString().slice(0, 10)
// Its review day, 13 December, is 3 days ago.
const weekStart = '2026-12-07'
const reviewDay = '2026-12-13'

let db: SqlDatabase
let ids = 0
const options = () => ({ updatedAt: now, newId: () => `id-${(ids += 1)}`, deviceId: 'device-1' })
const checkIns = () => createCheckInRepository(db)
const weekly = () => createWeeklyAnswersRepository(db)
const periodic = () => createPeriodicAnswersRepository(db)
const changes = async () => (await readScoreChanges(db)).map(({ kind, day }) => `${kind} ${day}`)
const followed = async () => clearScoreChanges(db, await readScoreChanges(db))

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
  await createSyncStateRepository(db).set(syncedUserIdKey, 'account-1')
})

describe('an answer given here', () => {
  it('in the check-in of a past day: that day, once', async () => {
    await checkIns().saveAnswers(daysAgo(3), { goodGroups: ['fruit'] }, options())
    await checkIns().saveAnswers(daysAgo(3), { limitAnswer: false }, options())
    expect(await changes()).toEqual([`checkInAnswered ${daysAgo(3)}`])
  })

  it('taken away again: that day too', async () => {
    await checkIns().saveAnswers(daysAgo(3), { mood: 4 }, options())
    await followed()
    await checkIns().saveAnswers(daysAgo(3), { mood: null }, options())
    expect(await changes()).toEqual([`checkInAnswered ${daysAgo(3)}`])
  })

  it('for today, or for a day that is never scored again: nothing', async () => {
    await checkIns().saveAnswers(today, { mood: 4 }, options())
    await checkIns().saveAnswers(daysAgo(8), { mood: 4 }, options())
    await periodic().saveAnswer({ answerType: 'purpose', answeredOn: today, value: 4, itemAnswers: [4, 4] }, options())
    await weekly().saveAnswers('2026-12-14', { socialDays: 2 }, options())
    expect(await changes()).toEqual([])
  })

  it('in a late review: from the review day, for a weekly answer and for one with its own date', async () => {
    await weekly().saveAnswers(weekStart, { socialDays: 2 }, options())
    await periodic().saveAnswer({ answerType: 'purpose', answeredOn: daysAgo(2), value: 4, itemAnswers: [4, 4] }, options())
    expect(await changes()).toEqual([`weeklyAnswered ${reviewDay}`, `weeklyAnswered ${daysAgo(2)}`])
  })

  it('a changed answer of the same day: again', async () => {
    const purpose = { answerType: 'purpose', answeredOn: daysAgo(2), value: 4, itemAnswers: [4, 4] } as const
    await periodic().saveAnswer({ ...purpose, itemAnswers: [4, 4] }, options())
    await followed()
    await periodic().saveAnswer({ ...purpose, value: 2, itemAnswers: [2, 2] }, options())
    expect(await changes()).toEqual([`weeklyAnswered ${daysAgo(2)}`])
  })

  it.each([
    ['a check-in', () => checkIns().saveAnswers(daysAgo(3), { mood: 4 }, { ...options(), updatedAt: null as never })],
    ['a weekly answer', () => weekly().saveAnswers(weekStart, { socialDays: 99 }, options())],
  ])('%s that fails lists nothing', async (_name, save) => {
    await expect(save()).rejects.toThrow()
    expect(await changes()).toEqual([])
  })
})

describe('an answer from another phone', () => {
  const week = (over: Partial<WeeklyAnswersSyncRecord> = {}): WeeklyAnswersSyncRecord => ({
    id: 'w-b', updatedAt: now, deleted: false, deviceId: 'device-2', weekStart, socialDays: 2, callShare: null, strengthDays: null, sittingHours: null, tvHours: null, cigarettes: null, completedAt: now, ...over,
  })
  const purpose = (over: Partial<PeriodicAnswerSyncRecord> = {}): PeriodicAnswerSyncRecord => ({
    ...toPeriodicAnswerSyncRecord({ id: 'p-b', answer_type: 'purpose', answered_on: daysAgo(2), value: 4, item_answers: '[4,4]', date_was_wrong: 0, updated_at: now, deleted: 0, device_id: 'device-2' }),
    ...over,
  })
  const finishFirstPull = () => createSyncStateRepository(db).set(firstFullPullKey, 'account-1')

  it('after the first full download: from the first day it counts on', async () => {
    await finishFirstPull()
    await weekly().putSyncRecords([week()])
    await periodic().putSyncRecords([purpose()])
    expect(await changes()).toEqual([`weeklyAnswered ${reviewDay}`, `weeklyAnswered ${daysAgo(2)}`])
  })

  it('from the first full download: nothing, and an answer given here meanwhile stays listed', async () => {
    await periodic().saveAnswer({ answerType: 'purpose', answeredOn: daysAgo(1), value: 4, itemAnswers: [4, 4] }, options())
    await weekly().putSyncRecords([week()])
    await periodic().putSyncRecords([purpose()])
    expect(await changes()).toEqual([`weeklyAnswered ${daysAgo(1)}`])
  })

  it("the server's copy of what this phone has: nothing, only its time is new", async () => {
    await finishFirstPull()
    await weekly().putSyncRecords([week()])
    await periodic().putSyncRecords([purpose()])
    await followed()
    await weekly().putSyncRecords([week({ updatedAt: '2026-12-16T13:00:00.000Z' })])
    await periodic().putSyncRecords([purpose({ updatedAt: '2026-12-16T13:00:00.000Z' })])
    expect(await changes()).toEqual([])
  })

  it('changed, moved to another day, or gone: from the earliest day it counted on', async () => {
    await finishFirstPull()
    await weekly().putSyncRecords([week()])
    await periodic().putSyncRecords([purpose()])
    await followed()
    await weekly().putSyncRecords([week({ socialDays: 5 })])
    await periodic().putSyncRecords([purpose({ answeredOn: daysAgo(1) })])
    expect(await changes()).toEqual([`weeklyAnswered ${reviewDay}`, `weeklyAnswered ${daysAgo(2)}`])
    await followed()
    await weekly().markDeleted(['w-b'])
    expect(await changes()).toEqual([`weeklyAnswered ${reviewDay}`])
  })
})

it('an answered day is only that day, a weekly answer every day from its own; neither is a deletion', () => {
  const change = (kind: 'checkInAnswered' | 'weeklyAnswered') => ({ kind, day: daysAgo(3), token: 't' })
  const coveredBy = (kind: 'checkInAnswered' | 'weeklyAnswered') => [4, 3, 2].filter((count) => isChangeOnDay(change(kind), daysAgo(count)))
  expect(coveredBy('checkInAnswered')).toEqual([3])
  expect(coveredBy('weeklyAnswered')).toEqual([3, 2])
  expect(isDeletionOnDay([change('checkInAnswered'), change('weeklyAnswered')], daysAgo(3))).toBe(false)
})
