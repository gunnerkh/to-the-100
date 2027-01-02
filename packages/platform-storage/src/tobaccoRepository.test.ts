import { beforeEach, describe, expect, it, vi } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { tombstoneContent } from './consts/tombstoneContent'
import { exportLocalData } from './exportLocalData'
import { eraseHealthData, localTableClasses } from './healthErase'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import { createTobaccoRepository, type TobaccoInput, type TobaccoRowSyncRecord } from './tobaccoRepository'
import type { SqlDatabase } from './types'

let db: SqlDatabase
let ids = 0
const options = (updatedAt = '2026-12-03T09:00:00.000Z') => ({ updatedAt, newId: () => `t-${(ids += 1)}`, deviceId: 'device-1' })

const smoker: TobaccoInput = {
  status: 'current',
  quitDate: null,
  products: ['cigarettes'],
  smokingAtHome: false,
  answeredOn: '2026-11-20',
  stoppedAgo: null,
}

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('the health agreement (RF-250)', () => {
  const plan: TobaccoInput = { ...smoker, status: 'quitting', quitDate: '2025-11-01', products: ['cigarettes', 'vape'], smokingAtHome: true }
  const withPlan = async () => {
    const repository = createTobaccoRepository(db)
    await repository.save(plan, options())
    await db.run('DELETE FROM sync_outbox')
    return repository
  }
  const queue = () => db.getAll('SELECT operation FROM sync_outbox')

  it.each([
    ['"no"', async () => storeHealthYes(db, { granted: false, recordedAt: '2026-12-01T09:00:00.000Z' }), 'healthOff'],
    ['never answered', async () => db.run('DELETE FROM consents'), 'agreementNeeded'],
  ] as const)('%s: a save, an edit and the setup copy are refused and store nothing', async (_state, change, refusedAs) => {
    const repository = await withPlan()
    await change()
    await db.run('DELETE FROM sync_outbox')
    const before = await repository.load()
    const refused = { code: 'healthConsentRequired', refusedAs }
    await expect(repository.save(smoker, options('2026-12-03T10:00:00.000Z'))).rejects.toMatchObject(refused)
    const edit = vi.fn(() => smoker)
    await expect(repository.edit(edit, options('2026-12-03T10:00:00.000Z'))).rejects.toMatchObject(refused)
    expect(edit).not.toHaveBeenCalled()
    await expect(repository.requireAgreement()).rejects.toMatchObject(refused)
    expect(await repository.load()).toEqual(before)
    await db.run('DELETE FROM tobacco')
    await expect(repository.saveOnboardingCopy(smoker, options())).rejects.toMatchObject(refused)
    expect(await repository.load()).toBeNull()
    expect(await queue()).toEqual([])
  })

  it('stopping a running plan works without it: only the quit date goes', async () => {
    const repository = await withPlan()
    await storeHealthYes(db, { granted: false, recordedAt: '2026-12-01T09:00:00.000Z' })
    const at = '2026-12-03T10:00:00.000Z'
    expect(await repository.stopPlan({ updatedAt: at, deviceId: 'device-1' })).toBe(true)
    expect(await repository.load()).toEqual({ ...plan, status: 'current', quitDate: null, id: 't-1', updatedAt: at })
    expect(await queue()).toEqual([{ operation: 'update' }])
  })

  it.each([
    ['a plan that has ended', { ...plan, status: 'former' } as TobaccoInput],
    ['no plan', smoker],
  ])('stopping changes nothing: %s', async (_name, row) => {
    const repository = createTobaccoRepository(db)
    await repository.save(row, options())
    await db.run('DELETE FROM sync_outbox')
    const before = await repository.load()
    expect(await repository.stopPlan({ updatedAt: '2026-12-03T10:00:00.000Z' })).toBe(false)
    expect(await repository.load()).toEqual(before)
    expect(await queue()).toEqual([])
  })

  it('the check is asked inside the transaction of the save, and an erase since comes first', async () => {
    const checkHealthAgreement = vi.fn(async () => null)
    const repository = createTobaccoRepository(db, { checkHealthAgreement })
    await repository.save(smoker, options())
    expect(checkHealthAgreement).toHaveBeenCalledTimes(1)
    await expect(repository.save(plan, { ...options(), unlessHealthErasedSince: 7 })).rejects.toMatchObject({ code: 'healthErased' })
    expect(checkHealthAgreement).toHaveBeenCalledTimes(1)
    expect(await repository.load()).toMatchObject({ status: 'current' })
  })
})

