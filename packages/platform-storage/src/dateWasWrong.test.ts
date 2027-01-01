import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { exportLocalData } from './exportLocalData'
import { eraseHealthData } from './healthErase'
import { createHealthWeightRepository, type HealthDailyRowSyncRecord } from './healthWeightRepository'
import { createPeriodicAnswersRepository } from './periodicAnswersRepository'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { PeriodicAnswerSyncRecord, SyncOutboxEntry } from './types'

// RF-286: a weight keeps a yes when its date was certainly wrong, so it is still known after the server has written a later
// time (architecture 5.3.4; Dr. Fatima and Hirao, 1 Jan 2027). What the yes does: wrongDateWeights.test.ts.

const wrongDay = '2027-01-05'
const realDay = '2027-01-04'
const both = [`${wrongDay} 80 yes`, `${realDay} 48`]

let ids = 0
const newId = () => `w-${(ids += 1)}`

const openPhone = async (deviceId: string) => {
  const db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
  const weights = createHealthWeightRepository(db)
  const typed = createPeriodicAnswersRepository(db)
  const outbox = createSyncOutboxRepository(db)
  return {
    db,
    weights,
    typed,
    outbox,
    /** One reading. `at`: what the phone's clock says. `null`: the health app can't be read. */
    read: async (at: string, list: readonly [string, number][] | null = null, repository = weights) =>
      (
        await repository.settleReading(
          list && { weights: list.map(([day, kg]) => ({ day, kg })), fromDay: '2026-11-01', toDay: at.slice(0, 10), isAllowed: true },
          { today: at.slice(0, 10), arePastDaysSaved: true, updatedAt: at, newId, deviceId },
        )
      ).isChanged,
    type: (day: string, value: number, answerType: 'weight' | 'waist' = 'weight') =>
      typed.saveAnswer({ answerType, answeredOn: day, value, itemAnswers: null }, { updatedAt: `${day}T10:00:00.000Z`, newId, deviceId }),
    kept: async () => (await weights.load()).weights.map(({ day, kg, dateWasWrong }) => `${day} ${kg}${dateWasWrong ? ' yes' : ''}`),
    typedWeights: async () => (await typed.listAnswersOf(['weight'])).map(({ answeredOn, value, dateWasWrong }) => `${answeredOn} ${value}${dateWasWrong ? ' yes' : ''}`),
    marks: async () => (await db.getAll<{ day: string; mark: number }>('SELECT day, date_was_wrong AS mark FROM health_daily WHERE deleted = 0 ORDER BY day')).map(({ day, mark }) => `${day} ${mark}`),
    waiting: async () => outbox.peek(100),
  }
}
type Phone = Awaited<ReturnType<typeof openPhone>>

let phone: Phone
let other: Phone
beforeEach(async () => {
  ids = 0
  phone = await openPhone('phone-a')
  other = await openPhone('phone-b')
})

/**
 * The server's `health_daily` (pgTAP 48 and 66) with a clock of its own, and what platform-sync does with its answers.
 * `knowsYes` false: a server without the column. Its own yes is left out: these tests are about the phone's.
 */
