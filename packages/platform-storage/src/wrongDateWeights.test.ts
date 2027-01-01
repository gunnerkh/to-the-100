import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { createHealthWeightRepository } from './healthWeightRepository'
import { createPeriodicAnswersRepository } from './periodicAnswersRepository'
import { runMigrations } from './runMigrations'
import { isSavedEarly } from './savedEarly'

// RF-279: a weight that was certainly saved before its own day (the phone's date was wrong) doesn't push out the real one
// next to it, up to day 90 after its date (architecture 5.3.4; Dr. Fatima, 1 Jan 2027). How a weight gets its yes, and that nothing
// takes it back: dateWasWrong.test.ts (RF-286).

const wrongDay = '2027-01-05'
const realDay = '2027-01-04'
const savedAt = '2027-01-01T09:00:00.000Z'
const day90 = '2027-04-05'
const day91 = '2027-04-06'

let ids = 0
const newId = () => `w-${(ids += 1)}`

const openPhone = async (deviceId: string) => {
  const db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
  const weights = createHealthWeightRepository(db)
  const typed = createPeriodicAnswersRepository(db)
  return {
    db,
    weights,
    // `null`: the health app can't be read.
    settle: async (today: string, list: readonly [string, number][] | null, { arePastDaysSaved = true, updatedAt = `${today}T09:00:00.000Z` } = {}) =>
      (
        await weights.settleReading(
          list && { weights: list.map(([day, kg]) => ({ day, kg })), fromDay: '2026-11-01', toDay: today, isAllowed: true },
          { today, arePastDaysSaved, updatedAt, newId, deviceId },
        )
      ).isChanged,
    // A weight that is known to have a wrong date. Its time says nothing: the server writes its own later.
    early: async (day: string, kg: number, id = newId()) => {
      await db.run('INSERT INTO health_daily (id, day, weight_kg, date_was_wrong, updated_at, device_id) VALUES (?, ?, ?, 1, ?, ?)', [id, day, kg, `${day}T09:00:00.000000+00:00`, deviceId])
    },
    normal: async (day: string, kg: number) => {
      await db.run('INSERT INTO health_daily (id, day, weight_kg, updated_at, device_id) VALUES (?, ?, ?, ?, ?)', [newId(), day, kg, `${day}T09:00:00.000Z`, deviceId])
    },
    type: (day: string, kg: number, updatedAt = `${day}T10:00:00.000Z`) => typed.saveAnswer({ answerType: 'weight', answeredOn: day, value: kg, itemAnswers: null }, { updatedAt, newId }),
    typedDays: async () => (await db.getAll<{ day: string }>("SELECT answered_on AS day FROM periodic_answers WHERE deleted = 0 ORDER BY answered_on")).map(({ day }) => day),
    kept: async () => (await weights.load()).weights.map(({ day, kg }) => `${day} ${kg}`),
  }
}
type Phone = Awaited<ReturnType<typeof openPhone>>
let phone: Phone

beforeEach(async () => {
  ids = 0
  phone = await openPhone('phone-a')
})

const both = [`${wrongDay} 80`, `${realDay} 48`]

describe('isSavedEarly', () => {
  it('is the moment, 14 hours before the day begins in UTC: exactly then is not early, a second before is', () => {
    expect(isSavedEarly(wrongDay, '2027-01-04T10:00:00.000Z')).toBe(false)
    expect(isSavedEarly(wrongDay, '2027-01-04T09:59:59.000Z')).toBe(true)
    expect(isSavedEarly(wrongDay, '2027-01-04T10:00:00.000000+00:00')).toBe(false)
    expect(isSavedEarly(wrongDay, '2027-01-04T09:59:59.999999+00:00')).toBe(true)
  })

  it('a morning in Tokyo, then a flight west: not early', () => {
    // 5 January, 07:00 in Tokyo.
    expect(isSavedEarly(wrongDay, '2027-01-04T22:00:00.000Z')).toBe(false)
  })

  it('a time that can\'t be read is not early', () => expect(isSavedEarly(wrongDay, 't')).toBe(false))
})