describe('tobacco (architecture 6.3, migration 11)', () => {
  it('has no row on a new install', async () => {
    expect(await createTobaccoRepository(db).load()).toBeNull()
  })

  it('stores the answer and reads it back', async () => {
    const repository = createTobaccoRepository(db)
    await repository.save(smoker, options())
    expect(await repository.load()).toEqual({ ...smoker, id: 't-1', updatedAt: '2026-12-03T09:00:00.000Z' })
  })

  it('keeps one live row: a plan updates the same row, and answered_on only moves when the caller moves it', async () => {
    const repository = createTobaccoRepository(db)
    await repository.save(smoker, options())
    await repository.save({ ...smoker, status: 'quitting', quitDate: '2026-12-04' }, options('2026-12-03T10:00:00.000Z'))
    expect(await repository.load()).toMatchObject({ id: 't-1', status: 'quitting', quitDate: '2026-12-04', answeredOn: '2026-11-20' })
    expect((await db.getFirst<{ n: number }>('SELECT count(*) AS n FROM tobacco'))?.n).toBe(1)
  })

  it('edit gets the row as it is at the write, and queues what it returns', async () => {
    const repository = createTobaccoRepository(db)
    await repository.save(smoker, options())
    await repository.save({ ...smoker, status: 'quitting', quitDate: '2026-12-04' }, options('2026-12-03T10:00:00.000Z'))
    await db.run('DELETE FROM sync_outbox')
    expect(await repository.edit((current) => ({ ...current, products: ['vape'] }), { updatedAt: '2026-12-03T11:00:00.000Z', deviceId: 'device-1' })).toBe(true)
    expect(await repository.load()).toEqual({ ...smoker, status: 'quitting', quitDate: '2026-12-04', products: ['vape'], id: 't-1', updatedAt: '2026-12-03T11:00:00.000Z' })
    expect(await db.getAll('SELECT record_id, operation FROM sync_outbox')).toEqual([{ record_id: 't-1', operation: 'update' }])
  })

  const answerNames = ['status', 'quitDate', 'products', 'smokingAtHome', 'answeredOn', 'stoppedAgo']
  it.each<[string, Partial<TobaccoInput>, string[]]>([
    ['a plan', { status: 'quitting', quitDate: '2026-12-04' }, ['status', 'quitDate', 'products', 'stoppedAgo']],
    ['"I used to"', { status: 'former', products: [], stoppedAgo: '1to5', answeredOn: '2026-12-03' }, ['status', 'quitDate', 'products', 'answeredOn', 'stoppedAgo']],
    ['only the products', { products: ['vape'] }, ['products']],
    ['only smoking at home', { smokingAtHome: false }, ['smokingAtHome']],
    ['the same answer given again', { answeredOn: '2026-12-03' }, ['answeredOn']],
  ])('%s queues only what goes with it, and getSyncRecords gives the same (RF-326)', async (_name, change, names) => {
    const repository = createTobaccoRepository(db)
    await repository.save({ ...smoker, smokingAtHome: true }, options())
    await db.run('DELETE FROM sync_outbox')
    await repository.edit((current) => ({ ...current, ...change }), options('2026-12-03T11:00:00.000Z'))
    const [entry] = await createSyncOutboxRepository(db).peek(10)
    const sent = (await repository.getSyncRecords(['t-1'])).get('t-1')
    for (const record of [entry?.record, sent]) expect(answerNames.filter((name) => name in (record ?? {}))).toEqual(names)
    await db.run('DELETE FROM sync_outbox')
    expect((await repository.getSyncRecords(['t-1'])).get('t-1')).toMatchObject({ ...smoker, smokingAtHome: true, ...change })
  })

  it('a save that changes nothing queues nothing', async () => {
    const repository = createTobaccoRepository(db)
    await repository.save(smoker, options())
    await db.run('DELETE FROM sync_outbox')
    await repository.save(smoker, options('2026-12-03T11:00:00.000Z'))
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
    // Nor does it take the phone's time: with a clock that is ahead, later answers from the server would lose against it.
    expect((await repository.load())?.updatedAt).toBe('2026-12-03T09:00:00.000Z')
  })

  it('edit writes and queues nothing for null, or without a live row', async () => {
    const repository = createTobaccoRepository(db)
    const change = vi.fn(() => null)
    expect(await repository.edit(change, options())).toBe(false)
    expect(change).not.toHaveBeenCalled()
    await repository.save(smoker, options())
    await db.run('DELETE FROM sync_outbox')
    expect(await repository.edit(change, options('2026-12-03T11:00:00.000Z'))).toBe(false)
    expect((await repository.load())?.updatedAt).toBe('2026-12-03T09:00:00.000Z')
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
  })

  it('refuses a live row without a status, a plan without a quit date, and a date that is not a day', async () => {
    await expect(db.run("INSERT INTO tobacco (id, updated_at) VALUES ('x', 't')")).rejects.toThrow()
    await expect(db.run("INSERT INTO tobacco (id, status, updated_at) VALUES ('x', 'quitting', 't')")).rejects.toThrow()
    await expect(db.run("INSERT INTO tobacco (id, status, quit_date, updated_at) VALUES ('x', 'quitting', '4 Dec', 't')")).rejects.toThrow()
    await expect(db.run("INSERT INTO tobacco (id, status, updated_at) VALUES ('x', 'paused', 't')")).rejects.toThrow()
  })

  it('a tombstone keeps no content (5.3.5): status is nullable there and emptied with the rest', async () => {
    const repository = createTobaccoRepository(db)
    await repository.save({ ...smoker, status: 'quitting', quitDate: '2026-12-04' }, options())
    await db.run("UPDATE tobacco SET deleted = 1 WHERE id = 't-1'")
    const row = await db.getFirst<Record<string, unknown>>("SELECT * FROM tobacco WHERE id = 't-1'")
    expect(row).toMatchObject({ status: null, quit_date: null, products: '[]', smoking_at_home: null, answered_on: null, stopped_ago: null })
    expect(Object.keys(tombstoneContent.tobacco ?? {}).sort()).toEqual(
      ['answered_on', 'products', 'quit_date', 'smoking_at_home', 'status', 'stopped_ago'].sort(),
    )
    expect(await repository.load()).toBeNull()
  })

  it('is health data: the erase deletes it, the export has the live row and never a tombstone', async () => {
    expect(localTableClasses.tobacco).toBe('health')
    const repository = createTobaccoRepository(db)
    await repository.save(smoker, options())
    expect((await exportLocalData(db)).tobacco).toEqual([
      expect.objectContaining({ id: 't-1', status: 'current', products: '["cigarettes"]', answered_on: '2026-11-20' }),
    ])

    await db.run("UPDATE tobacco SET deleted = 1 WHERE id = 't-1'")
    expect((await exportLocalData(db)).tobacco).toEqual([])

    await repository.save(smoker, options())
    await eraseHealthData(db, { at: '2026-12-03T11:00:00.000Z', serverErasePending: false })
    expect((await db.getFirst<{ n: number }>('SELECT count(*) AS n FROM tobacco'))?.n).toBe(0)
  })
})

