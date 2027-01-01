import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { exportLocalData } from './exportLocalData'
import { eraseHealthData, healthEraseStateKeys, readHealthEraseCount, takeOverHealthErase } from './healthErase'
import { healthWeightSavedAheadKey, healthWeightSavedHereKey } from './healthWeightKey'
import { createHealthWeightRepository, type HealthWeight, type HealthWeightReading, type HealthWeightRepository, type SettleHealthWeightOptions } from './healthWeightRepository'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'

// The latest weight from Apple Health or Health Connect (architecture 5.3.4, H4; Dr. Fatima, 27 Dec 2026, section 5).

let db: SqlDatabase
let weights: HealthWeightRepository
let ids = 0

const today = '2026-12-27'
const at = '2026-12-27T09:00:00.000Z'

const reading = (list: readonly [string, number][], over: Partial<HealthWeightReading> = {}): HealthWeightReading => ({
  weights: list.map(([day, kg]) => ({ day, kg })),
  fromDay: '2026-11-28',
  toDay: today,
  isAllowed: true,
  ...over,
})
// At noon in UTC, when tomorrow has begun somewhere. What a wrong date does: wrongDateWeights.test.ts and dateWasWrong.test.ts.
const settleWhole = (read: HealthWeightReading, over: Partial<SettleHealthWeightOptions> = {}, repository = weights) =>
  repository.settleReading(read, { today, arePastDaysSaved: true, updatedAt: `${over.today ?? today}T12:00:00.000Z`, newId: () => `new-${(ids += 1)}`, deviceId: 'phone-a', ...over })
const onDay = (day: string, list: readonly [string, number][], over: Partial<HealthWeightReading> = {}) => settleWhole(reading(list, { toDay: day, ...over }), { today: day })
const settle = async (...args: Parameters<typeof settleWhole>) => (await settleWhole(...args)).isChanged
const kept = async () => (await weights.load()).weights
const rows = () => db.getAll('SELECT day, weight_kg AS kg, weight_deleted AS gone FROM health_daily WHERE deleted = 0 ORDER BY day')
const mark = async () => (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [healthWeightSavedHereKey]))?.value ?? null
const aheadMark = async () => (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [healthWeightSavedAheadKey]))?.value ?? null
const queued = async () =>
  (await db.getAll<{ operation: string; record: string }>("SELECT operation, record FROM sync_outbox WHERE table_name = 'health_daily' ORDER BY sequence")).map(({ operation, record }) => {
    const parsed: unknown = JSON.parse(record)
    if (typeof parsed !== 'object' || parsed === null || !('day' in parsed && 'weightKg' in parsed && 'weightDeleted' in parsed)) throw new Error(`Not a weight record: ${record}`)
    return { operation, day: parsed.day, weightKg: parsed.weightKg, weightDeleted: parsed.weightDeleted }
  })
const fromOtherPhone = (day: string, weightKg: number | null, weightDeleted = false, id = `other-${day}`) =>
  weights.putSyncRecords([{ id, updatedAt: day > today ? `${day}T09:00:00.000Z` : at, deleted: false, deviceId: 'phone-b', day, weightKg, weightDeleted }])

const openDatabase = async () => {
  const opened = await openMemoryDatabase()
  await runMigrations(opened, migrations)
  await storeHealthYes(opened)
  return opened
}

beforeEach(async () => {
  ids = 0
  db = await openDatabase()
  weights = createHealthWeightRepository(db)
})