const createServer = ({ knowsYes = true } = {}) => {
  const rows = new Map<string, HealthDailyRowSyncRecord>()
  let tick = 0
  const store = (sent: HealthDailyRowSyncRecord, now: string): HealthDailyRowSyncRecord => {
    const old = rows.get(sent.id) ?? (sent.deleted ? undefined : [...rows.values()].find((row) => row.day === sent.day && !row.deleted))
    if (old?.deleted) return old
    tick += 1
    const { dateWasWrong, ...rest } = sent
    const isMarked = rest.weightDeleted || old?.weightDeleted === true
    const isWrong = knowsYes && !isMarked && !rest.deleted && (dateWasWrong || old?.dateWasWrong === true)
    const row: HealthDailyRowSyncRecord = {
      ...rest,
      id: old?.id ?? sent.id,
      updatedAt: now.replace(/Z$/, `${String(tick).padStart(3, '0')}+00:00`),
      deleted: rest.deleted && !isMarked,
      weightDeleted: isMarked,
      weightKg: isMarked || rest.deleted ? null : rest.weightKg,
      ...(isWrong ? { dateWasWrong: true } : {}),
    }
    rows.set(row.id, row)
    return row
  }
  const answer = async ({ weights, outbox }: Phone, entry: SyncOutboxEntry, now: string) => {
    const row = store(entry.record as HealthDailyRowSyncRecord, now)
    if (row.id === entry.id) await outbox.acknowledge([entry])
    else {
      await weights.removeRecords([entry.id])
      await outbox.discard([entry])
    }
    if (!(await outbox.pendingIds('health_daily')).has(row.id)) await weights.putSyncRecords([row])
  }
  return {
    rows,
    answer,
    sync: async (on: Phone, now: string) => {
      const sent = (await on.waiting()).filter(({ table }) => table === 'health_daily')
      for (const entry of sent) await answer(on, entry, now)
      await on.weights.putSyncRecords([...rows.values()])
      return sent.length
    },
  }
}

/** The clock was ahead when 80 kg was copied, is right again, and 48 kg is measured on the 4th. */
const copyBoth = async () => {
  await phone.read(`${wrongDay}T09:00:00.000Z`, [[wrongDay, 80]])
  await phone.read('2027-01-01T09:00:00.000Z')
  await phone.read(`${realDay}T09:00:00.000Z`, [[realDay, 48]])
}

describe('the yes is set at the start of a reading', () => {
  it('in the row and in the record that waits, which goes to the end of the queue and changes in nothing else', async () => {
    await phone.read(`${wrongDay}T09:00:00.000Z`, [[wrongDay, 80]])
    await phone.type(wrongDay, 81)
    await phone.type(wrongDay, 90, 'waist')
    await phone.db.run("UPDATE sync_outbox SET original_stamp = '1970-01-01T00:00:00+00:00' WHERE table_name = 'health_daily'")
    const before = await phone.waiting()
    expect(await phone.read('2027-01-01T09:00:00.000Z')).toBe(true)
    expect(await phone.kept()).toEqual([both[0]])
    expect(await phone.typedWeights()).toEqual([`${wrongDay} 81 yes`])
    const after = await phone.waiting()
    const [weight, typedWeight, waist] = before
    expect(after).toEqual([
      waist,
      ...[weight, typedWeight].map((entry) => ({ ...entry, record: { ...entry?.record, dateWasWrong: true }, sequence: expect.any(Number) as number })),
    ])
    expect(Math.min(...after.slice(1).map(({ sequence }) => sequence))).toBeGreaterThan(waist?.sequence ?? Infinity)
    // Once only.
    expect(await phone.read('2027-01-01T10:00:00.000Z')).toBe(false)
    expect(await phone.waiting()).toEqual(after)
  })

  it('when nothing waits, the row is queued once as an update', async () => {
    await phone.read(`${wrongDay}T09:00:00.000Z`, [[wrongDay, 80]])
    await phone.type(wrongDay, 81)
    await phone.db.run('DELETE FROM sync_outbox')
    await phone.read('2027-01-01T09:00:00.000Z')
    expect((await phone.waiting()).map(({ table, operation, record }) => [table, operation, record.dateWasWrong])).toEqual([
      ['health_daily', 'update', true],
      ['periodic_answers', 'update', true],
    ])
  })

  it('more than 14 hours before the day begins in UTC; exactly then it is not', async () => {
    await phone.read(`${wrongDay}T09:00:00.000Z`, [[wrongDay, 80]])
    await phone.read('2027-01-04T10:00:00.000Z')
    expect(await phone.kept()).toEqual([`${wrongDay} 80`])
    await phone.read('2027-01-04T09:59:59.999Z')
    expect(await phone.kept()).toEqual([both[0]])
  })

  it('a normal weight, and one of tomorrow, get none and nothing is queued for it', async () => {
    await phone.read(`${realDay}T09:00:00.000Z`, [[realDay, 48]])
    await phone.type(wrongDay, 49)
    const before = await phone.waiting()
    expect(await phone.read(`${realDay}T12:00:00.000Z`)).toBe(false)
    expect(await phone.waiting()).toEqual(before)
  })

  it.each<[string, (on: Phone) => Promise<void>]>([
    ['a download position', (on) => on.db.run("INSERT INTO sync_state (key, value) VALUES ('cursor.checkins', '2027-01-05T08:00:00.000000Z,00000000-0000-0000-0000-000000000000')")],
    // Its last row is old: the third part says when the server last answered (migration 20270120100000).
    ['the last answer in a download position', (on) => on.db.run("INSERT INTO sync_state (key, value) VALUES ('cursor.checkins', '2026-12-01T08:00:00.000000Z,00000000-0000-0000-0000-000000000000,2027-01-05T08:00:00.000000Z')")],
    ['a weight the server stored', (on) => on.db.run("UPDATE health_daily SET updated_at = '2027-01-05T08:00:00.000000+00:00'")],
  ])('the clock is behind: a later time of the server counts (%s)', async (_name, give) => {
    await phone.read(`${wrongDay}T09:00:00.000Z`, [[wrongDay, 48]])
    await give(phone)
    expect(await phone.read('2027-01-01T09:00:00.000Z')).toBe(false)
    expect(await phone.kept()).toEqual([`${wrongDay} 48`])
  })

  it('not while health information is off', async () => {
    await phone.read(`${wrongDay}T09:00:00.000Z`, [[wrongDay, 80]])
    const off = createHealthWeightRepository(phone.db, { checkHealthAgreement: async () => 'agreementNeeded' })
    expect(await phone.read('2027-01-01T09:00:00.000Z', null, off)).toBe(false)
    expect(await phone.kept()).toEqual([`${wrongDay} 80`])
  })
})