const outboxOf = async (database: SqlDatabase) =>
  (await createSyncOutboxRepository(database).peek(100)).map(({ table, id, operation, record }) => ({ table, id, operation, record }))

const quitting: TobaccoInput = {
  status: 'quitting',
  quitDate: '2026-12-04',
  products: ['vape', 'heatedTobacco'],
  smokingAtHome: true,
  answeredOn: '2026-11-20',
  stoppedAgo: null,
}

const wire = (overrides: Partial<TobaccoRowSyncRecord> = {}): TobaccoRowSyncRecord => ({
  id: 'server-1',
  updatedAt: '2026-12-03T10:00:00.123456+00:00',
  deleted: false,
  deviceId: 'device-2',
  status: 'current',
  quitDate: null,
  products: ['cigarettes'],
  smokingAtHome: false,
  answeredOn: '2026-11-25',
  stoppedAgo: null,
  ...overrides,
})

describe('tobacco sync (architecture 6.3, migration 12)', () => {
  it('queues the first save as an insert and later saves into the same entry, in the wire shape', async () => {
    const repository = createTobaccoRepository(db)
    await repository.save(smoker, options())
    await repository.save(quitting, options('2026-12-03T10:00:00.000Z'))
    expect(await outboxOf(db)).toEqual([
      {
        table: 'tobacco',
        id: 't-1',
        operation: 'insert',
        record: {
          id: 't-1',
          updatedAt: '2026-12-03T10:00:00.000Z',
          deleted: false,
          deviceId: 'device-1',
          status: 'quitting',
          quitDate: '2026-12-04',
          products: ['vape', 'heatedTobacco'],
          smokingAtHome: true,
          answeredOn: '2026-11-20',
          stoppedAgo: null,
        },
      },
    ])
  })

  it('queues an update for a row the server already has', async () => {
    const repository = createTobaccoRepository(db)
    await repository.putSyncRecords([wire()])
    await repository.save({ ...smoker, smokingAtHome: null }, options())
    expect(await outboxOf(db)).toEqual([
      expect.objectContaining({ id: 'server-1', operation: 'update', record: expect.objectContaining({ smokingAtHome: null }) }),
    ])
  })

  it('round-trips products (JSON text) and smoking at home (0/1) through the wire record', async () => {
    const repository = createTobaccoRepository(db)
    for (const smokingAtHome of [true, false, null]) {
      const record = wire({ status: 'quitting', quitDate: '2026-12-04', products: ['vape', 'cigarettes'], smokingAtHome, updatedAt: `2026-12-03T1${smokingAtHome === null ? 2 : smokingAtHome ? 0 : 1}:00:00+00:00` })
      await repository.putSyncRecords([record])
      expect((await repository.getSyncRecords(['server-1'])).get('server-1')).toEqual(record)
      const stored = await db.getFirst<{ products: string; smoking_at_home: number | null }>("SELECT products, smoking_at_home FROM tobacco WHERE id = 'server-1'")
      expect(stored).toEqual({ products: '["vape","cigarettes"]', smoking_at_home: smokingAtHome === null ? null : smokingAtHome ? 1 : 0 })
    }
    expect(await repository.load()).toMatchObject({ id: 'server-1', products: ['vape', 'cigarettes'], smokingAtHome: null })
  })

  it('keeps one live row: a pulled row replaces a local row with nothing waiting, and waits behind one that has', async () => {
    const repository = createTobaccoRepository(db)
    await repository.save(smoker, options())
    // The local row has a waiting insert: the pulled row is skipped (the push is rekeyed onto it on the server).
    await repository.putSyncRecords([wire()])
    expect(await repository.load()).toMatchObject({ id: 't-1' })

    await createSyncOutboxRepository(db).discard([{ table: 'tobacco', id: 't-1' }])
    await repository.putSyncRecords([wire()])
    expect(await repository.load()).toMatchObject({ id: 'server-1', answeredOn: '2026-11-25' })
    expect(await db.getFirst("SELECT deleted, status FROM tobacco WHERE id = 't-1'")).toEqual({ deleted: 1, status: null })
  })

  it('stores a pulled tombstone empty and loads no row; a later live row takes the slot', async () => {
    const repository = createTobaccoRepository(db)
    await repository.putSyncRecords([wire({ status: 'quitting', quitDate: '2026-12-04' })])
    await repository.putSyncRecords([wire({ deleted: true, status: null, quitDate: null, products: [], smokingAtHome: null, answeredOn: null })])
    expect(await repository.load()).toBeNull()
    expect((await repository.getSyncRecords(['server-1'])).get('server-1')).toMatchObject({ deleted: true, status: null, products: [] })

    await repository.putSyncRecords([wire({ id: 'server-2' })])
    expect(await repository.load()).toMatchObject({ id: 'server-2' })
    expect(await repository.listIds()).toEqual(expect.arrayContaining(['server-1', 'server-2']))
  })

  it('markDeleted tombstones without queueing; removeRecords deletes the rekeyed id', async () => {
    const repository = createTobaccoRepository(db)
    await repository.putSyncRecords([wire()])
    await repository.markDeleted(['server-1'])
    expect(await repository.load()).toBeNull()
    await repository.removeRecords(['server-1'])
    expect(await repository.listIds()).toEqual([])
    expect(await outboxOf(db)).toEqual([])
  })
})