describe('saving the latest weight', () => {
  it('saves only the newest, rounded to one decimal, and queues it', async () => {
    expect(await settle(reading([['2026-12-01', 73], ['2026-12-20', 71.449], ['2026-12-10', 72]]))).toBe(true)
    expect(await kept()).toEqual([{ day: '2026-12-20', kg: 71.4 }])
    expect(await queued()).toEqual([{ operation: 'insert', day: '2026-12-20', weightKg: 71.4, weightDeleted: false }])
  })

  it('the same reading again writes nothing, also with more decimals', async () => {
    await settle(reading([['2026-12-20', 71.44]]))
    await db.run('DELETE FROM sync_outbox')
    expect(await settle(reading([['2026-12-20', 71.44]]))).toBe(false)
    expect(await queued()).toEqual([])
  })

  it('leaves out a day that has not begun and a number the server refuses', async () => {
    expect(await settle(reading([['2026-12-28', 70], ['2026-12-26', 19.9], ['2026-12-25', 400.1]]))).toBe(false)
    expect(await rows()).toEqual([])
  })

  it('a newer one replaces it: the older day keeps no number', async () => {
    await settle(reading([['2026-12-20', 71.4]]))
    await settle(reading([['2026-12-20', 71.4], ['2026-12-26', 70.9]]))
    expect(await rows()).toEqual([{ day: '2026-12-20', kg: null, gone: 0 }, { day: '2026-12-26', kg: 70.9, gone: 0 }])
    expect(await kept()).toEqual([{ day: '2026-12-26', kg: 70.9 }])
  })

  it('keeps the older one until the past days are saved, or those days would lose Body', async () => {
    await settle(reading([['2026-12-20', 71.4]]))
    const both = reading([['2026-12-20', 71.4], ['2026-12-26', 70.9]])
    await settle(both, { arePastDaysSaved: false })
    expect(await kept()).toEqual([{ day: '2026-12-26', kg: 70.9 }, { day: '2026-12-20', kg: 71.4 }])
    // The scores of the past days are saved now.
    expect(await settle(both, { arePastDaysSaved: true })).toBe(true)
    expect(await kept()).toEqual([{ day: '2026-12-26', kg: 70.9 }])
  })

  it.each([['2026-12-20', 1], ['2026-12-21', 2]])('a newest weight of %s: %i kept, as each past day it does not cover needs the older one', async (day, count) => {
    await settle(reading([['2026-12-05', 71.4]]))
    await settle(reading([['2026-12-05', 71.4], [day, 70.9]]), { arePastDaysSaved: false })
    expect(await kept()).toHaveLength(count)
  })

  it('a corrected number of the same day is taken over', async () => {
    await settle(reading([['2026-12-26', 17.1 + 60]]))
    expect(await settle(reading([['2026-12-26', 71.7]]))).toBe(true)
    expect(await kept()).toEqual([{ day: '2026-12-26', kg: 71.7 }])
  })

  it('a weight another phone saved for the day is not overwritten, so two phones never take turns', async () => {
    await fromOtherPhone('2026-12-26', 70.2)
    expect(await settle(reading([['2026-12-26', 70.9]]))).toBe(false)
    // Both had saved the day, and the other phone's number won.
    await settle(reading([['2026-12-27', 70.5]]))
    await db.run("UPDATE health_daily SET weight_kg = 69.9 WHERE day = '2026-12-27'")
    expect(await settle(reading([['2026-12-27', 70.5]]))).toBe(false)
    expect((await kept())[0]).toEqual({ day: '2026-12-27', kg: 69.9 })
  })
})

