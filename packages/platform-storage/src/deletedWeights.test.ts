import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { eraseHealthData } from './healthErase'
import { createHealthWeightRepository, type HealthDailyRowSyncRecord, type HealthWeightReading } from './healthWeightRepository'
import { createOnboardingRepository } from './onboardingRepository'
import { createPeriodicAnswersRepository } from './periodicAnswersRepository'
import { runMigrations } from './runMigrations'
import { clearScoreChanges, readScoreChanges } from './scoreChanges'
import { followServerRestore } from './serverRestore'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { PeriodicAnswer, PeriodicAnswerSyncRecord, SqlDatabase } from './types'

// Deleted weights and waists on the list of changes past scores follow (scoreChanges.ts), and the tombstone of a weight that
// is gone from the health app (architecture 5.3.4, H4; RF-236).

const today = '2026-12-27'
const at = '2026-12-27T09:00:00.000Z'
const day = '2026-12-20'
const serverStamp = '2026-12-27T09:00:01.000000+00:00'
let ids = 0

const openPhone = async (deviceId: string) => {
  const db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
  const weights = createHealthWeightRepository(db)
  const outbox = createSyncOutboxRepository(db)
  return {
    db,
    weights,
    outbox,
    read: (list: readonly [string, number][], over: Partial<HealthWeightReading> = {}, arePastDaysSaved = true) =>
      weights.settleReading(
        { weights: list.map(([of, kg]) => ({ day: of, kg })), fromDay: '2026-11-28', toDay: today, isAllowed: true, ...over },
        { today, arePastDaysSaved, updatedAt: at, newId: () => `${deviceId}-${(ids += 1)}`, deviceId },
      ),
    deleteHere: (of = day) => weights.deleteWeight(of, { updatedAt: at, deviceId }),
    // An answer given for a past day has its own entry (answerChanges.test.ts).
    changes: async () => (await readScoreChanges(db)).filter(({ kind }) => kind !== 'weeklyAnswered').map(({ kind, day: from }) => `${kind} ${from}`),
    followed: async () => clearScoreChanges(db, await readScoreChanges(db)),
    rows: () => db.getAll<{ day: string; kg: number | null; mark: 0 | 1 }>('SELECT day, weight_kg AS kg, weight_deleted AS mark FROM health_daily WHERE deleted = 0 ORDER BY day'),
    waiting: async () => (await outbox.peek(100)).map(({ operation, record }) => ({ operation, id: record.id, deleted: record.deleted, mark: record.weightDeleted })),
  }
}
type Phone = Awaited<ReturnType<typeof openPhone>>

/**
 * The server's rules for `health_daily`: a tombstone stays one, a mark stays and keeps its row, one live row per day (20270113100000,
 * 20261129100000, sync_push). The phone's side is what platform-sync does with the answer (syncClient.ts, mergeRecord.ts).
 */
const createServer = () => {
  const rows = new Map<string, HealthDailyRowSyncRecord>()
  let tick = 0
  const store = (old: HealthDailyRowSyncRecord | undefined, sent: HealthDailyRowSyncRecord): HealthDailyRowSyncRecord => {
    if (old?.deleted) return old
    tick += 1
    const isMarked = sent.weightDeleted || (old?.weightDeleted ?? false)
    const row = {
      ...sent,
      id: old?.id ?? sent.id,
      updatedAt: `2026-12-27T10:00:${String(tick).padStart(2, '0')}.000000+00:00`,
      deleted: sent.deleted && !isMarked,
      weightDeleted: isMarked,
      weightKg: isMarked || sent.deleted ? null : sent.weightKg,
    }
    rows.set(row.id, row)
    return row
  }

  const push = async ({ db, weights, outbox }: Phone) => {
    for (const entry of await outbox.peek(100)) {
      if (entry.table !== 'health_daily') continue
      const sent = (await weights.getSyncRecords([entry.id])).get(entry.id)
      if (!sent) throw new Error('A queued row is missing')
      const other = sent.deleted || rows.has(sent.id) ? undefined : [...rows.values()].find((row) => row.day === sent.day && !row.deleted)
      const answer = store(other ?? rows.get(sent.id), sent)
      await db.transaction(async (transaction) => {
        const inside = createHealthWeightRepository(transaction)
        if (other) await inside.removeRecords([sent.id])
        await transaction.run('DELETE FROM sync_outbox WHERE table_name = ? AND record_id = ? AND sequence = ?', ['health_daily', entry.id, entry.sequence])
        await inside.putSyncRecords([answer])
      })
    }
  }

  const pull = async ({ db, weights, outbox }: Phone) => {
    const local = await weights.getSyncRecords([...rows.keys()])
    const pending = new Set((await outbox.peek(100)).map(({ id }) => id))
    const taken = [...rows.values()].filter((row) => {
      const own = local.get(row.id)
      return row.deleted || !own || (!own.deleted && !pending.has(row.id) && own.updatedAt <= row.updatedAt)
    })
    await db.transaction(async (transaction) => {
      await createHealthWeightRepository(transaction).putSyncRecords(taken)
      for (const { id } of taken) await transaction.run("DELETE FROM sync_outbox WHERE table_name = 'health_daily' AND record_id = ?", [id])
    })
  }
  const sync = async (phone: Phone) => {
    await push(phone)
    await pull(phone)
  }
  return { rows, push, pull, sync }
}

