/**
 * @jest-environment node
 */
import { eraseHealthData, exportLocalData, migrations, runMigrations, type CheckInAnswers } from '@tothe100/platform-storage'
import { storeSyncedHealthYes } from '../healthConsentTestHarness'
import { numberOrNull } from './checkInServerRules'
import { createAccount, day, now, openPhone, saved, type Account, type Phone } from './accountTestHarness'
import { openTestDatabase } from './testDatabase'

// RF-312 part 3 (RF-267 part 3; rulings-2027-01-02-step3.md, 3.2): a meal log fills in the day's check-in on a phone, and another
// phone answers or logs the same day. The phone sends only the log's own groups, and the number with its mark and the number
// it was showing before. Each test is a person with two phones.

jest.mock('expo-secure-store', () => ({}))

type Meal = { good?: string[]; limit?: string[]; drinks?: number }

const sync = async (...phones: Phone[]) => {
  for (const phone of phones) await phone.sync.syncNow()
}
const log = ({ sync: { foodDays, deviceId } }: Phone, { good = [], limit = [], drinks = 0 }: Meal) =>
  foodDays.addLog(day, { goodGroups: good, limitGroups: limit, alcoholGrams: drinks * 10, source: 'photo' }, {
    ...saved(),
    deviceId,
    checkIn: { fillsDrinks: drinks > 0, drinksFor: (grams) => Math.min(50, Math.round(grams / 10)) },
  })
const numberOn = async (phone: Phone) => {
  const record = await phone.sync.checkIns.loadDay(day)
  return [record?.drinks ?? null, record?.drinksFromLog === true]
}
const expectNumber = async ({ account, phones }: { account: Account; phones: readonly Phone[] }, drinks: number | null, isFromLog: boolean) => {
  expect(account.onServer()).toMatchObject({ drinks, drinks_from_log: isFromLog || null })
  for (const phone of phones) expect(await numberOn(phone)).toEqual([drinks, isFromLog])
}
const twoPhones = async (first: Partial<CheckInAnswers> = {}) => {
  const account = createAccount()
  const [a, b] = [await openPhone(account), await openPhone(account)]
  if (Object.keys(first).length > 0) {
    await a.save(first)
    await sync(a, b)
  }
  return { account, a, b, phones: [a, b] as const }
}
const settle = async ({ phones: [a, b] }: { phones: readonly [Phone, Phone] }) => sync(a, b, a, b)
const fieldsOf = (json: string): string[] => {
  const record: unknown = JSON.parse(json)
  if (typeof record !== 'object' || record === null) throw new Error('Not a record')
  return Object.keys(record).sort()
}
const sentCheckIns = (account: Account) => account.pushed.filter((record) => 'day' in record)
const loseReply = (account: Account, meanwhile: () => Promise<void> = async () => undefined) =>
  account.setDuringPush(async () => {
    await meanwhile()
    throw new Error('The reply is lost')
  })

describe('each log counts once', () => {
  it('2 on A, then 1 on B: 3 on both, also after more syncs; then 1 on A: 4', async () => {
    const both = await twoPhones()
    await log(both.a, { drinks: 2 })
    await sync(both.a, both.b)
    await log(both.b, { drinks: 1 })
    await settle(both)
    await expectNumber(both, 3, true)
    await settle(both)
    await expectNumber(both, 3, true)
    await log(both.a, { drinks: 1 })
    await settle(both)
    await expectNumber(both, 4, true)
  })

  it.each(['A first', 'B first'])('both log offline: the higher number stays, %s', async (order) => {
    const both = await twoPhones()
    await log(both.a, { drinks: 2 })
    await log(both.b, { drinks: 3 })
    await sync(...(order === 'A first' ? [both.a, both.b, both.a] : [both.b, both.a, both.b]))
    await expectNumber(both, 3, true)
  })

  it('a lost reply: the second try says the same and adds nothing', async () => {
    const both = await twoPhones()
    await log(both.a, { drinks: 2 })
    await sync(both.a, both.b)
    await log(both.b, { good: ['fruit'], drinks: 1 })
    both.account.pushed.length = 0
    loseReply(both.account)
    await sync(both.b, both.b)
    const [first, second] = sentCheckIns(both.account)
    expect(first).toMatchObject({ drinks: 3, drinks_from_log: true, drinks_seen: 2, log_good_groups: ['fruit'] })
    expect(second).toEqual(first)
    await settle(both)
    await expectNumber(both, 3, true)
  })

  it('a lost reply, and A corrects the number before the second try: the correction stays', async () => {
    const both = await twoPhones()
    await log(both.a, { drinks: 2 })
    await sync(both.a, both.b)
    await log(both.b, { drinks: 1 })
    loseReply(both.account, async () => {
      await sync(both.a)
      await both.a.save({ drinks: 4 })
      await sync(both.a)
    })
    await sync(both.b)
    await settle(both)
    await expectNumber(both, 4, false)
  })

  it('a second log while the first one waits: the groups of both, the newest number, and the number shown before the first', async () => {
    const both = await twoPhones({ mood: 2, goodGroups: [], drinks: null })
    await log(both.a, { good: ['fruit'], drinks: 1 })
    await log(both.a, { good: ['vegetables'], limit: ['verySalty'], drinks: 1 })
    both.account.pushed.length = 0
    await sync(both.a)
    expect(both.account.pushed).toHaveLength(1)
    expect(both.account.pushed[0]).toMatchObject({ drinks: 2, drinks_from_log: true, drinks_seen: -1, log_good_groups: ['fruit', 'vegetables'], log_limit_groups: ['verySalty'] })
    for (const field of ['mood', 'good_groups', 'limit_groups', 'limit_answer']) expect(both.account.pushed[0]).not.toHaveProperty(field)
  })
})

