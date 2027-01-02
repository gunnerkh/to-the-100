import { beforeEach, describe, expect, it } from 'vitest'
import { saveSetupProfile } from '../testing/saveSetupProfile'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createCheckInRepository } from './checkInRepository'
import { createConsentSyncRepository } from './consents'
import { migrations } from './consts/migrations'
import { exportLocalData } from './exportLocalData'
import { eraseHealthData, localTableClasses } from './healthErase'
import { createHealthEraseGuard } from './healthEraseGuard'
import { hasUnsentSleepTimes } from './phoneOnlyDetails'
import { createOnboardingRepository } from './onboardingRepository'
import { createFoodDayRepository } from './foodDayRepository'
import { createHealthWeightRepository, type HealthDailyRowSyncRecord } from './healthWeightRepository'
import { markOtherPhoneSeen } from './otherPhone'
import { createProfileRepository, profileCopyPendingKey } from './profileRepository'
import { createReviewDaysRepository } from './reviewDaysRepository'
import { runMigrations } from './runMigrations'
import { fromMicroseconds, isPhoneStamp, toMicroseconds } from './serverInstant'
import { readKnownRestores, serverRestoresKey } from './knownRestores'
import { followServerRestore, resentTables, type ServerRestore } from './serverRestore'
import { createSetupAnswersRepository } from './setupAnswersRepository'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import { createSyncStateRepository } from './syncStateRepository'
import { createTobaccoRepository, tobaccoCopyPendingKey } from './tobaccoRepository'
import { createWeeklyAnswersRepository } from './weeklyAnswersRepository'
import type { CheckInSyncRecord, SqlDatabase } from './types'

// What a phone does after the server was restored from a backup (architecture 5.3.12, sections 3, 5 and 8).

const since = '2026-12-20T09:00:00.5+00:00'
const before = '2026-12-20T09:00:00.499999+00:00'
const after = '2026-12-21T08:00:00.123456+00:00'
const later = '2026-12-22T08:00:00+00:00'
const phoneTime = '2026-12-19T08:00:00.000Z'
const noId = '00000000-0000-0000-0000-000000000000'
const sincePosition = `2026-12-20T09:00:00.500000Z,${noId}`

const restore: ServerRestore = { current: 'r1', restores: [{ id: 'r1', since }] }
const night = { sleepStart: '2026-12-20T22:00:00.000Z', sleepEnd: '2026-12-21T06:00:00.000Z' }

let db: SqlDatabase

const checkIn = (id: string, day: string, updatedAt: string, fields: Partial<CheckInSyncRecord> = {}): CheckInSyncRecord => ({
  id,
  updatedAt,
  deleted: false,
  deviceId: 'phone-a',
  day,
  mood: 3,
  moodTags: null,
  rested: null,
  drinks: null,
  smokeFree: null,
  goodGroups: null,
  limitAnswer: null,
  limitGroups: null,
  extras: null,
  doneAt: null,
  sleepStart: null,
  sleepEnd: null,
  ...fields,
})
const pulled = (...records: CheckInSyncRecord[]) => createCheckInRepository(db).putSyncRecords(records)
const queue = async (table?: string) => (await createSyncOutboxRepository(db).peek(1000)).filter((entry) => table === undefined || entry.table === table)
/** The changes that go after a row sent again. */
const changesOf = async (id: string) => {
  const entry = await db.getFirst<{ changes_after: string | null }>('SELECT changes_after FROM sync_outbox WHERE record_id = ?', [id])
  return entry?.changes_after ? (JSON.parse(entry.changes_after) as Record<string, unknown>) : null
}
const queuedIds = async (table?: string) => (await queue(table)).map(({ id }) => id)
const stateOf = (key: string) => createSyncStateRepository(db).get(key)
const setState = (key: string, value: string) => createSyncStateRepository(db).set(key, value)
const everything = async () => {
  const tables = await db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
  return Promise.all(tables.map(async ({ name }) => [name, await db.getAll(`SELECT * FROM "${name}"`)]))
}

// The tobacco saves need a "yes" (RF-250). It goes afterwards: a restore sends the decisions again too, which has its own tests.
const withHealthYes = async (save: () => Promise<unknown>) => {
  await storeHealthYes(db)
  await save()
  await db.run('DELETE FROM consents')
}

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('the two forms of a stamp', () => {
  it('a phone writes Z, the server +00:00; only the first is the phone’s own', () => {
    expect(isPhoneStamp(new Date(0).toISOString())).toBe(true)
    for (const stamp of [since, before, after, later]) expect(isPhoneStamp(stamp)).toBe(false)
  })

  it('compares microseconds and writes them as the server does in a download position', () => {
    expect(toMicroseconds(before)).toBe((toMicroseconds(since) ?? 0) - 1)
    expect(toMicroseconds('2026-12-20T10:00:00.5+01:00')).toBe(toMicroseconds(since))
    expect(fromMicroseconds(toMicroseconds(after) ?? 0)).toBe('2026-12-21T08:00:00.123456Z')
    expect(toMicroseconds('c1')).toBeNull()
  })
})