let a: Phone
let b: Phone
let server: ReturnType<typeof createServer>

beforeEach(async () => {
  ids = 0
  a = await openPhone('phone-a')
  b = await openPhone('phone-b')
  server = createServer()
})

/** Phone A copied the weight, both phones have it, and nothing waits. */
const shareWeight = async () => {
  await a.read([[day, 71.4]])
  await server.sync(a)
  await server.sync(b)
  expect(await b.rows()).toEqual([{ day, kg: 71.4, mark: 0 }])
}
const pulledRow = (over: Partial<HealthDailyRowSyncRecord> = {}): HealthDailyRowSyncRecord => ({
  id: 'server-1',
  updatedAt: serverStamp,
  deleted: false,
  deviceId: 'phone-b',
  day,
  weightKg: 71.4,
  weightDeleted: false,
  ...over,
})
const failOn = (db: SqlDatabase, change: string, when = '1') =>
  db.execute(`CREATE TRIGGER fail_now BEFORE ${change} WHEN ${when} BEGIN SELECT RAISE(ABORT, 'disk full'); END`)

describe('gone from the health app', () => {
  // Design test 16.
  it('the day becomes a tombstone, is queued, and is on the list', async () => {
    await a.read([[day, 71.4]])
    await server.sync(a)
    expect(await a.read([['2026-12-26', 70.9]])).toEqual({ isChanged: true, goneDays: [day] })
    expect(await a.rows()).toEqual([{ day: '2026-12-26', kg: 70.9, mark: 0 }])
    expect((await a.waiting()).map(({ operation, deleted }) => [operation, deleted])).toEqual([['update', true], ['insert', false]])
    expect(await a.weights.load()).toEqual({ weights: [{ day: '2026-12-26', kg: 70.9 }], replacedDays: [], deletedDays: [] })
    expect(await a.changes()).toEqual([`weightDeleted ${day}`])
  })

  it.each([['the list', 'INSERT ON sync_state', "NEW.key = 'scoreSnapshots.changes'"], ['the row', 'UPDATE ON health_daily', 'NEW.deleted = 1']])('changes nothing when %s cannot be written', async (_, change, when) => {
    await a.read([[day, 71.4]])
    await failOn(a.db, change, when)
    await expect(a.read([])).rejects.toThrow('disk full')
    expect(await a.rows()).toEqual([{ day, kg: 71.4, mark: 0 }])
    expect(await a.changes()).toEqual([])
  })

  // Design test 19.
  it('a weight that was only replaced or corrected adds nothing, on either phone', async () => {
    await shareWeight()
    await a.read([[day, 71.6]])
    await a.read([[day, 71.6], ['2026-12-26', 70.9]])
    await server.sync(a)
    await server.sync(b)
    expect(await b.weights.load()).toEqual({ weights: [{ day: '2026-12-26', kg: 70.9 }], replacedDays: [day], deletedDays: [] })
    expect([await a.changes(), await b.changes()]).toEqual([[], []])
  })

  it('it can be in the health app again: a new row', async () => {
    await shareWeight()
    await a.read([])
    await server.sync(a)
    await a.read([[day, 71.4]])
    for (const phone of [a, b]) await server.sync(phone)
    for (const phone of [a, b]) expect(await phone.rows()).toEqual([{ day, kg: 71.4, mark: 0 }])
    expect([...server.rows.values()].map(({ deleted }) => deleted)).toEqual([true, false])
  })
})