describe('the day of a weight saved too early has come', () => {
  beforeEach(async () => {
    await phone.early(wrongDay, 80)
    await phone.settle(realDay, [[realDay, 48]])
  })

  it('the real weight before it stays, also at later readings that have both', async () => {
    expect(await phone.settle(wrongDay, [[wrongDay, 80], [realDay, 48]])).toBe(false)
    expect(await phone.settle('2027-01-20', [[wrongDay, 80], [realDay, 48]])).toBe(false)
    expect(await phone.kept()).toEqual(both)
  })

  it('load tells that the date of the early one was wrong, and nothing about the other', async () => {
    expect((await phone.weights.load()).weights).toEqual([{ day: wrongDay, kg: 80, dateWasWrong: true }, { day: realDay, kg: 48 }])
  })

  it('a weight of a later day ends it: only that one stays', async () => {
    await phone.settle('2027-01-06', [[wrongDay, 80], [realDay, 48], ['2027-01-06', 49]])
    expect(await phone.kept()).toEqual(['2027-01-06 49'])
  })

  it('an older weight that was never copied is not copied next to it afterwards', async () => {
    await phone.weights.deleteWeight(realDay, { updatedAt: savedAt })
    expect(await phone.settle(wrongDay, [[wrongDay, 80], ['2027-01-03', 48]])).toBe(false)
    expect(await phone.kept()).toEqual([`${wrongDay} 80`])
  })

  it.each([
    ['with a reading', [[wrongDay, 80], [realDay, 48]] as [string, number][]],
    ['when the health app can\'t be read', null],
  ])('%s: both on day 90, only the newest on day 91', async (_name, list) => {
    expect(await phone.settle(day90, list)).toBe(false)
    expect(await phone.kept()).toEqual(both)
    expect(await phone.settle(day91, list)).toBe(true)
    expect(await phone.kept()).toEqual([both[0]])
    expect(await phone.settle(day91, list)).toBe(false)
  })

  it('no reading is no delete, copies nothing, and waits for the past days as before', async () => {
    expect(await phone.settle('2027-01-06', null)).toBe(false)
    expect(await phone.kept()).toEqual(both)
    await phone.normal('2027-01-07', 49)
    expect(await phone.settle('2027-01-07', null, { arePastDaysSaved: false })).toBe(false)
    expect(await phone.settle('2027-01-07', null)).toBe(true)
    expect(await phone.kept()).toEqual(['2027-01-07 49'])
  })

  it.each([
    ['the kept one, in the health app', async () => void (await phone.settle('2027-01-06', [[wrongDay, 80]])), both[0]],
    ['the kept one, in our app', async () => void (await phone.weights.deleteWeight(realDay, { updatedAt: savedAt })), both[0]],
    ['the early one, in our app', async () => void (await phone.weights.deleteWeight(wrongDay, { updatedAt: savedAt })), both[1]],
  ])('deleted for good: %s', async (_name, remove, left) => {
    await phone.settle(wrongDay, [[wrongDay, 80], [realDay, 48]])
    await remove()
    expect(await phone.kept()).toEqual([left])
    await phone.settle('2027-01-07', left === both[0] ? [[wrongDay, 80]] : [[wrongDay, 80], [realDay, 48]])
    expect(await phone.kept()).toEqual([left])
  })

  describe('with a typed weight', () => {
    it('of a later day: only the newest from the health app stays, and the typed one', async () => {
      await phone.type('2027-01-06', 49)
      await phone.settle('2027-01-06', null)
      expect(await phone.kept()).toEqual([both[0]])
      expect(await phone.typedDays()).toEqual(['2027-01-06'])
    })

    it.each([
      ['of a later day, saved too early itself', '2027-01-06', 1],
      ['of the same day', wrongDay, 0],
      ['of a day that has not come yet', '2027-01-08', 0],
    ])('%s: both stay', async (_name, day, isWrong) => {
      await phone.type(day, 70)
      await phone.db.run('UPDATE periodic_answers SET date_was_wrong = ?', [isWrong])
      await phone.settle('2027-01-06', null)
      expect(await phone.kept()).toEqual(both)
    })
  })
})