// RF-277: a weight dated after today never counts as the newest, never keeps a newer one from being copied and never
// clears an older one (Dr. Fatima).
describe('a weight of a day that has not come yet', () => {
  const ahead = '2027-01-05'
  const wrong = { day: ahead, kg: 80, dateWasWrong: true }
  // The clock was ahead: this phone copied a weight for a day that is still to come.
  const copyAhead = () => settle(reading([[ahead, 80]], { toDay: ahead }), { today: ahead })

  it('the clock is right again: a newer real weight is copied, and later ones too', async () => {
    await copyAhead()
    expect(await settle(reading([['2026-12-26', 50]]))).toBe(true)
    expect(await kept()).toEqual([wrong, { day: '2026-12-26', kg: 50 }])
    await settle(reading([['2026-12-26', 50], ['2026-12-27', 49.5]]))
    expect(await kept()).toEqual([wrong, { day: '2026-12-27', kg: 49.5 }])
    expect(await settle(reading([['2026-12-26', 50], ['2026-12-27', 49.4]]))).toBe(true)
    expect(await kept()).toEqual([wrong, { day: '2026-12-27', kg: 49.4 }])
  })

  it('an older right weight is not cleared, with or without a reading that has it', async () => {
    await settle(reading([['2026-12-20', 50]]))
    await fromOtherPhone(ahead, 80)
    // Only its mark is new.
    expect(await settle(reading([['2026-12-20', 50]]))).toBe(true)
    expect(await settle(reading([['2026-12-20', 50]]))).toBe(false)
    expect(await settle(reading([], { isAllowed: null }))).toBe(false)
    expect(await kept()).toEqual([wrong, { day: '2026-12-20', kg: 50 }])
  })

  it('an older right weight that was cleared while the clock was ahead comes back', async () => {
    await settle(reading([['2026-12-20', 50]]))
    await copyAhead()
    expect(await kept()).toEqual([{ day: ahead, kg: 80 }])
    await settle(reading([['2026-12-20', 50]]))
    expect(await kept()).toEqual([wrong, { day: '2026-12-20', kg: 50 }])
  })

  it('another phone is a day ahead over the date line: its weight waits, and counts the next day', async () => {
    await fromOtherPhone('2026-12-28', 70)
    await settle(reading([['2026-12-27', 71]]))
    expect(await kept()).toEqual([{ day: '2026-12-28', kg: 70 }, { day: '2026-12-27', kg: 71 }])
    // This phone's health app never had it, so its own reading says nothing about it.
    await onDay('2026-12-28', [['2026-12-27', 71]])
    expect(await kept()).toEqual([{ day: '2026-12-28', kg: 70 }])
  })

  describe('its day comes', () => {
    beforeEach(async () => {
      await copyAhead()
      await settle(reading([['2026-12-26', 50]]))
    })

    it('and the health app has no weight for it: it goes, and the real one stays', async () => {
      const settled = await onDay(ahead, [['2026-12-26', 50]], { isAllowed: null })
      expect(settled).toEqual({ isChanged: true, goneDays: [ahead] })
      expect(await kept()).toEqual([{ day: '2026-12-26', kg: 50 }])
      expect([await mark(), await aheadMark()]).toEqual([JSON.stringify({ day: '2026-12-26', kg: 50 }), null])
    })

    it('and the health app has another number for it: that one is taken over', async () => {
      await onDay(ahead, [['2026-12-26', 50], [ahead, 51]])
      expect(await kept()).toEqual([{ ...wrong, kg: 51 }, { day: '2026-12-26', kg: 50 }])
      // Both are still here, so both numbers are remembered, and a delete of the real one is noticed too.
      expect([await mark(), await aheadMark()]).toEqual([JSON.stringify({ day: ahead, kg: 51 }), JSON.stringify({ day: '2026-12-26', kg: 50 })])
      expect((await onDay(ahead, [[ahead, 51]])).goneDays).toEqual(['2026-12-26'])
      expect(await kept()).toEqual([{ ...wrong, kg: 51 }])
      expect([await mark(), await aheadMark()]).toEqual([JSON.stringify({ day: ahead, kg: 51 }), null])
    })

    it('and the health app still has it: it counts, next to the real one, and goes once it is deleted there', async () => {
      await onDay(ahead, [['2026-12-26', 50], [ahead, 80]])
      expect(await kept()).toEqual([wrong, { day: '2026-12-26', kg: 50 }])
      // Both are still here, so both numbers are remembered.
      expect([await mark(), await aheadMark()]).toEqual([JSON.stringify({ day: '2026-12-26', kg: 50 }), JSON.stringify({ day: ahead, kg: 80 })])
      expect((await onDay('2027-01-06', [['2026-12-26', 50]])).goneDays).toEqual([ahead])
      expect(await kept()).toEqual([{ day: '2026-12-26', kg: 50 }])
    })

    it('not yet: it stays, whatever the health app has', async () => {
      expect((await onDay('2027-01-04', [['2026-12-26', 50]])).goneDays).toEqual([])
      expect(await kept()).toHaveLength(2)
    })
  })

  describe('the clock goes back twice', () => {
    const [first, second, third] = ['2027-01-05', '2027-01-04', '2027-01-03']
    const inHealthApp: [string, number][] = [[third, 49], [second, 50]]
    const goBackTwice = async () => {
      await onDay(first, [[first, 80]])
      await onDay(second, [[second, 50], [first, 80]])
      await onDay(third, [...inHealthApp, [first, 80]])
    }

    it("only the nearest day to come keeps its number, and both numbers have their mark: tomorrow's stays", async () => {
      await goBackTwice()
      expect(await kept()).toEqual([{ day: second, kg: 50 }, { day: third, kg: 49 }])
      expect([await mark(), await aheadMark()]).toEqual([JSON.stringify({ day: third, kg: 49 }), JSON.stringify({ day: second, kg: 50 })])
      // The other phones get the emptied day, not a deletion.
      expect((await queued()).filter(({ day }) => day === first).at(-1)).toMatchObject({ weightKg: null, weightDeleted: false })
      expect(await db.getAll("SELECT key FROM sync_state WHERE key = 'scoreSnapshots.changes'")).toEqual([])
      expect(await settle(reading([...inHealthApp, [first, 80]], { toDay: third }), { today: third })).toBe(false)
    })

    it('80 kg is deleted in the health app: it is not there on its day, and the real weight stays', async () => {
      await goBackTwice()
      await onDay(second, inHealthApp)
      await onDay(first, inHealthApp)
      expect(await kept()).toEqual([{ day: second, kg: 50 }])
    })

    it('80 kg is still in the health app: it is copied again on its day', async () => {
      await goBackTwice()
      await onDay(second, [...inHealthApp, [first, 80]])
      await onDay(first, [...inHealthApp, [first, 80]])
      expect(await kept()).toEqual([{ day: first, kg: 80, dateWasWrong: true }, { day: second, kg: 50 }])
      expect([await mark(), await aheadMark()]).toEqual([JSON.stringify({ day: first, kg: 80 }), JSON.stringify({ day: second, kg: 50 })])
      expect((await onDay(first, [[third, 49], [first, 80]])).goneDays).toEqual([second])
      expect((await kept())[0]).toEqual({ day: first, kg: 80, dateWasWrong: true })
      expect((await kept()).filter(({ day }) => day === second)).toEqual([])
    })

    it('two wrong dates come one after the other: the real one is the one that stays remembered', async () => {
      const [real, last] = ['2027-01-02', '2027-01-07']
      const all: [string, number][] = [[real, 50], [first, 80], [last, 82]]
      await onDay(last, [[last, 82]])
      await onDay(first, all.slice(1, 2))
      for (const day of [real, first, last, '2027-01-08']) await onDay(day, all.filter(([other]) => other <= day))
      expect(await kept()).toEqual([{ day: last, kg: 82, dateWasWrong: true }, { day: real, kg: 50 }])
      expect((await onDay('2027-01-08', all.slice(1))).goneDays).toEqual([real])
    })

    it('the person deleted 80 kg in our app before: it stays deleted, also on its day', async () => {
      await onDay(first, [[first, 80]])
      await onDay(second, [[second, 50], [first, 80]])
      await weights.deleteWeight(first, { updatedAt: at, deviceId: 'phone-a' })
      await onDay(third, [...inHealthApp, [first, 80]])
      await onDay(first, [...inHealthApp, [first, 80]])
      expect((await kept()).filter(({ day }) => day === first)).toEqual([])
      expect((await queued()).filter(({ day }) => day === first).at(-1)).toMatchObject({ weightKg: null, weightDeleted: true })
    })

    it.each([
      ['another number', 70],
      ['the same number', 80],
    ])('another phone wrote the day furthest ahead last, with %s: its row stays, and that phone checks it', async (_name, kg) => {
      await onDay(first, [[first, 80]])
      await onDay(second, [[second, 50]])
      await fromOtherPhone(first, kg, false, 'new-1')
      await onDay(third, inHealthApp)
      expect(await kept()).toEqual([{ day: first, kg, dateWasWrong: true }, { day: second, kg: 50 }, { day: third, kg: 49 }])
      expect(await aheadMark()).toBe(JSON.stringify({ day: second, kg: 50 }))
    })
  })

  it.each([
    ['deleted in our app', () => weights.deleteWeight(ahead, { updatedAt: at, deviceId: 'phone-a' })],
    ['deleted on another phone', () => fromOtherPhone(ahead, null, true, 'new-1')],
    ['deleted with all health information', () => eraseHealthData(db, { at, serverErasePending: false })],
  ])('%s: its number is not kept in the mark either', async (_name, remove) => {
    await copyAhead()
    await settle(reading([['2026-12-26', 50]]))
    expect(await aheadMark()).toBe(JSON.stringify({ day: ahead, kg: 80 }))
    await remove()
    expect(await aheadMark()).toBeNull()
  })
})