describe('deleted in our app', () => {
  it('is on the list each time the mark is set, and only then', async () => {
    await a.read([[day, 71.4]])
    expect(await a.deleteHere()).toBe(true)
    expect(await a.changes()).toEqual([`weightDeleted ${day}`])
    await a.followed()
    expect(await a.deleteHere()).toBe(false)
    expect(await a.deleteHere('2026-12-01')).toBe(false)
    expect(await a.changes()).toEqual([])
  })

  // Design test 21.
  it.each([[true], [false]])('a day that went by itself while the window was open is marked in a new row and never copied again (sent before: %s)', async (isSent) => {
    await a.read([[day, 71.4]])
    if (isSent) await server.sync(a)
    await a.read([])
    if (isSent) await server.sync(a)
    await a.followed()
    expect(await a.deleteHere()).toBe(true)
    expect(await a.deleteHere()).toBe(false)
    expect(await a.changes()).toEqual([`weightDeleted ${day}`])
    await a.read([[day, 71.4]])
    await server.sync(a)
    await server.sync(b)
    await b.read([[day, 71.4]])
    for (const phone of [a, b]) {
      expect(await phone.rows()).toEqual([{ day, kg: null, mark: 1 }])
      expect(await phone.waiting()).toEqual([])
    }
  })
})

describe('two phones', () => {
  // Design test 18, the weights' part.
  it('a weight gone on A is on the list of B once, with nothing left of it', async () => {
    await shareWeight()
    await a.read([])
    await server.sync(a)
    await server.pull(b)
    expect(await b.rows()).toEqual([])
    expect(await b.changes()).toEqual([`weightDeleted ${day}`])
    await b.followed()
    await server.pull(b)
    expect(await b.changes()).toEqual([])
  })

  it('a weight deleted in our app on A is on the list of B once', async () => {
    await shareWeight()
    await a.deleteHere()
    await server.sync(a)
    await server.pull(b)
    expect(await b.changes()).toEqual([`weightDeleted ${day}`])
    await b.followed()
    await server.pull(b)
    expect(await b.changes()).toEqual([])
  })

  // The delete window was still open on A. B's past scores may have used the weight before it was replaced.
  it('a replaced day deleted on A is on the list of B once', async () => {
    await shareWeight()
    await a.read([[day, 71.4], ['2026-12-26', 70.9]])
    await server.sync(a)
    await server.pull(b)
    expect(await b.weights.load()).toMatchObject({ replacedDays: [day] })
    expect(await b.changes()).toEqual([])
    await a.deleteHere()
    await server.sync(a)
    await server.pull(b)
    expect(await b.weights.load()).toMatchObject({ replacedDays: [], deletedDays: [day] })
    expect(await b.changes()).toEqual([`weightDeleted ${day}`])
    await b.followed()
    await server.pull(b)
    expect(await b.changes()).toEqual([])
  })

  // B's health app lost the weight before B heard that A has a newer one: a tombstone, not a mark.
  it('a day replaced on A and gone on B is on the list of A once', async () => {
    await b.read([[day, 71.4]])
    await server.sync(b)
    await server.pull(a)
    await a.read([[day, 71.4], ['2026-12-26', 70.9]])
    await server.push(a)
    expect(await a.weights.load()).toMatchObject({ replacedDays: [day] })
    await b.read([])
    await server.push(b)
    await server.pull(a)
    expect(await a.rows()).toEqual([{ day: '2026-12-26', kg: 70.9, mark: 0 }])
    expect(await a.changes()).toEqual([`weightDeleted ${day}`])
    await a.followed()
    await server.pull(a)
    expect(await a.changes()).toEqual([])
  })

  // The server keeps the mark and answers A's tombstone with the live row (pgTAP 48).
  it('gone on A, deleted on B, B uploads first: A takes the live row with the mark', async () => {
    await shareWeight()
    await a.read([])
    await b.deleteHere()
    await server.sync(b)
    await server.push(a)
    expect(await a.rows()).toEqual([{ day, kg: null, mark: 1 }])
    expect(await a.waiting()).toEqual([])
    expect(await a.weights.load()).toEqual({ weights: [], replacedDays: [], deletedDays: [day] })
    expect(await a.changes()).toEqual([`weightDeleted ${day}`])
    await a.read([[day, 71.4]])
    expect(await a.rows()).toEqual([{ day, kg: null, mark: 1 }])
  })

  // The server ignores a mark on a tombstone, so B puts it on a new row.
  it.each([['push', true], ['pull', false]])('gone on A, deleted on B, A uploads first: B keeps the mark, learnt by %s', async (_, isPushed) => {
    await shareWeight()
    await a.read([])
    await b.deleteHere()
    await server.sync(a)
    if (isPushed) await server.push(b)
    else await server.pull(b)
    // Goes out in the next pass. Until then the health app's weight isn't copied either.
    expect((await b.waiting()).map(({ operation, deleted, mark }) => [operation, deleted, mark])).toEqual([['insert', false, true]])
    await b.read([[day, 71.4]])
    expect(await b.rows()).toEqual([{ day, kg: null, mark: 1 }])

    for (const phone of [b, a, b]) await server.sync(phone)
    await a.read([[day, 71.4]])
    for (const phone of [a, b]) {
      expect(await phone.rows()).toEqual([{ day, kg: null, mark: 1 }])
      expect(await phone.waiting()).toEqual([])
      expect(await phone.changes()).toEqual([`weightDeleted ${day}`])
    }
    expect([...server.rows.values()].filter(({ deleted }) => !deleted)).toHaveLength(1)
  })

  it('two phones that both hold the mark end with one marked row, and nothing goes round', async () => {
    const c = await openPhone('phone-c')
    await shareWeight()
    await server.sync(c)
    await a.read([])
    await b.deleteHere()
    await c.deleteHere()
    await server.sync(a)
    for (const phone of [b, c, b, c, a, b, c]) await server.sync(phone)
    for (const phone of [a, b, c]) {
      expect(await phone.rows()).toEqual([{ day, kg: null, mark: 1 }])
      expect(await phone.waiting()).toEqual([])
    }
    expect(server.rows.size).toBe(2)
  })

  // Both copied the day before either uploaded. A's row goes in the rekey, a moment before the marked one is stored.
  it('its own unsent copy of a day the other phone deleted: on the list', async () => {
    await b.read([[day, 71.4]])
    await b.deleteHere()
    await server.sync(b)
    await a.read([[day, 71.4]])
    await server.push(a)
    expect(await a.rows()).toEqual([{ day, kg: null, mark: 1 }])
    expect(await a.changes()).toEqual([`weightDeleted ${day}`])
  })
})