describe('the weight reaches the server on or after its wrong date', () => {
  // Dr. Fatima: the account is created on 10 January, and the same with a phone that was offline until then.
  it.each([['the account is created that day', false], ['the phone was offline since its first sync', true]])('%s: both weights stay, on both phones', async (_name, hadAccount) => {
    const server = createServer()
    if (hadAccount) {
      await phone.read(`${wrongDay}T09:00:00.000Z`, [[wrongDay, 80]])
      await server.sync(phone, '2027-01-01T08:00:00.000Z')
    }
    await copyBoth()
    await phone.read('2027-01-09T09:00:00.000Z', [[wrongDay, 80], [realDay, 48]])
    for (const on of [phone, other]) await server.sync(on, '2027-01-10T09:00:00.000Z')
    for (const on of [phone, other]) {
      await on.read('2027-01-10T10:00:00.000Z', [[wrongDay, 80], [realDay, 48]])
      expect(await on.kept()).toEqual(both)
      // Quiet from here on.
      expect(await server.sync(on, '2027-01-10T11:00:00.000Z')).toBe(0)
    }
  })

  it('a server without the column: the phone keeps its yes and sends nothing again', async () => {
    const server = createServer({ knowsYes: false })
    await copyBoth()
    expect(await server.sync(phone, '2027-01-10T09:00:00.000Z')).toBe(2)
    await phone.read('2027-01-10T10:00:00.000Z', [[wrongDay, 80], [realDay, 48]])
    expect(await server.sync(phone, '2027-01-10T11:00:00.000Z')).toBe(0)
    expect(await phone.kept()).toEqual(both)
  })

  it('marked while its insert is on the way: the yes stays and is sent, also when the server puts it on another row', async () => {
    for (const isRekeyed of [false, true]) {
      const on = isRekeyed ? other : phone
      const server = createServer()
      if (isRekeyed) server.rows.set('theirs', { id: 'theirs', updatedAt: '2027-01-01T07:00:00.000000+00:00', deleted: false, deviceId: 'phone-c', day: wrongDay, weightKg: 79, weightDeleted: false })
      await on.read(`${wrongDay}T09:00:00.000Z`, [[wrongDay, 80]])
      const [sent] = await on.waiting()
      await on.read('2027-01-01T09:00:00.000Z')
      if (!sent) throw new Error('Nothing was sent')
      if (isRekeyed) {
        // platform-sync `applyRekey`: an edit made during the push moves onto the server's id.
        const moved = { ...(await on.weights.getSyncRecords([sent.id])).get(sent.id), id: 'theirs' } as HealthDailyRowSyncRecord
        await on.outbox.enqueue('health_daily', moved, 'update')
        await on.weights.removeRecords([sent.id])
        await on.outbox.discard([sent])
        await on.weights.putSyncRecords([moved])
      } else await server.answer(on, sent, '2027-01-01T09:00:01.000Z')
      expect((await on.waiting()).map(({ operation, record }) => [operation, record.dateWasWrong])).toEqual([['update', true]])
      await server.sync(on, '2027-01-01T09:00:02.000Z')
      expect([...server.rows.values()].map(({ dateWasWrong }) => dateWasWrong)).toEqual([true])
      expect(await on.kept()).toEqual([both[0]])
    }
  })
})