// RF-277: another phone can still be in the day before, where the weight before today's is the newest one.
describe('two phones on both sides of the date line', () => {
  let otherDb: SqlDatabase
  let other: HealthWeightRepository
  let healthApps: { ahead: [string, number][]; behind: [string, number][] }

  // As after a sync: what one phone changed is on the other, and nothing waits. Gives the number of changes that waited.
  const exchange = async () => {
    let count = 0
    for (const [from, to, own] of [[weights, other, db], [other, weights, otherDb]] as const) {
      const changed = await own.getAll<{ id: string }>("SELECT DISTINCT record_id AS id FROM sync_outbox WHERE table_name = 'health_daily'")
      await own.run('DELETE FROM sync_outbox')
      await to.putSyncRecords([...(await from.getSyncRecords(changed.map(({ id }) => id))).values()])
      count += changed.length
    }
    return count
  }
  const settleOn = async (phone: 'ahead' | 'behind', today: string) =>
    (await settleWhole(reading(healthApps[phone], { toDay: today }), { today, deviceId: `phone-${phone}` }, phone === 'ahead' ? weights : other)).isChanged
  // `weights` is the phone that is a day ahead.
  const round = async (aheadDay: string, behindDay: string) => {
    const isAheadChanged = await settleOn('ahead', aheadDay)
    const first = await exchange()
    const isBehindChanged = await settleOn('behind', behindDay)
    return { isAheadChanged, isBehindChanged, sent: first + (await exchange()) }
  }
  const quiet = { isAheadChanged: false, isBehindChanged: false, sent: 0 }
  const keptOnBoth = async () => [await kept(), (await other.load()).weights]

  beforeEach(async () => {
    otherDb = await openDatabase()
    other = createHealthWeightRepository(otherDb)
    healthApps = { ahead: [['2026-12-28', 70]], behind: [['2026-12-27', 71]] }
  })

  it("the other phone's weight of the day before stays for that day: later rounds change and send nothing, and it goes the day after", async () => {
    await round('2026-12-28', '2026-12-27')
    for (let count = 0; count < 3; count += 1) expect(await round('2026-12-28', '2026-12-27')).toEqual(quiet)
    const both = [{ day: '2026-12-28', kg: 70 }, { day: '2026-12-27', kg: 71 }]
    expect(await keptOnBoth()).toEqual([both, both])
    await round('2026-12-29', '2026-12-28')
    expect(await round('2026-12-29', '2026-12-28')).toEqual(quiet)
    expect(await keptOnBoth()).toEqual([[both[0]], [both[0]]])
  })

  it('the row was first of the phone that is ahead: it clears its own once, the other copies it again, and then nothing changes', async () => {
    healthApps = { ahead: [['2026-12-27', 71]], behind: [['2026-12-27', 71]] }
    await round('2026-12-27', '2026-12-26')
    healthApps.ahead.push(['2026-12-28', 70])
    expect(await round('2026-12-28', '2026-12-27')).toMatchObject({ isAheadChanged: true, isBehindChanged: true })
    for (let count = 0; count < 3; count += 1) expect(await round('2026-12-28', '2026-12-27')).toEqual(quiet)
    expect(await db.getFirst("SELECT weight_kg AS kg, device_id AS device FROM health_daily WHERE day = '2026-12-27' AND deleted = 0")).toEqual({ kg: 71, device: 'phone-behind' })
    expect(await db.getAll('SELECT day FROM health_daily WHERE deleted = 0')).toHaveLength(2)
  })

  it('both had saved the day before a sync, and one row won: nothing changes after the next round', async () => {
    healthApps = { ahead: [['2026-12-27', 71]], behind: [['2026-12-27', 71]] }
    await settleOn('ahead', '2026-12-27')
    await settleOn('behind', '2026-12-27')
    // The server had the first phone's row: the other one's goes and that one takes its place (a rekey).
    const [own] = await other.listIds()
    const records = [...(await weights.getSyncRecords(await weights.listIds())).values()]
    await other.removeRecords([own!])
    await other.putSyncRecords(records)
    for (const phoneDb of [db, otherDb]) await phoneDb.run('DELETE FROM sync_outbox')
    healthApps.ahead.push(['2026-12-28', 70])
    await round('2026-12-28', '2026-12-27')
    expect(await round('2026-12-28', '2026-12-27')).toEqual(quiet)
    expect((await keptOnBoth()).map((saved) => saved.length)).toEqual([2, 2])
  })

  it('deleted in the health app of the phone that copied it: it goes there at once, and on the other phone by sync', async () => {
    await round('2026-12-28', '2026-12-27')
    healthApps.behind = []
    await round('2026-12-28', '2026-12-27')
    expect(await keptOnBoth()).toEqual([[{ day: '2026-12-28', kg: 70 }], [{ day: '2026-12-28', kg: 70 }]])
    expect(await otherDb.getAll("SELECT key FROM sync_state WHERE key LIKE 'healthWeight.%'")).toEqual([])
    expect(await round('2026-12-28', '2026-12-27')).toEqual(quiet)
  })
})

