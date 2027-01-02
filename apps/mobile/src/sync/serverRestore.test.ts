/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import { createOnboardingRepository, followServerRestore, resentTables } from '@tothe100/platform-storage'
import { SyncTransportError, type RpcCaller, type RpcFunction } from '@tothe100/platform-sync'
import { createReviewDaysStore } from '../reviewDaysStore'
import { appPullTables, createAppSync } from './appSync'
import { checkInAsStored } from './checkInServerRules'
import { storeSyncedHealthYes } from '../healthConsentTestHarness'
import { openTestDatabase } from './testDatabase'

// What phones do after the server was restored from a backup (architecture 5.3.12), with the app's real sync and phone
// tables. The server is a stand-in with the rules of 20270109100000_server_restore.sql that matter here.

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-12-26T10:00:00.000Z')
const saved = () => ({ updatedAt: now().toISOString(), newId })
const [day1, day2, day3, day4] = ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'] as const

const auth: AuthService = {
  sendEmailCode: async () => 'sent',
  verifyEmailCode: async () => 'signedIn',
  signInWithProvider: async () => 'unavailable',
  hasProvider: () => false,
  current: async () => ({ userId: 'user-1' }),
  storedUserId: async () => 'user-1',
  currentSession: async () => ({ userId: 'user-1', accessToken: 'token' }),
  onChange: () => () => undefined,
  signOut: async () => undefined,
}

type Row = Record<string, unknown> & { id: string; updated_at: string; deleted: boolean }
type Change = { op: 'insert' | 'update'; record: Row; original_stamp?: string }
type Answer = Awaited<ReturnType<RpcCaller>>

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isRow = (value: unknown): value is Row => isObject(value) && typeof value.id === 'string' && typeof value.updated_at === 'string' && typeof value.deleted === 'boolean'
// Sleep times from before they synced go alone (RF-227).
const isSleepImport = (value: unknown) => isObject(value) && typeof value.id === 'string' && value.sleep_only_if_empty === true
const isChange = (value: unknown): value is Change =>
  isObject(value) && (value.op === 'insert' || value.op === 'update') && (isRow(value.record) || (value.op === 'update' && isSleepImport(value.record))) && (value.original_stamp === undefined || typeof value.original_stamp === 'string')
const readChanges = (value: unknown): Change[] => {
  if (!Array.isArray(value) || !value.every(isChange)) throw new Error('Not a list of changes')
  return value
}

it('the stand-in server refuses a malformed change', () => {
  const change = { op: 'insert', record: { id: 'a', updated_at: 't', deleted: false } }
  expect(readChanges([change, { ...change, original_stamp: 't' }])).toHaveLength(2)
  for (const malformed of [undefined, [{ ...change, op: 'delete' }], [change, { op: 'insert' }], [{ ...change, original_stamp: 1 }], [{ op: 'insert', record: { id: 'a' } }]]) {
    expect(() => readChanges(malformed)).toThrow('Not a list of changes')
  }
})

const notHealth = ['user_settings', 'consents', 'events', 'profile', 'review_days']
const refusal = (code: string, message: string, details = ''): Answer => ({ data: null, error: { code, message, details } })

const naturalKeys: Record<string, string> = { checkins: 'day', health_daily: 'day', tobacco: 'singleRow', profile: 'singleRow', setup_answers: 'question', review_days: 'from_day' }