describe('a mark whose row the server deleted', () => {
  const markedRow = async () => {
    await b.weights.putSyncRecords([pulledRow()])
    await b.deleteHere()
    await b.followed()
    await b.db.run('DELETE FROM sync_outbox')
  }
  const tombstone = pulledRow({ deleted: true, weightKg: null })

  it('the same tombstone again adds nothing', async () => {
    await markedRow()
    await b.weights.putSyncRecords([tombstone])
    const first = await b.waiting()
    await b.weights.putSyncRecords([tombstone])
    expect(first).toHaveLength(1)
    expect(await b.waiting()).toEqual(first)
    expect(await b.weights.listIds()).toHaveLength(2)
    // The mark was followed when it was set.
    expect(await b.changes()).toEqual([])
  })

  it.each([[70.2], [null]])('a live row for the day in the same pull gets the mark instead (weight %s)', async (weightKg) => {
    await markedRow()
    await b.weights.putSyncRecords([tombstone, pulledRow({ id: 'server-2', weightKg })])
    expect(await b.rows()).toEqual([{ day, kg: null, mark: 1 }])
    expect(await b.waiting()).toEqual([{ operation: 'update', id: 'server-2', deleted: false, mark: true }])
  })

  it('a live row that is marked already is left alone', async () => {
    await markedRow()
    await b.weights.putSyncRecords([tombstone, pulledRow({ id: 'server-2', weightKg: null, weightDeleted: true })])
    expect(await b.waiting()).toEqual([])
  })

  it('a failure undoes the pulled tombstone too, so it comes again', async () => {
    await markedRow()
    await failOn(b.db, 'INSERT ON sync_outbox')
    await expect(b.weights.putSyncRecords([tombstone])).rejects.toThrow('disk full')
    expect(await b.db.getAll('SELECT id, deleted, weight_deleted AS mark FROM health_daily')).toEqual([{ id: 'server-1', deleted: 0, mark: 1 }])
    await b.db.execute('DROP TRIGGER fail_now')
    await b.weights.putSyncRecords([tombstone])
    expect(await b.rows()).toEqual([{ day, kg: null, mark: 1 }])
  })

  // The erase removes the rows here, and on the server without tombstones. The other phone is refused until it has erased its
  // own rows. So no mark is left for a tombstone to bring back, also not one that was downloaded before the erase.
  it('"Delete my health information" wins', async () => {
    await markedRow()
    await eraseHealthData(b.db, { at, serverErasePending: false, followedEpoch: 1 })
    await b.weights.putSyncRecords([tombstone])
    expect(await b.rows()).toEqual([])
    expect(await b.waiting()).toEqual([])
    expect(await b.changes()).toEqual([])
  })

  it('a row the server no longer has takes its mark with it', async () => {
    await markedRow()
    await b.weights.markDeleted(['server-1'])
    expect(await b.rows()).toEqual([])
    expect(await b.waiting()).toEqual([])
  })
})