// Phone migration 32: before it, an entry had neither the mark nor the number shown before.
it.each([['of a log goes up with its mark, and one more log adds to it', 1, 3, true], ['the person gave stays, also after one more log', null, 2, false]])(
  'a number that waited during the app update: one %s',
  async (_name, mark, expected, isFromLog) => {
    const db = await openTestDatabase(migrations.filter(({ version }) => version < 32))
    const id = '00000000-0000-4000-9000-000000000001'
    const updatedAt = '2026-12-26T09:00:00.000Z'
    await db.run('INSERT INTO checkins (id, day, drinks, drinks_from_log, updated_at, device_id) VALUES (?, ?, 2, ?, ?, ?)', [id, day, mark, updatedAt, 'old-phone'])
    const record = JSON.stringify({ id, updatedAt, deleted: false, deviceId: 'old-phone', day, drinks: 2 })
    await db.run("INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence) VALUES ('checkins', ?, 'insert', ?, 100)", [id, record])
    await runMigrations(db, migrations)
    await storeSyncedHealthYes(db)

    const account = createAccount()
    const phones = [await openPhone(account, { db }), await openPhone(account)] as const
    await settle({ phones })
    await expectNumber({ account, phones }, 2, isFromLog)
    await log(phones[0], { drinks: 1 })
    await settle({ phones })
    await expectNumber({ account, phones }, expected, isFromLog)
  },
)

describe('a number the person gave', () => {
  it.each(['A', 'B'])('"2" tapped on %s stays 2 when B logs', async (tapper) => {
    const both = await twoPhones()
    await (tapper === 'A' ? both.a : both.b).save({ drinks: 2 })
    await settle(both)
    await log(both.b, { drinks: 1 })
    await settle(both)
    await expectNumber(both, 2, false)
  })

  it('the number of a log, tapped as it is on A, is sent and stays when B logs', async () => {
    const both = await twoPhones()
    await log(both.a, { drinks: 2 })
    await settle(both)
    await both.a.save({ drinks: 2 })
    await settle(both)
    await expectNumber(both, 2, false)
    await log(both.b, { drinks: 1 })
    await settle(both)
    await expectNumber(both, 2, false)
  })

  it('A corrects 3 to 1, and B, which still shows 3, saves only its mood: 1 stays', async () => {
    const both = await twoPhones()
    await log(both.a, { drinks: 3 })
    await settle(both)
    await both.a.save({ drinks: 1 })
    await sync(both.a)
    await both.b.save({ mood: 5 })
    await settle(both)
    await expectNumber(both, 1, false)
    expect(both.account.onServer()).toMatchObject({ mood: 5 })
  })

  it('a correction to 1 and back to 3 whose first reply was lost: 3', async () => {
    const both = await twoPhones()
    await log(both.a, { drinks: 3 })
    await settle(both)
    await both.a.save({ drinks: 1 })
    loseReply(both.account)
    await sync(both.a)
    await both.a.save({ drinks: 3 })
    await settle(both)
    await expectNumber(both, 3, false)
  })

  it('"None" on A and a log on B, both offline: the log counts', async () => {
    const both = await twoPhones()
    await both.a.save({ drinks: 0 })
    await log(both.b, { drinks: 2 })
    await settle(both)
    await expectNumber(both, 2, true)
  })

  it('a marked number emptied goes with its empty mark', async () => {
    const both = await twoPhones()
    await log(both.a, { drinks: 2 })
    await settle(both)
    await both.b.save({ drinks: null })
    both.account.pushed.length = 0
    await settle(both)
    expect(both.account.pushed[0]).toMatchObject({ drinks: null, drinks_from_log: null, drinks_seen: 2 })
    await expectNumber(both, null, false)
  })
})