const createServer = () => {
  let tables: Record<string, Row[]> = {}
  let clock = 0
  let restores: { id: string; since: string }[] = []
  const originals = new Map<string, { original: string; storedAt: string }>()
  const calls: { fn: RpcFunction; table: string; restoreId: unknown; cursor: unknown; code: string | undefined }[] = []
  const server = {
    epoch: 0,
    agreed: true,
    erases: true,
    /** The opened server that nobody prepared: it refuses with no current restore. */
    unprepared: false,
    keepsRefusing: false,
    /** Deletes of this row are refused as invalid. */
    refusesDeleteOf: null as string | null,
    afterCall: null as ((fn: RpcFunction, table: string) => Promise<void>) | null,
  }
  const stamp = () => `2026-12-26T10:${String(Math.floor((clock += 1) / 60)).padStart(2, '0')}:${String(clock % 60).padStart(2, '0')}.000001+00:00`
  const rowsOf = (table: string) => (tables[table] ??= [])
  const versionOf = (row: Row) => {
    const kept = originals.get(row.id)
    return kept?.storedAt === row.updated_at ? kept.original : row.updated_at
  }
  const isNewer = (a: string, b: string) => Date.parse(a) > Date.parse(b)

  const store = (table: string, { op, record, original_stamp: original }: Change) => {
    const rows = rowsOf(table)
    const sameId = rows.find(({ id }) => id === record.id)
    // The live row with the same natural key.
    const key = naturalKeys[table]
    const isSameKey = (row: Row) => key === 'singleRow' || (key !== undefined && row[key] === record[key])
    const before = sameId ?? (record.deleted ? undefined : rows.find((row) => !row.deleted && isSameKey(row)))
    if (op === 'update' && original !== undefined) return 'invalid'
    // At most 14 days after today.
    if (table === 'review_days' && !record.deleted && String(record.from_day) > '2027-01-09') return 'invalid'
    if (!sameId && op === 'update') return 'dropped'
    const keeps = before?.deleted || (before && original !== undefined && !record.deleted && !isNewer(original, versionOf(before)))
    if (before && keeps) {
      // An older row that loses still fills a night nobody cleared, or says that it was cleared.
      if (before.deleted || !(record.sleep_end || record.sleep_cleared) || before.sleep_end || before.sleep_cleared) return before
      const version = versionOf(before)
      Object.assign(before, { sleep_start: record.sleep_start, sleep_end: record.sleep_end, sleep_cleared: record.sleep_end ? null : true, updated_at: stamp() })
      originals.set(before.id, { original: version, storedAt: before.updated_at })
      return before
    }
    const columns = table === 'checkins' ? { sleep_start: null, sleep_end: null, sleep_cleared: null } : {}
    const row: Row = { ...columns, ...before, ...(table === 'checkins' ? checkInAsStored(before, record) : record), id: before?.id ?? record.id, updated_at: stamp() }
    // As private.keep_saved_sleep_times: times that may only fill an empty night.
    if (record.sleep_only_if_empty && (before?.sleep_end || before?.sleep_cleared)) Object.assign(row, { sleep_start: before.sleep_start, sleep_end: before.sleep_end })
    delete row.sleep_only_if_empty
    if (table === 'checkins') row.sleep_cleared = !row.sleep_end && (record.sleep_cleared || before?.sleep_end || before?.sleep_cleared) ? true : null
    // As private.keep_weight_deleted (20270113100000).
    if (table === 'health_daily') {
      row.weight_deleted = record.weight_deleted || before?.weight_deleted ? true : null
      if (row.weight_deleted) Object.assign(row, { weight_kg: null, deleted: false })
    }
    tables[table] = [...rows.filter(({ id }) => id !== row.id), row]
    if (original !== undefined) originals.set(row.id, { original, storedAt: row.updated_at })
    return row
  }

  const answer = (fn: RpcFunction, args: Record<string, unknown>): Answer => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: server.epoch, erased_at: null }], error: null }
    if (fn === 'erase_my_health_data') return server.erases ? { data: [], error: null } : { data: null, error: { status: 503 } }
    const table = String(args.p_table)
    const current = server.unprepared ? null : (restores.at(-1)?.id ?? null)
    if (server.keepsRefusing || (args.p_restore_id ?? null) !== current) return refusal('PT410', 'server_restored', JSON.stringify({ current, restores: server.unprepared ? [] : restores }))
    if (!notHealth.includes(table)) {
      if (Number(args.p_health_epoch) > server.epoch) return refusal('PT412', 'health_epoch_ahead', String(server.epoch))
      if (!server.agreed) return refusal('PT403', 'consent_required')
    }
    if (fn === 'sync_push') {
      const result = { accepted: [] as Row[], dropped: [] as string[], rejected: [] as { id: string; reason: string }[], rekeyed: [] as { from_id: string; record: Row }[] }
      for (const change of readChanges(args.p_records)) {
        const stored = change.record.deleted && change.record.id === server.refusesDeleteOf ? 'invalid' : store(table, change)
        if (stored === 'dropped') result.dropped.push(change.record.id)
        else if (stored === 'invalid') result.rejected.push({ id: change.record.id, reason: stored })
        else if (stored.id === change.record.id) result.accepted.push(stored)
        else result.rekeyed.push({ from_id: change.record.id, record: stored })
      }
      return { data: result, error: null }
    }
    const from = String(args.p_cursor ?? '').split(',')[0] ?? ''
    const records = rowsOf(table).filter((row) => from === '' || isNewer(row.updated_at, from)).sort((a, b) => a.updated_at.localeCompare(b.updated_at))
    const last = records.at(-1)
    return { data: { records, next_cursor: last ? `${last.updated_at.replace('+00:00', 'Z')},${last.id}` : (args.p_cursor ?? null), has_more: false }, error: null }
  }

  const rpc: RpcCaller = async (fn, args) => {
    const result = answer(fn, args)
    calls.push({ fn, table: String(args.p_table ?? ''), restoreId: args.p_restore_id, cursor: args.p_cursor, code: result.error?.code })
    await server.afterCall?.(fn, String(args.p_table ?? ''))
    return result
  }
  return Object.assign(server, {
    rpc,
    calls,
    backUp: () => ({ tables: structuredClone(tables), since: stamp() }),
    restore: (id: string, backup: { tables: Record<string, Row[]>; since: string }) => {
      tables = structuredClone(backup.tables)
      originals.clear()
      restores = [...restores, { id, since: backup.since }]
    },
    rows: rowsOf,
    refusalDetail: () => ({ current: restores.at(-1)?.id ?? null, restores }),
    days: () => Object.fromEntries(rowsOf('checkins').filter(({ deleted }) => !deleted).map(({ day, mood }) => [String(day), mood]).sort()),
  })
}

type Server = ReturnType<typeof createServer>

const opened: { stop: () => void }[] = []
afterEach(() => opened.splice(0).forEach((sync) => sync.stop()))

const openPhone = async (server: Server, hasHealthConsent: () => Promise<boolean> = async () => true) => {
  const db = await openTestDatabase()
  const sync = await createAppSync({
    db,
    backend: { auth, rpc: server.rpc },
    hasHealthConsent,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
  })
  opened.push(sync)
  return {
    db,
    sync,
    save: (day: string, mood: 1 | 2 | 3 | 4 | 5) => sync.checkIns.saveAnswers(day, { mood }, saved()),
    days: async () =>
      Object.fromEntries((await db.getAll<{ day: string; mood: number }>('SELECT day, mood FROM checkins WHERE deleted = 0 ORDER BY day')).map(({ day, mood }) => [day, mood])),
    /** A decision as the app records it, waiting for the server. */
    decide: (granted: boolean, recordedAt = now().toISOString()) =>
      createOnboardingRepository(db, { onRecordChanged: sync.onRecordChanged }).recordHealthDecision({ granted, version: '1.0-eu', market: 'eu', language: 'en', recordedAt, newId }),
    waiting: () => db.getAll<{ table_name: string; parked: number; rejections: number }>('SELECT table_name, parked, rejections FROM sync_outbox ORDER BY sequence'),
  }
}

/** Three days synced, the first of them in the backup; the server then loses the other two. */
const lostTwoDays = async () => {
  const server = createServer()
  const phone = await openPhone(server)
  await phone.save(day1, 1)
  await phone.sync.syncNow()
  const backup = server.backUp()
  await phone.save(day2, 2)
  await phone.save(day3, 3)
  await phone.sync.syncNow()
  server.restore('r1', backup)
  expect(server.days()).toEqual({ [day1]: 1 })
  server.calls.length = 0
  return { server, phone, backup }
}

const all = { [day1]: 1, [day2]: 2, [day3]: 3 }