describe('nothing takes the yes back', () => {
  const answer = (over: Partial<HealthDailyRowSyncRecord> = {}): HealthDailyRowSyncRecord => ({
    id: 'server-1', updatedAt: '2027-01-10T09:00:00.000000+00:00', deleted: false, deviceId: 'phone-b', day: wrongDay, weightKg: 80, weightDeleted: false, ...over,
  })
  const wrongId = async () => (await phone.db.getFirst<{ id: string }>('SELECT id FROM health_daily WHERE day = ? AND deleted = 0', [wrongDay]))?.id ?? ''

  beforeEach(async () => {
    await copyBoth()
    await phone.db.run('DELETE FROM sync_outbox')
  })

  it('the server\'s answer comes without it, for the same row', async () => {
    await phone.weights.putSyncRecords([answer({ id: await wrongId() })])
    expect(await phone.kept()).toEqual(both)
  })

  it.each([['removed first, as in a rekey', true], ['still here', false]])('the server\'s row replaces this phone\'s, which is %s', async (_name, isRemoved) => {
    if (isRemoved) await phone.weights.removeRecords([await wrongId()])
    await phone.weights.putSyncRecords([answer()])
    expect(await wrongId()).toBe('server-1')
    expect(await phone.kept()).toEqual(both)
    expect(await phone.waiting()).toEqual([])
    expect(await phone.db.getAll("SELECT key FROM sync_state WHERE key LIKE 'carry.%'")).toEqual([])
  })

  it('another phone\'s yes arrives here', async () => {
    await other.weights.putSyncRecords([answer()])
    await other.weights.putSyncRecords([answer({ dateWasWrong: true })])
    expect(await other.kept()).toEqual([both[0]])
  })

  it('the number was emptied for a third weight and is copied again on its day: still known, and the real one stays', async () => {
    const on = await openPhone('phone-c')
    await on.read('2027-01-09T09:00:00.000Z', [['2027-01-09', 82]])
    await on.read('2027-01-07T09:00:00.000Z', [['2027-01-07', 80]])
    await on.read(`${realDay}T09:00:00.000Z`, [[realDay, 48]])
    expect(await on.marks()).toEqual([`${realDay} 0`, '2027-01-07 1', '2027-01-09 1'])
    expect(await on.kept()).toEqual(['2027-01-07 80 yes', `${realDay} 48`])
    await on.read('2027-01-09T09:00:00.000Z', [['2027-01-09', 82], ['2027-01-07', 80], [realDay, 48]])
    await on.read('2027-01-10T09:00:00.000Z', [['2027-01-09', 82], ['2027-01-07', 80], [realDay, 48]])
    expect(await on.kept()).toEqual(['2027-01-09 82 yes', `${realDay} 48`])
  })

  it('the number was emptied while the clock was still ahead and is copied again on its day: known too, and sent once', async () => {
    const on = await openPhone('phone-c')
    const wrong: [string, number] = [wrongDay, 80]
    const further: [string, number] = ['2027-01-07', 82]
    await on.read(`${wrongDay}T09:00:00.000Z`, [wrong])
    await on.read('2027-01-07T09:00:00.000Z', [wrong, further])
    await on.db.run('DELETE FROM sync_outbox')
    await on.read('2027-01-02T09:00:00.000Z')
    const sent = await on.waiting()
    expect(sent.map(({ operation, record }) => [operation, record.day, record.weightKg, record.dateWasWrong])).toEqual(
      expect.arrayContaining([['update', wrongDay, null, true], ['update', '2027-01-07', 82, true]]),
    )
    expect(sent).toHaveLength(2)
    expect(await on.read('2027-01-02T10:00:00.000Z')).toBe(false)
    expect(await on.waiting()).toEqual(sent)
    const real: [string, number] = [realDay, 50]
    await on.read(`${realDay}T09:00:00.000Z`, [real])
    for (const time of [`${wrongDay}T09:00:00.000Z`, '2027-01-06T09:00:00.000Z']) await on.read(time, [real, wrong])
    expect(await on.kept()).toEqual(['2027-01-07 82 yes', `${wrongDay} 80 yes`, `${realDay} 50`])
  })

  it('the day after, the health app has another number for the wrong date: the yes stays, and so does the real weight', async () => {
    const real: [string, number] = [realDay, 48]
    await phone.read('2027-01-05T09:00:00.000Z', [[wrongDay, 80], real])
    expect(await phone.kept()).toEqual(both)
    await phone.read('2027-01-06T09:00:00.000Z', [[wrongDay, 81], real])
    expect(await phone.kept()).toEqual([`${wrongDay} 81 yes`, both[1]])
  })

  it('another number for that day, from the health app or typed again', async () => {
    await phone.read('2027-01-05T09:00:00.000Z', [[wrongDay, 79], [realDay, 48]])
    await phone.type(wrongDay, 81)
    await phone.read('2027-01-01T09:00:00.000Z')
    await phone.type(wrongDay, 78)
    expect((await phone.kept())[0]).toMatch(/ yes$/)
    expect(await phone.typedWeights()).toEqual([`${wrongDay} 78 yes`])
  })

  it('a typed weight: the yes stays if either side has it, and another answer never has one', async () => {
    const row = (over: Partial<PeriodicAnswerSyncRecord> = {}): PeriodicAnswerSyncRecord => ({
      id: 'typed', updatedAt: '2027-01-10T09:00:00.000000+00:00', deleted: false, deviceId: 'phone-b', answerType: 'weight', answeredOn: wrongDay, value: 80, itemAnswers: null, ...over,
    })
    await phone.typed.putSyncRecords([row({ dateWasWrong: true }), row({ id: 'waist', answerType: 'waist', dateWasWrong: true })])
    await phone.typed.putSyncRecords([row()])
    expect(await phone.typedWeights()).toEqual([`${wrongDay} 80 yes`])
    expect((await phone.typed.listAnswersOf(['waist']))[0]).not.toHaveProperty('dateWasWrong')
    await phone.typed.putSyncRecords([row({ deleted: true, answerType: null, answeredOn: null, value: null })])
    expect(await phone.db.getFirst("SELECT date_was_wrong AS mark FROM periodic_answers WHERE id = 'typed'")).toEqual({ mark: 0 })
  })
})

