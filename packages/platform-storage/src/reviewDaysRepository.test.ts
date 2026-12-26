import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { eraseHealthData } from './healthErase'
import { createOnboardingRepository } from './onboardingRepository'
import { countHeldReviewDay, countWaitingReviewDays, createReviewDaysRepository, type StoredReviewDay } from './reviewDaysRepository'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { SqlDatabase } from './types'

// RF-210 part A on the phone: the weekly review day (docs/architecture/rf210-answers-sync.md section 3). 26 Dec 2026 is a
// Saturday; setup finished on 1 December.

let db: SqlDatabase
let ids = 0

const at = '2026-12-26T09:00:00.000Z'
const options = () => ({ updatedAt: at, newId: () => `new-${(ids += 1)}`, deviceId: 'phone-a' })
const repository = () => createReviewDaysRepository(db)

const finishSetup = (reviewDay: string, completedAt: string | null = '2026-12-01T09:00:00.000Z') =>
  createOnboardingRepository(db).saveState({ currentStep: 'done', answers: JSON.stringify({ rhythm: { reviewDay } }), completedAt, updatedAt: at })

const fromAccount = (...entries: StoredReviewDay[]) =>
  repository().putSyncRecords(entries.map((entry) => ({ id: `server-${entry.fromDay}`, updatedAt: at, deleted: false, deviceId: 'phone-b', ...entry })))

const queued = async () => (await createSyncOutboxRepository(db).peek(50)).map(({ operation, record }) => ({ operation, ...record }))

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('change', () => {
  it('the first change also writes the day from setup, so the weeks before it stay', async () => {
    await finishSetup('sat')
    await repository().change({ fromDay: '2026-12-30', day: 'mon' }, options())
    expect(await repository().load()).toEqual([
      { fromDay: '2026-12-01', day: 'sat' },
      { fromDay: '2026-12-30', day: 'mon' },
    ])
    expect(await queued()).toEqual([
      expect.objectContaining({ operation: 'insert', fromDay: '2026-12-01', day: 'sat', deviceId: 'phone-a' }),
      expect.objectContaining({ operation: 'insert', fromDay: '2026-12-30', day: 'mon' }),
    ])
  })

  it('on the day of setup, the setup day still starts before the change', async () => {
    await finishSetup('sun', at)
    await repository().change({ fromDay: '2026-12-24', day: 'mon' }, options())
    expect(await repository().load()).toEqual([
      { fromDay: '2026-12-23', day: 'sun' },
      { fromDay: '2026-12-24', day: 'mon' },
    ])
  })

  it('deletes the rows that start later, also one a wrong clock dated 2036, and tells the account', async () => {
    await fromAccount({ fromDay: '2026-12-01', day: 'sun' }, { fromDay: '2027-01-02', day: 'sat' }, { fromDay: '2036-01-01', day: 'sat' })
    await repository().change({ fromDay: '2026-12-31', day: 'mon' }, options())
    expect(await repository().load()).toEqual([
      { fromDay: '2026-12-01', day: 'sun' },
      { fromDay: '2026-12-31', day: 'mon' },
    ])
    expect(await queued()).toEqual([
      expect.objectContaining({ id: 'server-2027-01-02', operation: 'update', deleted: true, day: null }),
      expect.objectContaining({ id: 'server-2036-01-01', operation: 'update', deleted: true, day: null }),
      expect.objectContaining({ operation: 'insert', fromDay: '2026-12-31' }),
    ])
  })

  it('keeps the earlier day of the account when its first row has to go, but not the day of a wrong clock', async () => {
    await finishSetup('sun', at)
    await fromAccount({ fromDay: '2026-12-26', day: 'sat' })
    await repository().change({ fromDay: '2026-12-24', day: 'mon' }, options())
    expect((await repository().load())[0]).toEqual({ fromDay: '2026-12-23', day: 'sat' })

    db = await openMemoryDatabase()
    await runMigrations(db, migrations)
    await finishSetup('sun')
    await fromAccount({ fromDay: '2036-01-01', day: 'sat' })
    await repository().change({ fromDay: '2026-12-31', day: 'mon' }, options())
    expect((await repository().load())[0]).toEqual({ fromDay: '2026-12-01', day: 'sun' })
  })

  it('replaces the day of a row that starts on the same day, and queues nothing when it is the same', async () => {
    await fromAccount({ fromDay: '2026-12-01', day: 'sun' }, { fromDay: '2026-12-31', day: 'sat' })
    await repository().change({ fromDay: '2026-12-31', day: 'sat' }, options())
    expect(await queued()).toEqual([])
    await repository().change({ fromDay: '2026-12-31', day: 'mon' }, options())
    expect(await queued()).toEqual([expect.objectContaining({ id: 'server-2026-12-31', operation: 'update', day: 'mon', deviceId: 'phone-a' })])
  })

  it('saves nothing when it stops halfway', async () => {
    await finishSetup('sat')
    await fromAccount({ fromDay: '2027-01-02', day: 'sat' })
    await expect(repository().change({ fromDay: '2026-12-31', day: 'fri' as 'mon' }, options())).rejects.toThrow()
    expect(await repository().load()).toEqual([{ fromDay: '2027-01-02', day: 'sat' }])
    expect(await queued()).toEqual([])
  })
})