describe('no lost day', () => {
  it('on a quiet pass', async () => {
    const { server, phone } = await lostTwoDays()
    expect(await phone.sync.syncNow()).toMatchObject({ status: 'complete' })
    expect([server.days(), await phone.days()]).toEqual([all, all])
    expect(await phone.waiting()).toEqual([])
    // One refusal, then every request carries the new id.
    expect(server.calls.filter(({ code }) => code === 'PT410')).toHaveLength(1)
    // And a second pass is an ordinary one.
    server.calls.length = 0
    await phone.sync.syncNow()
    expect(server.calls.filter(({ fn, code }) => fn === 'sync_push' || code !== undefined)).toEqual([])
  })

  it('after an edit of a day the server lost, and one it kept', async () => {
    const { server, phone } = await lostTwoDays()
    await phone.save(day3, 5)
    await phone.save(day1, 4)
    await phone.sync.syncNow()
    const edited = { ...all, [day1]: 4, [day3]: 5 }
    expect([server.days(), await phone.days()]).toEqual([edited, edited])
  })

  // The change alone would make a day without the other answers (RF-312).
  it('after another answer to a day the server lost: the whole day goes', async () => {
    const { server, phone } = await lostTwoDays()
    await phone.sync.checkIns.saveAnswers(day3, { rested: 4 }, saved())
    await phone.sync.syncNow()
    expect(server.rows('checkins').filter((row) => row.day === day3)).toMatchObject([{ mood: 3, rested: 4 }])
    expect(await phone.days()).toEqual(all)
  })

  it.each([['the newer phone first', true], ['the older phone first', false]])('two phones with two versions, %s: the newer version wins on both', async (_name, newerFirst) => {
    const server = createServer()
    const [older, newer] = [await openPhone(server), await openPhone(server)]
    const backup = server.backUp()
    await older.save(day1, 2)
    await older.sync.syncNow()
    await newer.sync.syncNow()
    await newer.save(day1, 3)
    await newer.sync.syncNow()
    server.restore('r1', backup)
    for (const phone of newerFirst ? [newer, older, newer] : [older, newer, older]) await phone.sync.syncNow()
    expect([server.days(), await older.days(), await newer.days()]).toEqual([{ [day1]: 3 }, { [day1]: 3 }, { [day1]: 3 }])
  })

  // The day was deleted and entered again before the restore, which brings the deleted row back under its old id. The server
  // refuses the delete, so the new row lands on the old one while the delete still waits here.
  it('the older version that landed on a row with a waiting delete is not sent as a new edit over a newer one', async () => {
    const server = createServer()
    const [older, newer] = [await openPhone(server), await openPhone(server)]
    await older.save(day1, 1)
    await older.sync.syncNow()
    const backup = server.backUp()
    const deletedId = server.rows('checkins')[0]?.id ?? null
    await older.sync.checkIns.deleteDay(day1, saved())
    await older.save(day1, 2)
    await older.sync.syncNow()
    await newer.sync.syncNow()
    await newer.save(day1, 3)
    await newer.sync.syncNow()
    server.restore('r1', backup)
    server.refusesDeleteOf = deletedId
    await older.sync.syncNow()
    expect(server.days()).toEqual({ [day1]: 2 })
    for (const phone of [newer, older, newer]) await phone.sync.syncNow()
    expect([server.days(), await older.days(), await newer.days()]).toEqual([{ [day1]: 3 }, { [day1]: 3 }, { [day1]: 3 }])
    expect([await older.waiting(), await newer.waiting()]).toEqual([[], []])
  })

  it('a day deleted after the backup stays deleted', async () => {
    const { server, phone } = await lostTwoDays()
    const other = await openPhone(server)
    await phone.sync.syncNow()
    await other.sync.syncNow()
    const backup = server.backUp()
    await phone.db.run("UPDATE checkins SET deleted = 1, updated_at = '2026-12-26T10:59:59+00:00' WHERE day = ?", [day2])
    server.restore('r2', backup)
    await phone.sync.syncNow()
    await other.sync.syncNow()
    const left = { [day1]: 1, [day3]: 3 }
    expect([server.days(), await phone.days(), await other.days()]).toEqual([left, left, left])
  })
})

// RF-312 part 3. The log gives A's copy of the day the phone's own time, which must not count as the age of its other answers.
describe('a log that waited while the server was restored', () => {
  const logOn = async ({ sync: { foodDays, deviceId } }: Awaited<ReturnType<typeof openPhone>>) =>
    foodDays.addLog(day1, { goodGroups: ['fruit'], limitGroups: [], alcoholGrams: 20, source: 'photo' }, { ...saved(), deviceId, checkIn: { fillsDrinks: true, drinksFor: (grams) => grams / 10 } })
  const inAccount = (server: Server) => server.rows('checkins').filter(({ deleted }) => !deleted)
  /** Both phones have A's mood 1, B then saves 3 and sends it, A logs without having heard of it, and the server loses what came after the backup. */
  const setUp = async (isDayInBackup: boolean) => {
    const server = createServer()
    const [a, b] = [await openPhone(server), await openPhone(server)]
    await storeSyncedHealthYes(a.db)
    const empty = server.backUp()
    await a.save(day1, 1)
    await a.sync.syncNow()
    await b.sync.syncNow()
    const backup = isDayInBackup ? server.backUp() : empty
    await b.save(day1, 3)
    await b.sync.syncNow()
    await logOn(a)
    server.restore('r1', backup)
    return { server, a, b }
  }

  it.each([['a day the server lost', false], ['a day the backup has', true]])("%s: B's newer mood stays, and the log counts once", async (_name, isDayInBackup) => {
    const { server, a, b } = await setUp(isDayInBackup)
    for (const phone of [b, a, b, a]) await phone.sync.syncNow()
    const expected = { mood: 3, goodGroups: ['fruit'], drinks: 2, drinksFromLog: true }
    expect(inAccount(server)).toMatchObject([{ mood: 3, good_groups: ['fruit'], drinks: 2, drinks_from_log: true }])
    for (const phone of [a, b]) expect(await phone.sync.checkIns.loadDay(day1)).toMatchObject(expected)
    expect([await a.waiting(), await b.waiting()]).toEqual([[], []])
  })

  // Hirao's rule (c).
  it('the whole row goes under the time the server gave it, the change after it: both with the number, its mark and what was shown', async () => {
    const server = createServer()
    const a = await openPhone(server)
    await storeSyncedHealthYes(a.db)
    const empty = server.backUp()
    await a.save(day1, 1)
    await a.sync.syncNow()
    const stamp = server.rows('checkins')[0]!.updated_at
    // The second one is made on a row that has the phone's own time by then.
    await logOn(a)
    await logOn(a)
    await followServerRestore(a.db, { current: 'r1', restores: [{ id: 'r1', since: empty.since }] })
    const [entry] = await a.db.getAll<{ record: string; changes_after: string; original_stamp: string }>("SELECT record, changes_after, original_stamp FROM sync_outbox WHERE table_name = 'checkins'")
    expect(entry?.original_stamp).toBe(stamp)
    expect(JSON.parse(entry!.record)).toMatchObject({ mood: 1, goodGroups: ['fruit'], drinks: 4, drinksFromLog: true, drinksSeen: -2 })
    expect(JSON.parse(entry!.changes_after)).toMatchObject({ logGoodGroups: ['fruit'], drinks: 4, drinksFromLog: true, drinksSeen: -1 })
    expect(JSON.parse(entry!.changes_after)).not.toHaveProperty('mood')
  })

  it('a log and a correction made after the row was queued again are not lost', async () => {
    const { server, a, b } = await setUp(false)
    await b.sync.syncNow()
    await followServerRestore(a.db, { current: 'r1', restores: server.refusalDetail().restores })
    await logOn(a)
    await a.sync.checkIns.saveAnswers(day1, { rested: 4 }, { ...saved(), deviceId: a.sync.deviceId })
    for (const phone of [a, b, a]) await phone.sync.syncNow()
    for (const phone of [a, b]) expect(await phone.sync.checkIns.loadDay(day1)).toMatchObject({ mood: 3, rested: 4, goodGroups: ['fruit'], drinks: 4, drinksFromLog: true })
  })
})

