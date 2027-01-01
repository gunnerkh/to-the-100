import { beforeEach, describe, expect, it } from 'vitest'
import { saveSetupProfile } from '../testing/saveSetupProfile'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { bindAccount } from './accountBinding'
import { createCheckInRepository } from './checkInRepository'
import { migrations } from './consts/migrations'
import { createFocusDaysRepository } from './focusDaysRepository'
import { createHealthEraseStore, healthEraseStateKeys, readHealthEraseCount } from './healthErase'
import { isHealthErasedError } from './healthEraseGuard'
import { createOnboardingRepository } from './onboardingRepository'
import { runMigrations } from './runMigrations'
import { createScoreSnapshotRepository, type ScoreSnapshotInput } from './scoreSnapshotRepository'
import { createSyncStateRepository } from './syncStateRepository'
import type { FocusDayInput, SqlDatabase } from './types'

// RF-134: a phone new to the account takes over the account's earlier "Delete my health information".

let db: SqlDatabase
let ids = 0
const at = '2026-12-12T10:00:00.000Z'
const options = () => ({ updatedAt: at, newId: () => `id-${(ids += 1)}` })
// Local time, near midnight: the erase day is the phone's own day.
const erasedAt = new Date(2026, 10, 10, 0, 30).toISOString()
const erasedLate = new Date(2026, 10, 10, 23, 30).toISOString()
const erase = { healthEpoch: 3, erasedAt }

const score: ScoreSnapshotInput = { score: 61, measuredCount: 7, configVersion: '1', pillarFractions: { activity: 0.5 } }
const saveScore = (day: string, guard = {}) => createScoreSnapshotRepository(db).saveScoreSnapshot(day, score, { ...options(), ...guard })
const saveFocusDays = (rows: readonly FocusDayInput[]) => createFocusDaysRepository(db).insertFocusDays(rows, options())
const focusDay = (day: string, source: FocusDayInput['source']): FocusDayInput => ({
  weekStart: '2026-11-09',
  day,
  action: 'activity.walkAfterDinner',
  source,
  markedOn: day,
})

const store = () => createHealthEraseStore(db, () => 'request')
const daysIn = async (table: string) => (await db.getAll<{ day: string }>(`SELECT day FROM ${table} ORDER BY day`)).map(({ day }) => day)
const queuedDays = async (table: string) =>
  (await db.getAll<{ day: string }>("SELECT json_extract(record, '$.day') AS day FROM sync_outbox WHERE table_name = ? ORDER BY day", [table])).map(({ day }) => day)

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('the mark', () => {
  it('is set when the database gets its owner, and never for one that has an owner already', async () => {
    expect(await store().isTakeOverPending()).toBe(false)
    expect(await bindAccount(db, 'user-1', 'email')).toBe('adopted')
    expect(await store().isTakeOverPending()).toBe(true)
    await store().takeOverErase({ healthEpoch: 0, erasedAt: null })
    expect(await bindAccount(db, 'user-1', 'email')).toBe('bound')
    expect(await bindAccount(db, 'user-2', 'email')).toBe('otherAccount')
    expect(await store().isTakeOverPending()).toBe(false)
  })
})