describe("the log's food groups", () => {
  const serverFood = (account: Account) => {
    const row = account.onServer()
    return { good: row?.good_groups, limit: row?.limit_groups, answer: row?.limit_answer }
  }

  it('a group that A removed stays away when B logs another one', async () => {
    const both = await twoPhones({ goodGroups: ['fruit', 'vegetables'], limitAnswer: false })
    await both.a.save({ goodGroups: ['vegetables'] })
    await sync(both.a)
    await log(both.b, { good: ['fishSeafood'], limit: ['verySalty'] })
    await settle(both)
    expect(serverFood(both.account)).toEqual({ good: ['vegetables', 'fishSeafood'], limit: ['verySalty'], answer: true })
    for (const phone of both.phones) expect(await phone.sync.checkIns.loadDay(day)).toMatchObject({ goodGroups: ['vegetables', 'fishSeafood'], limitAnswer: true, limitGroups: ['verySalty'] })
  })

  // Hirao's rule (a).
  it.each<[string, Partial<CheckInAnswers>, { good: unknown; limit: unknown; answer: unknown }]>([
    ['the good groups', { goodGroups: ['vegetables'] }, { good: ['vegetables'], limit: ['verySalty'], answer: true }],
    ['"None of these"', { goodGroups: [] }, { good: [], limit: ['verySalty'], answer: true }],
    ['"No" to the limit groups', { limitAnswer: false, limitGroups: null }, { good: ['fruit'], limit: null, answer: false }],
  ])("an own answer to %s takes the waiting log's groups of that question out", async (_name, answer, expected) => {
    const both = await twoPhones({ mood: 2 })
    await log(both.a, { good: ['fruit'], limit: ['verySalty'] })
    await both.a.save(answer)
    both.account.pushed.length = 0
    await settle(both)
    expect('log_good_groups' in both.account.pushed[0]!).toBe(!('goodGroups' in answer))
    expect('log_limit_groups' in both.account.pushed[0]!).toBe('goodGroups' in answer)
    expect(serverFood(both.account)).toEqual(expected)
  })

  // Hirao's rule (b).
  it('groups the server took leave an entry changed during the push: one that B removes stays away', async () => {
    const both = await twoPhones({ mood: 2 })
    await log(both.a, { good: ['fruit'], drinks: 1 })
    both.account.setDuringPush(async () => void (await log(both.a, { good: ['vegetables'], drinks: 1 })))
    await sync(both.a)
    await sync(both.b)
    await both.b.save({ goodGroups: [] })
    await sync(both.b)
    both.account.pushed.length = 0
    await sync(both.a)
    expect(both.account.pushed[0]).toMatchObject({ drinks: 2, drinks_from_log: true, drinks_seen: 1, log_good_groups: ['vegetables'] })
    await settle(both)
    expect(serverFood(both.account)).toMatchObject({ good: ['vegetables'] })
    await expectNumber(both, 2, true)
  })

  it('a log made while the day moves onto the other phone\'s row shows at once, and arrives', async () => {
    const both = await twoPhones()
    await both.b.save({ mood: 5, goodGroups: ['fruit'] })
    await sync(both.b)
    await both.a.save({ rested: 4 })
    both.account.setDuringPush(async () => void (await log(both.a, { good: ['vegetables'], limit: ['verySalty'], drinks: 2 })))
    await sync(both.a)
    const expected = { mood: 5, rested: 4, goodGroups: ['fruit', 'vegetables'], limitAnswer: true, limitGroups: ['verySalty'], drinks: 2, drinksFromLog: true }
    expect(await both.a.sync.checkIns.loadDay(day)).toMatchObject(expected)
    await settle(both)
    expect(both.account.tables.checkins).toHaveLength(1)
    for (const phone of both.phones) expect(await phone.sync.checkIns.loadDay(day)).toMatchObject(expected)
  })
})

