/**
 * @jest-environment node
 */
import type { CheckInAnswers } from '@tothe100/platform-storage'
import { openOnboardingRepository } from '../healthConsent'
import { createOnboardingStore } from '../onboardingStore'
import { createAccount, day, newId, now, openPhone, saved, type Account, type Phone } from './accountTestHarness'

// RF-312, part 1: a check-in sends only the answers that changed, so the other phone's answers for that day stay. Which drinks
// number counts when a log and an own answer meet is parts 2 and 3.

jest.mock('expo-secure-store', () => ({}))

const night = { sleepStart: '2026-12-25T22:00:00.000Z', sleepEnd: '2026-12-26T06:00:00.000Z' }
const inAccount = { sleep_start: night.sleepStart, sleep_end: night.sleepEnd }
const answersOn = async (phone: Phone) => phone.sync.checkIns.loadDay(day)
const sync = async (...phones: Phone[]) => {
  for (const phone of phones) await phone.sync.syncNow()
}

/** Two phones that both have the day, as the first answers left it. */
const twoPhonesWith = async (answers: Partial<CheckInAnswers>) => {
  const account = createAccount()
  const phoneA = await openPhone(account)
  const phoneB = await openPhone(account)
  await phoneB.save(answers)
  await sync(phoneB, phoneA)
  return { account, phoneA, phoneB }
}

/** Wine in the food log, then "No or rarely" to the alcohol question: that fills in the drinks of the day (RF-214). */
const fillInDrinksFromLog = async ({ db, sync: { foodDays, setupAnswers } }: Phone) => {
  await foodDays.addLog(day, { goodGroups: [], limitGroups: [], alcoholGrams: 40, source: 'photo' }, saved())
  const store = createOnboardingStore(openOnboardingRepository(db), { now, newId, region: 'GB', language: () => 'en', deviceId: 'phone-a', setupAnswers })
  const { answers } = await store.load()
  await store.save({ answers: { ...answers, alcohol: 'noOrRarely' }, currentStep: 'save', completed: true }, { setupChoices: { alcohol: 'noOrRarely' } })
}

describe('drinks filled in from a log on a phone that has not heard of the other one\'s answers', () => {
  it.each<[string, (account: Account) => Promise<{ phoneA: Phone; phoneB: Phone }>]>([
    ['a new phone', async (account) => ({ phoneB: await openPhone(account), phoneA: await openPhone(account) })],
    ['offline since before the day', async (account) => {
      const phones = { phoneB: await openPhone(account), phoneA: await openPhone(account) }
      await sync(phones.phoneA)
      return phones
    }],
    ['offline with an older copy of the day', async (account) => {
      const phones = { phoneB: await openPhone(account), phoneA: await openPhone(account) }
      await phones.phoneB.save({ mood: 2 })
      await sync(phones.phoneB, phones.phoneA)
      return phones
    }],
  ])('%s: mood and food stay, and arrive', async (_name, prepare) => {
    const account = createAccount()
    const { phoneA, phoneB } = await prepare(account)
    await phoneB.save({ mood: 5, moodTags: ['work'], goodGroups: ['fruit'], limitAnswer: true, limitGroups: ['sugaryDrinks'], smokeFree: true })
    await sync(phoneB)
    await fillInDrinksFromLog(phoneA)
    await sync(phoneA)
    expect(account.tables.checkins).toHaveLength(1)
    expect(account.onServer()).toMatchObject({ mood: 5, mood_tags: ['work'], good_groups: ['fruit'], limit_answer: true, limit_groups: ['sugaryDrinks'], smoke_free: true, drinks: 4 })
    await sync(phoneA)
    expect(await answersOn(phoneA)).toMatchObject({ mood: 5, moodTags: ['work'], goodGroups: ['fruit'], limitAnswer: true, limitGroups: ['sugaryDrinks'], smokeFree: true, drinks: 4 })
  })
})