describe('rows to send again', () => {
  it('queues what the server stamped after `since`, as inserts with the original stamp, deletes first; nothing is deleted here', async () => {
    await pulled(
      checkIn('old', '2026-12-18', before),
      checkIn('edge', '2026-12-19', since),
      checkIn('live', '2026-12-20', after, { mood: 5 }),
      checkIn('gone', '2026-12-21', later, { deleted: true, mood: null }),
    )
    const rows = await db.getAll('SELECT id, updated_at, deleted FROM checkins ORDER BY id')

    expect(await followServerRestore(db, restore)).toBe(true)

    expect(await queue()).toMatchObject([
      { id: 'gone', operation: 'insert', originalStamp: later, record: { deleted: true } },
      { id: 'live', operation: 'insert', originalStamp: after, record: { deleted: false, mood: 5 } },
    ])
    expect(await db.getAll('SELECT id, updated_at, deleted FROM checkins ORDER BY id')).toEqual(rows)
  })

  it('a row with the phone’s own stamp fills a gap: `since` plus 1 ms, whatever the phone’s clock said', async () => {
    await pulled(checkIn('own', '2026-12-18', phoneTime), checkIn('ahead', '2026-12-19', '2031-01-01T00:00:00.000Z'))
    await followServerRestore(db, restore)
    expect(await queue()).toMatchObject([
      { id: 'own', originalStamp: '2026-12-20T09:00:00.501000Z' },
      { id: 'ahead', originalStamp: '2026-12-20T09:00:00.501000Z' },
    ])
  })

  it('a waiting change keeps its order and its park; its row goes first when the server may have lost it', async () => {
    const checkIns = createCheckInRepository(db)
    await pulled(checkIn('a', '2026-12-18', before), checkIn('b', '2026-12-19', after), checkIn('c', '2026-12-20', after))
    for (const day of ['2026-12-19', '2026-12-18', '2026-12-20']) await checkIns.saveAnswers(day, { mood: 1 }, { updatedAt: phoneTime, newId: () => 'x' })
    await createSyncOutboxRepository(db).park([{ table: 'checkins', id: 'c' }])
    await db.run("UPDATE sync_outbox SET rejections = 5 WHERE record_id = 'c'")

    await followServerRestore(db, restore)

    expect(await db.getAll('SELECT record_id, operation, original_stamp, parked, rejections FROM sync_outbox ORDER BY sequence')).toEqual([
      { record_id: 'b', operation: 'insert', original_stamp: after, parked: 0, rejections: 0 },
      { record_id: 'a', operation: 'insert', original_stamp: null, parked: 0, rejections: 0 },
      { record_id: 'c', operation: 'insert', original_stamp: after, parked: 1, rejections: 5 },
    ])
    expect((await queue()).map(({ record }) => record)).toMatchObject([{ rested: null, mood: 1 }, { mood: 1 }])
    expect([await changesOf('b'), await changesOf('a')]).toEqual([{ id: 'b', updatedAt: phoneTime, deleted: false, deviceId: 'phone-a', day: '2026-12-19', mood: 1, moodTags: null }, null])
  })

  it('a delete goes before a waiting row of the same day, or it would delete that one on the server', async () => {
    await pulled(checkIn('first', '2026-12-20', after, { deleted: true, mood: null }))
    await createCheckInRepository(db).saveAnswers('2026-12-20', { mood: 4 }, { updatedAt: phoneTime, newId: () => 'second' })
    await followServerRestore(db, restore)
    expect(await queuedIds()).toEqual(['first', 'second'])
  })

  it('leaves the held onboarding copies out', async () => {
    const options = { updatedAt: phoneTime, newId: () => 't1' }
    await withHealthYes(() => createTobaccoRepository(db).saveOnboardingCopy({ status: 'current', quitDate: null, products: [], smokingAtHome: null, answeredOn: null, stoppedAgo: null }, options))
    await createProfileRepository(db).putSyncRecords([
      { id: 'p1', updatedAt: phoneTime, deleted: false, deviceId: null, birthYear: 1960, sex: null, heightCm: null, wheelchair: null, typicalDay: null, region: null, language: null, hideWeight: false },
    ])
    await setState(profileCopyPendingKey, 'p1')

    await followServerRestore(db, restore)
    expect(await queue()).toEqual([])
    expect(await stateOf(tobaccoCopyPendingKey)).toBe('t1')

    // Without the marks the same rows go.
    await db.run('DELETE FROM sync_state WHERE key IN (?, ?)', [tobaccoCopyPendingKey, profileCopyPendingKey])
    await followServerRestore(db, { current: 'r2', restores: [{ id: 'r2', since }] })
    expect((await queuedIds()).sort()).toEqual(['p1', 't1'])
  })

  it('covers every local table that syncs (a new one fails here until it is added)', async () => {
    const synced: string[] = []
    for (const [table, tableClass] of Object.entries(localTableClasses)) {
      const columns = (await db.getAll<{ name: string }>(`PRAGMA table_info("${table}")`)).map(({ name }) => name)
      if (tableClass !== 'syncInternal' && ['updated_at', 'deleted', 'device_id'].every((name) => columns.includes(name))) synced.push(table)
    }
    expect([...resentTables].sort()).toEqual(synced.sort())
  })
})

