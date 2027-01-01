import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { eraseHealthData, readHealthEraseCount } from './healthErase'
import { runMigrations } from './runMigrations'
import { addScoreChange, clearScoreChanges, readScoreChanges } from './scoreChanges'
import { isScoreNumberGone, noteScoreNumber } from './scoreNumberGoneMark'
import { createScoreSnapshotRepository, type ScoreSnapshotInput, type ShownScoreOptions } from './scoreSnapshotRepository'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { SqlDatabase } from './types'

let db: SqlDatabase
let ids = 0
const today = '2026-12-15'
const at = '2026-12-15T20:00:00.000Z'
const later = '2026-12-15T21:00:00.000Z'

const options = (overrides: Partial<ShownScoreOptions> = {}): ShownScoreOptions => ({
  updatedAt: at,
  newId: () => `s-${(ids += 1)}`,
  deviceId: 'phone-a',
  changes: [],
  canRemove: true,
  isStillLoading: false,
  ...overrides,
})

const withNumber: ScoreSnapshotInput = { score: 64, measuredCount: 7, configVersion: 'v1', pillarFractions: { sleep: 0.75, mood: 0.8 } }
const withoutNumber: ScoreSnapshotInput = { score: null, measuredCount: 5, configVersion: 'v1', pillarFractions: { sleep: 0.75 } }

const repository = () => createScoreSnapshotRepository(db)
const outbox = () => createSyncOutboxRepository(db)
const rows = () => db.getAll('SELECT id, day, score, measured_count, config_version, pillar_fractions, updated_at, deleted, device_id FROM score_snapshots ORDER BY id')
const liveRow = () => db.getFirst<{ score: number; device_id: string | null }>('SELECT score, device_id FROM score_snapshots WHERE deleted = 0')

/** As a sync pass stores another phone's row. */
const pullRow = (deviceId: string | null, day = today) =>
  repository().putSyncRecords([
    { id: 'server-s', updatedAt: at, deleted: false, deviceId, day, score: 70, measuredCount: 8, configVersion: 'v1', pillarFractions: { mood: 0.9 } },
  ])
const deletionFrom = async (day: string) => {
  await addScoreChange(db, { kind: 'weightDeleted', day })
  return readScoreChanges(db)
}
const sendAll = async () => outbox().acknowledge(await outbox().peek(100))

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('today with a number', () => {
  it('saves the row and removes the mark, also when the row is unchanged', async () => {
    await noteScoreNumber(db, false)
    expect(await repository().saveShownScore(today, withNumber, options())).toBe('stored')
    expect(await isScoreNumberGone(db)).toBe(false)
    await noteScoreNumber(db, false)
    expect(await repository().saveShownScore(today, withNumber, options())).toBe('unchanged')
    expect(await isScoreNumberGone(db)).toBe(false)
    expect(await repository().saveShownScore(today, { ...withNumber, score: 65 }, options())).toBe('updated')
    expect(await outbox().peek(100)).toHaveLength(1)
  })

  it('refuses a pillar it does not know and stores nothing', async () => {
    await noteScoreNumber(db, false)
    const bad = { ...withNumber, pillarFractions: { sleep: 2 } }
    await expect(repository().saveShownScore(today, bad, options())).rejects.toThrow(RangeError)
    expect(await rows()).toEqual([])
    expect(await isScoreNumberGone(db)).toBe(true)
  })
})