// B confirmed a night that C never downloaded. C says nothing about the night, so nothing C sends may remove it.
describe('a night another phone confirmed', () => {
  const night = { sleepStart: '2026-12-22T22:00:00.000Z', sleepEnd: '2026-12-23T06:00:00.000Z' }
  type Phone = Awaited<ReturnType<typeof openPhone>>
  const nightOn = async ({ sync }: Phone) => {
    const record = await sync.checkIns.loadDay(day1)
    return record && { sleepStart: record.sleepStart, sleepEnd: record.sleepEnd }
  }
  const twoPhones = async () => {
    const server = createServer()
    const [b, c] = [await openPhone(server), await openPhone(server)]
    return { server, b, c, confirm: () => b.sync.checkIns.saveAnswers(day1, night, saved()) }
  }
  const expectNight = async (server: Server, phones: readonly Phone[], mood: number) => {
    expect(server.rows('checkins')).toMatchObject([{ mood, sleep_start: night.sleepStart, sleep_end: night.sleepEnd }])
    for (const phone of phones) expect(await nightOn(phone)).toEqual(night)
  }

  it.each([
    ['an edited day, B first', true, true],
    ['a new day, B first', false, true],
    ['an edited day, C first', true, false],
    ['a new day, C first', false, false],
  ])('stays when C has a waiting mood for %s', async (_name, isKnownDay, isBFirst) => {
    const { server, b, c, confirm } = await twoPhones()
    if (isKnownDay) {
      await b.save(day1, 1)
      await b.sync.syncNow()
      await c.sync.syncNow()
    }
    const backup = server.backUp()
    await confirm()
    await b.sync.syncNow()
    await c.save(day1, 4)
    server.restore('r1', backup)
    for (const phone of isBFirst ? [b, c, b] : [c, b, c]) await phone.sync.syncNow()
    await expectNight(server, [b, c], 4)
  })

  it.each([
    ['cleared before the restore, B first', true, true],
    ['cleared before the restore, C first', true, false],
    ['cleared offline, B first', false, true],
    ['cleared offline, C first', false, false],
  ])('stays cleared when C still has the times: %s', async (_name, isSent, isBFirst) => {
    const { server, b, c, confirm } = await twoPhones()
    const backup = server.backUp()
    await confirm()
    await b.sync.syncNow()
    await c.sync.syncNow()
    expect(await nightOn(c)).toEqual(night)
    const none = { sleepStart: null, sleepEnd: null }
    await b.sync.checkIns.saveAnswers(day1, none, saved())
    if (isSent) await b.sync.syncNow()
    server.restore('r1', backup)
    for (const phone of isBFirst ? [b, c, b, c] : [c, b, c, b]) await phone.sync.syncNow()
    expect(server.rows('checkins')).toMatchObject([{ sleep_start: null, sleep_end: null, sleep_cleared: true }])
    expect([await nightOn(b), await nightOn(c)]).toEqual([none, none])
  })

  // D has times for that night from before they synced. It sends them in a pass of its own, never in the one that sends its row
  // again: they make the row the newest one, and everything B changed in it before the restore would lose.
  it.each([['B', true], ['D', false]])('cleared before the restore stays cleared when D has older times it never sent, with the newer mood, %s back first', async (_first, isBFirst) => {
    const { server, b, c: d, confirm } = await twoPhones()
    const backup = server.backUp()
    await b.save(day1, 1)
    await b.sync.syncNow()
    await d.sync.syncNow()
    await d.db.run("UPDATE checkins SET sleep_start = '2026-12-22T23:30:00.000Z', sleep_end = '2026-12-23T05:00:00.000Z', sleep_sync = 2")
    await confirm()
    await b.sync.syncNow()
    const none = { sleepStart: null, sleepEnd: null }
    await b.sync.checkIns.saveAnswers(day1, { mood: 4, ...none }, saved())
    await b.sync.syncNow()
    server.restore('r1', backup)
    for (const phone of isBFirst ? [b, d, b, d] : [d, b, d, b]) await phone.sync.syncNow()
    expect(server.rows('checkins')).toMatchObject([{ mood: 4, sleep_start: null, sleep_end: null, sleep_cleared: true }])
    expect([await nightOn(b), await nightOn(d)]).toEqual([none, none])
    expect([await b.days(), await d.days()]).toEqual([{ [day1]: 4 }, { [day1]: 4 }])
  })

  it('older times that D never sent still reach the account after a restore, one pass later', async () => {
    const { server, b, c: d } = await twoPhones()
    const backup = server.backUp()
    await b.save(day1, 1)
    await b.sync.syncNow()
    await d.sync.syncNow()
    await d.db.run('UPDATE checkins SET sleep_start = ?, sleep_end = ?, sleep_sync = 2', [night.sleepStart, night.sleepEnd])
    server.restore('r1', backup)
    await d.sync.syncNow()
    expect(server.rows('checkins')).toMatchObject([{ mood: 1, sleep_end: null }])
    expect(await d.sync.checkIns.hasSleepTimesToSend()).toBe(true)
    for (const phone of [d, b]) await phone.sync.syncNow()
    await expectNight(server, [b, d], 1)
  })

  it('stays cleared when the phone that cleared it loses to a newer mood, and a third still has the times', async () => {
    const { server, b, c, confirm } = await twoPhones()
    const d = await openPhone(server)
    const backup = server.backUp()
    await confirm()
    await b.sync.syncNow()
    await d.sync.syncNow()
    const none = { sleepStart: null, sleepEnd: null }
    await b.sync.checkIns.saveAnswers(day1, none, saved())
    await b.sync.syncNow()
    await c.save(day1, 4)
    server.restore('r1', backup)
    for (const phone of [c, b, d, c, b]) await phone.sync.syncNow()
    expect(server.rows('checkins')).toMatchObject([{ mood: 4, sleep_end: null, sleep_cleared: true }])
    expect([await nightOn(b), await nightOn(c), await nightOn(d)]).toEqual([none, none, none])
  })

  it('stays when C edits a row between queueing it again and sending it', async () => {
    const { server, b, c, confirm } = await twoPhones()
    const backup = server.backUp()
    await c.save(day1, 1)
    await c.sync.syncNow()
    await b.sync.syncNow()
    await confirm()
    await b.sync.syncNow()
    server.restore('r1', backup)
    await b.sync.syncNow()
    // The app stops after the recovery; the person changes the mood before the next pass.
    expect(await followServerRestore(c.db, server.refusalDetail())).toBe(true)
    await c.save(day1, 4)
    for (const phone of [c, b]) await phone.sync.syncNow()
    await expectNight(server, [b, c], 4)
  })
})