// The record of a check-in leaves the sleep times out while the account has them (RF-210 part S). After a restore it may not.
describe('sleep times', () => {
  it('go with a row sent again, and with a waiting change of another answer', async () => {
    await pulled(checkIn('sent', '2026-12-21', after, night), checkIn('edited', '2026-12-20', after, { sleepStart: '2026-12-19T22:00:00.000Z', sleepEnd: '2026-12-20T06:00:00.000Z' }))
    await createCheckInRepository(db).saveAnswers('2026-12-20', { mood: 1 }, { updatedAt: phoneTime, newId: () => 'x' })
    expect((await queue())[0]?.record).not.toHaveProperty('sleepEnd')

    await followServerRestore(db, restore)

    expect(await queue()).toMatchObject([
      { id: 'edited', originalStamp: after, record: { mood: 1, sleepEnd: '2026-12-20T06:00:00.000Z' } },
      { id: 'sent', originalStamp: after, record: night },
    ])
    // The queued record is the store's record, so a rekey doesn't take the row for a newer edit. A change that follows is one.
    const [, sent] = await queue()
    const stored = await createCheckInRepository(db).getSyncRecords(['edited', 'sent'])
    expect([stored.get('edited'), stored.get('sent')]).toEqual([await changesOf('edited'), sent?.record])
    expect(stored.get('edited')).not.toHaveProperty('sleepEnd')
    expect(await hasUnsentSleepTimes(db)).toBe(true)
  })

  it('a row without times says "none" only as the server’s own version, not in a waiting change or with the phone’s stamp', async () => {
    await pulled(checkIn('sent', '2026-12-21', after), checkIn('edited', '2026-12-20', after), checkIn('own', '2026-12-19', phoneTime))
    await createCheckInRepository(db).saveAnswers('2026-12-20', { mood: 1 }, { updatedAt: phoneTime, newId: () => 'x' })
    await followServerRestore(db, restore)
    const records = new Map((await queue()).map(({ id, record }) => [id, record]))
    for (const id of ['sent', 'edited']) expect(records.get(id)).toMatchObject({ sleepStart: null, sleepEnd: null })
    expect(await changesOf('edited')).not.toHaveProperty('sleepEnd')
    expect(records.get('own')).not.toHaveProperty('sleepEnd')
  })

  it('sends a cleared night that this phone had never sent, when its row was waiting to be sent again', async () => {
    const checkIns = createCheckInRepository(db)
    await pulled(checkIn('old', '2026-12-21', after, night))
    await db.run('UPDATE checkins SET sleep_sync = 2 WHERE id = ?', ['old'])
    await followServerRestore(db, restore)
    expect((await queue()).find(({ id }) => id === 'old')?.record).not.toHaveProperty('sleepEnd')
    await checkIns.saveAnswers('2026-12-21', { sleepStart: null, sleepEnd: null }, { updatedAt: phoneTime, newId: () => 'x' })
    expect(await changesOf('old')).toMatchObject({ sleepStart: null, sleepEnd: null })
  })

  it('an edit of a row sent again leaves out a "none" it only repeats, but sends times cleared or set since', async () => {
    const checkIns = createCheckInRepository(db)
    const save = (day: string, answers: Parameters<typeof checkIns.saveAnswers>[1]) => checkIns.saveAnswers(day, answers, { updatedAt: phoneTime, newId: () => 'x' })
    await pulled(checkIn('edited', '2026-12-19', after), checkIn('done', '2026-12-20', after), checkIn('cleared', '2026-12-21', after, night), checkIn('set', '2026-12-22', after))
    await followServerRestore(db, restore)
    await save('2026-12-19', { mood: 1 })
    await checkIns.setDoneAt('2026-12-20', phoneTime, { updatedAt: phoneTime, newId: () => 'x' })
    await save('2026-12-21', { sleepStart: null, sleepEnd: null })
    await save('2026-12-21', { mood: 1 })
    const later = { sleepStart: '2026-12-21T22:00:00.000Z', sleepEnd: '2026-12-22T06:00:00.000Z' }
    await save('2026-12-22', later)
    expect(await changesOf('edited')).not.toHaveProperty('sleepEnd')
    expect(await changesOf('done')).not.toHaveProperty('sleepEnd')
    expect(await changesOf('cleared')).toMatchObject({ sleepStart: null, sleepEnd: null })
    expect(await changesOf('set')).toMatchObject(later)
  })

  it('a cleared night goes as cleared, a night without times never does', async () => {
    const none = { sleepStart: null, sleepEnd: null }
    await pulled(
      checkIn('cleared', '2026-12-21', after, { sleepCleared: true }),
      checkIn('empty', '2026-12-20', after),
      checkIn('offline', '2026-12-19', after, { sleepStart: '2026-12-18T22:00:00.000Z', sleepEnd: '2026-12-19T06:00:00.000Z' }),
      checkIn('edited', '2026-12-18', after, { sleepCleared: true }),
    )
    const save = (day: string, answers: Partial<CheckInSyncRecord>) => createCheckInRepository(db).saveAnswers(day, answers as object, { updatedAt: phoneTime, newId: () => 'x' })
    await save('2026-12-19', none)
    await save('2026-12-18', { mood: 1 })

    await followServerRestore(db, restore)

    const entries = new Map((await queue()).map((entry) => [entry.id, entry]))
    expect(entries.get('cleared')).toMatchObject({ originalStamp: after, record: { ...none, sleepCleared: true } })
    expect(entries.get('empty')).toMatchObject({ originalStamp: after, record: none })
    expect(entries.get('empty')?.record).not.toHaveProperty('sleepCleared')
    for (const id of ['offline', 'edited']) expect(entries.get(id)).toMatchObject({ originalStamp: after, record: { ...none, sleepCleared: true } })
    expect(await changesOf('offline')).toMatchObject({ ...none, sleepCleared: true })
    // The change of another answer says nothing about the night: only its row does, under the server's own stamp.
    for (const field of ['sleepEnd', 'sleepCleared']) expect(await changesOf('edited')).not.toHaveProperty(field)
  })

  it('times from before they synced: the whole row goes instead of the times alone, which can’t make a row', async () => {
    await pulled(checkIn('lost', '2026-12-21', after), checkIn('kept', '2026-12-19', before))
    await db.run("UPDATE checkins SET sleep_start = ?, sleep_end = ?, sleep_sync = 2 WHERE id = 'lost'", [night.sleepStart, night.sleepEnd])
    await db.run("UPDATE checkins SET sleep_start = '2026-12-18T22:00:00.000Z', sleep_end = '2026-12-19T06:00:00.000Z', sleep_sync = 2 WHERE id = 'kept'")
    await pulled(checkIn('lost', '2026-12-21', after), checkIn('kept', '2026-12-19', before))
    expect((await queue()).map(({ record }) => record.sleepOnlyIfEmpty)).toEqual([true, true])

    await followServerRestore(db, restore)

    const [kept, lost] = await queue()
    // The server still has this row: the import goes as before.
    expect(kept).toMatchObject({ id: 'kept', operation: 'update', originalStamp: null, record: { sleepOnlyIfEmpty: true } })
    expect(lost).toMatchObject({ id: 'lost', operation: 'insert', originalStamp: after, record: { day: '2026-12-21', mood: 3 } })
    expect(lost?.record).not.toHaveProperty('sleepEnd')
    expect(lost?.record).not.toHaveProperty('sleepOnlyIfEmpty')
  })
})