const pendingMark = async (database: SqlDatabase) =>
  (await database.getFirst<{ value: string }>("SELECT value FROM sync_state WHERE key = 'tobacco.copyPending'"))?.value ?? null

const changedMark = async (database: SqlDatabase) =>
  (await database.getFirst<{ value: string }>("SELECT value FROM sync_state WHERE key = 'tobacco.copyEdited'"))?.value ?? null

describe('the onboarding copy waits for the first complete pull (Hirao, #167 review)', () => {
  it('stores the copy on the phone only, marked, and never over a live row', async () => {
    const repository = createTobaccoRepository(db)
    expect(await repository.saveOnboardingCopy(smoker, options())).toBe(true)
    expect(await repository.load()).toMatchObject({ id: 't-1', status: 'current' })
    expect(await outboxOf(db)).toEqual([])
    expect(await pendingMark(db)).toBe('t-1')
    expect(await repository.saveOnboardingCopy(quitting, options())).toBe(false)
    expect(await repository.load()).toMatchObject({ id: 't-1', status: 'current' })
  })

  it('never copies an onboarding answer a health erase cleared, even from an old copy in memory (MF-20)', async () => {
    const onboarding = (tobacco: unknown) =>
      db.run(
        `INSERT INTO onboarding_state (id, current_step, answers, completed_at, updated_at) VALUES (1, 'done', ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET answers = excluded.answers`,
        [JSON.stringify({ version: 1, tobacco }), '2026-11-20T10:00:00.000Z', '2026-11-20T10:00:00.000Z'],
      )
    const repository = createTobaccoRepository(db)
    await onboarding({ status: null, products: [] })
    expect(await repository.saveOnboardingCopy(smoker, options())).toBe(false)
    expect(await repository.load()).toBeNull()
    expect(await pendingMark(db)).toBeNull()
    // Answered again (onboarding not yet erased): the copy is made as before.
    await onboarding({ status: 'yes', products: ['cigarettes'] })
    expect(await repository.saveOnboardingCopy(smoker, options())).toBe(true)
    expect(await repository.load()).toMatchObject({ status: 'current' })
  })

  it('the first answer after setup and its copy are stored together, or neither (RF-213)', async () => {
    const answers = { version: 1, tobacco: { status: null, products: [] }, other: 1 }
    await db.run(
      `INSERT INTO onboarding_state (id, current_step, answers, completed_at, updated_at) VALUES (1, 'done', ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET answers = excluded.answers`,
      [JSON.stringify(answers), '2026-11-20T10:00:00.000Z', '2026-11-20T10:00:00.000Z'],
    )
    const stored = async () => JSON.parse((await db.getFirst<{ answers: string }>('SELECT answers FROM onboarding_state'))!.answers) as unknown
    const repository = createTobaccoRepository(db)
    const phoneAnswer = JSON.stringify({ status: 'yes', products: ['cigarettes'], perDay: 12 })

    await db.execute("CREATE TRIGGER no_copy BEFORE INSERT ON tobacco BEGIN SELECT RAISE(ABORT, 'disk full'); END")
    await expect(repository.saveOnboardingCopy(smoker, { ...options(), phoneAnswer })).rejects.toThrow()
    expect(await stored()).toEqual(answers)
    await db.execute('DROP TRIGGER no_copy')

    expect(await repository.saveOnboardingCopy(smoker, { ...options(), phoneAnswer })).toBe(true)
    expect(await stored()).toEqual({ ...answers, tobacco: JSON.parse(phoneAnswer) })
    expect(await pendingMark(db)).toBe((await repository.load())!.id)
    expect(await outboxOf(db)).toEqual([])

    // There is a row already: neither is changed.
    expect(await repository.saveOnboardingCopy(smoker, { ...options(), phoneAnswer: JSON.stringify({ status: 'never' }) })).toBe(false)
    expect(await stored()).toEqual({ ...answers, tobacco: JSON.parse(phoneAnswer) })
  })

  it('no server row: settling queues the copy as an insert and clears the mark', async () => {
    const repository = createTobaccoRepository(db)
    await repository.saveOnboardingCopy(smoker, options())
    expect(await repository.settleOnboardingCopy()).toBe('queued')
    expect(await outboxOf(db)).toEqual([expect.objectContaining({ id: 't-1', operation: 'insert' })])
    expect(await pendingMark(db)).toBeNull()
    expect(await repository.settleOnboardingCopy()).toBe('none')
  })

  it('a pulled server row is the answer: the copy is dropped with no outbox entry', async () => {
    const repository = createTobaccoRepository(db)
    await repository.saveOnboardingCopy(smoker, options())
    await repository.putSyncRecords([wire({ status: 'quitting', quitDate: '2026-12-04' })])
    expect(await repository.settleOnboardingCopy()).toBe('dropped')
    expect(await repository.load()).toMatchObject({ id: 'server-1', status: 'quitting' })
    expect(await repository.listIds()).toEqual(['server-1'])
    expect(await outboxOf(db)).toEqual([])
    expect(await pendingMark(db)).toBeNull()
  })

  it('a real write on the copy waits with it, marked as changed, and goes up as new when the account has none (RF-220)', async () => {
    const repository = createTobaccoRepository(db)
    await repository.saveOnboardingCopy(smoker, options())
    expect(await changedMark(db)).toBeNull()
    await repository.save(quitting, options('2026-12-03T10:00:00.000Z'))
    expect(await outboxOf(db)).toEqual([])
    expect([await pendingMark(db), await changedMark(db)]).toEqual(['t-1', 't-1'])
    expect(await repository.settleOnboardingCopy()).toBe('queued')
    expect(await outboxOf(db)).toEqual([expect.objectContaining({ id: 't-1', operation: 'insert', record: expect.objectContaining({ status: 'quitting' }) })])
    // A real answer: after a restore of the server it counts by its own time, unlike an untouched copy.
    expect(await db.getFirst('SELECT original_stamp FROM sync_outbox')).toEqual({ original_stamp: null })
    expect([await pendingMark(db), await changedMark(db)]).toEqual([null, null])
  })

  it('a full download that does not have the copy keeps a changed one (RF-220)', async () => {
    const repository = createTobaccoRepository(db)
    await repository.saveOnboardingCopy(smoker, options())
    await repository.save(quitting, options())
    await repository.markDeleted(['t-1'])
    expect(await repository.load()).toMatchObject({ id: 't-1', status: 'quitting' })
    expect(await repository.settleOnboardingCopy()).toBe('queued')
  })

  it("a changed copy that equals the account's answer leaves the account's row and its time, also with a phone clock that is ahead", async () => {
    const repository = createTobaccoRepository(db)
    await repository.saveOnboardingCopy(quitting, options())
    await repository.save(smoker, options('2027-06-01T09:00:00.000Z'))
    const account = wire({ answeredOn: smoker.answeredOn })
    await repository.putSyncRecords([account])
    expect(await repository.load()).toEqual({ ...smoker, id: account.id, updatedAt: account.updatedAt })
    expect(await outboxOf(db)).toEqual([])
    expect(await repository.settleOnboardingCopy()).toBe('dropped')
  })

  it('the health erase clears the mark with the row', async () => {
    const repository = createTobaccoRepository(db)
    await repository.saveOnboardingCopy(smoker, options())
    await repository.save(quitting, options())
    await eraseHealthData(db, { at: '2026-12-03T11:00:00.000Z', serverErasePending: false })
    expect([await pendingMark(db), await changedMark(db)]).toEqual([null, null])
  })
})

