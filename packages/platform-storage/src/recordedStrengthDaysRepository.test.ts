import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { bindAccount } from './accountBinding'
import { migrations } from './consts/migrations'
import { exportLocalData } from './exportLocalData'
import { createHealthEraseStore, eraseHealthData, healthEraseStateKeys, readHealthEraseCount } from './healthErase'
import { checkLatestHealthAnswer } from './healthSave'
import { createRecordedStrengthDaysRepository, strengthDayKeptDays, strengthDaysOfWeek, type StrengthDaysReading } from './recordedStrengthDaysRepository'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'

// Dr. Fatima's ruling of 2 January 2027, section 2: one block per condition. The numbers are the ruling's own.

let db: SqlDatabase

const today = '2027-03-10'
const daysAgo = (count: number, from = today) => new Date(Date.parse(`${from}T00:00:00Z`) - count * 86_400_000).toISOString().slice(0, 10)

/** Days 0 to `lastDayAgo` before `readOn`, with strength on the days ago in `strength`. */
const readingOf = ({ strength = [], lastDayAgo = 29, readOn = today, ...rest }: Partial<StrengthDaysReading> & { strength?: number[]; lastDayAgo?: number } = {}): StrengthDaysReading => ({
  readOn,
  canRead: true,
  hasWorkouts: true,
  days: Array.from({ length: lastDayAgo + 1 }, (_, ago) => ({ day: daysAgo(ago, readOn), hasStrength: strength.includes(ago) })),
  ...rest,
})
const iPhone = { canRead: null }
const nothingBack = { hasWorkouts: false }

const repository = () => createRecordedStrengthDaysRepository(db, { checkHealthAgreement: checkLatestHealthAnswer })
type MayCount = ((day: string) => boolean) | null
const everyDay = () => true
const save = async (reading: StrengthDaysReading | null, mayCount: MayCount = everyDay) =>
  repository().saveReading(reading, { mayCount, unlessHealthErasedSince: await readHealthEraseCount(db) })
const weekFromDatabase = async (weekEnd: string, reading: StrengthDaysReading | null = null) =>
  strengthDaysOfWeek(weekEnd, { saved: await repository().listDays(daysAgo(strengthDayKeptDays)), today, reading })
const rows = () => db.getAll<{ day: string; has_strength: number }>('SELECT * FROM recorded_strength_days ORDER BY day')
const savedDays = async () => (await rows()).map(({ day }) => day)
const savedOn = async (ago: number) => (await rows()).find(({ day }) => day === daysAgo(ago))?.has_strength
const insert = (day: string, hasStrength = 1) => db.run('INSERT INTO recorded_strength_days (day, has_strength) VALUES (?, ?)', [day, hasStrength])

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('1. what is saved', () => {
  it('is the day and yes or no, and nothing else', async () => {
    await save(readingOf({ strength: [1], lastDayAgo: 2 }))
    expect(await rows()).toEqual([
      { day: daysAgo(2), has_strength: 0 },
      { day: daysAgo(1), has_strength: 1 },
    ])
  })

  it('is never anything but yes or no', async () => {
    await expect(insert(daysAgo(1), 12)).rejects.toThrow()
  })

  it('waits for no upload', async () => {
    await save(readingOf({ strength: [1] }))
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
  })
})

describe('2. which days get a row', () => {
  it('every finished day of the reading, and not the day that is still going', async () => {
    await save(readingOf({ strength: [0], lastDayAgo: 29 }))
    expect(await savedDays()).toEqual(Array.from({ length: 29 }, (_, index) => daysAgo(29 - index)))
  })

  it('the day of the reading stays unfinished when it is saved after midnight', async () => {
    await save(readingOf({ readOn: daysAgo(1), lastDayAgo: 2 }))
    expect(await savedDays()).toEqual([daysAgo(3), daysAgo(2)])
  })

  it('an iPhone with another workout in the period: days without strength are "no"', async () => {
    await save(readingOf({ ...iPhone, lastDayAgo: 1 }))
    expect(await rows()).toEqual([{ day: daysAgo(1), has_strength: 0 }])
  })

  it('an iPhone that gave no workout at all: no row', async () => {
    await save(readingOf({ ...iPhone, ...nothingBack }))
    expect(await rows()).toEqual([])
  })
})