// A deleted weight must not come back. The server never takes its mark away, so it goes without a stamp: the comparison could
// only lose it.
describe('the weight from the health app', () => {
  const weights = () => createHealthWeightRepository(db)
  const row = (day: string, updatedAt: string, fields: Partial<HealthDailyRowSyncRecord> = {}): HealthDailyRowSyncRecord => ({
    id: `w-${day}`, updatedAt, deleted: false, deviceId: 'phone-a', day, weightKg: null, weightDeleted: false, ...fields,
  })

  it('a weight and a replaced day keep their stamps, a deleted day has none; older ones stay home', async () => {
    await weights().putSyncRecords([
      row('2026-12-17', before, { weightDeleted: true }),
      row('2026-12-18', after),
      row('2026-12-19', after, { weightDeleted: true }),
      row('2026-12-20', phoneTime, { weightDeleted: true }),
      row('2026-12-21', later, { weightKg: 71.4 }),
    ])
    await followServerRestore(db, restore)
    const queued = (await queue('health_daily')).sort((a, b) => a.id.localeCompare(b.id))
    expect(queued).toMatchObject([
      { id: 'w-2026-12-18', operation: 'insert', originalStamp: after, record: { weightKg: null, weightDeleted: false } },
      { id: 'w-2026-12-19', operation: 'insert', originalStamp: null, record: { weightKg: null, weightDeleted: true } },
      { id: 'w-2026-12-20', operation: 'insert', originalStamp: null, record: { weightKg: null, weightDeleted: true } },
      { id: 'w-2026-12-21', operation: 'insert', originalStamp: later, record: { weightKg: 71.4, weightDeleted: false } },
    ])
    expect(queued).toHaveLength(4)
  })

  it('a deletion that waits becomes an insert, and a second restore changes nothing about it', async () => {
    await weights().putSyncRecords([row('2026-12-21', after, { weightKg: 71.4 })])
    await weights().deleteWeight('2026-12-21', { updatedAt: phoneTime })
    const waiting = [{ id: 'w-2026-12-21', operation: 'insert', originalStamp: null, record: { weightKg: null, weightDeleted: true } }]
    await followServerRestore(db, restore)
    expect(await queue()).toMatchObject(waiting)
    await followServerRestore(db, { current: 'r2', restores: [{ id: 'r2', since }] })
    expect(await queue()).toMatchObject(waiting)
  })
})