describe('today without a number', () => {
  // Design test 4.
  it('makes the row a tombstone that keeps its day only, queues it, and sets the mark', async () => {
    await repository().saveShownScore(today, withNumber, options())
    await sendAll()
    expect(await repository().saveShownScore(today, withoutNumber, options({ updatedAt: later }))).toBe('removed')
    expect(await rows()).toEqual([
      { id: 's-1', day: today, score: null, measured_count: null, config_version: null, pillar_fractions: '{}', updated_at: later, deleted: 1, device_id: 'phone-a' },
    ])
    // The server's content list for a deleted row (private.tombstone_content_columns, pgTAP 31).
    expect(await outbox().peek(100)).toMatchObject([
      {
        table: 'score_snapshots',
        operation: 'update',
        record: { id: 's-1', updatedAt: later, deleted: true, deviceId: 'phone-a', day: today, score: null, measuredCount: null, configVersion: null, pillarFractions: {} },
      },
    ])
    expect(await isScoreNumberGone(db)).toBe(true)
    expect(await repository().latestScoreSnapshot(today)).toBeNull()
  })

  it('sends a row that never left the phone as an insert that is deleted, and a number later that day as a new row after it', async () => {
    await repository().saveShownScore(today, withNumber, options())
    await repository().saveShownScore(today, withoutNumber, options())
    expect(await repository().saveShownScore(today, withNumber, options())).toBe('stored')
    expect((await outbox().peek(100)).map(({ id, operation, record }) => [id, operation, record.deleted])).toEqual([
      ['s-1', 'insert', true],
      ['s-2', 'insert', false],
    ])
    expect(await isScoreNumberGone(db)).toBe(false)
  })

  it('sets the mark when there is no row, and leaves other days', async () => {
    await repository().saveShownScore('2026-12-14', withNumber, options())
    expect(await repository().saveShownScore(today, withoutNumber, options())).toBe('noRow')
    expect(await isScoreNumberGone(db)).toBe(true)
    expect(await liveRow()).toMatchObject({ score: 64 })
  })

  // Design test 6.
  it.each([['phone-b'], [null]])('leaves a row that another phone wrote last, and sets the mark (device %s)', async (deviceId) => {
    await pullRow(deviceId)
    expect(await repository().saveShownScore(today, withoutNumber, options())).toBe('kept')
    expect(await liveRow()).toEqual({ score: 70, device_id: deviceId })
    expect(await outbox().peek(100)).toEqual([])
    expect(await isScoreNumberGone(db)).toBe(true)
  })

  it('does not take a row without a device for its own when it has no device id itself', async () => {
    await pullRow(null)
    expect(await repository().saveShownScore(today, withoutNumber, options({ deviceId: null }))).toBe('kept')
    expect(await repository().saveShownScore(today, withoutNumber, options({ deviceId: undefined }))).toBe('kept')
  })

  // Design test 7.
  it('removes another phone\'s row when a stored deletion covers the day', async () => {
    await pullRow('phone-b')
    expect(await repository().saveShownScore(today, withoutNumber, options({ changes: await deletionFrom('2026-12-13') }))).toBe('removed')
    expect(await liveRow()).toBeNull()
    expect((await outbox().peek(100)).map(({ operation, record }) => [operation, record.deviceId])).toEqual([['update', 'phone-a']])
  })

  it('leaves it when the deletion is from a later day, or was followed already', async () => {
    await pullRow('phone-b')
    expect(await repository().saveShownScore(today, withoutNumber, options({ changes: await deletionFrom('2026-12-16') }))).toBe('kept')
    const seen = await deletionFrom('2026-12-13')
    await clearScoreChanges(db, seen)
    expect(await repository().saveShownScore(today, withoutNumber, options({ changes: seen }))).toBe('kept')
    // Stored, but not in what the score was worked out from.
    await deletionFrom('2026-12-13')
    expect(await repository().saveShownScore(today, withoutNumber, options())).toBe('kept')
    expect(await liveRow()).toMatchObject({ score: 70 })
  })

  // Design test 8.
  it('leaves the row when the caller says it cannot be removed, also with a deletion, and sets the mark', async () => {
    await repository().saveShownScore(today, withNumber, options())
    const changes = await deletionFrom('2026-12-13')
    expect(await repository().saveShownScore(today, withoutNumber, options({ changes, canRemove: false }))).toBe('kept')
    expect(await liveRow()).toMatchObject({ score: 64 })
    expect(await isScoreNumberGone(db)).toBe(true)
  })

  it('does nothing while answers load; a number then saves the row and leaves the mark', async () => {
    await repository().saveShownScore(today, withNumber, options())
    expect(await repository().saveShownScore(today, withoutNumber, options({ isStillLoading: true }))).toBe('unchanged')
    expect(await liveRow()).toMatchObject({ score: 64 })
    expect(await isScoreNumberGone(db)).toBe(false)
    await noteScoreNumber(db, false)
    expect(await repository().saveShownScore(today, { ...withNumber, score: 66 }, options({ isStillLoading: true }))).toBe('updated')
    expect(await isScoreNumberGone(db)).toBe(true)
  })
})