describe('migration 12: the live row stored before sync waits for the first pull', () => {
  const atVersion11 = async () => {
    const database = await openMemoryDatabase()
    await runMigrations(database, migrations.slice(0, 11))
    return database
  }
  // By hand: today's repository writes a column of the queue that version 11 doesn't have.
  const insertQuitting = (database: SqlDatabase, id: string) =>
    database.run('INSERT INTO tobacco (id, status, quit_date, products, smoking_at_home, answered_on, stopped_ago, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [
      id, quitting.status, quitting.quitDate, JSON.stringify(quitting.products), quitting.smokingAtHome === null ? null : Number(quitting.smokingAtHome),
      quitting.answeredOn, quitting.stoppedAgo, options().updatedAt,
    ])

  it('marks the live row as an untouched copy and queues nothing', async () => {
    const database = await atVersion11()
    await insertQuitting(database, 't-1')
    await database.run("INSERT INTO tobacco (id, updated_at, deleted) VALUES ('t-gone', '2026-11-01T00:00:00.000Z', 1)")

    await runMigrations(database, migrations)

    expect(await outboxOf(database)).toEqual([])
    expect(await pendingMark(database)).toBe('t-1')
  })

  it('a server row then wins over the marked row; without one the row is queued once', async () => {
    const withServer = await atVersion11()
    await insertQuitting(withServer, 't-1')
    await runMigrations(withServer, migrations)
    const repository = createTobaccoRepository(withServer)
    await repository.putSyncRecords([wire()])
    expect(await repository.settleOnboardingCopy()).toBe('dropped')
    expect(await repository.load()).toMatchObject({ id: 'server-1', status: 'current' })
    expect(await outboxOf(withServer)).toEqual([])

    const alone = await atVersion11()
    await insertQuitting(alone, 't-2')
    await runMigrations(alone, migrations)
    expect(await createTobaccoRepository(alone).settleOnboardingCopy()).toBe('queued')
    expect(await outboxOf(alone)).toEqual([expect.objectContaining({ id: 't-2', operation: 'insert', record: expect.objectContaining({ status: 'quitting', products: ['vape', 'heatedTobacco'], smokingAtHome: true }) })])
  })

  it('marks nothing on an install without a row', async () => {
    const database = await atVersion11()
    await runMigrations(database, migrations)
    expect(await pendingMark(database)).toBeNull()
  })
})
