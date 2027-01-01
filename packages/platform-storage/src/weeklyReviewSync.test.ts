import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { createFocusRepository, type FocusRepository } from './focusRepository'
import { createPeriodicAnswersRepository, type PeriodicAnswersRepository } from './periodicAnswersRepository'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository, type SyncOutboxRepository } from './syncOutboxRepository'
import type { FocusSyncRecord, PeriodicAnswerSyncRecord, SqlDatabase, WeeklyAnswersSyncRecord } from './types'
import { createWeeklyAnswersRepository, type WeeklyAnswersRepository } from './weeklyAnswersRepository'
import { createWeeklyReviewStateRepository } from './weeklyReviewStateRepository'

let db: SqlDatabase
let outbox: SyncOutboxRepository
let weekly: WeeklyAnswersRepository
let periodic: PeriodicAnswersRepository
let focus: FocusRepository
let ids = 0
const options = (updatedAt = '2026-11-30T12:00:00.000Z') => ({ updatedAt, newId: () => `w-${(ids += 1)}`, deviceId: 'phone-a' })
const week = '2026-11-23'
const focusWeek = '2026-11-30'

const meta = { updatedAt: '2026-11-30T13:00:00.000000+00:00', deleted: false, deviceId: 'phone-b' }

const remoteWeek = (overrides: Partial<WeeklyAnswersSyncRecord> = {}): WeeklyAnswersSyncRecord => ({
  id: 'server-w',
  ...meta,
  weekStart: week,
  socialDays: 4,
  callShare: 0.5,
  strengthDays: null,
  sittingHours: 7.5,
  tvHours: null,
  cigarettes: null,
  completedAt: '2026-11-29T18:00:00.000Z',
  ...overrides,
})

const remoteAnswer = (overrides: Partial<PeriodicAnswerSyncRecord> = {}): PeriodicAnswerSyncRecord => ({
  id: 'server-p',
  ...meta,
  answerType: 'weight',
  answeredOn: '2026-11-29',
  value: 72.4,
  itemAnswers: null,
  ...overrides,
})

const remoteFocus = (overrides: Partial<FocusSyncRecord> = {}): FocusSyncRecord => ({
  id: 'server-f',
  ...meta,
  weekStart: focusWeek,
  pillar: 'sleep',
  action: 'sleep.sameBedtime',
  progressDays: 2,
  dismissedPillars: ['activity'],
  ...overrides,
})

const tableRows = (table: string) => db.getAll<{ id: string; deleted: number }>(`SELECT id, deleted FROM ${table} ORDER BY id`)

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
  outbox = createSyncOutboxRepository(db)
  weekly = createWeeklyAnswersRepository(db)
  periodic = createPeriodicAnswersRepository(db)
  focus = createFocusRepository(db)
})

describe('weekly answers in the outbox', () => {
  it('queues the first answer as an insert with every wire field, nulls included', async () => {
    await weekly.saveAnswers(week, { socialDays: 0 }, options())
    const [entry] = await outbox.peek(10)
    expect(entry).toMatchObject({ table: 'weekly_answers', id: 'w-1', operation: 'insert' })
    expect(entry?.record).toEqual({
      id: 'w-1',
      updatedAt: '2026-11-30T12:00:00.000Z',
      deleted: false,
      deviceId: 'phone-a',
      weekStart: week,
      socialDays: 0,
      callShare: null,
      strengthDays: null,
      sittingHours: null,
      tvHours: null,
      cigarettes: null,
      completedAt: null,
    })
  })

  it('a later answer keeps one waiting insert with the latest row', async () => {
    await weekly.saveAnswers(week, { socialDays: 3 }, options())
    await weekly.saveAnswers(week, { callShare: 1 }, options('2026-11-30T12:01:00.000Z'))
    expect(await outbox.peek(10)).toMatchObject([
      { id: 'w-1', operation: 'insert', record: { socialDays: 3, callShare: 1, updatedAt: '2026-11-30T12:01:00.000Z' } },
    ])
  })

  it('a change after the push is an update', async () => {
    await weekly.saveAnswers(week, { socialDays: 3 }, options())
    const [pushed] = await outbox.peek(10)
    if (!pushed) throw new Error('nothing queued')
    await outbox.acknowledge([pushed])
    await weekly.markCompleted(week, '2026-11-29T18:00:00.000Z', options('2026-11-30T12:05:00.000Z'))
    expect(await outbox.peek(10)).toMatchObject([
      { id: 'w-1', operation: 'update', record: { socialDays: 3, completedAt: '2026-11-29T18:00:00.000Z' } },
    ])
  })

  it('deleting a week queues a tombstone and hides the week', async () => {
    await weekly.saveAnswers(week, { strengthDays: 2 }, options())
    const [pushed] = await outbox.peek(10)
    if (!pushed) throw new Error('nothing queued')
    await outbox.acknowledge([pushed])
    await weekly.deleteWeek(week, { updatedAt: '2026-11-30T13:00:00.000Z', deviceId: 'phone-a' })
    expect(await weekly.loadWeek(week)).toBeNull()
    expect(await outbox.peek(10)).toMatchObject([
      { id: 'w-1', operation: 'update', record: { deleted: true, weekStart: week, strengthDays: null, updatedAt: '2026-11-30T13:00:00.000Z' } },
    ])
  })

  it('deleting a week that has no row queues nothing', async () => {
    await weekly.deleteWeek(week, { updatedAt: '2026-11-30T13:00:00.000Z' })
    expect(await outbox.size()).toBe(0)
  })

  it('a failed write queues nothing (one transaction)', async () => {
    await expect(weekly.saveAnswers(week, { socialDays: 9 }, options())).rejects.toThrow()
    expect(await outbox.size()).toBe(0)
    expect(await weekly.loadWeek(week)).toBeNull()
  })

  it('still calls the optional hook after queueing', async () => {
    const seen: string[] = []
    const hooked = createWeeklyAnswersRepository(db, { onRecordChanged: async (_transaction, change) => void seen.push(change.operation) })
    await hooked.saveAnswers(week, { tvHours: 2 }, options())
    expect(seen).toEqual(['insert'])
    expect(await outbox.size()).toBe(1)
  })
})

