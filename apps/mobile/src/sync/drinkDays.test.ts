import { openOnboardingRepository } from '../healthConsent'
import { storeHealthDecision } from '../healthConsentTestHarness'
import { newId, now, openPhone, reopenPhone, type Phone } from '../deleteHealthTestHarness'
import { createAccountServer, createSwitchableAuth } from '../healthEraseTakeOverTestHarness'
import { createDrinkDays } from './drinkDays'
import { readOtherPhoneSeen } from '@tothe100/platform-storage'
import type { RpcCaller, SyncRecord, SyncTransport } from '@tothe100/platform-sync'

// RF-267 (Dr. Fatima, 31 Dec 2026): whether this phone can know the last days' drinks. Two phones of one account, each with
// the app's sync and a real database.

jest.mock('expo-secure-store', () => ({}))

const today = '2026-12-12'
const lunch = { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 0, source: 'photo' as const }

type RowOfPhone = { deviceId: string; severalPhones?: boolean }

const recordOf = (row: RowOfPhone): SyncRecord => ({ id: 'row-1', updatedAt: now.toISOString(), deleted: false, ...row })

// A server that answers every call with these rows.
const transportOf = (rows: readonly RowOfPhone[]): SyncTransport => ({
  pull: async () => ({ records: rows.map(recordOf), nextCursor: null, hasMore: false, cursorExpired: false }),
  push: async () => ({ accepted: rows.map(recordOf), rejected: [], dropped: [], rekeyed: [] }),
})

const createAccount = () => {
  const server = createAccountServer()
  // Runs before the server answers, for something that happens in the middle of a pass.
  const during: { call?: (name: string) => Promise<void> } = {}
  const rpc: RpcCaller = async (fn, args) => {
    await during.call?.(`${fn}:${String(args.p_table)}`)
    return server.rpc(fn, args)
  }
  const backend = () => ({ auth: createSwitchableAuth('user-1'), rpc })
  const agree = (phone: Phone, granted = true, hour = 6) => storeHealthDecision(phone.db, { granted, recordedAt: new Date(2026, 11, 12, hour, 0).toISOString() })
  const addPhone = async () => {
    const phone = await openPhone({ backend: backend() })
    await agree(phone)
    return phone
  }
  return { server, during, backend, addPhone, agree }
}

const options = ({ sync }: Phone) => ({ updatedAt: now.toISOString(), newId, deviceId: sync.deviceId })
const answer = (phone: Phone, day = today) => phone.sync.checkIns.saveAnswers(day, { drinks: 0 }, options(phone))
const stateOf = (phone: Phone) => phone.sync.drinkDays.read()

// Phone A has a check-in in the account; phone B has downloaded it.
const twoPhones = async () => {
  const account = createAccount()
  const [phoneA, phoneB] = [await account.addPhone(), await account.addPhone()]
  await answer(phoneA)
  await phoneA.sync.syncNow()
  await phoneB.sync.syncNow()
  // Only the passes a test asks for.
  phoneB.sync.scheduler.pause()
  return { ...account, phoneA, phoneB }
}

// `scheduler.pause` also refuses `syncNow`.
const syncOf = async (phone: Phone) => {
  phone.sync.scheduler.resume()
  await phone.sync.scheduler.settled()
  phone.sync.scheduler.pause()
}

const setNow = (day: number, hour: number) => now.setFullYear(2026, 11, day) && now.setHours(hour)
afterEach(() => {
  setNow(12, 10)
})

describe('one phone', () => {
  it('without an account: nothing to wait for, also after coming back', async () => {
    const phone = await openPhone()
    expect(await stateOf(phone)).toBe('onePhone')
    phone.sync.request('foreground')
    expect(await stateOf(phone)).toBe('onePhone')
  })

  it('signed in: not known until the first full download, then nothing to wait for, also offline and on a later day', async () => {
    const { server, addPhone, backend } = createAccount()
    const phone = await addPhone()
    await answer(phone)
    expect(await stateOf(phone)).toBe('notYet')
    await phone.sync.syncNow()
    expect(await stateOf(phone)).toBe('onePhone')
    server.cutOff('health_erase_status')
    setNow(20, 10)
    const opened = await reopenPhone(phone, backend())
    opened.sync.scheduler.pause()
    opened.sync.request('foreground')
    expect(await stateOf(opened)).toBe('onePhone')
  })
})

