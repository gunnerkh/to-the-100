import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { carryKey } from './carriedColumns'
import { createCheckInRepository } from './checkInRepository'
import { migrations } from './consts/migrations'
import { createFocusRepository } from './focusRepository'
import {
  createHealthEraseStore,
  eraseHealthData,
  healthEraseStateKeys,
  localHealthTables,
  localTableClasses,
  readHealthEraseCount,
  runPendingVacuum,
  syncStateMarkClasses,
} from './healthErase'
import { firstScoreMarkKey } from './firstScoreMark'
import { createPeriodicAnswersRepository } from './periodicAnswersRepository'
import { runMigrations } from './runMigrations'
import { createWeeklyReviewStateRepository } from './weeklyReviewStateRepository'
import type { SqlDatabase } from './types'
import { createWeeklyAnswersRepository } from './weeklyAnswersRepository'

let db: SqlDatabase

const at = '2026-12-01T09:00:00.000Z'

const answers = {
  version: 1,
  reasons: ['grandchildren'],
  reasonOther: 'to dance at a wedding',
  mainFocus: 'sleep',
  healthConnection: 'connected',
  profile: { birthYear: 1960, sex: 'female', heightCm: 165, weightKg: 70, wheelchair: true, hideWeight: true },
  tobacco: { status: 'former', stoppedAgo: 'years', products: ['cigarettes'], perDay: null, wantsQuitPlan: null, smokeAtHome: false },
  alcohol: 'weekly',
  drinking: { days: '6', usual: '4to5', most: 'notSure' },
  baseline: { vegDays: 3, closePeople: 2, strengthDays: 1, bloodPressure: 'normal' },
  checkIn: { mood: 4, drinksToday: 1 },
  focusPillar: 'sleep',
  // Screen 8's "Make it my focus" idea (RF-33): part of the main focus, deleted with it (MF-20).
  focusAction: 'sleep.sameBedtime',
  rhythm: { checkInTime: '20:00', reviewDay: 'sun', appLock: true },
}

const queue = (table: string, id: string, sequence: number) =>
  db.run('INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence) VALUES (?, ?, ?, ?, ?)', [
    table,
    id,
    'insert',
    JSON.stringify({ id }),
    sequence,
  ])

const count = async (table: string) => (await db.getFirst<{ n: number }>(`SELECT count(*) AS n FROM "${table}"`))?.n ?? 0

const state = async (key: string) => (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [key]))?.value ?? null

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await db.run(
    `INSERT INTO profile (id, birth_year, sex, height_cm, wheelchair, hide_weight, updated_at) VALUES ('p1', 1960, 'female', 165, 1, 1, ?)`,
    [at],
  )
  await db.run(`INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES ('k1', 'health_processing', '0.1-eu', 1, ?, ?)`, [at, at])
  await db.run(`INSERT INTO onboarding_state (id, current_step, answers, completed_at, updated_at) VALUES (1, 'done', ?, ?, ?)`, [
    JSON.stringify(answers),
    at,
    at,
  ])
  await db.run(`INSERT INTO checkins (id, day, mood, updated_at) VALUES ('c1', '2026-11-30', 4, ?)`, [at])
  await db.run(`INSERT INTO checkins (id, day, mood, updated_at, deleted) VALUES ('c0', '2026-11-29', 2, ?, 1)`, [at])
  await db.run(`INSERT INTO food_days (id, day, source, updated_at) VALUES ('f1', '2026-11-30', 'tap', ?)`, [at])
  await db.run(`INSERT INTO weekly_answers (id, week_start, social_days, updated_at) VALUES ('w1', '2026-11-23', 3, ?)`, [at])
  await db.run(`INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES ('pa1', 'weight', '2026-11-30', 70, ?)`, [at])
  await db.run(`INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('fo1', '2026-11-30', 'sleep', 'bed', ?)`, [at])
  await db.run(`INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('draft', '{}', ?)`, [at])
  await queue('checkins', 'c1', 101)
  await queue('food_days', 'f1', 102)
  await queue('consents', 'k1', 103)
  await db.run(`INSERT INTO sync_state (key, value) VALUES ('cursor.checkins', 'x'), ('fullPull.focus', '[]'), ('skipped.checkins', '["c1"]'), ('cursor.consents', 'y'), ('deviceId', 'd1')`)
})