describe('the weeks that may count (ruling for step 3, section 5)', () => {
  const notBetween = (from: number, to: number) => (day: string) => day < daysAgo(from) || day > daysAgo(to)

  it('no other day gets a row, also in the middle', async () => {
    await save(readingOf({ lastDayAgo: 6 }), (day) => day >= daysAgo(5) && notBetween(3, 2)(day))
    expect(await savedDays()).toEqual([daysAgo(5), daysAgo(4), daysAgo(1)])
  })

  it('not known: nothing is saved', async () => {
    expect(await save(readingOf(), null)).toEqual([])
    expect(await rows()).toEqual([])
  })

  it('not known: nothing is deleted or corrected', async () => {
    await save(readingOf({ strength: [2], lastDayAgo: 3 }))
    const before = await rows()
    expect(await save(readingOf({ strength: [1], lastDayAgo: 3 }), null)).toEqual([])
    expect(await rows()).toEqual(before)
  })

  it('a saved day that no longer may count is deleted, also one the reading no longer has; the others stay', async () => {
    for (const ago of [41, 40, 3, 2, 1]) await insert(daysAgo(ago), 0)
    await save(readingOf(), (day) => notBetween(40, 40)(day) && day < daysAgo(3))
    expect(await savedOn(40)).toBeUndefined()
    expect(await savedOn(41)).toBe(0)
    expect((await savedDays()).filter((day) => day >= daysAgo(3))).toEqual([])
  })

  it('a deleted day is a changed day when it had strength, once, and together with the corrected ones in order', async () => {
    await save(readingOf({ strength: [5, 2], lastDayAgo: 6 }))
    const reading = readingOf({ strength: [5, 2, 1], lastDayAgo: 6 })
    expect(await save(reading, notBetween(5, 4))).toEqual([daysAgo(5), daysAgo(1)])
    expect(await save(reading, notBetween(5, 4))).toEqual([])
  })

  it('a deleted day is one change, also when the same reading would correct it', async () => {
    await save(readingOf({ strength: [3], lastDayAgo: 6 }))
    expect(await save(readingOf({ lastDayAgo: 6 }), notBetween(3, 3))).toEqual([daysAgo(3)])
  })

  it.each([
    ['the reading failed', null],
    ['an iPhone gave no workout at all', readingOf({ ...iPhone, ...nothingBack })],
  ])('nothing is deleted when %s', async (_name, reading) => {
    await insert(daysAgo(3))
    expect(await save(reading, () => false)).toEqual([])
    expect(await savedDays()).toEqual([daysAgo(3)])
  })

  it('nothing is deleted without a valid health agreement', async () => {
    await insert(daysAgo(3))
    await storeHealthYes(db, { granted: false, recordedAt: '2027-03-09T09:00:00.000Z' })
    expect(await save(readingOf(), () => false)).toEqual([])
    expect(await savedDays()).toEqual([daysAgo(3)])
  })

  it('saves and deletes in one transaction: when a delete fails, nothing is saved', async () => {
    await insert(daysAgo(3))
    await db.execute("CREATE TRIGGER no_delete BEFORE DELETE ON recorded_strength_days BEGIN SELECT RAISE(ABORT, 'no'); END")
    await expect(save(readingOf(), notBetween(3, 3))).rejects.toThrow()
    expect(await savedDays()).toEqual([daysAgo(3)])
  })
})

describe('all saved days in one read', () => {
  it('are those from the start day on, oldest first', async () => {
    await save(readingOf({ strength: [2], lastDayAgo: 5 }))
    expect(await repository().listDays(daysAgo(3))).toEqual([
      { day: daysAgo(3), hasStrength: false },
      { day: daysAgo(2), hasStrength: true },
      { day: daysAgo(1), hasStrength: false },
    ])
  })
})

describe('3. correcting saved days', () => {
  beforeEach(() => save(readingOf({ strength: [2], lastDayAgo: 3 })))

  it('follows the new reading both ways', async () => {
    await save(readingOf({ strength: [1, 3], lastDayAgo: 3 }))
    expect(await rows()).toEqual([
      { day: daysAgo(3), has_strength: 1 },
      { day: daysAgo(2), has_strength: 0 },
      { day: daysAgo(1), has_strength: 1 },
    ])
  })

  it.each([
    ['an empty reading on an iPhone', readingOf({ ...iPhone, ...nothingBack })],
    ['no access', readingOf({ canRead: false })],
    ['a reading that failed', null],
  ])('%s changes nothing', async (_name, reading) => {
    const before = await rows()
    expect(await save(reading)).toEqual([])
    expect(await rows()).toEqual(before)
  })

  it('an empty reading on Android with the permission is a fact: "yes" becomes "no"', async () => {
    expect(await save(readingOf(nothingBack))).toEqual([daysAgo(2)])
    expect(await savedOn(2)).toBe(0)
  })

  it('a day that can no longer be read keeps its row', async () => {
    await insert(daysAgo(35))
    await save(readingOf())
    expect(await savedOn(35)).toBe(1)
  })
})

