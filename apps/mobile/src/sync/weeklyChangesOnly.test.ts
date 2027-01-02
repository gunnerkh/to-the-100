/**
 * @jest-environment node
 */
import { eraseHealthData, type WeeklyAnswers } from '@tothe100/platform-storage'
import { createAccount, now, openPhone, saved, type Account, type Phone } from './accountTestHarness'

// RF-321: the weekly review sends only the answers that changed, so the other phone's answers for that week stay.

jest.mock('expo-secure-store', () => ({}))

const week = '2026-12-20'
const answer = (phone: Phone, answers: Partial<WeeklyAnswers>) => phone.sync.weeklyAnswers.saveAnswers(week, answers, { ...saved(), deviceId: phone.sync.deviceId })
const finish = (phone: Phone, at = now().toISOString()) => phone.sync.weeklyAnswers.markCompleted(week, at, { ...saved(), deviceId: phone.sync.deviceId })
const answersOn = (phone: Phone) => phone.sync.weeklyAnswers.loadWeek(week)
const sync = async (...phones: Phone[]) => {
  for (const phone of phones) await phone.sync.syncNow()
}
const inAccount = (account: Account) => account.tables.weekly_answers ?? []
const sentWeeks = (account: Account) => account.pushed.filter((record) => 'week_start' in record)
/** The answers a sent record names. */
const namesOf = (record: object | undefined) => Object.keys(record ?? {}).filter((name) => !['id', 'updated_at', 'deleted', 'device_id'].includes(name)).sort()
const loseReply = (account: Account, meanwhile: () => Promise<void> = async () => undefined) =>
  account.setDuringPush(async () => {
    await meanwhile()
    throw new Error('The reply is lost')
  }, 'weekly_answers')

const twoPhones = async (first: Partial<WeeklyAnswers> = {}) => {
  const account = createAccount()
  const [a, b] = [await openPhone(account), await openPhone(account)]
  if (Object.keys(first).length > 0) {
    await answer(a, first)
    await sync(a, b)
  }
  account.pushed.length = 0
  return { account, a, b }
}
type Both = Awaited<ReturnType<typeof twoPhones>>
const expectBoth = async ({ account, a, b }: Both, expected: object) => {
  expect(inAccount(account)).toHaveLength(1)
  for (const phone of [a, b]) expect(await answersOn(phone)).toMatchObject(expected)
}

describe.each(['A first', 'B first'])('different answers on two phones, %s', (order) => {
  const syncInOrder = ({ a, b }: Both) => sync(...(order === 'A first' ? [a, b, a] : [b, a, b]))

  it('for a week both have: all stay', async () => {
    const both = await twoPhones({ strengthDays: 1, sittingHours: 8, tvHours: 3 })
    await answer(both.a, { strengthDays: 2 })
    await answer(both.b, { sittingHours: 6, tvHours: 2 })
    await syncInOrder(both)
    await expectBoth(both, { strengthDays: 2, sittingHours: 6, tvHours: 2 })
  })

  it('for a week both started: all stay', async () => {
    const both = await twoPhones()
    await answer(both.a, { strengthDays: 2 })
    await answer(both.b, { socialDays: 5, callShare: 0.5 })
    await syncInOrder(both)
    await expectBoth(both, { strengthDays: 2, socialDays: 5, callShare: 0.5 })
  })

  it('a cleared answer arrives as empty, and the others stay', async () => {
    const both = await twoPhones({ strengthDays: 1, cigarettes: 5 })
    await answer(both.a, { cigarettes: null })
    await answer(both.b, { strengthDays: 3 })
    await syncInOrder(both)
    expect(inAccount(both.account)[0]).toMatchObject({ cigarettes: null, strength_days: 3 })
    await expectBoth(both, { strengthDays: 3, cigarettes: null })
  })

  it('"Save my week" says nothing about the answers, and an answer nothing about it', async () => {
    const both = await twoPhones({ strengthDays: 1 })
    await finish(both.a)
    await answer(both.b, { strengthDays: 3 })
    await syncInOrder(both)
    await expectBoth(both, { strengthDays: 3, completedAt: now().toISOString() })
  })

  it('the days with others and how much was by phone come from one phone, never mixed', async () => {
    const both = await twoPhones({ socialDays: 2, callShare: 0 })
    await answer(both.a, { callShare: 1 })
    await answer(both.b, { socialDays: 6 })
    await syncInOrder(both)
    await expectBoth(both, order === 'A first' ? { socialDays: 6, callShare: 0 } : { socialDays: 2, callShare: 1 })
  })
})