describe('localTableClasses', () => {
  it('classifies every table the migrations create', async () => {
    const tables = await db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    expect(tables.map(({ name }) => name).filter((name) => !(name in localTableClasses))).toEqual([])
  })
})

describe('eraseHealthData', () => {
  it('deletes every health table, live rows and tombstones', async () => {
    await eraseHealthData(db, { at, serverErasePending: false })
    for (const table of localHealthTables) expect(await count(table)).toBe(0)
  })

  it("removes the health tables' outbox entries and cursors, keeping consent entries and other state (E6)", async () => {
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await db.getAll<{ table_name: string }>('SELECT table_name FROM sync_outbox')).toEqual([{ table_name: 'consents' }])
    expect(await state('cursor.checkins')).toBeNull()
    expect(await state('fullPull.focus')).toBeNull()
    expect(await state('skipped.checkins')).toBeNull()
    expect(await state('cursor.consents')).toBe('y')
    expect(await state('deviceId')).toBe('d1')
  })

  it('removes every health mark in sync_state in the same transaction and keeps the setting marks (RF-100)', async () => {
    expect(syncStateMarkClasses[firstScoreMarkKey]).toBe('health')
    const marks = Object.entries(syncStateMarkClasses)
    for (const [key] of marks) await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [key, '2026-11-30'])
    await eraseHealthData(db, { at, serverErasePending: false })
    for (const [key, markClass] of marks) expect([key, await state(key)]).toEqual([key, markClass === 'health' ? null : '2026-11-30'])
  })

  it('removes the values a rekey carried for every health table, in the same transaction (RF-114)', async () => {
    // Written by removeRecords (checkins: sleep times; food_days: alcohol grams and meal-log count) and left behind
    // when the app stops before the pull. Set for every health table, so a new one is covered.
    for (const table of localHealthTables) {
      await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [carryKey(table, '2026-11-30'), '{"sleep_start":"23:10"}'])
    }
    await db.run("INSERT INTO sync_state (key, value) VALUES ('carry.consents.2026-11-30', '{}')")
    await eraseHealthData(db, { at, serverErasePending: false })
    const left = await db.getAll<{ key: string }>("SELECT key FROM sync_state WHERE key LIKE 'carry.%' ORDER BY key")
    expect(left).toEqual([{ key: 'carry.consents.2026-11-30' }])
  })

  it('drops queued health-revealing product events and keeps neutral ones (RF-22)', async () => {
    const queueEvent = (id: string, name: string, sequence: number) =>
      db.run('INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence) VALUES (?, ?, ?, ?, ?)', [
        'events',
        id,
        'insert',
        JSON.stringify({ id, name }),
        sequence,
      ])
    await queueEvent('e1', 'checkin_completed', 201)
    await queueEvent('e2', 'sync_change_parked', 202)
    await queueEvent('e3', 'reading_saved', 203)
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await db.getAll<{ record_id: string }>("SELECT record_id FROM sync_outbox WHERE table_name = 'events'")).toEqual([
      { record_id: 'e2' },
    ])
  })

  it('keeps consents and the profile, with wheelchair back to unanswered (null, never 0)', async () => {
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await count('consents')).toBe(1)
    expect(await db.getFirst('SELECT birth_year, sex, height_cm, wheelchair, hide_weight FROM profile')).toEqual({
      birth_year: 1960,
      sex: 'female',
      height_cm: 165,
      wheelchair: null,
      hide_weight: 1,
    })
  })

  it('keeps the typical day stored without a profile row; the rest of the review state goes (Dr. Fatima, #280)', async () => {
    await db.run('DELETE FROM profile')
    await storeHealthYes(db)
    const reviewState = createWeeklyReviewStateRepository(db)
    await reviewState.setTypicalDay('mostlySitting', at)
    expect(await db.getFirst("SELECT value FROM weekly_review_state WHERE key = 'typicalDay'")).toEqual({ value: 'mostlySitting' })
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await reviewState.getTypicalDay()).toBe('mostlySitting')
    expect(await db.getAll('SELECT key FROM weekly_review_state')).toEqual([{ key: 'typicalDay' }])
  })

  it('clears the health answers of onboarding and keeps the rest', async () => {
    await eraseHealthData(db, { at, serverErasePending: false })
    const row = await db.getFirst<{ answers: string; completed_at: string }>('SELECT answers, completed_at FROM onboarding_state')
    const stored = JSON.parse(row?.answers ?? '{}')
    expect(stored).toMatchObject({
      reasons: [],
      reasonOther: '',
      mainFocus: null,
      focusPillar: null,
      focusAction: null,
      alcohol: null,
      drinking: { days: null, usual: null, most: null },
      tobacco: { status: null, products: [] },
      baseline: { vegDays: null, bloodPressure: null },
      checkIn: { mood: null, drinksToday: null },
      profile: { birthYear: 1960, sex: 'female', heightCm: 165, weightKg: null, wheelchair: null, hideWeight: true },
      rhythm: answers.rhythm,
      healthConnection: 'connected',
    })
    expect(row?.completed_at).toBe(at)
  })

  it('sets the import floor; the pending flag only for a phone bound to an account (E2, E16)', async () => {
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await state(healthEraseStateKeys.importSince)).toBe(at)
    expect(await state(healthEraseStateKeys.serverErasePending)).toBeNull()
    await eraseHealthData(db, { at: '2026-12-02T09:00:00.000Z', serverErasePending: true })
    expect(await state(healthEraseStateKeys.importSince)).toBe('2026-12-02T09:00:00.000Z')
    expect(await state(healthEraseStateKeys.serverErasePending)).toBe('2026-12-02T09:00:00.000Z')
  })

  it('never moves the import floor back', async () => {
    await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [healthEraseStateKeys.importSince, '2026-12-05T00:00:00.000Z'])
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await state(healthEraseStateKeys.importSince)).toBe('2026-12-05T00:00:00.000Z')
  })

  it('compacts the file after the commit and clears the vacuum flag', async () => {
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await state(healthEraseStateKeys.vacuumPending)).toBeNull()
  })

  // RF-184: the rows are gone, so this is not a failed erase.
  it('succeeds when compacting fails, and leaves the flag for the next start', async () => {
    const { run } = db
    db.run = async (sql, params) => (sql === 'VACUUM' ? Promise.reject(new Error('disk full')) : run(sql, params))
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await count('checkins')).toBe(0)
    expect(await state(healthEraseStateKeys.vacuumPending)).toBe(at)
    db.run = run
    await runPendingVacuum(db)
    expect(await state(healthEraseStateKeys.vacuumPending)).toBeNull()
  })

  it('is all or nothing: a failure inside the transaction deletes nothing (E3)', async () => {
    await db.run('DROP TABLE weekly_review_state')
    await expect(eraseHealthData(db, { at, serverErasePending: true })).rejects.toThrow()
    expect(await count('checkins')).toBe(2)
    expect(await count('sync_outbox')).toBe(3)
    expect(await state(healthEraseStateKeys.serverErasePending)).toBeNull()
  })
})