describe('weekly answers from sync', () => {
  it('stores a pulled week as given and queues nothing', async () => {
    await weekly.putSyncRecords([remoteWeek()])
    expect(await weekly.loadWeek(week)).toMatchObject({ id: 'server-w', socialDays: 4, callShare: 0.5, sittingHours: 7.5, completedAt: '2026-11-29T18:00:00.000Z' })
    expect(await outbox.size()).toBe(0)
    expect((await weekly.getSyncRecords(['server-w'])).get('server-w')).toEqual(remoteWeek())
  })

  it('replaces a pushed local week for the same week_start (the server kept the other one)', async () => {
    await weekly.saveAnswers(week, { socialDays: 1 }, options())
    const [pushed] = await outbox.peek(10)
    if (!pushed) throw new Error('nothing queued')
    await outbox.acknowledge([pushed])
    await weekly.putSyncRecords([remoteWeek()])
    expect(await tableRows('weekly_answers')).toEqual([
      { id: 'server-w', deleted: 0 },
      { id: 'w-1', deleted: 1 },
    ])
  })

  it('skips a pulled week while the local one for that week has unpushed changes (the push is rekeyed)', async () => {
    await weekly.saveAnswers(week, { socialDays: 1 }, options())
    await weekly.putSyncRecords([remoteWeek()])
    expect(await weekly.loadWeek(week)).toMatchObject({ id: 'w-1', socialDays: 1 })
    expect(await tableRows('weekly_answers')).toEqual([{ id: 'w-1', deleted: 0 }])
  })

  it('applies tombstones before live rows, so a deleted and re-answered week fits', async () => {
    await weekly.putSyncRecords([remoteWeek()])
    await weekly.putSyncRecords([remoteWeek({ id: 'server-w2', socialDays: 6 }), remoteWeek({ deleted: true })])
    expect(await weekly.loadWeek(week)).toMatchObject({ id: 'server-w2', socialDays: 6 })
  })

  it('removes a rekeyed insert and marks deleted rows without queueing', async () => {
    await weekly.saveAnswers(week, { socialDays: 1 }, options())
    await weekly.saveAnswers('2026-11-16', { socialDays: 2 }, options())
    await weekly.removeRecords(['w-1'])
    await weekly.markDeleted(['w-2'])
    expect(await weekly.listIds()).toEqual(['w-2'])
    expect((await weekly.getSyncRecords(['w-2'])).get('w-2')?.deleted).toBe(true)
  })
})