describe('one phone, weighed every day', () => {
  it.each([['its own device id', 'phone-a'], ['no device id', undefined]])('%s: one weight, no history, one number remembered', async (_name, deviceId) => {
    const list: [string, number][] = []
    for (const day of ['2026-12-25', '2026-12-26', '2026-12-27']) {
      list.push([day, 71])
      await settleWhole(reading(list, { toDay: day }), { today: day, deviceId })
      expect(await kept()).toEqual([{ day, kg: 71 }])
      expect([await mark(), await aheadMark()]).toEqual([JSON.stringify({ day, kg: 71 }), null])
    }
  })

  it("a reinstalled app: the old row looks like another phone's, and goes the day after", async () => {
    await fromOtherPhone('2026-12-26', 71)
    await settle(reading([['2026-12-27', 70]]))
    expect(await kept()).toHaveLength(2)
    await onDay('2026-12-28', [['2026-12-27', 70]])
    expect(await kept()).toEqual([{ day: '2026-12-27', kg: 70 }])
  })
})

describe('deleted in the health app', () => {
  beforeEach(async () => {
    await settle(reading([['2026-12-20', 71.4]]))
  })

  it('goes here too, and the newest that is left takes its place', async () => {
    expect(await settle(reading([['2026-12-10', 72]], { isAllowed: null }))).toBe(true)
    expect(await rows()).toEqual([{ day: '2026-12-10', kg: 72, gone: 0 }])
  })

  it('is not told by the number: another number that day keeps the day', async () => {
    await settle(reading([['2026-12-20', 80]]))
    expect(await kept()).toEqual([{ day: '2026-12-20', kg: 80 }])
  })

  // Only the phone that copied that number can tell that it is gone (CodeRabbit on #603).
  it('a number of another phone for that day stays, and this phone forgets its own copy', async () => {
    const own = [...(await weights.getSyncRecords(['new-1'])).values()]
    await weights.putSyncRecords(own.map((record) => ({ ...record, deviceId: 'phone-b', weightKg: 70 })))
    await db.run('DELETE FROM sync_outbox')
    // Apple hides a refused permission: nothing is known, so the copy stays too.
    expect(await settleWhole(reading([], { isAllowed: null }))).toEqual({ isChanged: false, goneDays: [] })
    expect(await mark()).toBe('{"day":"2026-12-20","kg":71.4}')

    expect(await settleWhole(reading([]))).toEqual({ isChanged: false, goneDays: [] })
    expect(await kept()).toEqual([{ day: '2026-12-20', kg: 70 }])
    expect(await queued()).toEqual([])
    expect(await mark()).toBeNull()
  })

  it('its own number that came back from the server, rounded, still goes', async () => {
    await settle(reading([['2026-12-26', 70.94]]))
    const own = [...(await weights.getSyncRecords(await weights.listIds())).values()]
    await weights.putSyncRecords(own.map((record) => ({ ...record, updatedAt: '2026-12-27T09:00:01.000000+00:00' })))
    expect(await settleWhole(reading([['2026-12-10', 72]]))).toEqual({ isChanged: true, goneDays: ['2026-12-26'] })
  })

  it('iPhone, an empty reading: it stays, because access may be off', async () => {
    expect(await settle(reading([], { isAllowed: null }))).toBe(false)
    expect(await kept()).toEqual([{ day: '2026-12-20', kg: 71.4 }])
  })

  it('Android with the permission, an empty reading: it goes, and the mark with it', async () => {
    expect(await settle(reading([]))).toBe(true)
    expect(await kept()).toEqual([])
    expect(await mark()).toBeNull()
  })

  it('stays when the reading was not allowed, or its day was not read', async () => {
    const other: [string, number][] = [['2026-12-10', 72]]
    expect(await settle(reading(other, { isAllowed: false }))).toBe(false)
    expect(await settle(reading(other, { fromDay: '2026-12-21' }))).toBe(false)
    expect(await settle(reading(other, { toDay: '2026-12-19' }))).toBe(false)
    expect(await kept()).toEqual([{ day: '2026-12-20', kg: 71.4 }])
  })

  it('only the phone that saved it removes it', async () => {
    await fromOtherPhone('2026-12-26', 70.2)
    expect(await settle(reading([['2026-12-20', 71.4]], { isAllowed: null }), { arePastDaysSaved: false })).toBe(false)
    expect((await kept())[0]).toEqual({ day: '2026-12-26', kg: 70.2 })
  })

  it('comes back when it is in the health app again', async () => {
    await settle(reading([]))
    await settle(reading([['2026-12-20', 71.4]]))
    expect(await kept()).toEqual([{ day: '2026-12-20', kg: 71.4 }])
  })
})