describe('runPendingVacuum', () => {
  it('runs a vacuum left over from a killed app, once', async () => {
    await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [healthEraseStateKeys.vacuumPending, at])
    await runPendingVacuum(db)
    expect(await state(healthEraseStateKeys.vacuumPending)).toBeNull()
    await runPendingVacuum(db)
  })
})

describe('createHealthEraseStore', () => {
  it('reads and records the erase state', async () => {
    const store = createHealthEraseStore(db, () => 'request-1')
    expect(await store.getState()).toEqual({ healthEpoch: 0, serverErasePending: false, healthImportSince: null })
    await store.erase({ at, serverErasePending: true })
    expect(await store.getState()).toEqual({ healthEpoch: 0, serverErasePending: true, healthImportSince: at })
    await store.recordServerState({ healthEpoch: 3, healthImportSince: '2026-12-01T09:00:01.000Z', requestId: 'request-1' })
    expect(await store.getState()).toEqual({ healthEpoch: 3, serverErasePending: false, healthImportSince: '2026-12-01T09:00:01.000Z' })
    await store.recordServerState({ healthEpoch: 3, healthImportSince: '2026-11-01T00:00:00.000Z' })
    expect((await store.getState()).healthImportSince).toBe('2026-12-01T09:00:01.000Z')
  })

  // RF-129: a health erase deletes only once.
  const openStore = () => {
    let requests = 0
    return createHealthEraseStore(db, () => `request-${(requests += 1)}`)
  }

  it('every tap makes a new request id, and retries read the same one, after a restart too', async () => {
    const store = openStore()
    expect(await store.pendingRequest()).toBeNull()
    await store.erase({ at, serverErasePending: false })
    expect(await store.pendingRequest()).toBeNull()
    await store.erase({ at, serverErasePending: true })
    expect(await store.pendingRequest()).toMatchObject({ requestId: 'request-1' })
    expect(await createHealthEraseStore(db, () => 'other').pendingRequest()).toMatchObject({ requestId: 'request-1' })
    await store.erase({ at, serverErasePending: true })
    expect(await store.pendingRequest()).toMatchObject({ requestId: 'request-2' })
  })

  it('a pending erase from before the ids gets one before its first retry, and keeps it', async () => {
    await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [healthEraseStateKeys.serverErasePending, at])
    const store = openStore()
    expect(await store.pendingRequest()).toMatchObject({ requestId: 'request-1' })
    expect(await store.pendingRequest()).toMatchObject({ requestId: 'request-1' })
  })

  it('RF-131: following another phone saves the epoch with the erase, and erases nothing when it has that epoch', async () => {
    const store = openStore()
    const type = () => db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('typed', '1', ?)", [at])
    const typed = () => db.getAll("SELECT key FROM weekly_review_state WHERE key = 'typed'")
    await type()
    await store.erase({ at, serverErasePending: false, followedEpoch: 2 })
    expect(await store.getState()).toMatchObject({ healthEpoch: 2, serverErasePending: false })
    expect(await typed()).toEqual([])
    await type()
    await store.erase({ at, serverErasePending: false, followedEpoch: 2 })
    expect(await typed()).toHaveLength(1)
    expect(await readHealthEraseCount(db)).toBe(1)
    await store.erase({ at, serverErasePending: false, followedEpoch: 3 })
    expect(await typed()).toEqual([])
  })

  it('only the answer to the saved request ends "pending"', async () => {
    const store = openStore()
    await store.erase({ at, serverErasePending: true })
    await store.erase({ at, serverErasePending: true })
    await store.recordServerState({ healthEpoch: 1, healthImportSince: at, requestId: 'request-1' })
    await store.recordServerState({ healthEpoch: 2, healthImportSince: at })
    expect(await store.getState()).toMatchObject({ healthEpoch: 2, serverErasePending: true })
    await store.recordServerState({ healthEpoch: 3, healthImportSince: at, requestId: 'request-2' })
    expect(await store.getState()).toMatchObject({ healthEpoch: 3, serverErasePending: false })
    expect(await store.pendingRequest()).toBeNull()
  })

  it('never lowers the stored epoch', async () => {
    const store = openStore()
    await store.recordServerState({ healthEpoch: 4, healthImportSince: null })
    await store.recordServerState({ healthEpoch: 2, healthImportSince: null })
    expect((await store.getState()).healthEpoch).toBe(4)
  })

  it('an erase put back after a sign-out keeps its id and time and deletes nothing', async () => {
    const store = openStore()
    const checkIns = await count('checkins')
    expect(checkIns).toBeGreaterThan(0)
    await store.restorePendingErase({ at, requestId: 'carried', requestedAt: '2026-11-30T09:00:00.000Z', knownEpoch: 2 })
    expect(await count('checkins')).toBe(checkIns)
    expect(await store.getState()).toMatchObject({ serverErasePending: true, healthImportSince: at })
    expect(await store.pendingRequest()).toEqual({ requestId: 'carried', knownEpoch: 2, requestedAt: '2026-11-30T09:00:00.000Z', isCarried: true })
    // A new tap here is an ordinary request again.
    await store.erase({ at, serverErasePending: true })
    expect(await store.pendingRequest()).toEqual({ requestId: 'request-1', knownEpoch: 2, requestedAt: at, isCarried: false })
  })

  it('one put back without its tap time stays pending without one, until it is answered', async () => {
    const store = openStore()
    await store.restorePendingErase({ at, requestId: null, requestedAt: null, knownEpoch: null })
    expect(await store.getState()).toMatchObject({ healthEpoch: 0, serverErasePending: true, healthImportSince: at })
    expect(await store.pendingRequest()).toEqual({ requestId: 'request-1', knownEpoch: 0, requestedAt: null, isCarried: true })
    await store.recordServerState({ healthEpoch: 1, healthImportSince: at, requestId: 'request-1' })
    expect(await store.pendingRequest()).toBeNull()
    await store.erase({ at, serverErasePending: true })
    expect(await store.pendingRequest()).toMatchObject({ requestedAt: at, isCarried: false })
  })

  it('an erase put back without an id gets one; a newer pending erase keeps its own', async () => {
    const store = openStore()
    await store.restorePendingErase({ at, requestId: null, requestedAt: null, knownEpoch: null })
    expect(await store.pendingRequest()).toMatchObject({ requestId: 'request-1' })
    await store.restorePendingErase({ at, requestId: 'carried', requestedAt: '2026-11-30T09:00:00.000Z', knownEpoch: 2 })
    expect(await store.pendingRequest()).toMatchObject({ requestId: 'request-1' })
  })
})