describe('taking the erase over', () => {
  it('stores the epoch and the import floor, raises the erase count and clears the mark', async () => {
    await bindAccount(db, 'user-1', 'email')
    expect(await store().takeOverErase(erase)).toBe(true)
    expect(await store().getState()).toEqual({ healthEpoch: 3, serverErasePending: false, healthImportSince: erasedAt })
    expect(await readHealthEraseCount(db)).toBe(1)
    expect(await store().isTakeOverPending()).toBe(false)
    expect(await db.getFirst("SELECT value FROM sync_state WHERE key = 'healthVacuumPending'")).toBeNull()
  })

  it.each([erasedAt, erasedLate])('removes scores up to 29 days after the erase day with their queue entries; day 30 stays (%s)', async (time) => {
    for (const day of ['2026-11-09', '2026-11-10', '2026-12-09', '2026-12-10']) await saveScore(day)
    await bindAccount(db, 'user-1', 'email')
    await store().takeOverErase({ healthEpoch: 3, erasedAt: time })
    expect(await daysIn('score_snapshots')).toEqual(['2026-12-10'])
    expect(await queuedDays('score_snapshots')).toEqual(['2026-12-10'])
  })

  it.each([erasedAt, erasedLate])('removes automatic focus days up to the erase day; later ones, and all the person marked, stay (%s)', async (time) => {
    await saveFocusDays([focusDay('2026-11-09', 'automatic'), focusDay('2026-11-10', 'automatic'), focusDay('2026-11-11', 'automatic')])
    await saveFocusDays([focusDay('2026-11-09', 'tap'), focusDay('2026-11-10', 'tap')])
    await bindAccount(db, 'user-1', 'email')
    await store().takeOverErase({ healthEpoch: 3, erasedAt: time })
    const left = await db.getAll<{ day: string; source: string }>('SELECT day, source FROM focus_days ORDER BY day, source')
    expect(left).toEqual([
      { day: '2026-11-09', source: 'tap' },
      { day: '2026-11-10', source: 'tap' },
      { day: '2026-11-11', source: 'automatic' },
    ])
    expect(await queuedDays('focus_days')).toEqual(['2026-11-09', '2026-11-10', '2026-11-11'])
  })

  it('keeps what the person entered, from before the erase too, with its queue entry', async () => {
    const checkIns = createCheckInRepository(db)
    await checkIns.saveAnswers('2026-11-01', { mood: 4 }, options())
    await bindAccount(db, 'user-1', 'email')
    await store().takeOverErase(erase)
    expect(await checkIns.loadDay('2026-11-01')).toMatchObject({ mood: 4 })
    expect(await queuedDays('checkins')).toEqual(['2026-11-01'])
  })

  it('an account without an erase: nothing is removed or raised, and the mark goes', async () => {
    await saveScore('2026-11-09')
    await bindAccount(db, 'user-1', 'email')
    expect(await store().takeOverErase({ healthEpoch: 0, erasedAt: null })).toBe(false)
    expect(await daysIn('score_snapshots')).toEqual(['2026-11-09'])
    expect(await readHealthEraseCount(db)).toBe(0)
    expect(await store().isTakeOverPending()).toBe(false)
  })

  it('does nothing without the mark, or while an erase of this phone waits (the mark then stays)', async () => {
    await saveScore('2026-11-09')
    expect(await store().takeOverErase(erase)).toBe(false)
    await bindAccount(db, 'user-1', 'email')
    await store().restorePendingErase({ at: erasedAt, requestId: 'carried', requestedAt: erasedAt, knownEpoch: 1 })
    expect(await store().takeOverErase(erase)).toBe(false)
    expect(await daysIn('score_snapshots')).toEqual(['2026-11-09'])
    expect((await store().getState()).healthEpoch).toBe(1)
    expect(await store().isTakeOverPending()).toBe(true)
  })

  it('keeps a later import floor and a higher epoch of its own', async () => {
    await bindAccount(db, 'user-1', 'email')
    await store().recordServerState({ healthEpoch: 5, healthImportSince: at })
    await store().takeOverErase(erase)
    expect(await store().getState()).toMatchObject({ healthEpoch: 5, healthImportSince: at })
  })

  it('is all or nothing: a failure keeps the rows, the epoch and the mark, so it runs again', async () => {
    await saveScore('2026-11-09')
    await bindAccount(db, 'user-1', 'email')
    await db.execute("CREATE TRIGGER no_delete BEFORE DELETE ON score_snapshots BEGIN SELECT RAISE(ABORT, 'disk full'); END")
    await expect(store().takeOverErase(erase)).rejects.toThrow('disk full')
    expect(await store().getState()).toEqual({ healthEpoch: 0, serverErasePending: false, healthImportSince: null })
    expect(await store().isTakeOverPending()).toBe(true)
    await db.execute('DROP TRIGGER no_delete')
    expect(await store().takeOverErase(erase)).toBe(true)
    expect(await daysIn('score_snapshots')).toEqual([])
  })

  // RF-184
  it('counts as taken over when only the compacting fails, and leaves the flag for the next start', async () => {
    await saveScore('2026-11-09')
    await bindAccount(db, 'user-1', 'email')
    const { run } = db
    db.run = async (sql, params) => (sql === 'VACUUM' ? Promise.reject(new Error('disk full')) : run(sql, params))
    expect(await store().takeOverErase(erase)).toBe(true)
    expect(await daysIn('score_snapshots')).toEqual([])
    expect(await createSyncStateRepository(db).get(healthEraseStateKeys.vacuumPending)).not.toBeNull()
  })

  it('a score worked out before it is not stored after it', async () => {
    const before = await readHealthEraseCount(db)
    await bindAccount(db, 'user-1', 'email')
    await store().takeOverErase(erase)
    await saveScore('2026-12-12', { unlessHealthErasedSince: before })
    expect(await daysIn('score_snapshots')).toEqual([])
  })
})

