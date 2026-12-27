import { beforeEach, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { eraseHealthData, readHealthEraseCount } from './healthErase'
import { runMigrations } from './runMigrations'
import { isScoreNumberGone, noteScoreNumber } from './scoreNumberGoneMark'
import type { SqlDatabase } from './types'

let db: SqlDatabase

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

it('is stored while the score has no number, on the phone only', async () => {
  expect(await isScoreNumberGone(db)).toBe(false)
  await noteScoreNumber(db, false)
  await noteScoreNumber(db, false)
  expect(await isScoreNumberGone(db)).toBe(true)
  expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
  await noteScoreNumber(db, true)
  expect(await isScoreNumberGone(db)).toBe(false)
})

it('goes with "Delete my health information", and is not written from data read before it', async () => {
  await noteScoreNumber(db, false)
  const before = await readHealthEraseCount(db)
  await eraseHealthData(db, { at: '2026-12-21T09:00:00.000Z', serverErasePending: false })
  expect(await isScoreNumberGone(db)).toBe(false)
  await noteScoreNumber(db, false, { unlessHealthErasedSince: before })
  expect(await isScoreNumberGone(db)).toBe(false)
})