// Design test 5. A trigger makes one of the two writes fail.
describe('the row and the mark change together', () => {
  const failOn = (event: string, table: string) =>
    db.execute(`CREATE TRIGGER fail_now BEFORE ${event} ON ${table} BEGIN SELECT RAISE(ABORT, 'disk full'); END`)
  const failOnMark = (event: 'INSERT' | 'DELETE') =>
    db.execute(`CREATE TRIGGER fail_now BEFORE ${event} ON sync_state WHEN ${event === 'INSERT' ? 'NEW' : 'OLD'}.key = 'scoreSnapshots.numberGone'
      BEGIN SELECT RAISE(ABORT, 'disk full'); END`)

  it('the row stays, and nothing is queued, when the mark cannot be set', async () => {
    await repository().saveShownScore(today, withNumber, options())
    await sendAll()
    await failOnMark('INSERT')
    await expect(repository().saveShownScore(today, withoutNumber, options())).rejects.toThrow('disk full')
    expect(await liveRow()).toMatchObject({ score: 64 })
    expect(await outbox().peek(100)).toEqual([])
  })

  it('the mark is not set when the row cannot be removed', async () => {
    await repository().saveShownScore(today, withNumber, options())
    await failOn('UPDATE', 'score_snapshots')
    await expect(repository().saveShownScore(today, withoutNumber, options())).rejects.toThrow('disk full')
    expect(await isScoreNumberGone(db)).toBe(false)
  })

  it('the row is not saved when the mark cannot be removed, and the other way round', async () => {
    await noteScoreNumber(db, false)
    await failOnMark('DELETE')
    await expect(repository().saveShownScore(today, withNumber, options())).rejects.toThrow('disk full')
    expect(await rows()).toEqual([])
    await db.execute('DROP TRIGGER fail_now')
    await failOn('INSERT', 'score_snapshots')
    await expect(repository().saveShownScore(today, withNumber, options())).rejects.toThrow('disk full')
    expect(await isScoreNumberGone(db)).toBe(true)
  })
})

describe('a past day', () => {
  const day = '2026-12-12'

  it('loses its row by the same rules, and the mark stays as it is', async () => {
    await repository().saveScoreSnapshot(day, withNumber, options())
    expect(await repository().removeScoreSnapshot(day, options({ canRemove: false }))).toBe('kept')
    expect(await repository().removeScoreSnapshot(day, options())).toBe('removed')
    expect(await repository().removeScoreSnapshot(day, options())).toBe('noRow')
    expect(await isScoreNumberGone(db)).toBe(false)
  })

  it('keeps another phone\'s row unless a stored deletion covers the day', async () => {
    await pullRow('phone-b', day)
    expect(await repository().removeScoreSnapshot(day, options({ changes: await deletionFrom('2026-12-13') }))).toBe('kept')
    expect(await repository().removeScoreSnapshot(day, options({ changes: await deletionFrom(day) }))).toBe('removed')
  })
})

// Design test 34.
it('a pass that began before "Delete my health information" writes and removes nothing', async () => {
  await repository().saveShownScore(today, withNumber, options())
  const changes = await deletionFrom('2026-12-13')
  const before = await readHealthEraseCount(db)
  await eraseHealthData(db, { at, serverErasePending: false })
  const guarded = options({ changes, unlessHealthErasedSince: before })
  expect(await repository().saveShownScore(today, withNumber, guarded)).toBe('unchanged')
  expect(await rows()).toEqual([])
  expect(await repository().saveShownScore(today, withoutNumber, guarded)).toBe('unchanged')
  expect(await isScoreNumberGone(db)).toBe(false)
  // Entered after the erase, so it isn't the old pass's to remove.
  await repository().saveShownScore(today, withNumber, options())
  expect(await repository().saveShownScore(today, withoutNumber, guarded)).toBe('unchanged')
  expect(await repository().removeScoreSnapshot(today, guarded)).toBe('kept')
  expect(await liveRow()).toMatchObject({ score: 64 })
})