describe("screen 8's answers after an erase", () => {
  it('a guarded check-in save says that it was refused and writes nothing; without an erase it saves', async () => {
    const checkIns = createCheckInRepository(db)
    const before = await readHealthEraseCount(db)
    await checkIns.saveAnswers('2026-12-12', { mood: 4 }, { ...options(), unlessHealthErasedSince: before })
    await store().erase({ at, serverErasePending: false })
    const refused = await checkIns.saveAnswers('2026-12-12', { mood: 4 }, { ...options(), unlessHealthErasedSince: before }).catch((error: unknown) => error)
    expect(isHealthErasedError(refused)).toBe(true)
    expect([await daysIn('checkins'), await queuedDays('checkins')]).toEqual([[], []])
  })

  it('a guarded save of the onboarding answers says that it was refused and writes nothing; without an erase it saves', async () => {
    const onboarding = createOnboardingRepository(db)
    const state = (answers: string) => ({ currentStep: 'done', answers, completedAt: at, updatedAt: at })
    const before = await readHealthEraseCount(db)
    await onboarding.saveState(state('{"a":1}'), { unlessHealthErasedSince: before })
    await store().erase({ at, serverErasePending: false })
    const erased = await onboarding.loadState()
    expect(erased?.answers).toContain('"a":1')
    const refused = await onboarding.saveState(state('{"a":2}'), { unlessHealthErasedSince: before }).catch((error: unknown) => error)
    expect(isHealthErasedError(refused)).toBe(true)
    expect(await onboarding.loadState()).toEqual(erased)
  })

  it('RF-160: a guarded save of the onboarding profile does the same, so a deleted wheelchair answer stays gone', async () => {
    const onboarding = createOnboardingRepository(db)
    const profile = { id: 'local-profile', birthYear: 1965, sex: 'male' as const, heightCm: 175, wheelchair: true, region: 'GB', language: 'en', hideWeight: false }
    const wheelchair = async () => (await db.getFirst<{ wheelchair: number | null }>('SELECT wheelchair FROM profile'))?.wheelchair
    await onboarding.recordConsent({ id: 'c1', purpose: 'healthProcessing', version: '2026-11-29-eu', granted: true, recordedAt: '2026-11-29T10:00:00.000Z' })
    const before = await readHealthEraseCount(db)
    await saveSetupProfile(onboarding, profile, at, { unlessHealthErasedSince: before })
    expect(await wheelchair()).toBe(1)
    await store().erase({ at, serverErasePending: false })
    const refused = await saveSetupProfile(onboarding, profile, at, { unlessHealthErasedSince: before }).catch((error: unknown) => error)
    expect(isHealthErasedError(refused)).toBe(true)
    expect(await wheelchair()).toBeNull()
  })
})