it('sends the week and what changed, nothing else', async () => {
  const { account, a } = await twoPhones({ strengthDays: 1, socialDays: 3, callShare: 0.5, tvHours: 2 })
  await answer(a, { tvHours: 1 })
  await sync(a)
  await answer(a, { callShare: 1 })
  await sync(a)
  await finish(a)
  await sync(a)
  expect(sentWeeks(account).map(namesOf)).toEqual([['tv_hours', 'week_start'], ['call_share', 'social_days', 'week_start'], ['completed_at', 'week_start']])
})

it('a lost reply: the second try says the same, and leaves what the other phone answered since', async () => {
  const both = await twoPhones({ strengthDays: 1, tvHours: 3 })
  await answer(both.a, { strengthDays: 2 })
  loseReply(both.account, async () => {
    await answer(both.b, { tvHours: 1 })
    await sync(both.b)
  })
  await sync(both.a, both.a)
  const fromA = sentWeeks(both.account).filter((record) => 'strength_days' in record)
  expect(fromA).toHaveLength(2)
  expect(fromA[1]).toEqual(fromA[0])
  await sync(both.b)
  await expectBoth(both, { strengthDays: 2, tvHours: 1 })
})

describe('an answer given during the push', () => {
  it('goes next, and the other phone\'s answers stay', async () => {
    const both = await twoPhones({ strengthDays: 1, sittingHours: 8 })
    await answer(both.b, { sittingHours: 5 })
    await sync(both.b)
    await answer(both.a, { strengthDays: 2 })
    both.account.setDuringPush(() => answer(both.a, { cigarettes: 0 }), 'weekly_answers')
    await sync(both.a, both.a, both.b)
    await expectBoth(both, { strengthDays: 2, cigarettes: 0, sittingHours: 5 })
  })

  it('while the week moves onto the other phone\'s row: only this phone\'s answers move on, and the others show at once', async () => {
    const both = await twoPhones()
    await answer(both.b, { sittingHours: 5, socialDays: 4, callShare: 0 })
    await sync(both.b)
    await answer(both.a, { strengthDays: 2 })
    both.account.setDuringPush(() => answer(both.a, { cigarettes: 0 }), 'weekly_answers')
    await sync(both.a)
    const expected = { strengthDays: 2, cigarettes: 0, sittingHours: 5, socialDays: 4, callShare: 0 }
    expect(await answersOn(both.a)).toMatchObject(expected)
    await answer(both.b, { sittingHours: 4 })
    await sync(both.b, both.a, both.b)
    await expectBoth(both, { ...expected, sittingHours: 4 })
  })
})

describe('"Delete my health information"', () => {
  it.each(['waiting', 'sent, and its reply lost'])('on the other phone: an answer here that is %s brings nothing back', async (state) => {
    const { account, a, b } = await twoPhones({ strengthDays: 1 })
    await answer(a, { strengthDays: 2 })
    if (state === 'waiting') account.erase()
    else {
      loseReply(account, async () => account.erase())
      await sync(a)
    }
    await sync(a, b, a, b)
    expect(inAccount(account)).toEqual([])
    for (const phone of [a, b]) {
      expect(await answersOn(phone)).toBeNull()
      expect(await phone.db.getAll('SELECT * FROM sync_outbox')).toEqual([])
    }
  })

  it('on this phone empties what waits', async () => {
    const { a } = await twoPhones({ strengthDays: 1 })
    await answer(a, { strengthDays: 2 })
    await eraseHealthData(a.db, { at: now().toISOString(), serverErasePending: false })
    expect(await a.db.getAll("SELECT * FROM sync_outbox WHERE table_name = 'weekly_answers'")).toEqual([])
  })
})

it('a whole week that an older app left waiting still goes, with the newest answers; after it only changes go', async () => {
  const { account, a } = await twoPhones({ strengthDays: 1, tvHours: 3 })
  const row = await a.db.getFirst<{ id: string }>('SELECT id FROM weekly_answers')
  const older = { ...(await a.sync.weeklyAnswers.getSyncRecords([row!.id])).get(row!.id)!, updatedAt: now().toISOString() }
  await a.db.run('UPDATE weekly_answers SET strength_days = 2')
  await a.sync.outbox.enqueue('weekly_answers', { ...older, strengthDays: 2 }, 'update')
  await answer(a, { tvHours: 1 })
  await sync(a)
  expect(sentWeeks(account)).toHaveLength(1)
  expect(namesOf(sentWeeks(account)[0])).toHaveLength(8)
  expect(inAccount(account)[0]).toMatchObject({ strength_days: 2, tv_hours: 1 })
  await answer(a, { cigarettes: 0 })
  await sync(a)
  expect(namesOf(sentWeeks(account)[1])).toEqual(['cigarettes', 'week_start'])
})