describe('the yes goes with the weight', () => {
  beforeEach(copyBoth)

  // Dr. Fatima, 1 Jan 2027.
  it('deleted in Hale: the weight never comes back, on either phone, and the real one counts at once', async () => {
    const server = createServer()
    for (const on of [phone, other]) await server.sync(on, '2027-01-04T12:00:00.000Z')
    await phone.weights.deleteWeight(wrongDay, { updatedAt: '2027-01-04T12:30:00.000Z' })
    expect(await phone.kept()).toEqual([both[1]])
    // The other phone's health app still has it, and it hasn't heard of the delete.
    await other.read('2027-01-05T09:00:00.000Z', [[wrongDay, 80], [realDay, 48]])
    for (const now of ['2027-01-05T10:00:00.000Z', '2027-01-05T11:00:00.000Z']) {
      for (const on of [phone, other, phone]) {
        await server.sync(on, now)
        await on.read(now, [[wrongDay, 80], [realDay, 48]])
      }
    }
    for (const on of [phone, other]) {
      expect(await on.kept()).toEqual([both[1]])
      expect(await on.marks()).toEqual([`${realDay} 0`, `${wrongDay} 0`])
    }
  })

  it('deleted in Hale while its date is still ahead: the day gets no yes at a later reading, and nothing is sent for it', async () => {
    const on = await openPhone('phone-c')
    await on.read(`${wrongDay}T09:00:00.000Z`, [[wrongDay, 80]])
    await on.weights.deleteWeight(wrongDay, { updatedAt: '2027-01-01T08:00:00.000Z' })
    const before = await on.waiting()
    expect(await on.read('2027-01-01T09:00:00.000Z')).toBe(false)
    expect(await on.marks()).toEqual([`${wrongDay} 0`])
    expect(await on.waiting()).toEqual(before)
    await on.read(`${wrongDay}T10:00:00.000Z`, [[wrongDay, 80]])
    expect(await on.kept()).toEqual([])
  })

  it('gone from the health app, then there again on its day: a new row, which is judged by then', async () => {
    await phone.read(`${realDay}T10:00:00.000Z`, [[realDay, 48]])
    await phone.read('2027-01-05T09:00:00.000Z', [[realDay, 48]])
    await phone.weights.putSyncRecords([{ id: 'server-1', updatedAt: '2027-01-05T09:00:00.000000+00:00', deleted: true, deviceId: null, day: wrongDay, weightKg: null, weightDeleted: false }])
    await phone.db.run("UPDATE health_daily SET deleted = 1 WHERE day = ?", [wrongDay])
    await phone.read('2027-01-05T10:00:00.000Z', [[wrongDay, 80], [realDay, 48]])
    expect((await phone.kept())[0]).toBe(`${wrongDay} 80`)
  })

  it('the server\'s tombstone takes it; its new row for that day starts without one', async () => {
    const id = (await phone.db.getFirst<{ id: string }>('SELECT id FROM health_daily WHERE day = ?', [wrongDay]))?.id ?? ''
    await phone.db.run('DELETE FROM sync_outbox')
    const base = { deviceId: 'phone-b', day: wrongDay, weightDeleted: false }
    await phone.weights.putSyncRecords([
      { ...base, id, updatedAt: '2027-01-05T09:00:00.000000+00:00', deleted: true, weightKg: null },
      { ...base, id: 'server-2', updatedAt: '2027-01-05T09:01:00.000000+00:00', deleted: false, weightKg: 79 },
    ])
    expect((await phone.kept())[0]).toBe(`${wrongDay} 79`)
    expect(await phone.db.getFirst('SELECT date_was_wrong AS mark FROM health_daily WHERE id = ?', [id])).toEqual({ mark: 0 })
  })

  it('is in the export, and "Delete my health information" removes it', async () => {
    expect((await exportLocalData(phone.db)).health_daily).toEqual(expect.arrayContaining([expect.objectContaining({ day: wrongDay, date_was_wrong: 1 })]))
    await phone.weights.removeRecords([(await phone.db.getFirst<{ id: string }>('SELECT id FROM health_daily WHERE day = ?', [wrongDay]))?.id ?? ''])
    await eraseHealthData(phone.db, { at: '2027-01-04T12:00:00.000Z', serverErasePending: false })
    expect(await phone.db.getAll("SELECT key FROM sync_state WHERE key LIKE 'carry.%'")).toEqual([])
    expect(await phone.marks()).toEqual([])
  })
})