describe('everyone else: one weight, no history', () => {
  it('a normal weight after a low one: the older goes', async () => {
    await phone.settle(realDay, [[realDay, 48]])
    await phone.settle(wrongDay, [[realDay, 48], [wrongDay, 80]])
    expect(await phone.kept()).toEqual([`${wrongDay} 80`])
  })
})

// Dr. Fatima, 1 Jan 2027: when one of three has to go, it is never the newest one that was saved on its own day.
describe('three weights', () => {
  it('two saved too early: the first of them goes the day after the second one\'s day', async () => {
    await phone.early(wrongDay, 80)
    await phone.early('2027-01-07', 82)
    await phone.settle(realDay, [[realDay, 48]])
    await phone.settle('2027-01-06', null)
    expect(await phone.kept()).toEqual(['2027-01-07 82', ...both])
    // For one day all three: another phone can still be in the day before.
    await phone.settle('2027-01-07', null)
    expect(await phone.kept()).toEqual(['2027-01-07 82', ...both])
    await phone.settle('2027-01-08', null)
    expect(await phone.kept()).toEqual(['2027-01-07 82', `${realDay} 48`])
  })

  it.each(['2027-01-02', '2027-01-04'])('RF-277, the real one of %s is copied next to two future ones: the one furthest ahead goes', async (day) => {
    // The clock goes back twice.
    await phone.settle('2027-01-09', [['2027-01-09', 82]])
    await phone.settle('2027-01-07', [['2027-01-07', 80]])
    await phone.settle(day, [[day, 48]])
    expect(await phone.kept()).toEqual(['2027-01-07 80', `${day} 48`])
    await phone.settle('2027-01-07', null)
    expect(await phone.kept()).toEqual(['2027-01-07 80', `${day} 48`])
  })

  it('RF-277, tomorrow\'s was saved on its own day in an earlier time zone: it stays, the one further ahead goes', async () => {
    await phone.settle('2027-01-09', [['2027-01-09', 82]], { updatedAt: savedAt })
    // The morning of 5 January in Tokyo, then the day before after a flight.
    await phone.settle(wrongDay, [[wrongDay, 48]], { updatedAt: '2027-01-04T22:00:00.000Z' })
    await phone.settle(realDay, [[realDay, 49]], { updatedAt: '2027-01-05T01:00:00.000Z' })
    expect(await phone.kept()).toEqual([`${wrongDay} 48`, `${realDay} 49`])
  })
})

// The clock was behind once, so the real one got a yes too (Dr. Fatima, 1 Jan 2027).
describe('each weight looks early', () => {
  beforeEach(async () => {
    await phone.early('2027-01-03', 49)
    await phone.early(realDay, 48)
    await phone.early(wrongDay, 80)
    await phone.settle('2027-01-06', null)
  })

  it('never more than two stay', async () => expect(await phone.kept()).toEqual(both))

  it('the older one goes as soon as a newer weight arrives', async () => {
    await phone.settle('2027-01-07', [[wrongDay, 80], [realDay, 48], ['2027-01-07', 49]])
    expect(await phone.kept()).toEqual(['2027-01-07 49'])
  })

  it('also when the newer one looks early: the day after its day there are two again, without the oldest', async () => {
    await phone.early('2027-01-07', 81)
    await phone.settle('2027-01-08', null)
    expect(await phone.kept()).toEqual(['2027-01-07 81', both[0]])
  })

  it('an older typed one without a wrong date changes nothing: both stay until day 90, then only the newest', async () => {
    await phone.type('2026-12-01', 80)
    await phone.settle(day90, null)
    expect(await phone.kept()).toEqual(both)
    await phone.settle(day91, null)
    expect(await phone.kept()).toEqual([both[0]])
  })

  it('the older one goes after day 90', async () => {
    await phone.settle(day90, null)
    expect(await phone.kept()).toEqual(both)
    await phone.settle(day91, null)
    expect(await phone.kept()).toEqual([both[0]])
  })
})