describe('two phones', () => {
  it('known after a full sync, on both; not after coming back, until the next one', async () => {
    const { phoneA, phoneB } = await twoPhones()
    expect(await stateOf(phoneB)).toBe('known')
    await answer(phoneB, '2026-12-11')
    await syncOf(phoneB)
    await phoneA.sync.syncNow()
    expect(await stateOf(phoneA)).toBe('known')
    const told = jest.fn()
    phoneB.sync.drinkDays.onChanged(told)
    phoneB.sync.request('foreground')
    expect(told).toHaveBeenCalledTimes(1)
    expect(await stateOf(phoneB)).toBe('notYet')
    await syncOf(phoneB)
    expect(told.mock.calls.length).toBeGreaterThan(1)
    expect(await stateOf(phoneB)).toBe('known')
  })

  it('a restart starts again', async () => {
    const { phoneB, backend } = await twoPhones()
    const opened = await reopenPhone(phoneB, backend())
    expect(await stateOf(opened)).toBe('notYet')
    await opened.sync.syncNow()
    expect(await stateOf(opened)).toBe('known')
  })

  it('a new check-in day starts again', async () => {
    const { phoneB } = await twoPhones()
    setNow(13, 3)
    expect(await stateOf(phoneB)).toBe('known')
    setNow(13, 4)
    expect(await stateOf(phoneB)).toBe('notYet')
  })

  it('a pass that began before coming back does not count', async () => {
    const { phoneB, during } = await twoPhones()
    phoneB.sync.request('foreground')
    during.call = async (name) => {
      if (name !== 'sync_pull:tobacco') return
      // Paused, so the pass this asks for doesn't start.
      phoneB.sync.scheduler.pause()
      phoneB.sync.request('foreground')
    }
    await syncOf(phoneB)
    expect(await stateOf(phoneB)).toBe('notYet')
  })

  it('a pass without health information does not count: it brought no meals', async () => {
    const { phoneB, agree } = await twoPhones()
    phoneB.sync.request('foreground')
    await agree(phoneB, false, 9)
    expect(await openOnboardingRepository(phoneB.db).hasHealthConsent()).toBe(false)
    await syncOf(phoneB)
    expect(await stateOf(phoneB)).toBe('notYet')
  })

  it.each(['checkins', 'food_days'] as const)('a pass that left a change of %s waiting does not count, also a parked one', async (table) => {
    const { phoneB, during } = await twoPhones()
    phoneB.sync.request('foreground')
    during.call = async (name) => {
      if (name !== 'sync_pull:tobacco') return
      during.call = undefined
      if (table === 'checkins') await answer(phoneB)
      else await phoneB.sync.foodDays.addLog(today, lunch, options(phoneB))
    }
    await syncOf(phoneB)
    expect(await stateOf(phoneB)).toBe('notYet')
    await phoneB.db.run('UPDATE sync_outbox SET parked = 1')
    await syncOf(phoneB)
    expect(await stateOf(phoneB)).toBe('notYet')
    await phoneB.db.run('UPDATE sync_outbox SET parked = 0')
    await syncOf(phoneB)
    expect(await stateOf(phoneB)).toBe('known')
  })
})

it.each([
  ['only the check-ins', ['checkins'], 'notYet'],
  ['only the food days', ['food_days'], 'notYet'],
  ['both', ['checkins', 'food_days'], 'known'],
] as const)('a complete pass that downloaded %s', async (_name, tables, expected) => {
  const { phoneB } = await twoPhones()
  const drinkDays = createDrinkDays({
    db: phoneB.db,
    deviceId: phoneB.sync.deviceId,
    checkInDay: () => today,
    account: async () => 'user-1',
    firstFullPullOf: async () => 'user-1',
    waitingIds: async () => new Set(),
    skippedIds: async () => [],
  })
  const transport = drinkDays.watch(transportOf([]))
  drinkDays.runStarted()
  for (const table of tables) await transport.pull(table, null, 100)
  await drinkDays.runCompleted()
  expect(await drinkDays.read()).toBe(expected)
})