describe('download positions and restore ids', () => {
  it('every position becomes the earlier of itself and `since`; a table never downloaded stays at the start', async () => {
    await setState('cursor.checkins', `2026-12-22T09:00:00.000000Z,${noId}`)
    await setState('cursor.consents', `2026-12-10T09:00:00.000000Z,${noId}`)
    await setState('cursor.focus', 'unreadable')
    await followServerRestore(db, restore)
    expect(await stateOf('cursor.checkins')).toBe(sincePosition)
    expect(await stateOf('cursor.consents')).toBe(`2026-12-10T09:00:00.000000Z,${noId}`)
    expect(await stateOf('cursor.focus')).toBeNull()
    expect(await stateOf('cursor.profile')).toBeNull()
  })

  it('a position with a third part (RF-261): only its own time counts, and one that stays keeps all three', async () => {
    const early = `2026-12-10T09:00:00.000000Z,${noId},2026-12-22T09:00:00.000000Z`
    await setState('cursor.checkins', `2026-12-22T09:00:00.000000Z,${noId},2026-12-22T10:00:00.000000Z`)
    await setState('cursor.focus', early)
    await followServerRestore(db, restore)
    expect(await stateOf('cursor.checkins')).toBe(sincePosition)
    expect(await stateOf('cursor.focus')).toBe(early)
  })

  it('two missed restores: once, with the earliest `since`, and the current one last', async () => {
    await setState(serverRestoresKey, JSON.stringify(['r0']))
    await pulled(checkIn('a', '2026-12-18', after))
    const missed = [{ id: 'r0', since: '2026-01-01T00:00:00+00:00' }, { id: 'r2', since: later }, { id: 'r1', since }]
    expect(await followServerRestore(db, { current: 'r2', restores: missed })).toBe(true)
    expect(await queue()).toMatchObject([{ id: 'a', originalStamp: after }])
    expect(await readKnownRestores(db)).toEqual(['r0', 'r1', 'r2'])
  })

  it('a second restore during the recovery: what still waits keeps its stamp, what was accepted goes again', async () => {
    await pulled(checkIn('waits', '2026-12-18', after), checkIn('accepted', '2026-12-19', after))
    await followServerRestore(db, restore)
    await createSyncOutboxRepository(db).discard([{ table: 'checkins', id: 'accepted' }])
    const newStamp = '2026-12-27T10:00:00.000001+00:00'
    await pulled(checkIn('accepted', '2026-12-19', newStamp))

    await followServerRestore(db, { current: 'r2', restores: [restore.restores[0]!, { id: 'r2', since: '2026-12-26T09:00:00+00:00' }] })

    expect(await queue()).toMatchObject([
      { id: 'waits', originalStamp: after },
      { id: 'accepted', originalStamp: newStamp },
    ])
  })

  it('another pass followed it already: nothing more to do, go on', async () => {
    await pulled(checkIn('a', '2026-12-18', after))
    await followServerRestore(db, restore)
    await createSyncOutboxRepository(db).discard([{ table: 'checkins', id: 'a' }])
    expect(await followServerRestore(db, restore)).toBe(true)
    expect(await queue()).toEqual([])
  })

  it.each<[string, ServerRestore, string[]]>([
    ['no current restore: opened without the preparation', { current: null, restores: [] }, ['r1']],
    ['back at a restore before this phone’s: nothing says what was lost', { current: 'r0', restores: [{ id: 'r0', since }] }, ['r0', 'r1']],
    ['a current restore that isn’t in the list', { current: 'r2', restores: [{ id: 'r3', since }] }, ['r1']],
    ['an unreadable time', { current: 'r2', restores: [{ id: 'r2', since: 'soon' }] }, ['r1']],
  ])('%s: changes nothing', async (_name, answer, known) => {
    await setState(serverRestoresKey, JSON.stringify(known))
    await setState('cursor.checkins', `2026-12-22T09:00:00.000000Z,${noId}`)
    await pulled(checkIn('a', '2026-12-18', after))
    const stored = await everything()
    expect(await followServerRestore(db, answer)).toBe(false)
    expect(await everything()).toEqual(stored)
  })

  it('the app stops before the end: nothing changed, and the next try starts over', async () => {
    await pulled(checkIn('a', '2026-12-18', after))
    const stored = await everything()
    const stopping: SqlDatabase = {
      ...db,
      transaction: (task) =>
        db.transaction((transaction) =>
          task({
            ...transaction,
            run: (sql, params) => (params?.[0] === serverRestoresKey ? Promise.reject(new Error('stopped')) : transaction.run(sql, params)),
          }),
        ),
    }
    await expect(followServerRestore(stopping, restore)).rejects.toThrow('stopped')
    expect(await everything()).toEqual(stored)
    expect(await followServerRestore(db, restore)).toBe(true)
    expect(await queuedIds()).toEqual(['a'])
  })

  it('a pass that began before another one followed a restore writes nothing more', async () => {
    const [late, other] = [createHealthEraseGuard(db), createHealthEraseGuard(db)]
    await late.begin()
    await other.begin()
    await setState('cursor.checkins', `2026-12-24T09:00:00.000000Z,${noId}`)
    await followServerRestore(db, restore)
    const before = await everything()
    const writes = [
      () => late.db.run("UPDATE sync_state SET value = 'late' WHERE key = 'cursor.checkins'"),
      () => late.db.execute('DELETE FROM sync_outbox'),
      () => late.db.transaction((transaction) => transaction.run('DELETE FROM sync_state')),
    ]
    for (const write of writes) await expect(write()).rejects.toMatchObject({ code: 'restoreFollowed' })
    expect(await everything()).toEqual(before)

    // From its next start it writes again, also when it followed the restore itself.
    await late.begin()
    await late.db.run("INSERT INTO sync_state (key, value) VALUES ('x', '1')")
    expect(await stateOf('x')).toBe('1')
  })

  it('a pass keeps the restore id of its start', async () => {
    const guard = createHealthEraseGuard(db)
    await guard.begin()
    expect(await guard.restoreId()).toBeNull()
    await followServerRestore(db, restore)
    expect(await guard.restoreId()).toBeNull()
    await guard.begin()
    expect(await guard.restoreId()).toBe('r1')
  })
})