describe('two phones', () => {
  // `phone` is a day ahead.
  let other: Phone
  const exchange = async () => {
    let count = 0
    for (const [from, to] of [[phone, other], [other, phone]] as const) {
      const changed = await from.db.getAll<{ id: string }>("SELECT DISTINCT record_id AS id FROM sync_outbox WHERE table_name = 'health_daily'")
      await from.db.run('DELETE FROM sync_outbox')
      await to.weights.putSyncRecords([...(await from.weights.getSyncRecords(changed.map(({ id }) => id))).values()])
      count += changed.length
    }
    return count
  }
  // How the app before RF-279 clears: every weight but the newest.
  const settleOld = async (today: string) => {
    const [, ...older] = (await other.weights.load()).weights.filter(({ day }) => day <= today)
    for (const { day } of older) {
      await other.db.run('UPDATE health_daily SET weight_kg = NULL, updated_at = ? WHERE day = ?', [`${today}T09:00:00.000Z`, day])
      await other.db.run("INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence, rejections, parked) SELECT 'health_daily', id, 'update', '{}', 1000, 0, 0 FROM health_daily WHERE day = ?", [day])
    }
  }

  beforeEach(async () => {
    other = await openPhone('phone-b')
    await phone.early(wrongDay, 80, 'wrong')
    await phone.settle(realDay, [[realDay, 48]])
    await other.weights.putSyncRecords([...(await phone.weights.getSyncRecords(await phone.weights.listIds())).values()])
    await phone.db.run('DELETE FROM sync_outbox')
  })

  it.each([wrongDay, day90, day91])('a day apart on %s: nothing changes after the first round', async (behind) => {
    const ahead = new Date(Date.parse(`${behind}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
    const list: [string, number][] = [[wrongDay, 80], [realDay, 48]]
    const round = async () => {
      await phone.settle(ahead, list)
      const first = await exchange()
      await other.settle(behind, list)
      return first + (await exchange())
    }
    await round()
    for (let count = 0; count < 3; count += 1) expect(await round()).toBe(0)
    expect(await phone.kept()).toEqual(await other.kept())
  })

  it('a day apart, with two saved too early in both health apps: the real one stays, and nothing changes after the first round', async () => {
    const list: [string, number][] = [['2027-01-07', 82], [wrongDay, 80], [realDay, 48]]
    await phone.early('2027-01-07', 82, 'second')
    await other.weights.putSyncRecords([...(await phone.weights.getSyncRecords(['second'])).values()])
    const round = async (ahead: string, behind: string) => {
      await phone.settle(ahead, list)
      const first = await exchange()
      await other.settle(behind, list)
      return first + (await exchange())
    }
    for (const [ahead, behind] of [['2027-01-07', '2027-01-06'], ['2027-01-08', '2027-01-07'], ['2027-01-09', '2027-01-08']] as const) {
      await round(ahead, behind)
      for (let count = 0; count < 2; count += 1) expect(await round(ahead, behind)).toBe(0)
      expect((await phone.kept()).at(-1)).toBe(`${realDay} 48`)
      expect(await other.kept()).toEqual(await phone.kept())
    }
    expect(await phone.kept()).toEqual(['2027-01-07 82', `${realDay} 48`])
  })

  it('the other one has the old app: it can clear the real weight once, and then nothing changes', async () => {
    const list: [string, number][] = [[wrongDay, 80], [realDay, 48]]
    const round = async () => {
      await phone.settle(wrongDay, list)
      const first = await exchange()
      await settleOld(wrongDay)
      return first + (await exchange())
    }
    await round()
    for (let count = 0; count < 3; count += 1) expect(await round()).toBe(0)
    expect(await phone.kept()).toEqual([`${wrongDay} 80`])
  })
})