// RF-230: the day left out can be the one with the drinks.
it.each(['checkins', 'food_days'])('not known while a record of %s could not be stored here, also after a pass that knew', async (table) => {
  const { phoneB } = await twoPhones()
  expect(await stateOf(phoneB)).toBe('known')
  await phoneB.db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [`skipped.${table}`, '["row-1"]'])
  await syncOf(phoneB)
  expect(await stateOf(phoneB)).toBe('notYet')
  await phoneB.db.run('DELETE FROM sync_state WHERE key = ?', [`skipped.${table}`])
  await syncOf(phoneB)
  expect(await stateOf(phoneB)).toBe('known')
})

describe('finding out about the other phone', () => {
  it('from its name in a row this phone does not store, because a change of the same row waits here', async () => {
    const { server, addPhone } = createAccount()
    const [phoneA, phoneB] = [await addPhone(), await addPhone()]
    await answer(phoneB)
    await phoneB.sync.syncNow()
    expect(await stateOf(phoneB)).toBe('onePhone')
    await phoneA.sync.syncNow()
    // Only the agreement, which every phone gives once, names phone A.
    expect(server.rows('checkins').map((row) => row.device_id)).toEqual([phoneB.sync.deviceId])
    await phoneB.sync.syncNow()
    expect(await stateOf(phoneB)).toBe('known')
  })

  it('from rows downloaded before this version, at the next start', async () => {
    const { phoneB, backend } = await twoPhones()
    await phoneB.db.run("DELETE FROM sync_state WHERE key = 'otherPhoneSeen'")
    const opened = await reopenPhone(phoneB, backend())
    expect(await stateOf(opened)).toBe('notYet')
  })

  it('from rows downloaded before this version, also when a sync brings rows before anyone asks', async () => {
    const { phoneB } = await twoPhones()
    await phoneB.db.run("DELETE FROM sync_state WHERE key = 'otherPhoneSeen'")
    const drinkDays = createDrinkDays({
      db: phoneB.db,
      deviceId: phoneB.sync.deviceId,
      checkInDay: () => today,
      account: async () => 'user-1',
      firstFullPullOf: async () => 'user-1',
      waitingIds: async () => new Set(),
      skippedIds: async () => [],
    })
    await drinkDays.watch(transportOf([{ deviceId: phoneB.sync.deviceId }])).pull('food_days', null, 100)
    expect(await readOtherPhoneSeen(phoneB.db)).toBe(true)
  })

  it.each([
    ['food_days', true, 'pull', true],
    ['food_days', true, 'push', true],
    ['food_days', false, 'pull', false],
    ['checkins', true, 'pull', false],
  ] as const)('from a row of %s where the server says several phones: %s (%s), with only this phone\'s name on it', async (table, severalPhones, way, seen) => {
    const { addPhone } = createAccount()
    const { db, sync } = await addPhone()
    const drinkDays = createDrinkDays({
      db,
      deviceId: sync.deviceId,
      checkInDay: () => today,
      account: async () => 'user-1',
      firstFullPullOf: async () => 'user-1',
      waitingIds: async () => new Set(),
      skippedIds: async () => [],
    })
    const transport = drinkDays.watch(transportOf([{ deviceId: sync.deviceId, severalPhones }]))
    await (way === 'pull' ? transport.pull(table, null, 100) : transport.push(table, []))
    expect(await readOtherPhoneSeen(db)).toBe(seen)
  })

  it('a reinstalled app takes its older self for another phone', async () => {
    const { phoneB, addPhone } = await twoPhones()
    const reinstalled = await addPhone()
    expect(await stateOf(reinstalled)).toBe('notYet')
    await reinstalled.sync.syncNow()
    expect(await stateOf(reinstalled)).toBe('known')
    expect(phoneB.sync.deviceId).not.toBe(reinstalled.sync.deviceId)
  })
})