describe('consent decisions', () => {
  const decision = (id: string, purpose: string, granted: boolean, recordedAt: string) =>
    db.run("INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES (?, ?, '1.0-eu', ?, ?, ?)", [id, purpose, granted ? 1 : 0, recordedAt, after])
  const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T09:00:00.000Z`

  it('every "no" goes, whatever its date, and only a "yes" in force, in the order they were written', async () => {
    await decision('yes-ended', 'healthProcessing', true, '2026-01-01T09:00:00.000Z')
    await decision('no-old', 'healthProcessing', false, '2026-01-02T09:00:00.000Z')
    await decision('yes-now', 'healthProcessing', true, '2026-01-03T09:00:00.000Z')
    await decision('product-no', 'productImprovement', false, at(21))
    await followServerRestore(db, restore)
    expect(await queue()).toMatchObject([
      { id: 'no-old', operation: 'insert', originalStamp: null, record: { granted: false, purpose: 'health_processing' } },
      { id: 'yes-now', record: { granted: true } },
      { id: 'product-no', record: { granted: false } },
    ])
  })

  it('a "yes" from a clock that was ahead stays home when a "no" was written after it', async () => {
    await decision('yes-ahead', 'healthProcessing', true, '2030-01-01T09:00:00.000Z')
    await decision('no', 'healthProcessing', false, at(20))
    await followServerRestore(db, restore)
    expect(await queuedIds()).toEqual(['no'])
  })

  it('for equal times the "no" counts, also when the "yes" was written last', async () => {
    await decision('no', 'healthProcessing', false, at(20))
    await decision('yes', 'healthProcessing', true, at(20))
    await followServerRestore(db, restore)
    expect(await queuedIds()).toEqual(['no'])
  })

  it('a health "no" ends AI reading too, also after health was turned on again', async () => {
    await decision('health', 'healthProcessing', true, at(10))
    await decision('ai', 'aiLogging', true, at(11))
    await decision('health-no', 'healthProcessing', false, at(12))
    await decision('health-again', 'healthProcessing', true, at(13))
    await followServerRestore(db, restore)
    expect(await queuedIds()).toEqual(['health-no', 'health-again'])
  })

  it('an AI "yes" in force goes after the health "yes" it needs', async () => {
    await decision('health', 'healthProcessing', true, at(10))
    await decision('ai', 'aiLogging', true, at(11))
    await followServerRestore(db, restore)
    expect(await queuedIds()).toEqual(['health', 'ai'])
  })

  it('waiting decisions stay, between the others in the order they were written; a parked one stays parked', async () => {
    const outbox = createSyncOutboxRepository(db)
    const waiting = async (id: string, granted: boolean, day: number) => {
      await decision(id, 'healthProcessing', granted, at(day))
      for (const record of (await createConsentSyncRepository(db).getSyncRecords([id])).values()) await outbox.enqueue('consents', record, 'insert')
    }
    await waiting('yes-waiting', true, 10)
    await decision('no-sent', 'healthProcessing', false, at(11))
    await waiting('yes-last', true, 12)
    await outbox.park([{ table: 'consents', id: 'yes-waiting' }])
    await followServerRestore(db, restore)
    expect(await db.getAll('SELECT record_id, parked FROM sync_outbox ORDER BY sequence')).toEqual([
      { record_id: 'yes-waiting', parked: 1 },
      { record_id: 'no-sent', parked: 0 },
      { record_id: 'yes-last', parked: 0 },
    ])
  })

  it('a waiting decision keeps what it said about its order: how far this phone had downloaded, and this phone\'s time (RF-226)', async () => {
    let ids = 0
    const answer = (granted: boolean, recordedAt: string) =>
      createOnboardingRepository(db).recordHealthDecision({ granted, version: '1.0-eu', market: 'eu', language: 'en', recordedAt, newId: () => `c${(ids += 1)}` })
    // Later than `since`, so following the restore moves the position back.
    await setState('cursor.consents', `2026-12-21T08:00:00.123456Z,${noId}`)
    await answer(true, at(24))
    // The clock was set back.
    await answer(false, at(22))
    const fields = async () => ({
      waiting: (await queue('consents')).map(({ originalStamp, record: { granted, madeAfter, phoneDecidedAt } }) => ({ originalStamp, granted, madeAfter, phoneDecidedAt })),
      stored: await db.getAll('SELECT made_after, phone_decided_at FROM consents ORDER BY rowid'),
    })
    const asAnswered = {
      waiting: [
        { originalStamp: null, granted: true, madeAfter: '2026-12-21T08:00:00.123456Z', phoneDecidedAt: at(24) },
        { originalStamp: null, granted: false, madeAfter: '2026-12-21T08:00:00.123456Z', phoneDecidedAt: '2026-12-24T09:00:00.001Z' },
      ],
      stored: [
        { made_after: '2026-12-21T08:00:00.123456Z', phone_decided_at: at(24) },
        { made_after: '2026-12-21T08:00:00.123456Z', phone_decided_at: '2026-12-24T09:00:00.001Z' },
      ],
    }
    expect(await fields()).toEqual(asAnswered)
    await followServerRestore(db, restore)
    expect(await stateOf('cursor.consents')).toBe(sincePosition)
    expect(await fields()).toEqual(asAnswered)
  })
})

// A copy of a setup answer is older than anything a person answered since: it only fills a gap.
describe('the one-time setup copies', () => {
  const oldest = '1970-01-01T00:00:00+00:00'
  const profileId = '11111111-1111-4111-8111-111111111111'
  const options = { updatedAt: phoneTime, newId: () => 'copy' }
  const finishSetup = (answers: object) => createOnboardingRepository(db).saveState({ currentStep: 'done', answers: JSON.stringify(answers), completedAt: phoneTime, updatedAt: phoneTime })
  const holdProfile = () =>
    saveSetupProfile(createOnboardingRepository(db), { id: profileId, birthYear: 1960, sex: null, heightCm: 170, wheelchair: null, region: null, language: null, hideWeight: false },
      phoneTime,
    )
  const copies: Record<string, () => Promise<unknown>> = {
    tobacco: async () => {
      await withHealthYes(() => createTobaccoRepository(db).saveOnboardingCopy({ status: 'current', quitDate: null, products: [], smokingAtHome: null, answeredOn: null, stoppedAgo: null }, options))
      await createTobaccoRepository(db).settleOnboardingCopy()
    },
    profile: async () => {
      await holdProfile()
      await createProfileRepository(db).settleOnboardingCopy()
    },
    setup_answers: async () => {
      await finishSetup({ alcohol: 'yes' })
      await withHealthYes(() => createSetupAnswersRepository(db).settleSetupAnswers(options))
    },
    review_days: async () => {
      await finishSetup({ rhythm: { reviewDay: 'sat' } })
      await createReviewDaysRepository(db).settleReviewDay(options)
    },
  }

  /** A real answer over the copy that waits: a change of the same row. */
  const edits: Record<string, () => Promise<unknown>> = {
    tobacco: () => withHealthYes(() => createTobaccoRepository(db).save({ status: 'quitting', quitDate: '2026-12-20', products: [], smokingAtHome: null, answeredOn: null, stoppedAgo: null }, options)),
    profile: () => createProfileRepository(db).save({ heightCm: 171 }, options),
    setup_answers: () =>
      createOnboardingRepository(db).saveState(
        { currentStep: 'done', answers: '{}', completedAt: phoneTime, updatedAt: phoneTime },
        { setupChoices: { choices: { alcohol: 'noOrRarely' }, newId: () => 'x' } },
      ),
    review_days: async () => {
      const [first] = await createReviewDaysRepository(db).load()
      await createReviewDaysRepository(db).change({ fromDay: first?.fromDay ?? '', day: 'mon' }, { ...options, newId: () => 'day-before' })
    },
  }

  describe.each(Object.keys(copies))('%s', (table) => {
    it('has the oldest stamp from the start, and keeps it when a restore is followed while it waits', async () => {
      await copies[table]?.()
      expect(await queue()).toMatchObject([{ table, operation: 'insert', originalStamp: oldest }])
      await followServerRestore(db, restore)
      expect(await queue()).toMatchObject([{ table, operation: 'insert', originalStamp: oldest }])
    })

    it('has it after a restore too', async () => {
      await followServerRestore(db, restore)
      await copies[table]?.()
      expect(await queue()).toMatchObject([{ table, operation: 'insert', originalStamp: oldest }])
    })

    it('loses it with a real answer, which counts as new also after a restore', async () => {
      await copies[table]?.()
      await edits[table]?.()
      const entry = { table, operation: 'insert', originalStamp: null }
      expect((await queue()).filter(({ id }) => id === (table === 'profile' ? profileId : 'copy'))).toMatchObject([entry])
      await followServerRestore(db, restore)
      expect((await queue()).filter(({ id }) => id === (table === 'profile' ? profileId : 'copy'))).toMatchObject([entry])
    })
  })

  it('a profile copy the person edited before it was queued has none', async () => {
    await holdProfile()
    await createProfileRepository(db).save({ heightCm: 171 }, options)
    await createProfileRepository(db).settleOnboardingCopy()
    expect(await queue()).toMatchObject([{ table: 'profile', operation: 'insert', originalStamp: null, record: { heightCm: 171 } }])
  })
})

it('a profile change that waits goes with the whole row: the server may have lost it (RF-252)', async () => {
  const row = { id: 'p1', deleted: false, birthYear: 1960, sex: null, heightCm: 170, wheelchair: true, typicalDay: 'desk', region: 'GB', language: 'en', hideWeight: true } as const
  const profile = createProfileRepository(db)
  await profile.putSyncRecords([{ ...row, updatedAt: '2026-12-01T09:00:00+00:00', deviceId: null }])
  await profile.save({ heightCm: 171 }, { updatedAt: phoneTime, newId: () => 'x' })
  expect((await queue())[0]?.record).not.toHaveProperty('birthYear')
  await followServerRestore(db, restore)
  expect(await queue()).toMatchObject([{ id: 'p1', operation: 'insert', originalStamp: null, record: { ...row, heightCm: 171 } }])
})

it('a weekly answer that waits goes with the whole week: the server may have lost it (RF-321)', async () => {
  const row = { id: 'w1', deleted: false, weekStart: '2026-12-13', socialDays: 3, callShare: 0.5, strengthDays: 1, sittingHours: null, tvHours: 2, cigarettes: null, completedAt: null } as const
  const weekly = createWeeklyAnswersRepository(db)
  await weekly.putSyncRecords([{ ...row, updatedAt: '2026-12-01T09:00:00+00:00', deviceId: null }])
  await withHealthYes(() => weekly.saveAnswers(row.weekStart, { tvHours: 1 }, { updatedAt: phoneTime, newId: () => 'x' }))
  expect((await queue())[0]?.record).not.toHaveProperty('strengthDays')
  await followServerRestore(db, restore)
  expect(await queue()).toMatchObject([{ id: 'w1', operation: 'insert', originalStamp: null, record: { ...row, tvHours: 1 } }])
})

it('a tobacco change that waits goes with the whole row: the server may have lost it (RF-326)', async () => {
  const tobacco = createTobaccoRepository(db)
  const row = { id: 't-1', deleted: false, status: 'quitting', quitDate: '2026-12-20', products: ['vape'], smokingAtHome: true, answeredOn: '2026-11-20', stoppedAgo: null } as const
  await tobacco.putSyncRecords([{ ...row, products: [...row.products], updatedAt: '2026-12-01T09:00:00+00:00', deviceId: null }])
  await withHealthYes(() => tobacco.edit((current) => ({ ...current, smokingAtHome: false }), { updatedAt: phoneTime }))
  await followServerRestore(db, restore)
  expect((await queue()).filter(({ table }) => table === 'tobacco')).toMatchObject([{ operation: 'insert', originalStamp: null }])
  const [entry] = await db.getAll<{ record: string }>("SELECT record FROM sync_outbox WHERE table_name = 'tobacco'")
  expect(JSON.parse(entry?.record ?? '{}')).toMatchObject({ ...row, smokingAtHome: false })
})

it('a profile that went up as a setup copy goes again as a whole row after a restore (RF-217)', async () => {
  const row = { id: 'p1', deleted: false, deviceId: null, birthYear: 1960, sex: null, heightCm: 170, wheelchair: null, typicalDay: null, region: null, language: null, hideWeight: false } as const
  await createProfileRepository(db).putSyncRecords([{ ...row, updatedAt: after }])
  await followServerRestore(db, restore)
  expect(await queue()).toMatchObject([{ id: 'p1', operation: 'insert', originalStamp: after, record: row }])
})

describe('with a full queue to send again', () => {
  beforeEach(async () => {
    await pulled(checkIn('a', '2026-12-18', after, night), checkIn('b', '2026-12-19', after, { sleepCleared: true }))
    await createProfileRepository(db).putSyncRecords([
      { id: 'p1', updatedAt: after, deleted: false, deviceId: null, birthYear: 1960, sex: null, heightCm: 170, wheelchair: true, typicalDay: null, region: null, language: null, hideWeight: false },
    ])
    await followServerRestore(db, restore)
  })

  it('"Delete my health information" takes the health rows off it and the wheelchair answer out; the restore ids stay', async () => {
    expect(await createSyncOutboxRepository(db).unsyncedCount()).toBe(3)
    await eraseHealthData(db, { at: phoneTime, serverErasePending: true })
    expect(await queue()).toMatchObject([{ id: 'p1', originalStamp: after, record: { heightCm: 170 } }])
    expect((await queue())[0]?.record).not.toHaveProperty('wheelchair')
    expect(await readKnownRestores(db)).toEqual(['r1'])
    expect(JSON.stringify(await everything())).not.toContain('"sleep_cleared":1')
    expect(JSON.stringify(await everything())).not.toContain('sleepCleared')
  })

  it('the export has neither the restore ids nor the original stamps, nor that a night was removed', async () => {
    const text = JSON.stringify(await exportLocalData(db))
    expect(text).toContain('2026-12-18')
    expect(text).not.toContain('original_stamp')
    expect(text).not.toContain('sleep_cleared')
    expect(text).toContain('sleep_start')
    expect(text).not.toContain(serverRestoresKey)
  })

  it('the sign-out count has every row', async () => {
    expect(await createSyncOutboxRepository(db).unsyncedCounts()).toEqual({ waiting: 3, parked: 0 })
  })
})

// RF-267: the backup may be from before the other phone logged, and then the server's "no" is not to be trusted.
describe('the days with a meal log', () => {
  const lunch = { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 0, source: 'photo' as const }
  const marks = () => db.getAll('SELECT id, logged_on_other_phone AS mark FROM food_days ORDER BY id')
  const logTwoDays = async () => {
    const foodDays = createFoodDayRepository(db)
    for (const [id, day] of [['food-1', '2026-12-18'], ['food-2', '2026-12-21']] as const) {
      await foodDays.addLog(day, lunch, { updatedAt: phoneTime, newId: () => id, deviceId: 'phone-a' })
    }
    await foodDays.markDeleted(['food-1'])
  }

  it('are marked once more when another phone uses the account, deleted ones not', async () => {
    await markOtherPhoneSeen(db)
    await logTwoDays()
    expect(await marks()).toEqual([{ id: 'food-1', mark: 0 }, { id: 'food-2', mark: 0 }])
    expect(await followServerRestore(db, restore)).toBe(true)
    expect(await marks()).toEqual([{ id: 'food-1', mark: 0 }, { id: 'food-2', mark: 1 }])
  })

  it('stay as they are with one phone, and when the restore is not followed', async () => {
    await logTwoDays()
    expect(await followServerRestore(db, restore)).toBe(true)
    expect(await marks()).toEqual([{ id: 'food-1', mark: 0 }, { id: 'food-2', mark: 0 }])
    await db.run("INSERT INTO sync_state (key, value) VALUES ('otherPhoneSeen', '1')")
    expect(await followServerRestore(db, { current: null, restores: [] })).toBe(false)
    expect(await marks()).toEqual([{ id: 'food-1', mark: 0 }, { id: 'food-2', mark: 0 }])
  })
})