// What happens today, not what should: RF-320 must turn "D back first" around (architecture 5.3.12, section 14, PR 2, choice 7).
// The backup still has the answer. D never heard that B removed it, and any other waiting change of D makes the day the newest.
describe('LIMIT until RF-320: an answer that the person removed comes back when a phone with any waiting change is back first', () => {
  const night = { sleepStart: '2026-12-22T22:00:00.000Z', sleepEnd: '2026-12-23T06:00:00.000Z' }
  const removals = [
    { name: 'sleep times', given: { mood: 1, ...night }, removed: { sleepStart: null, sleepEnd: null }, waiting: { mood: 4 } },
    { name: 'a mood', given: { mood: 1, ...night }, removed: { mood: null }, waiting: { rested: 4 } },
  ] as const

  it.each(removals.flatMap((removal) => [{ ...removal, first: 'D', comesBack: true }, { ...removal, first: 'B', comesBack: false }]))(
    '$name, $first back first: comes back $comesBack',
    async ({ given, removed, waiting, first, comesBack }) => {
      const server = createServer()
      const [b, d] = [await openPhone(server), await openPhone(server)]
      await b.sync.checkIns.saveAnswers(day1, given, saved())
      await b.sync.syncNow()
      await d.sync.syncNow()
      const backup = server.backUp()
      await b.sync.checkIns.saveAnswers(day1, removed, saved())
      await b.sync.syncNow()
      await d.sync.checkIns.saveAnswers(day1, waiting, saved())
      server.restore('r1', backup)
      for (const phone of first === 'D' ? [d, b, d, b] : [b, d, b, d]) await phone.sync.syncNow()
      const expected = { ...given, ...(comesBack ? {} : removed), ...waiting }
      for (const phone of [b, d]) expect(await phone.sync.checkIns.loadDay(day1)).toMatchObject(expected)
      expect(server.rows('checkins')).toMatchObject([{ mood: expected.mood, sleep_end: expected.sleepEnd }])
      expect([await b.waiting(), await d.waiting()]).toEqual([[], []])
    },
  )
})

// A deletes the weight after the backup, so the restored server has neither the weight nor that it was deleted.
describe('a weight from the health app', () => {
  type Phone = Awaited<ReturnType<typeof openPhone>>
  const copy = async ({ db, sync }: Phone, day: string, kg: number) => {
    await storeSyncedHealthYes(db)
    return sync.healthWeights.settleReading({ weights: [{ day, kg }], fromDay: '2026-12-01', toDay: day4, isAllowed: true }, { ...saved(), today: day4, arePastDaysSaved: true })
  }
  const expectEverywhere = async (server: Server, phones: readonly Phone[], row: object, onPhone: object) => {
    expect(server.rows('health_daily')).toMatchObject([row])
    for (const phone of phones) expect(await phone.sync.healthWeights.load()).toEqual(onPhone)
  }
  const deletedDay = { weights: [], replacedDays: [], deletedDays: [day2] }

  const cases = ['B only has the old copy', 'B has a corrected number waiting', "A never stored the server's answer to its deletion", 'B has the day under another id'].flatMap((state) =>
    [true, false].map((isAFirst) => [state, isAFirst ? 'A' : 'B', isAFirst] as const),
  )
  it.each(cases)('deleted on A stays deleted: %s, %s back first', async (state, _first, isAFirst) => {
    const server = createServer()
    const [a, b] = [await openPhone(server), await openPhone(server)]
    const backup = server.backUp()
    await copy(b, day2, 71.4)
    await b.sync.syncNow()
    await a.sync.syncNow()
    expect(await a.sync.healthWeights.deleteWeight(day2, saved())).toBe(true)
    await a.sync.syncNow()
    if (state === 'B has a corrected number waiting') await copy(b, day2, 71.9)
    if (state.startsWith('A never stored')) await a.db.run('UPDATE health_daily SET updated_at = ?', [now().toISOString()])
    if (state === 'B has the day under another id') await b.db.run('UPDATE health_daily SET id = ?', [newId()])
    server.restore('r1', backup)
    for (const phone of isAFirst ? [a, b, a, b] : [b, a, b, a]) await phone.sync.syncNow()
    await expectEverywhere(server, [a, b], { day: day2, weight_kg: null, weight_deleted: true }, deletedDay)
    // The health app still has the number.
    for (const phone of [a, b]) expect((await copy(phone, day2, 71.4)).isChanged).toBe(false)
  })

  // The backup has the first weight. B is offline when it saves the new one, so it doesn't know that A deleted the day.
  it.each([['A', true], ['B', false]])('deleted on A, then a new one saved on B: deleted everywhere, a typed weight stays, %s back first', async (_first, isAFirst) => {
    const server = createServer()
    const [a, b] = [await openPhone(server), await openPhone(server)]
    await copy(b, day2, 71.4)
    await b.sync.syncNow()
    await a.sync.syncNow()
    const backup = server.backUp()
    await b.sync.periodicAnswers.saveAnswer({ answerType: 'weight', answeredOn: day2, value: 72.4, itemAnswers: null }, saved())
    await b.sync.syncNow()
    expect(await a.sync.healthWeights.deleteWeight(day2, saved())).toBe(true)
    await a.sync.syncNow()
    expect((await copy(b, day2, 71.9)).isChanged).toBe(true)
    server.restore('r1', backup)
    expect(server.rows('health_daily')).toMatchObject([{ day: day2, weight_kg: 71.4 }])
    expect(server.rows('periodic_answers')).toEqual([])
    for (const phone of isAFirst ? [a, b, a, b] : [b, a, b, a]) await phone.sync.syncNow()
    await expectEverywhere(server, [a, b], { day: day2, weight_kg: null, weight_deleted: true }, deletedDay)
    expect(server.rows('periodic_answers')).toMatchObject([{ answered_on: day2, value: 72.4, deleted: false }])
    for (const phone of [a, b]) expect(await phone.sync.periodicAnswers.listAnswers(day1)).toMatchObject([{ answerType: 'weight', answeredOn: day2, value: 72.4 }])
  })

  it.each([['A', true], ['B', false]])('replaced on A by a newer one: both phones and the server have only the newer, %s back first', async (_first, isAFirst) => {
    const server = createServer()
    const [a, b] = [await openPhone(server), await openPhone(server)]
    const backup = server.backUp()
    await copy(b, day2, 71.4)
    await b.sync.syncNow()
    await a.sync.syncNow()
    await copy(a, day3, 70.9)
    await a.sync.syncNow()
    server.restore('r1', backup)
    for (const phone of isAFirst ? [a, b, a] : [b, a, b]) await phone.sync.syncNow()
    const stored = server.rows('health_daily').map((row) => [row.day, row.weight_kg, row.weight_deleted]).sort()
    expect(stored).toEqual([[day2, null, null], [day3, 70.9, null]])
    for (const phone of [a, b]) expect(await phone.sync.healthWeights.load()).toEqual({ weights: [{ day: day3, kg: 70.9 }], replacedDays: [day2], deletedDays: [] })
  })
})