describe('rows from the server', () => {
  // Design test 20.
  it('another id for the day is no deletion', async () => {
    await b.weights.putSyncRecords([pulledRow()])
    await b.weights.putSyncRecords([pulledRow({ id: 'server-2', weightKg: 70 })])
    expect(await b.rows()).toEqual([{ day, kg: 70, mark: 0 }])
    expect(await b.changes()).toEqual([])
  })

  it('a rekey of its own copy is no deletion', async () => {
    await b.read([[day, 71.4]])
    await server.sync(b)
    await a.read([[day, 71]])
    await server.sync(a)
    expect(await a.changes()).toEqual([])
  })

  it('a deleted day this phone never had adds nothing', async () => {
    await b.weights.putSyncRecords([
      pulledRow({ deleted: true, weightKg: null }),
      pulledRow({ id: 'server-2', day: '2026-12-21', weightKg: null, weightDeleted: true }),
    ])
    expect(await b.changes()).toEqual([])
  })

  it('a replaced day: another id for it is no deletion, its tombstone is', async () => {
    await b.weights.putSyncRecords([pulledRow({ weightKg: null })])
    await b.weights.putSyncRecords([pulledRow({ deleted: true, weightKg: null }), pulledRow({ id: 'server-2', weightKg: null })])
    expect(await b.changes()).toEqual([])
    await b.weights.putSyncRecords([pulledRow({ id: 'server-2', deleted: true, weightKg: null })])
    expect(await b.changes()).toEqual([`weightDeleted ${day}`])
  })

  it('a change that has to wait for this phone\'s own row adds nothing yet', async () => {
    await b.read([[day, 71.4]])
    await b.weights.putSyncRecords([pulledRow({ weightKg: null, weightDeleted: true })])
    expect(await b.rows()).toEqual([{ day, kg: 71.4, mark: 0 }])
    expect(await b.changes()).toEqual([])
  })

  it('a row the server no longer has is on the list', async () => {
    await b.weights.putSyncRecords([pulledRow()])
    await b.weights.markDeleted(['server-1'])
    expect(await b.changes()).toEqual([`weightDeleted ${day}`])
  })

  // The table's check allows it; the list doesn't.
  it('a day that is no date stops neither the sync nor the other days', async () => {
    const bad = pulledRow({ id: 'server-2', day: '2026-02-30' })
    await b.weights.putSyncRecords([pulledRow(), bad])
    await b.weights.putSyncRecords([pulledRow({ deleted: true, weightKg: null }), { ...bad, deleted: true, weightKg: null }])
    expect(await b.rows()).toEqual([])
    expect(await b.changes()).toEqual([`weightDeleted ${day}`])
  })

  // Design test 35.
  it('a restore of the server leaves the list, and the rows that come back add nothing', async () => {
    await b.weights.putSyncRecords([pulledRow(), pulledRow({ id: 'server-2', day: '2026-12-22', weightKg: 70 })])
    await b.weights.putSyncRecords([pulledRow({ deleted: true, weightKg: null })])
    const before = await readScoreChanges(b.db)
    expect(before).toHaveLength(1)
    await followServerRestore(b.db, { current: 'r1', restores: [{ id: 'r1', since: '2026-12-19T09:00:00.000000+00:00' }] })
    await b.weights.putSyncRecords([pulledRow({ deleted: true, weightKg: null }), pulledRow({ id: 'server-2', day: '2026-12-22', weightKg: 70 })])
    expect(await readScoreChanges(b.db)).toEqual(before)
  })
})