describe('the copied number (savedHere) goes with the weight (Dr. Fatima, section 5, condition 5)', () => {
  const saved = '{"day":"2026-12-20","kg":71.4}'

  beforeEach(async () => {
    await settle(reading([['2026-12-20', 71.4]]))
    expect(await mark()).toBe(saved)
  })

  // The other phone's change of the same row, as a pull stores it.
  const pull = async (over: Partial<{ weightKg: number | null; weightDeleted: boolean; deleted: boolean }>) => {
    const own = [...(await weights.getSyncRecords(['new-1'])).values()]
    await weights.putSyncRecords(own.map((record) => ({ ...record, deviceId: 'phone-b', ...over })))
  }

  it.each([
    ['deleted in our app', { weightKg: null, weightDeleted: true }],
    ['replaced', { weightKg: null }],
    ['removed with its row', { deleted: true, weightKg: null }],
  ])('%s on another phone', async (_, change) => {
    await pull(change)
    expect(await mark()).toBeNull()
  })

  it('stays when the pull has another number for the day, or only another day', async () => {
    await pull({ weightKg: 70 })
    await fromOtherPhone('2026-12-26', 70.2)
    expect(await mark()).toBe(saved)
  })

  it('a newer weight of another phone: it goes when this phone empties the older day', async () => {
    await fromOtherPhone('2026-12-26', 70.2)
    await settle(reading([['2026-12-20', 71.4]]))
    expect(await mark()).toBeNull()
  })

  it('the server no longer has the row', async () => {
    await weights.markDeleted(['new-1'])
    expect(await mark()).toBeNull()
  })

  it('a rekey keeps it: the row is gone only until the server\'s record is stored', async () => {
    await db.transaction(async (transaction) => {
      const inside = createHealthWeightRepository(transaction)
      await inside.removeRecords(['new-1'])
      await inside.putSyncRecords([{ id: 'server-1', updatedAt: at, deleted: false, deviceId: 'phone-a', day: '2026-12-20', weightKg: 71.4, weightDeleted: false }])
    })
    expect(await mark()).toBe(saved)
    // So this phone can still tell that it was deleted in the health app.
    expect(await settleWhole(reading([]))).toEqual({ isChanged: true, goneDays: ['2026-12-20'] })
  })

  it('an earlier erase of the account takes it with the weight', async () => {
    await db.run("INSERT INTO sync_state (key, value) VALUES (?, '1')", [healthEraseStateKeys.takeOverPending])
    await takeOverHealthErase(db, { healthEpoch: 1, erasedAt: new Date(2026, 11, 20, 12).toISOString() })
    expect(await rows()).toEqual([])
    expect(await mark()).toBeNull()
  })

  it('two phones: a weight deleted on one leaves no number on the other', async () => {
    const otherDb = await openDatabase()
    const other = createHealthWeightRepository(otherDb)
    const copy = async (from: HealthWeightRepository, to: HealthWeightRepository) => to.putSyncRecords([...(await from.getSyncRecords(await from.listIds())).values()])
    await copy(weights, other)
    expect(await other.deleteWeight('2026-12-20', { updatedAt: at, deviceId: 'phone-b' })).toBe(true)
    await copy(other, weights)
    expect(await kept()).toEqual([])
    expect(await db.getAll("SELECT key FROM sync_state WHERE value LIKE '%71.4%'")).toEqual([])
  })
})