// C finished setup on its own. Its answer waits for the first full pull, or was queued before the restore and never sent.
describe("another phone's setup answer never beats a real one the server lost", () => {
  type Phone = Awaited<ReturnType<typeof openPhone>>
  const setupAt = '2026-12-20T10:00:00.000Z'
  const setupDay = '2026-12-20'
  const tobacco = { quitDate: null, products: [], smokingAtHome: null, answeredOn: '2026-12-01', stoppedAgo: null }
  const finishSetup = ({ db }: Phone, answers: object, alcohol?: string) =>
    createOnboardingRepository(db).saveState(
      { currentStep: 'done', answers: JSON.stringify(answers), completedAt: setupAt, updatedAt: setupAt },
      alcohol === undefined ? {} : { setupChoices: { choices: { alcohol }, newId } },
    )
  type Kind = { copy: (phone: Phone) => Promise<unknown>; settle: (phone: Phone) => Promise<unknown>; answer: (phone: Phone) => Promise<unknown>; read: (phone: Phone) => Promise<unknown>; real: unknown; stored: Record<string, unknown> }
  const kinds: Record<string, Kind> = {
    tobacco: {
      copy: async ({ db, sync }) => (await storeSyncedHealthYes(db), await sync.tobacco.saveOnboardingCopy({ ...tobacco, status: 'current' }, saved())),
      settle: ({ sync }) => sync.tobacco.settleOnboardingCopy(),
      answer: async ({ db, sync }) => (await storeSyncedHealthYes(db), await sync.tobacco.save({ ...tobacco, status: 'quitting', quitDate: '2026-12-20' }, saved())),
      read: async ({ sync }) => (await sync.tobacco.load())?.status,
      real: 'quitting',
      stored: { status: 'quitting' },
    },
    profile: {
      copy: ({ db }) =>
        createOnboardingRepository(db).saveState(
          { currentStep: 'save', answers: '{}', completedAt: setupAt, updatedAt: setupAt },
          {
            setupProfile: {
              profile: { id: newId(), birthYear: 1960, sex: null, heightCm: 160, wheelchair: null, region: null, language: null, hideWeight: false },
              keepsHealthAnswers: false,
            },
          },
        ),
      settle: ({ sync }) => sync.profile.settleOnboardingCopy(),
      answer: ({ sync }) => sync.profile.save({ heightCm: 180 }, saved()),
      read: async ({ sync }) => (await sync.profile.load())?.heightCm,
      real: 180,
      stored: { height_cm: 180 },
    },
    setup_answers: {
      copy: async (phone) => (await storeSyncedHealthYes(phone.db), await finishSetup(phone, { alcohol: 'yes' })),
      settle: ({ sync }) => sync.setupAnswers.settleSetupAnswers(saved()),
      // The copy of A's own setup first, then the answer A changes it to.
      answer: async (phone) => {
        await storeSyncedHealthYes(phone.db)
        await finishSetup(phone, { alcohol: 'yes' })
        await phone.sync.setupAnswers.settleSetupAnswers(saved())
        await finishSetup(phone, {}, 'noOrRarely')
      },
      read: async ({ sync }) => (await sync.setupAnswers.load()).alcohol,
      real: 'noOrRarely',
      stored: { question: 'alcohol', answer: 'noOrRarely' },
    },
    review_days: {
      copy: (phone) => finishSetup(phone, { rhythm: { reviewDay: 'sat' } }),
      settle: ({ sync }) => sync.reviewDays.settleReviewDay(saved()),
      answer: async (phone) => {
        await finishSetup(phone, { rhythm: { reviewDay: 'sun' } })
        await phone.sync.reviewDays.settleReviewDay(saved())
        await phone.sync.reviewDays.change({ fromDay: setupDay, day: 'mon' }, saved())
      },
      read: async ({ sync }) => (await sync.reviewDays.load()).find(({ fromDay }) => fromDay === setupDay)?.day,
      real: 'mon',
      stored: { from_day: setupDay, day: 'mon' },
    },
  }

  const cases = Object.keys(kinds).flatMap((table) => ['held', 'queued before'].flatMap((state) => ['A', 'C'].map((first) => [table, state, first] as const)))
  it.each(cases)('%s, %s, %s back first', async (table, state, first) => {
    const kind = kinds[table]!
    const server = createServer()
    // A change of the review day also saves the day before it.
    const onServer = () => server.rows(table).filter(({ deleted, from_day: fromDay }) => !deleted && (fromDay === undefined || fromDay === setupDay))
    const [a, c] = [await openPhone(server), await openPhone(server)]
    const backup = server.backUp()
    await kind.copy(c)
    if (state === 'queued before') {
      await kind.settle(c)
      expect(await c.waiting()).toMatchObject([{ table_name: table }])
    }
    await kind.answer(a)
    await a.sync.syncNow()
    expect(onServer()).toMatchObject([kind.stored])
    server.restore('r1', backup)
    for (const phone of first === 'A' ? [a, c, c, a] : [c, c, a, c]) await phone.sync.syncNow()
    expect(onServer()).toMatchObject([kind.stored])
    expect([await kind.read(a), await kind.read(c)]).toEqual([kind.real, kind.real])
  })
})