describe('periodic answers for sync', () => {
  it('queues a typed weight as an insert, then a change on the same day as an update of that row', async () => {
    await periodic.saveAnswer({ answerType: 'weight', answeredOn: '2026-11-29', value: 72.5, itemAnswers: null }, options())
    const [first] = await outbox.peek(10)
    expect(first).toMatchObject({ table: 'periodic_answers', operation: 'insert' })
    if (!first) throw new Error('nothing queued')
    await outbox.acknowledge([first])
    await periodic.saveAnswer({ answerType: 'weight', answeredOn: '2026-11-29', value: 72, itemAnswers: null }, options('2026-11-30T12:02:00.000Z'))
    expect(await outbox.peek(10)).toEqual([
      expect.objectContaining({
        id: 'w-1',
        operation: 'update',
        record: { id: 'w-1', updatedAt: '2026-11-30T12:02:00.000Z', deleted: false, deviceId: 'phone-a', answerType: 'weight', answeredOn: '2026-11-29', value: 72, itemAnswers: null },
      }),
    ])
  })

  it('queues WHO-5 item answers as a list', async () => {
    await periodic.saveAnswer({ answerType: 'who5', answeredOn: '2026-11-29', value: 14, itemAnswers: [3, 3, 2, 3, 3] }, options())
    expect((await outbox.peek(10))[0]?.record).toMatchObject({ answerType: 'who5', value: 14, itemAnswers: [3, 3, 2, 3, 3] })
  })

  it('deletes one answer as a queued tombstone', async () => {
    await periodic.saveAnswer({ answerType: 'groups', answeredOn: '2026-11-29', value: 1, itemAnswers: null }, options())
    await periodic.deleteAnswer('w-1', { updatedAt: '2026-11-30T13:00:00.000Z' })
    expect(await periodic.listAnswers('2026-01-01')).toEqual([])
    // Never pushed, so it stays a waiting insert that now carries the tombstone.
    expect(await outbox.peek(10)).toMatchObject([{ id: 'w-1', operation: 'insert', record: { deleted: true } }])
    await periodic.deleteAnswer('w-1', { updatedAt: '2026-11-30T14:00:00.000Z' })
    expect((await outbox.peek(10))[0]?.record).toMatchObject({ updatedAt: '2026-11-30T13:00:00.000Z' })
  })

  it('stores pulled answers as their own rows (no natural key on the server)', async () => {
    await periodic.saveAnswer({ answerType: 'weight', answeredOn: '2026-11-29', value: 71, itemAnswers: null }, options())
    await periodic.putSyncRecords([remoteAnswer(), remoteAnswer({ id: 'server-p2', answerType: 'who5', value: 17, itemAnswers: [4, 3, 3, 4, 3] })])
    expect(await periodic.listIds()).toEqual(expect.arrayContaining(['w-1', 'server-p', 'server-p2']))
    expect((await periodic.getSyncRecords(['server-p2'])).get('server-p2')).toMatchObject({ itemAnswers: [4, 3, 3, 4, 3] })
  })
})

describe('focus for sync', () => {
  const pick = { weekStart: focusWeek, pillar: 'activity', action: 'activity.walkAfterDinner', progressDays: 0, dismissedPillars: [] }

  it('queues a new focus as an insert and a replacement for the same week as an update', async () => {
    await focus.saveFocus(pick, options())
    const [first] = await outbox.peek(10)
    if (!first) throw new Error('nothing queued')
    expect(first.record).toEqual({
      id: 'w-1',
      updatedAt: '2026-11-30T12:00:00.000Z',
      deleted: false,
      deviceId: 'phone-a',
      weekStart: focusWeek,
      pillar: 'activity',
      action: 'activity.walkAfterDinner',
      dismissedPillars: [],
      countsFrom: null,
    })
    await outbox.acknowledge([first])
    await focus.saveFocus({ ...pick, action: 'activity.stairs' }, options('2026-12-08T12:00:00.000Z'))
    expect(await outbox.peek(10)).toMatchObject([{ id: 'w-1', operation: 'update', record: { action: 'activity.stairs' } }])
  })

  it("deletes the week's focus as a queued tombstone", async () => {
    await focus.saveFocus(pick, options())
    await focus.deleteFocus(focusWeek, { updatedAt: '2026-11-30T13:00:00.000Z', deviceId: 'phone-a' })
    expect(await focus.listFocus('2026-11-01', '2026-12-31')).toEqual([])
    expect((await outbox.peek(10))[0]?.record).toMatchObject({ deleted: true })
  })

  it('stores a pulled focus of up to 10 days and replaces a pushed local one for that week', async () => {
    await focus.saveFocus(pick, options())
    const [pushed] = await outbox.peek(10)
    if (!pushed) throw new Error('nothing queued')
    await outbox.acknowledge([pushed])
    await focus.putSyncRecords([remoteFocus({ progressDays: 10 })])
    expect(await focus.listFocus('2026-11-01', '2026-12-31')).toMatchObject([
      { id: 'server-f', pillar: 'sleep', progressDays: 10, dismissedPillars: ['activity'] },
    ])
    expect(await outbox.size()).toBe(0)
  })
})

describe('weekly review state', () => {
  it('stays on the phone: nothing is queued for it', async () => {
    await createWeeklyReviewStateRepository(db).set('review', '{"step":2}', '2026-11-30T12:00:00.000Z')
    expect(await outbox.size()).toBe(0)
  })
})