describe('replaced or deleted (RF-234)', () => {
  const replaced = async () => (await weights.load()).replacedDays

  it('a day is replaced once a later day has a weight', async () => {
    await settle(reading([['2026-12-20', 71.4]]))
    await settle(reading([['2026-12-20', 71.4], ['2026-12-22', 71.2]]))
    await settle(reading([['2026-12-20', 71.4], ['2026-12-22', 71.2], ['2026-12-26', 70.9]]))
    expect(await weights.load()).toEqual({ weights: [{ day: '2026-12-26', kg: 70.9 }], replacedDays: ['2026-12-22', '2026-12-20'], deletedDays: [] })
  })

  it('it stays replaced when the later weight is deleted in our app; the deleted day is not', async () => {
    await settle(reading([['2026-12-20', 71.4]]))
    await settle(reading([['2026-12-20', 71.4], ['2026-12-26', 70.9]]))
    await weights.deleteWeight('2026-12-26', { updatedAt: at })
    // The deleted day is named, so a score that used its weight isn't taken for a replaced one.
    expect(await weights.load()).toEqual({ weights: [], replacedDays: ['2026-12-20'], deletedDays: ['2026-12-26'] })
  })

  it('a day without a number and nothing later is not replaced', async () => {
    await fromOtherPhone('2026-12-10', 72)
    await fromOtherPhone('2026-12-20', null)
    expect(await replaced()).toEqual([])
  })

  it('a removed row counts neither as replaced nor as the later day', async () => {
    await fromOtherPhone('2026-12-20', null)
    await fromOtherPhone('2026-12-26', 70)
    await weights.markDeleted(['other-2026-12-26'])
    expect(await replaced()).toEqual([])
  })

  it('a reading names the day that was gone from the health app, and only that one', async () => {
    await settle(reading([['2026-12-20', 71.4]]))
    expect(await settleWhole(reading([['2026-12-20', 71.4]]))).toEqual({ isChanged: false, goneDays: [] })
    expect(await settleWhole(reading([['2026-12-26', 70.9]], { fromDay: '2026-12-21' }))).toEqual({ isChanged: true, goneDays: [] })
    expect(await settleWhole(reading([['2026-12-10', 72]]))).toEqual({ isChanged: true, goneDays: ['2026-12-26'] })
  })
})