describe('the one-time copy of the setup day', () => {
  it('writes it once, dated the day setup finished', async () => {
    await finishSetup('sat')
    expect(await repository().isCopyWaiting()).toBe(true)
    expect(await repository().settleReviewDay(options())).toBe('copied')
    expect(await repository().load()).toEqual([{ fromDay: '2026-12-01', day: 'sat' }])
    expect(await repository().isCopyWaiting()).toBe(false)
    expect(await repository().settleReviewDay(options())).toBe('none')
    expect(await queued()).toHaveLength(1)
  })

  it("keeps the account's day, also one only a newer app knows", async () => {
    await finishSetup('sun')
    await fromAccount({ fromDay: '2026-11-01', day: 'mon' })
    expect(await repository().settleReviewDay(options())).toBe('none')
    expect(await repository().load()).toEqual([{ fromDay: '2026-11-01', day: 'mon' }])

    db = await openMemoryDatabase()
    await runMigrations(db, migrations)
    await finishSetup('sat')
    await repository().markUnknownDay()
    expect(await repository().settleReviewDay(options())).toBe('none')
    expect(await repository().load()).toEqual([])
    expect(await countHeldReviewDay(db)).toBe(0)
  })

  it('waits until setup is finished, and never dates it after today', async () => {
    await finishSetup('sat', null)
    expect(await repository().isCopyWaiting()).toBe(false)
    expect(await repository().settleReviewDay(options())).toBe('none')
    await finishSetup('sat', '2036-01-01T09:00:00.000Z')
    expect(await repository().settleReviewDay(options())).toBe('copied')
    expect(await repository().load()).toEqual([{ fromDay: '2026-12-26', day: 'sat' }])
  })
})

describe('what a sign-out would lose', () => {
  it('counts a setup day other than Sunday until it has a row, and changes until they are sent', async () => {
    await finishSetup('sun')
    expect(await countHeldReviewDay(db)).toBe(0)
    await finishSetup('mon')
    expect(await countHeldReviewDay(db)).toBe(1)
    await repository().change({ fromDay: '2026-12-31', day: 'sat' }, options())
    expect(await countHeldReviewDay(db)).toBe(0)
    expect(await countWaitingReviewDays(db)).toBe(2)
  })
})

describe('removeRefused', () => {
  it('removes a refused row with its change, and leaves one that was changed again', async () => {
    await fromAccount({ fromDay: '2026-12-01', day: 'sun' })
    await repository().change({ fromDay: '2026-12-31', day: 'mon' }, options())
    expect(await repository().removeRefused(['new-1'])).toBe(false)
    expect(await repository().load()).toHaveLength(2)
    await createSyncOutboxRepository(db).park([{ table: 'review_days', id: 'new-1' }])
    expect(await repository().removeRefused(['new-1'])).toBe(true)
    expect(await repository().load()).toEqual([{ fromDay: '2026-12-01', day: 'sun' }])
    expect(await createSyncOutboxRepository(db).unsyncedCount()).toBe(0)
  })
})

it('"Delete my health information" keeps the days and the mark', async () => {
  await finishSetup('sat')
  await repository().settleReviewDay(options())
  await eraseHealthData(db, { at, serverErasePending: false })
  expect(await repository().load()).toEqual([{ fromDay: '2026-12-01', day: 'sat' }])
  expect(await repository().isCopyWaiting()).toBe(false)
})