describe('when things go wrong halfway', () => {
  it('the answer to a push is lost: the rows go again and nothing changes', async () => {
    const { server, phone } = await lostTwoDays()
    let isLost = false
    server.afterCall = async (fn, table) => {
      if (isLost || fn !== 'sync_push' || table !== 'checkins') return
      isLost = true
      throw new Error('offline')
    }
    await phone.sync.syncNow()
    if ((await phone.waiting()).length > 0) await phone.sync.syncNow()
    expect(isLost).toBe(true)
    expect([server.days(), await phone.days(), await phone.waiting()]).toEqual([all, all, []])
  }, 20_000)

  it('a second restore during the recovery is followed in the same pass', async () => {
    const { server, phone, backup } = await lostTwoDays()
    let isRestored = false
    server.afterCall = async (fn, table) => {
      if (isRestored || fn !== 'sync_pull' || table !== 'checkins') return
      isRestored = true
      server.restore('r2', backup)
    }
    expect(await phone.sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(server.calls.filter(({ code }) => code === 'PT410')).toHaveLength(2)
    expect([server.days(), await phone.days()]).toEqual([all, all])
  })

  it('a review day the server refused for good just before a restore still goes from the phone', async () => {
    const server = createServer()
    const phone = await openPhone(server)
    const reviewDays = createReviewDaysStore(phone.sync.reviewDays, { now, newId, deviceId: phone.sync.deviceId })
    await reviewDays.change({ fromDay: '2026-12-01', day: 'sat' })
    await phone.sync.syncNow()
    const before = await reviewDays.load()
    const backup = server.backUp()
    // A phone whose clock is a month ahead. Refused twice before.
    await reviewDays.change({ fromDay: '2027-01-28', day: 'mon' })
    expect(await reviewDays.load()).not.toEqual(before)
    await phone.db.run('UPDATE sync_outbox SET rejections = 2')
    server.calls.length = 0
    let isRestored = false
    server.afterCall = async (fn, table) => {
      if (isRestored || fn !== 'sync_push' || table !== 'review_days') return
      isRestored = true
      server.restore('r1', backup)
    }
    expect(await phone.sync.syncNow()).toMatchObject({ status: 'complete', parked: [{ table: 'review_days', reason: 'invalid' }] })
    expect(server.calls.filter(({ code }) => code === 'PT410')).toHaveLength(1)
    expect(await reviewDays.load()).toEqual(before)
  })

  it('a server opened without the preparation: nothing changes here, and the next pass tries again', async () => {
    const { server, phone } = await lostTwoDays()
    await phone.sync.syncNow()
    server.unprepared = true
    server.calls.length = 0
    expect(await phone.sync.syncNow()).toMatchObject({ status: 'failed', error: { kind: 'serverRestored' }, parked: [] })
    expect(server.calls.filter(({ code }) => code === 'PT410')).toHaveLength(1)
    expect([await phone.days(), await phone.waiting()]).toEqual([all, []])
    server.unprepared = false
    expect(await phone.sync.syncNow()).toMatchObject({ status: 'complete' })
  })
})

// `syncNow` can start one kind of pass while the scheduler's is still running: the full one and the consents-only one.
describe('an answer from before the restore that comes after another pass followed it', () => {
  type Phone = Awaited<ReturnType<typeof openPhone>>
  /** Holds the answer to the next `fn` for `table`. `restoring` runs once it is held, then it is let go. */
  const holdAnswer = async (server: Server, fn: RpcFunction, table: string, pass: () => Promise<unknown>, restoring: () => Promise<void>) => {
    let letGo = () => undefined as void
    const held = new Promise<void>((resolve) => {
      server.afterCall = async (calledFn, calledTable) => {
        if (calledFn !== fn || calledTable !== table) return
        server.afterCall = null
        resolve()
        await new Promise<void>((release) => (letGo = release))
      }
    })
    const late = pass()
    await held
    await restoring()
    server.calls.length = 0
    letGo()
    return late
  }
  const open = async () => {
    const server = createServer()
    const consent = { isOn: true }
    const [phone, other] = [await openPhone(server, async () => consent.isOn), await openPhone(server)]
    await phone.decide(true)
    await phone.save(day1, 1)
    await phone.sync.syncNow()
    await other.sync.syncNow()
    const backup = server.backUp()
    const restoreAndFollow = (isHealthOn: boolean) => async () => {
      server.restore('r1', backup)
      const before = consent.isOn
      consent.isOn = isHealthOn
      expect(await phone.sync.syncNow()).toMatchObject({ status: 'complete' })
      consent.isOn = before
    }
    return { server, consent, phone, other, restoreAndFollow }
  }
  const firstPull = (server: Server, table: string) => server.calls.find((call) => call.fn === 'sync_pull' && call.table === table)
  const passBoth = async (phones: readonly Phone[]) => {
    for (const phone of [...phones, ...phones]) await phone.sync.syncNow()
  }

  it('the answer to a push: the change still waits, and is sent again', async () => {
    const { server, phone, restoreAndFollow } = await open()
    await phone.save(day2, 2)
    expect(await holdAnswer(server, 'sync_push', 'checkins', phone.sync.syncNow, restoreAndFollow(false))).toMatchObject({ status: 'complete' })
    expect([server.days(), await phone.days(), await phone.waiting()]).toEqual([{ [day1]: 1, [day2]: 2 }, { [day1]: 1, [day2]: 2 }, []])
  })

  it('the answer to a download: neither the row nor the position is stored, and the phone that has the row brings it', async () => {
    const { server, phone, other, restoreAndFollow } = await open()
    await other.save(day2, 2)
    await other.sync.syncNow()
    const position = await phone.db.getFirst<{ value: string }>("SELECT value FROM sync_state WHERE key = 'cursor.checkins'")
    expect(await holdAnswer(server, 'sync_pull', 'checkins', phone.sync.syncNow, restoreAndFollow(false))).toMatchObject({ status: 'complete' })
    expect([server.days(), await phone.days()]).toEqual([{ [day1]: 1 }, { [day1]: 1 }])
    // The pass started again, from the position of before that answer.
    expect(firstPull(server, 'checkins')).toMatchObject({ restoreId: 'r1', cursor: position?.value })
    await passBoth([other, phone])
    expect([server.days(), await phone.days(), await other.days()]).toEqual(Array(3).fill({ [day1]: 1, [day2]: 2 }))
  })

  it('the same for the consents-only pass, when the full one followed the restore', async () => {
    const { server, consent, phone, other, restoreAndFollow } = await open()
    await other.decide(false, '2026-12-26T09:59:00.000Z')
    await other.sync.syncNow()
    consent.isOn = false
    expect(await holdAnswer(server, 'sync_pull', 'consents', phone.sync.syncNow, restoreAndFollow(true))).toMatchObject({ status: 'complete' })
    expect(await phone.db.getAll('SELECT granted FROM consents')).toEqual([{ granted: 1 }])
    expect(firstPull(server, 'consents')).toMatchObject({ restoreId: 'r1' })
    await passBoth([other, phone])
    expect(server.rows('consents')).toHaveLength(2)
    expect(await phone.db.getAll('SELECT granted FROM consents ORDER BY granted')).toEqual([{ granted: 0 }, { granted: 1 }])
  })

  // The app acts on what is parked (a refused review day goes), and it is told only once.
  it('a pass stopped while it settles, after its run: what the run parked is still in the result', async () => {
    const server = createServer()
    let isHealthOn = true
    let onAsked: (() => Promise<void>) | null = null
    const phone = await openPhone(server, async () => {
      await onAsked?.()
      return isHealthOn
    })
    await phone.decide(true)
    await phone.save(day1, 1)
    await phone.sync.syncNow()
    const backup = server.backUp()
    const id = server.rows('checkins')[0]?.id ?? null
    await phone.sync.checkIns.deleteDay(day1, saved())
    server.refusesDeleteOf = id
    // Refused twice before, and the first pull isn't finished, so the settling has something to write.
    await phone.db.run('UPDATE sync_outbox SET rejections = 2')
    await phone.db.run('DELETE FROM sync_state WHERE key = ?', ['firstFullPullFor'])
    server.calls.length = 0
    let stops = 0
    onAsked = async () => {
      // The run has pulled everything; the settling comes next.
      if (!appPullTables.every((pulled) => server.calls.some(({ fn, table }) => fn === 'sync_pull' && table === pulled))) return
      onAsked = null
      stops += 1
      server.restore('r1', backup)
      isHealthOn = false
      expect(await phone.sync.syncNow()).toMatchObject({ status: 'complete' })
      isHealthOn = true
    }
    expect(await phone.sync.syncNow()).toMatchObject({ status: 'complete', parked: [{ table: 'checkins', id, reason: 'invalid' }] })
    expect(stops).toBe(1)
  })
})

describe('every kind of pass follows a restore', () => {
  /** A server that has only the restore, and a phone with a waiting "no". */
  const withWaitingNo = async (hasHealthConsent?: () => Promise<boolean>) => {
    const server = createServer()
    const phone = await openPhone(server, hasHealthConsent)
    server.restore('r1', server.backUp())
    await phone.decide(false)
    return { server, phone }
  }
  const refusals = (server: Server) => server.calls.filter(({ code }) => code === 'PT410').length

  it('the consents-only pass, with health information off', async () => {
    const { server, phone } = await withWaitingNo(async () => false)
    expect(await phone.sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(server.rows('consents')).toMatchObject([{ granted: false }])
    expect(refusals(server)).toBe(1)
  })

  it('the send-only pass, while a delete waits for the server', async () => {
    const { server, phone } = await withWaitingNo()
    server.erases = false
    expect(await phone.sync.deleteHealthData()).toMatchObject({ server: 'pending' })
    await phone.sync.syncNow().catch(() => undefined)
    expect(server.rows('consents')).toMatchObject([{ granted: false }])
    expect(refusals(server)).toBe(1)
    expect(server.calls.filter(({ fn }) => fn === 'sync_pull')).toEqual([])
  })

  it.each([['full', true], ['consents only', false]])('a server that keeps refusing ends the %s pass', async (_name, isHealthOn) => {
    const { server, phone } = await withWaitingNo(async () => isHealthOn)
    server.keepsRefusing = true
    expect(await phone.sync.syncNow()).toMatchObject({ status: 'failed', error: { kind: 'serverRestored' } })
    expect(refusals(server)).toBeLessThanOrEqual(3)
    expect(await phone.waiting()).toEqual(['user_settings', 'consents'].map((table_name) => ({ table_name, parked: 0, rejections: 0 })))
  })
})

describe('a phone that knows of a later health erase than the server (PT412)', () => {
  it('nothing is parked or deleted, and the answers and the country still go both ways', async () => {
    const server = createServer()
    const phone = await openPhone(server)
    await phone.save(day1, 1)
    await phone.sync.syncNow()
    await phone.db.run("INSERT INTO sync_state (key, value) VALUES ('healthEpoch', '2') ON CONFLICT (key) DO UPDATE SET value = '2'")
    await phone.save(day4, 4)
    const other = await openPhone(server)
    await other.decide(true, '2026-12-26T09:00:00.000Z')
    await other.sync.syncNow()
    await phone.decide(true, '2026-12-26T09:30:00.000Z')
    server.calls.length = 0

    const result = await phone.sync.syncNow()

    expect(result).toMatchObject({ status: 'failed', parked: [], rejected: [], error: { kind: 'healthEpochAhead' } })
    expect(await phone.days()).toEqual({ [day1]: 1, [day4]: 4 })
    expect(await phone.waiting()).toMatchObject([{ table_name: 'checkins', parked: 0, rejections: 0 }])
    expect(server.rows('consents')).toHaveLength(2)
    expect(await phone.db.getAll('SELECT id FROM consents')).toHaveLength(2)
    expect(server.calls.filter(({ code }) => code === 'PT412')).toHaveLength(1)
    // Support puts the server's number right: the phone goes on.
    server.epoch = 2
    expect(await phone.sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(server.days()).toEqual({ [day1]: 1, [day4]: 4 })
  })
})

it('sends every table it pulls again after a restore', () => {
  expect([...resentTables].sort()).toEqual([...appPullTables].sort())
})

it('the refusal is not tried again by itself: the next trigger does', () => {
  expect(new SyncTransportError('serverRestored', 'PT410').retryable).toBe(false)
})