describe('deleted, switched off and exported', () => {
  it('nothing of a log is sent while health information is off', async () => {
    const account = createAccount()
    const tables: unknown[] = []
    const rpc: Account['rpc'] = async (fn, args) => {
      tables.push(args.p_table)
      return account.rpc(fn, args)
    }
    const phone = await openPhone({ ...account, rpc }, { hasHealthConsent: async () => false })
    await log(phone, { good: ['fruit'] })
    await sync(phone)
    expect(tables).not.toContain('checkins')
    expect(tables).not.toContain('food_days')
    expect(await phone.sync.checkIns.loadDay(day)).toMatchObject({ goodGroups: ['fruit'] })
  })

  // Dr. Fatima's second condition.
  it.each(['waiting', 'sent, and its reply lost'])('"Delete my health information" on B: a log on A that is %s brings nothing back', async (state) => {
    const both = await twoPhones({ mood: 2 })
    await log(both.a, { good: ['fruit'], drinks: 2 })
    if (state === 'waiting') both.account.erase()
    else {
      loseReply(both.account, async () => both.account.erase())
      await sync(both.a)
    }
    await settle(both)
    expect(both.account.tables.checkins).toEqual([])
    for (const phone of both.phones) {
      expect(await phone.sync.checkIns.loadDay(day)).toBeNull()
      expect(await phone.db.getAll('SELECT * FROM sync_outbox')).toEqual([])
    }
  })

  it('the delete on this phone empties the waiting entry, and a deleted day keeps nothing of the log', async () => {
    const both = await twoPhones({ mood: 2 })
    await log(both.a, { good: ['fruit'], drinks: 2 })
    await both.a.sync.checkIns.deleteDay(day, saved())
    const entries = await both.a.db.getAll<{ record: string }>("SELECT record FROM sync_outbox WHERE table_name = 'checkins'")
    expect(fieldsOf(entries[0]!.record)).toEqual(['day', 'deleted', 'deviceId', 'id', 'updatedAt'])
    expect(await both.a.db.getFirst('SELECT drinks, drinks_from_log AS mark FROM checkins')).toEqual({ drinks: null, mark: null })

    await log(both.b, { good: ['fruit'], drinks: 2 })
    await eraseHealthData(both.b.db, { at: now().toISOString(), serverErasePending: false })
    expect(await both.b.db.getAll("SELECT * FROM sync_outbox WHERE table_name IN ('checkins', 'food_days')")).toEqual([])
  })

  it("the phone's part of the export has the mark, and not the number shown before or the log's groups", async () => {
    const { a } = await twoPhones({ mood: 2 })
    await log(a, { good: ['fruit'], drinks: 2 })
    const exported = await exportLocalData(a.db)
    expect(exported.checkins).toMatchObject([{ drinks: 2, drinks_from_log: 1 }])
    expect(JSON.stringify(exported)).not.toMatch(/drinks_?seen|log_?(good|limit)_?groups|server_stamp|changes_after/i)
  })
})

/** The same numbers on every run. */
const randomFrom = (seed: number) => {
  let state = seed
  return (below: number) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) & 0x7fffffff
    return (state >>> 8) % below
  }
}

it('whatever two phones log, tap and sync, both end with the same number, and no log counts twice', async () => {
  for (let seed = 1; seed <= 80; seed += 1) {
    const random = randomFrom(seed)
    const both = await twoPhones()
    const steps: string[] = [`seed ${seed}`]
    let logged = 0
    let highestTap = 0
    for (let left = 2 + random(8); left > 0; left -= 1) {
      const [which, kind, amount] = [random(2), random(3), random(5)]
      const phone = both.phones[which]!
      steps.push(`${which ? 'B' : 'A'} ${['logs', 'taps', 'syncs'][kind]} ${amount}`)
      if (kind === 0 && amount > 0) {
        logged += amount
        await log(phone, { drinks: amount })
      } else if (kind === 1) {
        highestTap = Math.max(highestTap, amount)
        await phone.save({ drinks: amount })
      } else {
        // Every fifth reply is lost.
        if (amount === 0) loseReply(both.account)
        await sync(phone)
        both.account.setDuringPush(async () => undefined)
      }
    }
    await settle(both)
    await settle(both)
    const stored = both.account.onServer()
    const drinks = numberOrNull(stored?.drinks)
    const onPhones = await Promise.all(both.phones.map(numberOn))
    expect({ steps, onPhones }).toEqual({ steps, onPhones: both.phones.map(() => [drinks, stored?.drinks_from_log === true]) })
    expect({ steps, isTooHigh: (drinks ?? 0) > Math.max(logged, highestTap) }).toEqual({ steps, isTooHigh: false })
    expect(await both.a.sync.outbox.size()).toBe(0)
  }
}, 120_000)