// RF-101: a write based on data read before an erase checks the erase count inside its own transaction.
describe('the health erase count', () => {
  it('starts at 0 and goes up by one with every erase, with or without an account', async () => {
    expect(await readHealthEraseCount(db)).toBe(0)
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await readHealthEraseCount(db)).toBe(1)
    await eraseHealthData(db, { at, serverErasePending: true })
    expect(await readHealthEraseCount(db)).toBe(2)
  })

  it('a guarded write is refused after an erase since its count was read and says so; an unguarded one is saved', async () => {
    const before = await readHealthEraseCount(db)
    await eraseHealthData(db, { at, serverErasePending: false })
    let ids = 0
    const options = { updatedAt: at, newId: () => `n${(ids += 1)}`, unlessHealthErasedSince: before }
    const focus = createFocusRepository(db)
    const weeks = createWeeklyAnswersRepository(db)
    const state = createWeeklyReviewStateRepository(db)
    const periodic = createPeriodicAnswersRepository(db)
    const checkIns = createCheckInRepository(db)
    const waist = { answerType: 'waist' as const, answeredOn: '2026-12-01', value: 90, itemAnswers: null }
    const writes = [
      () => focus.saveFocus({ weekStart: '2026-11-30', pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: [] }, options),
      () => weeks.saveAnswers('2026-11-30', { strengthDays: 2 }, options),
      () => weeks.markCompleted('2026-11-30', at, options),
      () => periodic.saveAnswer(waist, options),
      () => checkIns.setDoneAt('2026-12-01', at, options),
      () => state.set('review', '{}', at, options),
    ]
    for (const write of writes) await expect(write()).rejects.toMatchObject({ code: 'healthErased' })
    const tables = ['focus', 'weekly_answers', 'periodic_answers', 'checkins', 'weekly_review_state', 'sync_outbox']
    expect(await Promise.all(tables.map(count))).toEqual([0, 0, 0, 0, 0, 1])

    const after = await readHealthEraseCount(db)
    await storeHealthYes(db)
    await focus.saveFocus({ weekStart: '2026-11-30', pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: [] }, { ...options, unlessHealthErasedSince: after })
    await weeks.saveAnswers('2026-11-30', { strengthDays: 2 }, { updatedAt: at, newId: () => 'n9' })
    await weeks.markCompleted('2026-11-30', at, { ...options, unlessHealthErasedSince: after })
    await periodic.saveAnswer(waist, { ...options, unlessHealthErasedSince: after })
    await checkIns.setDoneAt('2026-12-01', at, { ...options, unlessHealthErasedSince: after })
    await state.set('review', '{}', at)
    expect([await count('periodic_answers'), await count('checkins')]).toEqual([1, 1])
    expect([await count('focus'), await count('weekly_answers'), await count('weekly_review_state')]).toEqual([1, 1, 1])
  })
})