describe('typed weights and waists', () => {
  const answer = (over: Partial<PeriodicAnswer> = {}): PeriodicAnswer => ({ answerType: 'weight', answeredOn: day, value: 71.4, itemAnswers: null, ...over })
  const wire = (over: Partial<PeriodicAnswerSyncRecord> = {}): PeriodicAnswerSyncRecord => ({
    id: 'server-p', updatedAt: serverStamp, deleted: false, deviceId: 'phone-b', answerType: 'weight', answeredOn: day, value: 71.4, itemAnswers: null, ...over,
  })
  const wireTombstone = (id = 'server-p') => wire({ id, deleted: true, answerType: null, answeredOn: null, value: null })
  const answers = () => createPeriodicAnswersRepository(a.db)
  const save = (over: Partial<PeriodicAnswer> = {}) => answers().saveAnswer(answer(over), { updatedAt: at, newId: () => 'p-1' })

  // Design test 17, the list's part.
  it.each([['weight', 'weightDeleted'], ['waist', 'waistDeleted']] as const)('a deleted %s is on the list from its day', async (answerType, kind) => {
    await save({ answerType, value: 90 })
    await answers().deleteAnswer('p-1', { updatedAt: at })
    expect(await a.changes()).toEqual([`${kind} ${day}`])
    await a.followed()
    await answers().deleteAnswer('p-1', { updatedAt: at })
    expect(await a.changes()).toEqual([])
  })

  it('goes back with the delete', async () => {
    await save()
    await failOn(a.db, 'INSERT ON sync_state', "NEW.key = 'scoreSnapshots.changes'")
    await expect(answers().deleteAnswer('p-1', { updatedAt: at })).rejects.toThrow('disk full')
    expect(await answers().listAnswers(day)).toHaveLength(1)
  })

  it('other answers, a new number and a new answer add nothing', async () => {
    await save({ answerType: 'close_people', value: 3 })
    await answers().deleteAnswer('p-1', { updatedAt: at })
    await answers().putSyncRecords([wire(), wire({ id: 'server-q', answerType: 'purpose', value: 3 })])
    await answers().putSyncRecords([wire({ value: 70 }), wireTombstone('server-q'), wireTombstone('unknown')])
    expect(await a.changes()).toEqual([])
  })

  it.each([['a tombstone', () => answers().putSyncRecords([wireTombstone()])], ['a row the server no longer has', () => answers().markDeleted(['server-p'])]])(
    'deleted on another phone, by %s: on the list once',
    async (_, remove) => {
      await answers().putSyncRecords([wire({ answerType: 'waist', value: 90 })])
      await remove()
      expect(await a.changes()).toEqual([`waistDeleted ${day}`])
      await a.followed()
      await remove()
      expect(await a.changes()).toEqual([])
    },
  )

  it('a date that is none stops neither the sync nor a delete here', async () => {
    await answers().putSyncRecords([wire({ answeredOn: '2026-02-30' }), wire({ id: 'server-q', answeredOn: '2026-02-30' })])
    await answers().putSyncRecords([wireTombstone()])
    await answers().deleteAnswer('server-q', { updatedAt: at })
    expect(await answers().listAnswersOf(['weight'])).toEqual([])
    expect(await a.changes()).toEqual([])
  })

  it.each([[true], [false]])('the weight from setup, deleted: on the list from the day setup finished (copied before: %s)', async (isCopied) => {
    const completedAt = new Date(2026, 11, 20, 12).toISOString()
    if (isCopied) await save()
    const state = { currentStep: 'done', answers: '{}', completedAt, updatedAt: at }
    await createOnboardingRepository(a.db).saveState(state, { deletedSetupWeight: { weightKg: 71.4 } })
    expect(await answers().listAnswersOf(['weight'])).toEqual([])
    expect(await a.changes()).toEqual([`weightDeleted ${day}`])
  })
})