describe('the changed days, for past scores', () => {
  it('are those that went between yes and no, once per change; a first save is not a change', async () => {
    expect(await save(readingOf({ strength: [2, 5] }))).toEqual([])
    expect(await save(readingOf({ strength: [1, 5] }))).toEqual([daysAgo(2), daysAgo(1)])
    expect(await save(readingOf({ strength: [1, 5] }))).toEqual([])
  })
})

describe('4. a week', () => {
  const week = weekFromDatabase
  const fillWeek = async (lastDayAgo: number, strengthDaysAgo: readonly number[]) => {
    for (let ago = lastDayAgo; ago < lastDayAgo + 7; ago += 1) await insert(daysAgo(ago), strengthDaysAgo.includes(ago) ? 1 : 0)
  }

  it('gives its strength days, oldest first, and none of the weeks around it', async () => {
    await fillWeek(3, [4, 9])
    await insert(daysAgo(2))
    await insert(daysAgo(10))
    expect(await week(daysAgo(3))).toEqual([daysAgo(9), daysAgo(4)])
  })

  it('with a day missing is not answered', async () => {
    await fillWeek(3, [4])
    await db.run('DELETE FROM recorded_strength_days WHERE day = ?', [daysAgo(6)])
    expect(await week(daysAgo(3))).toBeNull()
  })

  it('without any strength is not answered, never an empty list', async () => {
    await fillWeek(3, [])
    expect(await week(daysAgo(3))).toBeNull()
  })

  it('a finished day without a row is missing, also when the reading has it', async () => {
    await fillWeek(1, [4])
    await db.run('DELETE FROM recorded_strength_days WHERE day = ?', [daysAgo(1)])
    expect(await week(daysAgo(1), readingOf({ strength: [1] }))).toBeNull()
  })

  it('takes today from the reading', async () => {
    await fillWeek(1, [4])
    expect(await week(today, readingOf({ strength: [0] }))).toEqual([daysAgo(4), today])
    expect(await week(today, readingOf())).toEqual([daysAgo(4)])
  })

  it.each([
    ['the reading failed', null],
    ['there is no access', readingOf({ canRead: false })],
    ['an iPhone gave no workout at all', readingOf({ ...iPhone, ...nothingBack })],
    ['the reading is from yesterday', readingOf({ readOn: daysAgo(1) })],
  ])('today is missing when %s', async (_name, reading) => {
    await fillWeek(1, [4])
    expect(await week(today, reading)).toBeNull()
  })

  it('today never comes from a row, as after a flight west', async () => {
    await fillWeek(0, [0])
    expect(await week(today, null)).toBeNull()
    expect(await week(today, readingOf({ strength: [3] }))).toBeNull()
  })

  it('does not take today into another week', async () => {
    await fillWeek(2, [4])
    await db.run('DELETE FROM recorded_strength_days WHERE day = ?', [daysAgo(8)])
    expect(await week(daysAgo(2), readingOf({ strength: [0] }))).toBeNull()
  })
})

const keepStrengthOnlyOn = async (ago: number) => {
  await db.run('UPDATE recorded_strength_days SET has_strength = 0')
  await db.run('UPDATE recorded_strength_days SET has_strength = 1 WHERE day = ?', [daysAgo(ago)])
}

describe('6. the end date', () => {
  it('is 49 days after the day: gone at the first start after that', async () => {
    expect(strengthDayKeptDays).toBe(49)
    for (const ago of [51, 50, 49, 48]) await insert(daysAgo(ago))
    await repository().deleteExpired(today)
    expect(await savedDays()).toEqual([daysAgo(49), daysAgo(48)])
  })

  it('a reading never brings an older day back', async () => {
    await save(readingOf({ lastDayAgo: 60 }))
    expect((await savedDays())[0]).toBe(daysAgo(49))
  })

  it('leaves the 41 days a score can need: the week whose first day is 41 days ago still counts', async () => {
    for (let start = 60; start >= 0; start -= 1) {
      await save(readingOf({ readOn: daysAgo(start), strength: [3], lastDayAgo: 29 }))
      await repository().deleteExpired(daysAgo(start))
    }
    await keepStrengthOnlyOn(41)
    expect(await weekFromDatabase(daysAgo(35))).toEqual([daysAgo(41)])
  })
})