describe('different answers on two phones', () => {
  const both = { mood: 5, goodGroups: ['fruit'], drinks: 1, rested: 4 }

  it.each(['A first', 'B first'])('offline, for a day both have: all stay, %s', async (order) => {
    const { account, phoneA, phoneB } = await twoPhonesWith({ mood: 2, drinks: 0, goodGroups: [] })
    await phoneA.save({ drinks: 1 })
    await phoneA.save({ rested: 4 })
    await phoneB.save({ mood: 5 })
    await phoneB.save({ goodGroups: ['fruit'] })
    await sync(...(order === 'A first' ? [phoneA, phoneB, phoneA] : [phoneB, phoneA, phoneB]))
    expect(account.onServer()).toMatchObject({ mood: 5, good_groups: ['fruit'], drinks: 1, rested: 4 })
    expect(await answersOn(phoneA)).toMatchObject(both)
    expect(await answersOn(phoneB)).toMatchObject(both)
  })

  it.each(['A first', 'B first'])('offline, for a day both started: all stay, %s', async (order) => {
    const account = createAccount()
    const phoneA = await openPhone(account)
    const phoneB = await openPhone(account)
    await phoneA.save({ drinks: 1, rested: 4 })
    await phoneB.save({ mood: 5, goodGroups: ['fruit'] })
    await sync(...(order === 'A first' ? [phoneA, phoneB, phoneA] : [phoneB, phoneA, phoneB]))
    expect(account.tables.checkins).toHaveLength(1)
    expect(await answersOn(phoneA)).toMatchObject(both)
    expect(await answersOn(phoneB)).toMatchObject(both)
  })

  it('an answer given while the day moves onto the other phone\'s row: only what this phone answered moves on', async () => {
    const account = createAccount()
    const phoneA = await openPhone(account)
    const phoneB = await openPhone(account)
    await phoneB.save({ mood: 5, goodGroups: ['fruit'], ...night })
    await sync(phoneB)
    await phoneA.save({ drinks: 1 })
    account.setDuringPush(() => phoneA.save({ rested: 4 }))
    await sync(phoneA)
    // The other answers show at once, before the next download.
    expect(await answersOn(phoneA)).toMatchObject({ ...both, ...night })

    await phoneB.save({ mood: 3, sleepEnd: '2026-12-26T05:00:00.000Z' })
    await sync(phoneB, phoneA)
    expect(account.onServer()).toMatchObject({ mood: 3, good_groups: ['fruit'], drinks: 1, rested: 4, sleep_end: '2026-12-26T05:00:00.000Z' })
  })

  it('Done and its undo say nothing about the answers', async () => {
    const { account, phoneA, phoneB } = await twoPhonesWith({ mood: 2 })
    await phoneB.save({ mood: 5 })
    await sync(phoneB)
    await phoneA.sync.checkIns.setDoneAt(day, now().toISOString(), saved())
    await sync(phoneA)
    expect(account.onServer()).toMatchObject({ mood: 5, done_at: now().toISOString() })
    await phoneB.save({ mood: 4 })
    await sync(phoneB)
    await phoneA.sync.checkIns.setDoneAt(day, null, saved())
    await sync(phoneA)
    expect(account.onServer()).toMatchObject({ mood: 4, done_at: null })
  })

  it('the last answer cleared on one phone takes Done back, and leaves the other phone\'s new answer', async () => {
    const { account, phoneA, phoneB } = await twoPhonesWith({ mood: 2 })
    await phoneA.sync.checkIns.setDoneAt(day, now().toISOString(), saved())
    await sync(phoneA)
    await phoneB.save({ drinks: 1 })
    await sync(phoneB)
    await phoneA.save({ mood: null, moodTags: null })
    await sync(phoneA)
    expect(account.onServer()).toMatchObject({ mood: null, done_at: null, drinks: 1 })
  })

  it('a deleted day is deleted, whatever waited', async () => {
    const { account, phoneA, phoneB } = await twoPhonesWith({ mood: 2 })
    await phoneA.save({ drinks: 1 })
    await phoneA.sync.checkIns.deleteDay(day, saved())
    await sync(phoneA, phoneB)
    expect(account.onServer()).toMatchObject({ deleted: true, drinks: null })
    expect(await answersOn(phoneB)).toBeNull()
  })
})

describe('answers that belong together', () => {
  // The server refuses a list without its "Yes" (`checkins_limit_groups_need_yes`).
  it('a limited group goes with its "Yes", also over the other phone\'s "No"', async () => {
    const { account, phoneA, phoneB } = await twoPhonesWith({ limitAnswer: true, limitGroups: ['sugaryDrinks'] })
    await phoneB.save({ limitAnswer: false, limitGroups: null })
    await sync(phoneB)
    await phoneA.save({ limitGroups: ['sugaryDrinks', 'processedMeat'] })
    await sync(phoneA)
    expect(account.pushed.at(-1)).toMatchObject({ limit_answer: true, limit_groups: ['sugaryDrinks', 'processedMeat'] })
    expect(account.onServer()).toMatchObject({ limit_answer: true, limit_groups: ['sugaryDrinks', 'processedMeat'] })
  })

  it('the tags go with the mood they were given for', async () => {
    const { account, phoneA, phoneB } = await twoPhonesWith({ mood: 1 })
    await phoneB.save({ mood: 5, moodTags: ['family'] })
    await sync(phoneB)
    await phoneA.save({ moodTags: ['work'] })
    await sync(phoneA)
    expect(account.onServer()).toMatchObject({ mood: 1, mood_tags: ['work'] })
  })
})

// Dr. Fatima's two conditions (rulings-2027-01-02-step3.md, 3.2).
describe('a change that is sent twice, or late', () => {
  it('a lost reply: the second try says the same, and the other phone\'s answers of the meantime stay', async () => {
    const { account, phoneA, phoneB } = await twoPhonesWith({ mood: 2, ...night })
    await phoneA.save({ drinks: 2 })
    account.pushed.length = 0
    account.setDuringPush(async () => {
      await phoneB.save({ mood: 5, goodGroups: ['fruit'] })
      await sync(phoneB)
      throw new Error('The reply is lost')
    })
    await sync(phoneA)
    await sync(phoneA)
    const tries = account.pushed.filter((record) => 'drinks' in record)
    expect(tries).toHaveLength(2)
    expect(tries[1]).toEqual(tries[0])
    expect(account.onServer()).toMatchObject({ mood: 5, good_groups: ['fruit'], drinks: 2, ...inAccount })
    expect(await phoneA.sync.outbox.size()).toBe(0)
  })

  it.each<[string, (account: Account, phone: Phone) => Promise<void>]>([
    ['that waited', async () => undefined],
    ['whose reply was lost', async (account, phone) => {
      account.setDuringPush(async () => {
        account.erase()
        throw new Error('The reply is lost')
      })
      await sync(phone)
    }],
  ])('a change %s brings nothing back after "Delete my health information" on the other phone', async (_name, prepare) => {
    const { account, phoneA } = await twoPhonesWith({ mood: 2, ...night })
    await phoneA.save({ drinks: 2 })
    await prepare(account, phoneA)
    if (account.tables.checkins?.length) account.erase()
    await sync(phoneA)
    await sync(phoneA)
    expect(account.tables.checkins).toEqual([])
    expect(await answersOn(phoneA)).toBeNull()
    expect(await phoneA.sync.outbox.size()).toBe(0)
  })
})