describe('deleted in our app', () => {
  it('keeps the day and never the number; nothing comes back for that day, and the next older one takes its place', async () => {
    const both = reading([['2026-12-10', 72], ['2026-12-20', 71.4]])
    await settle(both)
    expect(await weights.deleteWeight('2026-12-20', { updatedAt: at, deviceId: 'phone-a' })).toBe(true)
    expect(await kept()).toEqual([])
    expect(await mark()).toBeNull()
    expect(await queued()).toEqual([{ operation: 'insert', day: '2026-12-20', weightKg: null, weightDeleted: true }])

    await settle(both)
    await settle(reading([['2026-12-10', 72], ['2026-12-20', 68]]))
    expect(await rows()).toEqual([{ day: '2026-12-10', kg: 72, gone: 0 }, { day: '2026-12-20', kg: null, gone: 1 }])
  })

  it('a delete on another phone counts here', async () => {
    await fromOtherPhone('2026-12-20', null, true)
    expect(await settle(reading([['2026-12-20', 71.4]]))).toBe(false)
  })

  // The window was open on it when its number went by itself (profile 6.1). The person was told that no weight from that day
  // is copied again.
  it('a day that was just replaced, or gone from the health app: marked all the same, once', async () => {
    await settle(reading([['2026-12-20', 71.4]]))
    await settle(reading([['2026-12-20', 71.4], ['2026-12-26', 70.9]]))
    expect(await weights.deleteWeight('2026-12-20', { updatedAt: at })).toBe(true)
    expect(await weights.deleteWeight('2026-12-20', { updatedAt: at })).toBe(false)
    expect(await weights.load()).toEqual({ weights: [{ day: '2026-12-26', kg: 70.9 }], replacedDays: [], deletedDays: ['2026-12-20'] })
    await weights.deleteWeight('2026-12-26', { updatedAt: at })
    await settle(reading([['2026-12-20', 71.4], ['2026-12-26', 70.9]]))
    expect(await kept()).toEqual([])
  })

  it('a day without a weight: nothing', async () => {
    expect(await weights.deleteWeight('2026-12-20', { updatedAt: at })).toBe(false)
    expect(await queued()).toEqual([])
  })
})

describe('export and both deletions', () => {
  it('the export has the weight and its day, not the emptied days and not the mark', async () => {
    await settle(reading([['2026-12-10', 72]]))
    await settle(reading([['2026-12-20', 71.4]]))
    await settle(reading([['2026-12-26', 71]]))
    await weights.deleteWeight('2026-12-26', { updatedAt: at })
    await settle(reading([['2026-12-20', 71.4]]))
    const exported = (await exportLocalData(db)).health_daily
    expect(exported).toMatchObject([{ day: '2026-12-20', weight_kg: 71.4 }])
    expect(Object.keys(exported?.[0] ?? {})).not.toContain('weight_deleted')
  })

  it('"Delete my health information" removes the weight, the mark and what waits; a reading from before it writes nothing', async () => {
    await settle(reading([['2026-12-20', 71.4]]))
    const before = await readHealthEraseCount(db)
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await db.getAll('SELECT * FROM health_daily')).toEqual([])
    expect(await mark()).toBeNull()
    expect(await queued()).toEqual([])
    expect(await settle(reading([['2026-12-20', 71.4]]), { unlessHealthErasedSince: before })).toBe(false)
    expect(await rows()).toEqual([])
  })

  it('an earlier erase of the account takes the weights up to its day, never a later one', async () => {
    await settle(reading([['2026-12-20', 71.4]]))
    await settle(reading([['2026-12-26', 70.9]]), { arePastDaysSaved: false })
    await db.run("INSERT INTO sync_state (key, value) VALUES (?, '1')", [healthEraseStateKeys.takeOverPending])
    await takeOverHealthErase(db, { healthEpoch: 1, erasedAt: new Date(2026, 11, 20, 12).toISOString() })
    expect(await rows()).toEqual([{ day: '2026-12-26', kg: 70.9, gone: 0 }])
    expect((await queued()).map(({ day }) => day)).toEqual(['2026-12-26'])
  })
})

describe('sync', () => {
  it('a deleted row keeps only its day', async () => {
    await fromOtherPhone('2026-12-20', 71.4)
    await weights.markDeleted(['other-2026-12-20'])
    expect(await db.getAll('SELECT day, weight_kg, weight_deleted FROM health_daily')).toEqual([{ day: '2026-12-20', weight_kg: null, weight_deleted: 0 }])
  })

  it('the other phone empties the older day after it pulled a newer one', async () => {
    await settle(reading([['2026-12-20', 71.4]]))
    await fromOtherPhone('2026-12-26', 70.2)
    expect(await settle(reading([['2026-12-20', 71.4]]))).toBe(true)
    expect(await kept()).toEqual<HealthWeight[]>([{ day: '2026-12-26', kg: 70.2 }])
  })
})