describe('7. the health agreement', () => {
  const storeNo = () => storeHealthYes(db, { granted: false, recordedAt: '2027-03-09T09:00:00.000Z' })

  it('saves nothing without one', async () => {
    await storeNo()
    expect(await save(readingOf())).toEqual([])
    expect(await rows()).toEqual([])
  })

  it('and the erase count are asked inside the transaction of the save', async () => {
    const asked: string[] = []
    const inTransaction: SqlDatabase = {
      ...db,
      getFirst: async () => {
        throw new Error('asked outside the transaction')
      },
      transaction: (task) => db.transaction((transaction) => task({ ...transaction, getFirst: (sql, params) => (asked.push(String(params?.[0])), transaction.getFirst(sql, params)) })),
    }
    await createRecordedStrengthDaysRepository(inTransaction, {
      checkHealthAgreement: async (from) => {
        expect(from).not.toBe(inTransaction)
        return checkLatestHealthAnswer(from)
      },
    }).saveReading(readingOf({ lastDayAgo: 1 }), { mayCount: everyDay, unlessHealthErasedSince: 0 })
    expect(asked).toContain(healthEraseStateKeys.eraseCount)
    expect(await rows()).toHaveLength(1)
  })

  it('switched off: the rows stay, are not used, and still end', async () => {
    for (let ago = 1; ago <= 7; ago += 1) await insert(daysAgo(ago))
    await insert(daysAgo(50))
    await storeNo()
    expect(await weekFromDatabase(daysAgo(1))).toBeNull()
    await repository().deleteExpired(today)
    expect(await savedDays()).toHaveLength(7)
  })
})

describe('8. deleting', () => {
  // Local time, near midnight: the erase day is the phone's own day.
  const eraseTimes = [new Date(2027, 2, 5, 0, 30).toISOString(), new Date(2027, 2, 5, 23, 30).toISOString()]

  it('"Delete my health information" removes every row, and also when it follows another phone', async () => {
    for (const followedEpoch of [undefined, 4]) {
      await insert(daysAgo(1))
      await eraseHealthData(db, { at: `${today}T09:00:00.000Z`, serverErasePending: false, ...(followedEpoch ? { followedEpoch } : {}) })
      expect(await rows()).toEqual([])
    }
  })

  it.each(eraseTimes)('days up to and including the day of the deletion are never filled in again (%s)', async (at) => {
    await eraseHealthData(db, { at, serverErasePending: false })
    await save(readingOf({ strength: [3, 4, 5, 6] }))
    expect(await savedDays()).toEqual(['2027-03-06', '2027-03-07', '2027-03-08', '2027-03-09'])
  })

  it('a reading from before the deletion is not saved after it', async () => {
    const eraseCount = await readHealthEraseCount(db)
    await eraseHealthData(db, { at: '2027-03-01T09:00:00.000Z', serverErasePending: false })
    expect(await repository().saveReading(readingOf(), { mayCount: everyDay, unlessHealthErasedSince: eraseCount })).toEqual([])
    expect(await rows()).toEqual([])
  })

  it.each(eraseTimes)('a phone that signs in to an account with an earlier deletion loses the days up to and including it (%s)', async (erasedAt) => {
    for (const day of ['2027-03-04', '2027-03-05', '2027-03-06']) await insert(day)
    await bindAccount(db, 'user-1', 'email')
    await createHealthEraseStore(db, () => 'request').takeOverErase({ healthEpoch: 3, erasedAt })
    expect(await savedDays()).toEqual(['2027-03-06'])
    await save(readingOf())
    expect((await savedDays())[0]).toBe('2027-03-06')
  })
})

describe('10. the export', () => {
  it('has the day and yes or no', async () => {
    await insert(daysAgo(1))
    expect((await exportLocalData(db)).recorded_strength_days).toEqual([{ day: daysAgo(1), has_strength: 1 }])
  })
})

describe('the upgrade from version 28', () => {
  it('adds the empty table and keeps what was there', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, migrations.slice(0, 28))
    await old.run("INSERT INTO checkins (id, day, mood, updated_at) VALUES ('c1', '2027-03-01', 4, 't')")
    expect(await runMigrations(old, migrations)).toMatchObject({ fromVersion: 28, applied: ['create_recorded_strength_days'] })
    expect(await old.getAll('SELECT * FROM recorded_strength_days')).toEqual([])
    expect(await old.getFirst('SELECT day, mood FROM checkins')).toEqual({ day: '2027-03-01', mood: 4 })
  })
})
