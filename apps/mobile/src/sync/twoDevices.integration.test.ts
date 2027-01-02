/**
 * @jest-environment node
 */
// Two simulated phones on one account, against the local Supabase stack: real Auth (email code), the real
// sync_push and sync_pull RPCs, the real outbox, sync store and check-in repository on an in-memory SQLite
// database per phone. Run with `pnpm --filter @tothe100/mobile test:sync-integration` (needs `supabase start`
// in apps/backend). Skipped in the normal test run.
import { calculateScore, checkInDayFor } from '@tothe100/core-scoring'
import {
  createOnboardingRepository,
  hasUnsentSleepTimes,
  productImprovementConsentPurpose,
  readHealthAnswersDiffer,
  storeHealthAnswersDifferSeen,
  type HealthNumberInput,
  type SetupChoiceChanges,
} from '@tothe100/platform-storage'
import { maxRejections } from '@tothe100/platform-sync'
import { randomUUID } from 'node:crypto'
import { createAiConsentGate } from '../aiConsent'
import { addDays } from '../checkInAnswers'
import { checkInHistoryFor, checkInScoringInputFor } from '../checkInScore'
import { aiLoggingConsentPurpose, healthConsentPurpose } from '../consts'
import { openOnboardingRepository } from '../healthConsent'
import { emptyDrinking, type OnboardingAnswers } from '../onboardingAnswers'
import { createOnboardingStore } from '../onboardingStore'
import { reviewDayOn } from '../reviewDays'
import { toPeriodicAnswerInput } from '../weeklyReviewScore'
import type { AppSync } from './appSync'
import {
  admin,
  closeAdmin,
  closeOpenedPhones,
  confirmBeforeUpdate,
  createTestUser,
  describeIfStack,
  emailCode,
  finishSetup,
  healthVersion,
  instant,
  isConsentRequired,
  localCount,
  night,
  noTimes,
  openPhone,
  otherNight,
  reviewDaysOn,
  serverCount,
  serverPeriodicAnswers,
  serverReviewDays,
  serverRows,
  serverSetupAnswers,
  serverTimes,
  settleWindowMs,
  setupDay,
  sleepDay,
  step,
  syncDeadlineMs,
  syncNow,
  syncOk,
  syncUntil,
  timesOn,
  waitForSettleWindow,
  whyFailed,
  withAccount,
  type Phone,
} from './simulatedPhonesTestHarness'

// platform-auth's index also exports the Keychain store; this test keeps sessions in memory instead.
jest.mock('expo-secure-store', () => ({}))

// The setup answers through the store the screens use.
const setupStoreOn = ({ db, sync }: Phone) =>
  createOnboardingStore(openOnboardingRepository(db), { now: () => new Date(), newId: randomUUID, region: 'GB', language: () => 'en', deviceId: sync.deviceId, setupAnswers: sync.setupAnswers })

// The person picks another answer on this phone.
const chooseAnswer = async (phone: Phone, setupChoices: SetupChoiceChanges, change: Partial<OnboardingAnswers>) => {
  const store = setupStoreOn(phone)
  const { answers } = await store.load()
  await store.save({ answers: { ...answers, ...change }, currentStep: 'save', completed: true }, { setupChoices })
}

// Until this phone has exactly the review days the account has now.
const syncReviewDays = async (phone: Phone, userId: string) => {
  const { live } = await serverReviewDays(userId)
  await syncUntil(phone, async () => JSON.stringify(await reviewDaysOn(phone).load()) === JSON.stringify(live))
}

describeIfStack('sync between two phones on one account (local Supabase)', () => {
  const email = `two-phones-${randomUUID()}@example.test`
  let userId = ''

  beforeAll(async () => {
    userId = await createTestUser(email)
  })

  afterEach(async () => {
    await closeOpenedPhones()
  })

  afterAll(async () => {
    // Cascades to every synced row of the user.
    if (userId) await step('delete the test user', admin().auth.admin.deleteUser(userId))
    await closeAdmin()
  })

  // RF-210 part S (docs/architecture/rf210-answers-sync.md section 5).
  const untilTimes = (phone: Phone, times: typeof night | typeof noTimes) =>
    syncUntil(phone, async () => JSON.stringify(await timesOn(phone)) === JSON.stringify(times))

  it('RF-210: sleep times reach phone B, the last change wins, an older app leaves them, and clearing them reaches both', () =>
    withAccount('sleep', async (address, accountId) => {
      const phoneA = await openPhone('A', address)
      const phoneB = await openPhone('B', address)
      await phoneA.checkIns.saveAnswers(sleepDay, { mood: 4, ...night })
      await phoneB.checkIns.saveAnswers(sleepDay, { mood: 4, ...otherNight })
      await syncOk(phoneA)
      expect(await serverTimes(accountId)).toEqual([night])
      expect((await syncOk(phoneB)).rekeyed).toHaveLength(1)
      expect(await serverTimes(accountId)).toEqual([otherNight])
      await untilTimes(phoneA, otherNight)

      // An app from before the update: its record doesn't name the times.
      const [row] = await serverRows(accountId)
      const { data, error } = await step('push as an older app', phoneB.client.rpc('sync_push', { p_table: 'checkins', p_records: [{ op: 'update', record: { id: row?.id, day: sleepDay, mood: 1, deleted: false } }] }))
      expect({ error, accepted: (data as { accepted: unknown[] } | null)?.accepted.length }).toEqual({ error: null, accepted: 1 })
      await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay(sleepDay))?.mood === 1)
      expect(await timesOn(phoneA)).toEqual(otherNight)

      await phoneA.checkIns.saveAnswers(sleepDay, noTimes)
      await syncOk(phoneA)
      expect(await serverTimes(accountId)).toEqual([noTimes])
      await untilTimes(phoneB, noTimes)
      await waitForSettleWindow()
      for (const phone of [phoneA, phoneB]) {
        await syncOk(phone)
        expect(await timesOn(phone)).toEqual(noTimes)
      }
      expect(await serverTimes(accountId)).toEqual([noTimes])
    }))

  it('RF-238: a reading given a new date at 01:00 counts on the same day on both phones, whatever comes later; another date from an older app clears the day', () =>
    withAccount('reading-day', async (address, accountId) => {
      const phoneA = await openPhone('A', address)
      const phoneB = await openPhone('B', address)
      const pressure: HealthNumberInput = { numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn: '2026-12-01', inTargetRange: 'yes', source: 'manual' }
      const local = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString()
      const stored = async ({ sync }: Phone) => (await sync.healthNumbers.listReadings()).map(({ value, measuredOn, dateSetOn }) => ({ value, measuredOn, dateSetOn }))
      const reaches = async (phone: Phone, reading: Awaited<ReturnType<typeof stored>>[number]) => {
        await syncUntil(phone, async () => JSON.stringify(await stored(phone)) === JSON.stringify([reading]))
      }
      const { id } = await phoneA.sync.healthNumbers.insertReading(pressure, { updatedAt: local(1, 9), newId: randomUUID })
      await syncOk(phoneA)
      await reaches(phoneB, { value: 128, measuredOn: '2026-12-01', dateSetOn: '2026-12-01' })

      // Still check-in day 6 December.
      const night = { ...pressure, measuredOn: '2026-12-07' }
      await phoneA.sync.healthNumbers.updateReading(id, night, { updatedAt: local(7, 1) })
      await syncOk(phoneA)
      await reaches(phoneB, { value: 128, measuredOn: '2026-12-07', dateSetOn: '2026-12-06' })
      await phoneB.sync.healthNumbers.updateReading(id, { ...night, value: 131 }, { updatedAt: local(7, 14) })
      await syncOk(phoneB)
      await reaches(phoneA, { value: 131, measuredOn: '2026-12-07', dateSetOn: '2026-12-06' })

      // An app from before the column: its record doesn't name the day.
      const pushAsOlderApp = async (value: number, measuredOn: string) => {
        const record = { id, number_type: 'blood_pressure', value, value_secondary: 82, unit: 'mmHg', measured_on: measuredOn, in_target_range: 'yes', source: 'manual', saved_at: local(1, 9), deleted: false }
        const { data, error } = await step('push as an older app', phoneB.client.rpc('sync_push', { p_table: 'health_numbers', p_records: [{ op: 'update', record }] }))
        expect(error).toBeNull()
        expect(data).toMatchObject({ accepted: [expect.objectContaining({ id })] })
      }
      await pushAsOlderApp(133, '2026-12-07')
      await reaches(phoneA, { value: 133, measuredOn: '2026-12-07', dateSetOn: '2026-12-06' })
      await pushAsOlderApp(133, '2026-12-08')
      for (const phone of [phoneA, phoneB]) await reaches(phone, { value: 133, measuredOn: '2026-12-08', dateSetOn: null })
      const { data } = await step('read the day on the server', admin().from('health_numbers').select('date_set_on').eq('user_id', accountId))
      expect(data).toEqual([{ date_set_on: null }])
    }))

  it('RF-210: sleep times from before the update are copied to the account; a health delete on phone A keeps B\'s waiting ones out', () =>
    withAccount('sleep-before', async (address, accountId) => {
      const phoneA = await openPhone('A', address)
      await confirmBeforeUpdate(phoneA)
      expect(await hasUnsentSleepTimes(phoneA.db)).toBe(true)
      await syncUntil(phoneA, async () => !(await hasUnsentSleepTimes(phoneA.db)))
      expect(await serverTimes(accountId)).toEqual([night])
      const phoneB = await openPhone('B', address)
      await untilTimes(phoneB, night)

      await phoneB.checkIns.saveAnswers(sleepDay, otherNight)
      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ status: 'erased', server: 'erased' })
      await syncOk(phoneB)
      await waitForSettleWindow()
      for (const phone of [phoneB, phoneA]) {
        await syncOk(phone)
        expect(await timesOn(phone)).toBeNull()
      }
      expect(await serverCount('checkins', accountId)).toBe(0)
    }))

  it('RF-227: B saves the night and a mood between A\'s download and A\'s push of its times from before the update: B\'s stay', () =>
    withAccount('sleep-import', async (address, accountId) => {
      const phoneA = await openPhone('A', address)
      await confirmBeforeUpdate(phoneA)
      // The server's answer to A's push shows that the account has no times: the import then waits in A's queue.
      await syncUntil(phoneA, () => phoneA.sync.checkIns.hasSleepTimesToSend())
      expect(await serverTimes(accountId)).toEqual([noTimes])

      const phoneB = await openPhone('B', address)
      await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay(sleepDay))?.mood === 4)
      await phoneB.checkIns.saveAnswers(sleepDay, { mood: 1, ...otherNight })
      await syncOk(phoneB)
      expect(await serverTimes(accountId)).toEqual([otherNight])

      await syncOk(phoneA)
      expect(await phoneA.sync.checkIns.hasSleepTimesToSend()).toBe(false)
      expect(await hasUnsentSleepTimes(phoneA.db)).toBe(false)
      expect(await serverTimes(accountId)).toEqual([otherNight])
      expect((await serverRows(accountId))[0]?.mood).toBe(1)
      expect(await timesOn(phoneA)).toEqual(otherNight)
      expect((await phoneA.sync.checkIns.loadDay(sleepDay))?.mood).toBe(1)
    }))

  it('RF-227: B saves and then clears the night between A\'s download and A\'s push: it stays empty on both', () =>
    withAccount('sleep-import-cleared', async (address, accountId) => {
      const phoneA = await openPhone('A', address)
      await confirmBeforeUpdate(phoneA)
      await syncUntil(phoneA, () => phoneA.sync.checkIns.hasSleepTimesToSend())

      const phoneB = await openPhone('B', address)
      await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay(sleepDay))?.mood === 4)
      await phoneB.checkIns.saveAnswers(sleepDay, otherNight)
      await syncOk(phoneB)
      await phoneB.checkIns.saveAnswers(sleepDay, noTimes)
      await syncOk(phoneB)

      await syncOk(phoneA)
      expect(await serverTimes(accountId)).toEqual([noTimes])
      expect(await timesOn(phoneA)).toEqual(noTimes)
      expect(await phoneA.sync.checkIns.hasSleepTimesToSend()).toBe(false)
      expect(await hasUnsentSleepTimes(phoneA.db)).toBe(false)
    }))

  it('RF-210 closed: answer everything, sign out, sign in on an empty phone: the same answers and the same score', () =>
    withAccount('closing', async (address) => {
      const read = async (phone: Phone) => {
        const { answers } = await setupStoreOn(phone).load()
        const dateKeys = checkInHistoryFor(sleepDay)
        const records = (await phone.sync.checkIns.listDays(dateKeys[0]!, sleepDay)).map((record) => ({
          ...record,
          updatedAt: '',
          sleepStart: instant(record.sleepStart),
          sleepEnd: instant(record.sleepEnd),
        }))
        const periodicRows = (await phone.sync.periodicAnswers.listAnswers('2026-11-01')).map(({ answerType, answeredOn, value, itemAnswers }) => ({ answerType, answeredOn, value, itemAnswers }))
        periodicRows.sort((one, other) => one.answerType.localeCompare(other.answerType))
        const periodic = periodicRows.map((row) => toPeriodicAnswerInput({ ...row, id: '', updatedAt: '' }, sleepDay))
        const context = { now: new Date('2026-12-26T10:00:00.000Z'), country: 'GB', dateKeys, health: null, setupDay, weekly: { weeks: [], periodic, healthWeights: [], heightCm: 170 } }
        return {
          setup: { alcohol: answers.alcohol, mainFocus: answers.mainFocus },
          reviewDays: await reviewDaysOn(phone).load(),
          periodicRows,
          records,
          score: calculateScore(checkInScoringInputFor(answers, records, context)),
        }
      }
      const phone = await openPhone('A', address, {
        beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'yes', mainFocus: 'sleep', weightKg: 70, closePeople: '3-5', reviewDay: 'sat' }),
      })
      // The sleep area needs four nights.
      for (const ago of [4, 3, 2, 1, 0]) {
        const back = (time: string) => new Date(Date.parse(time) - ago * 86_400_000).toISOString()
        await phone.checkIns.saveAnswers(addDays(sleepDay, -ago), { mood: 4, rested: 3, drinks: 1, smokeFree: true, goodGroups: ['vegetables', 'fruit'], limitAnswer: false, sleepStart: back(night.sleepStart), sleepEnd: back(night.sleepEnd) })
      }
      const before = await read(phone)
      expect(before.score.pillars.find(({ id }) => id === 'sleep')).toMatchObject({ measured: true })
      expect(await step('A: sign out', phone.sync.signOut(), syncDeadlineMs)).toEqual({ pending: 0, stuck: 0, heldOnPhone: false, healthErasePending: false })

      await waitForSettleWindow()
      const again = await openPhone('A again', address)
      await syncOk(again)
      expect(await read(again)).toEqual(before)
    }))

  it('syncs a check-in from phone A to phone B, then the delete', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const day = '2026-11-30'

    await phoneA.checkIns.saveAnswers(day, { mood: 4, goodGroups: ['vegetables'], drinks: 0 })
    const pushed = await syncOk(phoneA)
    expect(pushed.pushed).toBe(1)
    expect(await phoneA.sync.outbox.size()).toBe(0)

    const [onServer] = await serverRows(userId)
    expect(onServer).toMatchObject({ day, mood: 4, deleted: false })
    const recordId = onServer?.id ?? ''

    await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay(day)) !== null)
    expect(await phoneB.sync.checkIns.loadDay(day)).toMatchObject({
      id: recordId,
      mood: 4,
      goodGroups: ['vegetables'],
      drinks: 0,
      sleepStart: null,
      sleepEnd: null,
    })

    await phoneA.sync.checkIns.deleteDay(day, { updatedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
    expect((await syncOk(phoneA)).pushed).toBe(1)
    // Tombstones keep no content (architecture 5.3.5, Dr. Fatima R2): the server stores the delete empty (migration
    // 20261214100000_tombstone_content), and both phones' copies are empty too (platform-storage migration 9).
    expect(await serverRows(userId)).toMatchObject([{ id: recordId, deleted: true, mood: null }])
    expect((await phoneA.sync.checkIns.getSyncRecords([recordId])).get(recordId)).toMatchObject({ deleted: true, mood: null, goodGroups: null })

    await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay(day)) === null)
    expect((await phoneB.sync.checkIns.getSyncRecords([recordId])).get(recordId)).toMatchObject({ deleted: true, mood: null, goodGroups: null, drinks: null })
  })

  // The server's times can't be set back from here; pgTAP 55 checks positions older than 29 days.
  it('RF-261: a new phone downloads more than one page, and the next sync goes on from its position', () =>
    withAccount('pages', async (accountEmail, accountId) => {
      const phoneA = await openPhone('A', accountEmail)
      for (let back = 0; back < 505; back += 1) await phoneA.checkIns.saveAnswers(addDays('2026-11-30', -back), { mood: 4 })
      await syncOk(phoneA)
      expect(await serverCount('checkins', accountId)).toBe(505)
      await waitForSettleWindow()

      const phoneB = await openPhone('B', accountEmail)
      expect(await localCount(phoneB, 'checkins')).toBe(505)
      const position = async () => (await phoneB.db.getFirst<{ value: string }>("SELECT value FROM sync_state WHERE key = 'cursor.checkins'"))?.value ?? ''
      const downloaded = await position()
      expect(downloaded.split(',')).toHaveLength(3)
      await syncOk(phoneB)
      expect(await position()).toBe(downloaded)

      // A position saved before the server wrote a third part.
      const twoParts = downloaded.split(',').slice(0, 2).join(',')
      await phoneB.db.run("UPDATE sync_state SET value = ? WHERE key = 'cursor.checkins'", [twoParts])
      await syncOk(phoneB)
      expect(await position()).toMatch(new RegExp(`^${twoParts.replaceAll('.', '\\.')},[^,]+$`))
    }))

  it('keeps one record when both phones fill in the same day offline', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const day = '2026-11-29'

    await phoneA.checkIns.saveAnswers(day, { mood: 2, drinks: 1 })
    await phoneB.checkIns.saveAnswers(day, { mood: 5, rested: 3 })

    await syncOk(phoneA)
    const second = await syncOk(phoneB)
    expect(second.rekeyed).toHaveLength(1)

    const live = (await serverRows(userId)).filter((row) => row.day === day && !row.deleted)
    expect(live).toHaveLength(1)
    const serverId = live[0]?.id
    // The answer only phone A gave stays (RF-312).
    expect(await phoneB.sync.checkIns.loadDay(day)).toMatchObject({ id: serverId, mood: 5, rested: 3, drinks: 1 })

    await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay(day))?.mood === 5)
    expect(await phoneA.sync.checkIns.loadDay(day)).toMatchObject({ id: serverId, mood: 5, rested: 3, drinks: 1 })
  })

  it('syncs a confirmed meal log (food day) to the other phone, without grams or the log count', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const day = '2026-11-27'
    const options = { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId }

    await phoneA.sync.foodDays.addLog(day, { goodGroups: ['vegetables'], limitGroups: ['sugaryDrinks'], alcoholGrams: 0, source: 'photo' }, options)
    await phoneA.sync.foodDays.addLog(day, { goodGroups: ['fruit'], limitGroups: [], alcoholGrams: 13.02, source: 'voice' }, options)
    expect((await syncOk(phoneA)).pushed).toBe(1)

    const { data, error } = await step('read the server food days', admin().from('food_days').select('*').eq('user_id', userId).eq('day', day))
    if (error) throw new Error('Could not read the server food days')
    expect(data).toHaveLength(1)
    expect(data[0]).toMatchObject({ good_groups: ['vegetables', 'fruit'], limit_groups: ['sugaryDrinks'], source: 'voice', deleted: false })
    expect(data[0]).not.toHaveProperty('alcohol_grams')

    await syncUntil(phoneB, async () => (await phoneB.sync.foodDays.loadDay(day)) !== null)
    expect(await phoneB.sync.foodDays.loadDay(day)).toMatchObject({
      goodGroups: ['vegetables', 'fruit'],
      limitGroups: ['sugaryDrinks'],
      source: 'voice',
      // Grams and the count stay on phone A.
      alcoholGrams: 0,
      logCount: 0,
    })
    expect((await phoneA.sync.foodDays.loadDay(day))?.alcoholGrams).toBeCloseTo(13.02)
  })

  // RF-157: the grams of alcohol never leave a phone, so each phone must know that the other one logged that day too.
  it.each([
    ['first', '2026-11-10', '2026-11-11'],
    ['second', '2026-11-12', '2026-11-13'],
  ] as const)('RF-157: both phones log food on the same day offline, the beer on the phone that sends %s: both mark the day', async (beerOn, day, ownDay) => {
    const first = await openPhone('First', email)
    const second = await openPhone('Second', email)
    const lunch = { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 0, source: 'photo' } as const
    const beer = { goodGroups: [], limitGroups: [], alcoholGrams: 13, source: 'voice' } as const
    const options = (phone: Phone) => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phone.sync.deviceId })
    const firstLogs = { alcoholGrams: beerOn === 'first' ? 13 : 0, logCount: 1 }
    const secondLogs = { alcoholGrams: beerOn === 'second' ? 13 : 0, logCount: 1 }

    // "None" is the answer on both phones before anything is logged.
    await first.checkIns.saveAnswers(day, { drinks: 0 })
    await syncOk(first)
    await syncUntil(second, async () => (await second.sync.checkIns.loadDay(day))?.drinks === 0)

    await first.sync.foodDays.addLog(day, beerOn === 'first' ? beer : lunch, options(first))
    await first.sync.foodDays.addLog(ownDay, lunch, options(first))
    await second.sync.foodDays.addLog(day, beerOn === 'second' ? beer : lunch, options(second))
    await syncOk(first)
    expect((await syncOk(second)).rekeyed).toHaveLength(1)

    const { data, error } = await step('read the server food days', admin().from('food_days').select('*').eq('user_id', userId).eq('day', day))
    if (error) throw new Error('Could not read the server food days')
    expect(data).toHaveLength(1)
    // RF-267: the server says that two phones logged the day, and keeps the groups of both.
    expect(data[0]).toMatchObject({ deleted: false, several_phones: true, good_groups: ['vegetables'] })
    const own = await step('read the day of one phone', admin().from('food_days').select('several_phones').eq('user_id', userId).eq('day', ownDay))
    expect(own.data).toEqual([{ several_phones: false }])
    for (const column of ['alcohol_grams', 'log_count', 'logged_on_other_phone']) expect(data[0]).not.toHaveProperty(column)

    // The second phone knows in the pass that meets the first phone's row, not only after the settle window.
    const marked = { id: data[0].id, loggedOnOtherPhone: true }
    expect(await second.sync.foodDays.loadDay(day)).toMatchObject({ ...marked, ...secondLogs })
    await syncUntil(first, async () => (await first.sync.foodDays.loadDay(day))?.loggedOnOtherPhone === true)
    await syncUntil(second, async () => (await second.sync.foodDays.loadDay(ownDay)) !== null)

    // Nothing changes once every row is past the settle window and has come back to both phones.
    await waitForSettleWindow()
    for (const phone of [first, second]) {
      await syncOk(phone)
      expect((await phone.sync.checkIns.loadDay(day))?.drinks).toBe(0)
    }
    expect(await first.sync.foodDays.loadDay(day)).toMatchObject({ ...marked, ...firstLogs })
    expect(await second.sync.foodDays.loadDay(day)).toMatchObject({ ...marked, ...secondLogs })
    // A day only one phone logged: known there, not on the other one.
    expect(await first.sync.foodDays.loadDay(ownDay)).toMatchObject({ loggedOnOtherPhone: false, logCount: 1 })
    expect(await second.sync.foodDays.loadDay(ownDay)).toMatchObject({ loggedOnOtherPhone: true, logCount: 0 })
  })

  it('syncs the weekly review (answers, typed weight, focus) to the other phone, then a deleted focus', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const week = '2026-11-23'
    const focusWeek = '2026-11-30'
    const options = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId })

    await phoneA.sync.weeklyAnswers.saveAnswers(week, { socialDays: 3, callShare: 0.5, sittingHours: 7.5 }, options())
    await phoneA.sync.weeklyAnswers.markCompleted(week, '2026-11-29T18:00:00.000Z', options())
    await phoneA.sync.periodicAnswers.saveAnswer({ answerType: 'weight', answeredOn: '2026-11-29', value: 72.4, itemAnswers: null }, options())
    await phoneA.sync.periodicAnswers.saveAnswer({ answerType: 'who5', answeredOn: '2026-11-29', value: 17, itemAnswers: [4, 3, 3, 4, 3] }, options())
    await phoneA.sync.focus.saveFocus({ weekStart: focusWeek, pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 10, dismissedPillars: ['activity'] }, options())
    const pushed = await syncOk(phoneA)
    expect(pushed.pushed).toBe(4)
    expect(pushed.parked).toEqual([])
    expect(await phoneA.sync.outbox.size()).toBe(0)

    const { data: weights, error } = await step(
      'read the server weights',
      admin().from('periodic_answers').select('answer_type, value').eq('user_id', userId).eq('answer_type', 'weight'),
    )
    if (error) throw new Error('Could not read the server periodic answers')
    expect(weights).toEqual([{ answer_type: 'weight', value: 72.4 }])

    await syncUntil(phoneB, async () => (await phoneB.sync.focus.listFocus(focusWeek, focusWeek)).length === 1)
    const pulledWeek = await phoneB.sync.weeklyAnswers.loadWeek(week)
    expect(pulledWeek).toMatchObject({ socialDays: 3, callShare: 0.5, sittingHours: 7.5, strengthDays: null })
    // The server writes timestamptz as "+00:00"; the instant is what matters.
    expect(new Date(pulledWeek?.completedAt ?? '').toISOString()).toBe('2026-11-29T18:00:00.000Z')
    expect(await phoneB.sync.periodicAnswers.listAnswers('2026-11-01')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ answerType: 'weight', value: 72.4 }),
        expect.objectContaining({ answerType: 'who5', value: 17, itemAnswers: [4, 3, 3, 4, 3] }),
      ]),
    )
    // RF-23 PR B (#332): `progressDays` is no longer sent (the server is dropping the column), so phone B gets the
    // server default 0, not phone A's 10.
    expect(await phoneB.sync.focus.listFocus(focusWeek, focusWeek)).toMatchObject([{ pillar: 'sleep', progressDays: 0, dismissedPillars: ['activity'] }])

    await phoneA.sync.focus.deleteFocus(focusWeek, { updatedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
    expect((await syncOk(phoneA)).pushed).toBe(1)
    await syncUntil(phoneB, async () => (await phoneB.sync.focus.listFocus(focusWeek, focusWeek)).length === 0)
  })

  // After a skipped review the focus starts again; the new week is never saved, only its counted days.
  it('RF-295: syncs the counted days of a week without a focus row to the other phone, then an Undo', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const week = '2026-12-14'
    const options = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId })
    const daysOn = async (phone: Phone) => (await phone.sync.focusDays.listFocusDays(week)).map(({ day, source }) => ({ day, source }))
    const tapped = { day: '2026-12-14', source: 'tap' }
    const counted = { day: '2026-12-15', source: 'automatic' }

    const [first] = await phoneA.sync.focusDays.insertFocusDays(
      [
        { weekStart: week, day: '2026-12-14', action: 'activity.steps', source: 'tap', markedOn: '2026-12-14' },
        { weekStart: week, day: '2026-12-15', action: 'activity.steps', source: 'automatic', markedOn: '2026-12-15' },
      ],
      options(),
    )
    if (!first) throw new Error('The days were not stored on phone A')
    expect(await phoneA.sync.focus.listFocus(week, week)).toEqual([])
    const pushed = await syncOk(phoneA)
    expect(pushed.pushed).toBe(2)
    expect(pushed.parked).toEqual([])
    expect(await phoneA.sync.outbox.size()).toBe(0)

    await syncUntil(phoneB, async () => (await daysOn(phoneB)).length === 2)
    expect(await daysOn(phoneB)).toEqual([tapped, counted])
    expect(await phoneB.sync.focus.listFocus(week, week)).toEqual([])

    await phoneA.sync.focusDays.tombstoneFocusDays([first.id], options())
    expect((await syncOk(phoneA)).pushed).toBe(1)
    await syncUntil(phoneB, async () => (await daysOn(phoneB)).length === 1)
    expect(await daysOn(phoneB)).toEqual([counted])
  })

  it('keeps one weekly answers row when both phones answer the same week offline', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const week = '2026-11-16'
    const options = (phone: Phone) => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phone.sync.deviceId })

    await phoneA.sync.weeklyAnswers.saveAnswers(week, { strengthDays: 1 }, options(phoneA))
    await phoneB.sync.weeklyAnswers.saveAnswers(week, { strengthDays: 4 }, options(phoneB))
    await syncOk(phoneA)
    expect((await syncOk(phoneB)).rekeyed).toHaveLength(1)

    const { data, error } = await step(
      'read the server weekly answers',
      admin().from('weekly_answers').select('id, strength_days').eq('user_id', userId).eq('week_start', week).eq('deleted', false),
    )
    if (error) throw new Error('Could not read the server weekly answers')
    // Last write wins per row (architecture 5.3.4 decision 7).
    expect(data).toEqual([{ id: expect.any(String), strength_days: 4 }])
    await syncUntil(phoneA, async () => (await phoneA.sync.weeklyAnswers.loadWeek(week))?.strengthDays === 4)
    expect((await phoneA.sync.weeklyAnswers.loadWeek(week))?.id).toBe(data[0]?.id)
  })

  // An account of its own: it ends with health off, and a new phone's "yes" doesn't undo a "no" it had not received (RF-226).
  it('consents: phone B pulls phone A\'s AI decision and the health-off cascade; done_at syncs (decisions 44 and 9)', () =>
    withAccount('consents', async (email, userId) => {
      const phoneA = await openPhone('A', email)
      const phoneB = await openPhone('B', email)
      const consentsA = createOnboardingRepository(phoneA.db)
      const consentsB = createOnboardingRepository(phoneB.db)
      const day = '2026-11-26'

      await consentsA.recordConsent({ id: randomUUID(), purpose: aiLoggingConsentPurpose, version: '0.1-en', granted: true, recordedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
      await phoneA.checkIns.saveAnswers(day, { mood: 3 })
      await phoneA.sync.checkIns.setDoneAt(day, '2026-11-26T21:00:00.000Z', { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId })
      const pushed = await syncOk(phoneA)
      expect(pushed.rejected).toEqual([])

      await syncUntil(phoneB, async () => (await consentsB.aiLoggingConsent())?.granted === true && (await phoneB.sync.checkIns.loadDay(day)) !== null)
      expect(await consentsB.aiLoggingConsent()).toMatchObject({ granted: true, version: '0.1-en', deviceId: phoneA.sync.deviceId })
      expect(new Date((await phoneB.sync.checkIns.loadDay(day))?.doneAt ?? '').toISOString()).toBe('2026-11-26T21:00:00.000Z')
      // Pulled decisions are history on B, not B's own changes.
      expect(await phoneB.sync.outbox.size()).toBe(0)

      // Undo Done on B reaches A.
      await phoneB.sync.checkIns.setDoneAt(day, null, { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneB.sync.deviceId })
      await syncOk(phoneB)
      await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay(day))?.doneAt === null)

      // A turns the health-data consent off: AI logging goes off too, and B sees both.
      await consentsA.withdrawHealthConsent({ version: healthVersion, recordedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId, newId: randomUUID })
      // Without the consent A pushes only its waiting consent rows, and pulls only the market and decisions.
      const { data: before } = await step('count the server consents', admin().from('consents').select('id').eq('user_id', userId))
      expect(await syncOk(phoneA)).toMatchObject({ pushed: 2, rejected: [] })
      const { data: after } = await step('count the server consents again', admin().from('consents').select('id').eq('user_id', userId))
      expect((after ?? []).length - (before ?? []).length).toBe(2)

      // The server no longer counts the account's health grant, so B's pass stops at the health tables after the
      // consents were pulled (architecture 13.4).
      await syncUntil(phoneB, async () => !(await consentsB.hasHealthConsent()), { consentRequiredIsOk: true })
      expect(await consentsB.aiLoggingConsent()).toMatchObject({ granted: false })

      // Decision 44 on the server: an AI grant pushed while the latest health-data decision is "no" is refused.
      const sneaky = randomUUID()
      await phoneB.sync.outbox.enqueue(
        'consents',
        { id: sneaky, updatedAt: new Date().toISOString(), deleted: false, deviceId: null, purpose: 'ai_logging', item: null, consentVersion: '0.1-en', granted: true, decidedAt: new Date().toISOString() },
        'insert',
      )
      const refused = await syncNow(phoneB)
      expect(refused).toMatchObject({ rejected: [{ table: 'consents', id: sneaky, reason: 'forbidden' }] })
    }))

  it('sends nothing from a phone without health-data consent, even when signed in', async () => {
    const phoneC = await openPhone('C', email, { consent: false })
    await phoneC.checkIns.saveAnswers('2026-11-28', { mood: 3 })

    expect(await syncNow(phoneC)).toBe('notAllowed')
    expect((await serverRows(userId)).filter((row) => row.day === '2026-11-28')).toEqual([])
    // Still queued on the phone, for when consent is given.
    expect(await phoneC.sync.outbox.size()).toBe(1)
  })

  // Architecture 5.3.3: the database belongs to the first account. Account B signing in on phone A never syncs.
  it('another account signing in on phone A: no push and no pull, and the app is told', async () => {
    const otherEmail = `other-account-${randomUUID()}@example.test`
    const { data, error } = await step('create the second user', admin().auth.admin.createUser({ email: otherEmail, email_confirm: true }))
    if (error || !data.user) throw new Error('Could not create the second test user')
    const otherUserId = data.user.id
    try {
      const phoneA = await openPhone('A', email)
      await phoneA.checkIns.saveAnswers('2026-11-27', { mood: 2 })
      const mismatch = jest.fn()
      phoneA.sync.onAccountMismatch(mismatch)

      const code = await emailCode('second user', otherEmail)
      expect(await step('second user signs in on phone A', phoneA.auth.verifyEmailCode(otherEmail, code))).toBe('signedIn')

      expect(await syncNow(phoneA)).toBe('notAllowed')
      expect(mismatch).toHaveBeenCalled()
      expect(await step('account binding', phoneA.sync.accountBinding())).toBe('otherAccount')
      expect(await serverRows(otherUserId)).toEqual([])
      // Still queued for the first account.
      expect(await phoneA.sync.outbox.size()).toBe(1)
    } finally {
      await step('delete the second user', admin().auth.admin.deleteUser(otherUserId))
    }
  })

  // RF-25, Malik's cases (focus-days test plan FD4 and FD-S3a; architecture 5.3.6): Undo is a tombstone and delete wins.
  it('focus days: a day marked on phone A then undone is gone on phone B, and B\'s old copy brings nothing back', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const week = '2026-12-07'
    const action = 'sleep.sameBedtime'
    const options = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId })

    await phoneA.sync.focus.saveFocus({ weekStart: week, pillar: 'sleep', action, progressDays: 0, dismissedPillars: [] }, options())
    const [kept, undone] = await phoneA.sync.focusDays.insertFocusDays(
      [
        { weekStart: week, day: '2026-12-08', action, source: 'tap', markedOn: '2026-12-08' },
        { weekStart: week, day: '2026-12-09', action, source: 'tap', markedOn: '2026-12-09' },
      ],
      options(),
    )
    if (!kept || !undone) throw new Error('Phone A did not store the two focus days')
    expect((await syncOk(phoneA)).pushed).toBe(3)

    await syncUntil(phoneB, async () => (await phoneB.sync.focusDays.listFocusDays(week)).length === 2)
    const bOldCopy = (await phoneB.sync.focusDays.getSyncRecords([undone.id])).get(undone.id)
    expect(bOldCopy).toMatchObject({ deleted: false, day: '2026-12-09', action, source: 'tap' })

    // Undo on A: the tap row becomes an empty tombstone (architecture 5.3.5).
    await phoneA.sync.focusDays.tombstoneFocusDays([undone.id], { updatedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
    expect((await syncOk(phoneA)).pushed).toBe(1)
    const { data: onServer, error } = await step(
      'read the server focus days',
      // By id: a focus_days tombstone keeps no week either (no natural key).
      admin().from('focus_days').select('id, week_start, day, action, source, marked_on, deleted').in('id', [kept.id, undone.id]),
    )
    if (error) throw new Error('Could not read the server focus days')
    expect(onServer).toHaveLength(2)
    expect(onServer).toEqual(
      expect.arrayContaining([
        { id: kept.id, week_start: week, day: '2026-12-08', action, source: 'tap', marked_on: '2026-12-08', deleted: false },
        { id: undone.id, week_start: null, day: null, action: null, source: null, marked_on: null, deleted: true },
      ]),
    )

    await syncUntil(phoneB, async () => (await phoneB.sync.focusDays.listFocusDays(week)).length === 1)
    expect(await phoneB.sync.focusDays.listFocusDays(week)).toMatchObject([{ id: kept.id, day: '2026-12-08' }])
    expect((await phoneB.sync.focusDays.getSyncRecords([undone.id])).get(undone.id)).toMatchObject({ deleted: true, weekStart: null, day: null, action: null, source: null })

    // FD-S3a: B pushes its old live copy (an older build replaying it): delete wins, the day does not come back.
    if (!bOldCopy) throw new Error('Phone B had no copy of the undone day')
    await phoneB.sync.outbox.enqueue('focus_days', { ...bOldCopy, updatedAt: new Date().toISOString() }, 'update')
    await syncOk(phoneB)
    const { data: after } = await step('read the undone focus day', admin().from('focus_days').select('deleted, day').eq('id', undone.id))
    expect(after).toEqual([{ deleted: true, day: null }])
    expect(await phoneB.sync.focusDays.listFocusDays(week)).toMatchObject([{ id: kept.id }])
    await syncOk(phoneA)
    expect(await phoneA.sync.focusDays.listFocusDays(week)).toMatchObject([{ id: kept.id }])
  })

  // The server ignores B's mark on the tombstone (delete wins), so B puts it on a new row.
  it('RF-236: a weight gone from A\'s health app, then deleted on B before B heard of it: the mark ends on one live row everywhere', () =>
    withAccount('weight-gone', async (address, accountId) => {
      const [day, today] = ['2026-12-11', '2026-12-12'] as const
      const phoneA = await openPhone('A', address)
      const phoneB = await openPhone('B', address)
      const writeOptions = ({ sync }: Phone) => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: sync.deviceId })
      const readOnA = (weights: { day: string; kg: number }[]) =>
        phoneA.sync.healthWeights.settleReading({ weights, fromDay: '2026-12-01', toDay: today, isAllowed: true }, { ...writeOptions(phoneA), today, arePastDaysSaved: true })
      const weightRows = async (deleted: boolean) => {
        const { data, error } = await step('read the server weights', admin().from('health_daily').select('day, weight_kg, weight_deleted').eq('user_id', accountId).eq('deleted', deleted))
        if (error) throw new Error('Could not read the server weights')
        return data
      }
      await readOnA([{ day, kg: 71.4 }])
      await syncOk(phoneA)
      await syncUntil(phoneB, async () => (await phoneB.sync.healthWeights.load()).weights[0]?.day === day)

      expect(await phoneB.sync.healthWeights.deleteWeight(day, writeOptions(phoneB))).toBe(true)
      expect(await readOnA([])).toEqual({ isChanged: true, goneDays: [day] })
      await syncOk(phoneA)
      expect(await weightRows(false)).toEqual([])

      // The first pass learns of the tombstone, the next one sends the new row.
      await syncOk(phoneB)
      await syncUntil(phoneB, async () => (await phoneB.sync.outbox.size()) === 0)
      const marked = { weights: [], replacedDays: [], deletedDays: [day] }
      await syncUntil(phoneA, async () => (await phoneA.sync.healthWeights.load()).deletedDays.includes(day))
      await waitForSettleWindow()
      for (const phone of [phoneA, phoneB]) {
        await syncOk(phone)
        expect(await phone.sync.healthWeights.load()).toEqual(marked)
        expect(await phone.sync.outbox.size()).toBe(0)
      }
      expect(await weightRows(false)).toEqual([{ day, weight_kg: null, weight_deleted: true }])
      expect(await weightRows(true)).toEqual([{ day, weight_kg: null, weight_deleted: null }])
    }))

  // RF-25 (architecture 5.3.7): readings are stored as entered, in the person's unit; nothing converts them on the way.
  it('health numbers: readings entered on phone A reach phone B with their type and unit intact, then the delete', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const options = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId })

    const pressure = await phoneA.sync.healthNumbers.insertReading(
      { numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn: '2026-12-10', inTargetRange: 'yes', source: 'manual' },
      options(),
    )
    const hba1c = await phoneA.sync.healthNumbers.insertReading(
      { numberType: 'hba1c', value: 48, valueSecondary: null, unit: 'mmol/mol', measuredOn: '2026-12-01', inTargetRange: 'not_sure', source: 'lab_photo' },
      options(),
    )
    const ldl = await phoneA.sync.healthNumbers.insertReading(
      { numberType: 'ldl_cholesterol', value: 3.4, valueSecondary: null, unit: 'mmol/L', measuredOn: '2026-12-01', inTargetRange: 'no', source: 'lab_photo' },
      options(),
    )
    const glucose = await phoneA.sync.healthNumbers.insertReading(
      { numberType: 'fasting_glucose', value: 99, valueSecondary: null, unit: 'mg/dL', measuredOn: '2026-12-02', inTargetRange: 'yes', source: 'manual' },
      options(),
    )
    expect((await syncOk(phoneA)).pushed).toBe(4)

    const { data: onServer, error } = await step(
      'read the server health numbers',
      admin().from('health_numbers').select('id, number_type, value, value_secondary, unit, measured_on, in_target_range, source, deleted').eq('user_id', userId),
    )
    if (error) throw new Error('Could not read the server health numbers')
    expect(onServer).toEqual(
      expect.arrayContaining([
        { id: pressure.id, number_type: 'blood_pressure', value: 128, value_secondary: 82, unit: 'mmHg', measured_on: '2026-12-10', in_target_range: 'yes', source: 'manual', deleted: false },
        { id: hba1c.id, number_type: 'hba1c', value: 48, value_secondary: null, unit: 'mmol/mol', measured_on: '2026-12-01', in_target_range: 'not_sure', source: 'lab_photo', deleted: false },
        { id: ldl.id, number_type: 'ldl_cholesterol', value: 3.4, value_secondary: null, unit: 'mmol/L', measured_on: '2026-12-01', in_target_range: 'no', source: 'lab_photo', deleted: false },
        { id: glucose.id, number_type: 'fasting_glucose', value: 99, value_secondary: null, unit: 'mg/dL', measured_on: '2026-12-02', in_target_range: 'yes', source: 'manual', deleted: false },
      ]),
    )

    const ids = [pressure.id, hba1c.id, ldl.id, glucose.id]
    await syncUntil(phoneB, async () => (await phoneB.sync.healthNumbers.getSyncRecords(ids)).size === 4)
    const pulled = await phoneB.sync.healthNumbers.listReadings()
    // Everything the person entered; the times are compared below.
    const entered = (reading: HealthNumberInput & { id: string }) => ({
      id: reading.id,
      numberType: reading.numberType,
      value: reading.value,
      valueSecondary: reading.valueSecondary,
      unit: reading.unit,
      measuredOn: reading.measuredOn,
      inTargetRange: reading.inTargetRange,
      source: reading.source,
    })
    expect(pulled.filter((reading) => ids.includes(reading.id)).map(entered)).toEqual(
      expect.arrayContaining([pressure, hba1c, ldl, glucose].map(entered)),
    )
    // Same moment of saving on both phones (the server writes "+00:00").
    const bPressure = pulled.find((reading) => reading.id === pressure.id)
    expect(new Date(bPressure?.savedAt ?? '').toISOString()).toBe(new Date(pressure.savedAt ?? '').toISOString())

    await phoneA.sync.healthNumbers.deleteReading(pressure.id, { updatedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
    expect((await syncOk(phoneA)).pushed).toBe(1)
    await syncUntil(phoneB, async () => (await phoneB.sync.healthNumbers.getSyncRecords([pressure.id])).get(pressure.id)?.deleted === true)
    // No natural key, so the date is content too: the tombstone keeps none of it (architecture 5.3.5).
    expect((await phoneB.sync.healthNumbers.getSyncRecords([pressure.id])).get(pressure.id)).toMatchObject({
      deleted: true,
      numberType: null,
      value: null,
      valueSecondary: null,
      unit: null,
      measuredOn: null,
    })
    expect((await phoneB.sync.healthNumbers.listReadings('blood_pressure')).map((reading) => reading.id)).not.toContain(pressure.id)
  })

  // RF-25 (architecture 6.3, "Pull first"): an untouched onboarding copy never overwrites the account's row.
  // Its own account, so "no tobacco row yet" does not depend on the order of the tests.
  it('tobacco: phone A\'s onboarding answer and quit plan reach phone B, whose own onboarding copy gives way', async () => {
    const tobaccoEmail = `two-phones-tobacco-${randomUUID()}@example.test`
    const tobaccoUserId = await createTestUser(tobaccoEmail)
    try {
      const phoneA = await openPhone('A', tobaccoEmail)
      const phoneB = await openPhone('B', tobaccoEmail)
      expect(await serverCount('tobacco', tobaccoUserId)).toBe(0)
      const options = (phone: Phone) => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phone.sync.deviceId })
      const answer = { quitDate: null, smokingAtHome: false, answeredOn: '2026-12-01', stoppedAgo: null } as const

      // A: the copy is held (not queued) until A's first complete pull of `tobacco` finds no server row, then goes up.
      expect(await phoneA.sync.tobacco.saveOnboardingCopy({ ...answer, status: 'current', products: ['cigarettes'] }, options(phoneA))).toBe(true)
      expect(await phoneA.sync.outbox.size()).toBe(0)
      await syncOk(phoneA)
      expect(await phoneA.sync.outbox.size()).toBe(1)
      expect((await syncOk(phoneA)).pushed).toBe(1)

      // A starts a quit plan: a real write, last write wins.
      await phoneA.sync.tobacco.save({ ...answer, status: 'quitting', quitDate: '2026-12-20', products: ['cigarettes'] }, options(phoneA))
      expect((await syncOk(phoneA)).pushed).toBe(1)
      const rowId = (await phoneA.sync.tobacco.load())?.id
      const serverTobacco = async () => {
        const { data, error } = await step('read the server tobacco', admin().from('tobacco').select('id, status, quit_date, products, deleted').eq('user_id', tobaccoUserId).eq('deleted', false))
        if (error) throw new Error('Could not read the server tobacco row')
        return data
      }
      const plan = { id: rowId, status: 'quitting', quit_date: '2026-12-20', products: ['cigarettes'], deleted: false }
      expect(await serverTobacco()).toEqual([plan])

      // B has its own, different onboarding answer. Its first pull after the copy must find A's row, so B waits until the
      // row is past the settle window (sync_pull holds back younger rows).
      expect(await phoneB.sync.tobacco.saveOnboardingCopy({ ...answer, status: 'current', products: ['vape'] }, options(phoneB))).toBe(true)
      await waitForSettleWindow()
      await syncUntil(phoneB, async () => (await phoneB.sync.tobacco.load())?.status === 'quitting')
      expect(await phoneB.sync.tobacco.load()).toMatchObject({ id: rowId, status: 'quitting', quitDate: '2026-12-20', products: ['cigarettes'], smokingAtHome: false })
      // The copy and its mark are gone, nothing of it is queued, and the next pass leaves the plan as it is.
      expect(await localCount(phoneB, 'tobacco')).toBe(1)
      expect(await phoneB.sync.outbox.size()).toBe(0)
      await syncOk(phoneB)
      expect(await serverTobacco()).toEqual([plan])

      // A finishes the plan ("Yes"): B follows.
      await phoneA.sync.tobacco.save({ ...answer, status: 'former', quitDate: '2026-12-20', products: ['cigarettes'], answeredOn: '2026-12-21' }, options(phoneA))
      expect((await syncOk(phoneA)).pushed).toBe(1)
      await syncUntil(phoneB, async () => (await phoneB.sync.tobacco.load())?.status === 'former')
      expect(await phoneB.sync.tobacco.load()).toMatchObject({ id: rowId, status: 'former', quitDate: '2026-12-20', answeredOn: '2026-12-21' })
    } finally {
      await step('delete the tobacco test user', admin().auth.admin.deleteUser(tobaccoUserId))
    }
  })

  // RF-111 (Hirao's #397 review): B's first pass runs inside the settle window of A's quit plan. sync_pull leaves the
  // plan out but says held_back, so B keeps its own onboarding copy held instead of sending it over A's plan. Its own
  // account, so "no tobacco row yet" does not depend on the order of the tests.
  it('tobacco: phone B\'s first pass inside the settle window keeps its copy held; A\'s plan survives and reaches B', async () => {
    const heldEmail = `two-phones-held-${randomUUID()}@example.test`
    const heldUserId = await createTestUser(heldEmail)
    try {
      const phoneA = await openPhone('A', heldEmail)
      const answer = { quitDate: null, smokingAtHome: false, answeredOn: '2026-12-01', stoppedAgo: null } as const
      const options = (sync: AppSync) => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: sync.deviceId })
      const serverTobacco = async () => {
        const { data, error } = await step('read the server tobacco', admin().from('tobacco').select('id, status, quit_date, products, deleted').eq('user_id', heldUserId).eq('deleted', false))
        if (error) throw new Error('Could not read the server tobacco row')
        return data
      }

      // A writes a quit plan. The server stamps it no earlier than this clock reading.
      await phoneA.sync.tobacco.save({ ...answer, status: 'quitting', quitDate: '2026-12-20', products: ['cigarettes'] }, options(phoneA.sync))
      const beforePlanPush = Date.now()
      expect((await syncOk(phoneA)).pushed).toBe(1)
      const rowId = (await phoneA.sync.tobacco.load())?.id
      const plan = { id: rowId, status: 'quitting', quit_date: '2026-12-20', products: ['cigarettes'], deleted: false }
      expect(await serverTobacco()).toEqual([plan])

      // B is a fresh phone with its own, different onboarding answer, held before its first pass. No wait.
      const phoneB = await openPhone('B', heldEmail, {
        beforeFirstSync: async (sync) => expect(await sync.tobacco.saveOnboardingCopy({ ...answer, status: 'current', products: ['vape'] }, options(sync))).toBe(true),
      })
      const firstPassEndedAfterMs = Date.now() - beforePlanPush
      // Without this the case proves nothing: the plan would already be past the window on B's first pull.
      if (firstPassEndedAfterMs >= settleWindowMs) {
        throw new Error(`B's first pass ended ${firstPassEndedAfterMs} ms after A's push; it must end inside the ${settleWindowMs} ms window`)
      }

      // B's pull was held back: the copy is still held, nothing is queued, and a second pass sends nothing over the plan.
      expect(await phoneB.sync.tobacco.load()).toMatchObject({ status: 'current', products: ['vape'] })
      expect(await phoneB.sync.outbox.size()).toBe(0)
      await syncOk(phoneB)
      expect(await phoneB.sync.outbox.size()).toBe(0)
      expect(await serverTobacco()).toEqual([plan])

      // Past the window B gets A's plan, the copy gives way, and the plan on the server is unchanged.
      await syncUntil(phoneB, async () => (await phoneB.sync.tobacco.load())?.status === 'quitting')
      expect(await phoneB.sync.tobacco.load()).toMatchObject({ id: rowId, status: 'quitting', quitDate: '2026-12-20', products: ['cigarettes'] })
      expect(await localCount(phoneB, 'tobacco')).toBe(1)
      expect(await phoneB.sync.outbox.size()).toBe(0)
      await syncOk(phoneB)
      expect(await serverTobacco()).toEqual([plan])
    } finally {
      await step('delete the held-back test user', admin().auth.admin.deleteUser(heldUserId))
    }
  })

  // RF-25, F14 (F15 test plan DH8; architecture F15 5.3, E4): "Delete my health information" on phone A. Its own account,
  // so the erase (and the epoch it raises) does not reach the other tests' data.
  it('F14 erase on phone A: phone B\'s health data and tombstones are gone after its pull, and its queued edit never arrives', async () => {
    const eraseEmail = `two-phones-erase-${randomUUID()}@example.test`
    const eraseUserId = await createTestUser(eraseEmail)
    try {
      const phoneA = await openPhone('A', eraseEmail)
      const phoneB = await openPhone('B', eraseEmail)
      const options = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId })

      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3, drinks: 1 })
      await phoneA.checkIns.saveAnswers('2026-12-03', { mood: 2 })
      const reading = await phoneA.sync.healthNumbers.insertReading(
        { numberType: 'hba1c', value: 5.9, valueSecondary: null, unit: 'percent', measuredOn: '2026-12-01', inTargetRange: 'yes', source: 'manual' },
        options(),
      )
      await phoneA.sync.tobacco.save({ status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: null, answeredOn: '2026-12-01', stoppedAgo: null }, options())
      await phoneA.sync.focus.saveFocus({ weekStart: '2026-11-30', pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: [] }, options())
      await phoneA.sync.focusDays.insertFocusDays([{ weekStart: '2026-11-30', day: '2026-12-01', action: 'sleep.sameBedtime', source: 'tap', markedOn: '2026-12-01' }], options())
      expect((await syncOk(phoneA)).pushed).toBe(6)
      // A tombstone before the erase: the check-in of 3 Dec, deleted on A.
      const deletedId = (await phoneA.sync.checkIns.loadDay('2026-12-03'))?.id ?? ''
      await phoneA.sync.checkIns.deleteDay('2026-12-03', { updatedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
      expect((await syncOk(phoneA)).pushed).toBe(1)

      await syncUntil(
        phoneB,
        async () =>
          (await phoneB.sync.checkIns.loadDay('2026-12-02')) !== null &&
          (await phoneB.sync.checkIns.getSyncRecords([deletedId])).get(deletedId)?.deleted === true &&
          (await phoneB.sync.healthNumbers.getSyncRecords([reading.id])).size === 1 &&
          (await phoneB.sync.tobacco.load()) !== null &&
          (await phoneB.sync.focusDays.listFocusDays('2026-11-30')).length === 1,
      )
      // B, not synced yet: a change made before it hears of the erase.
      await phoneB.checkIns.saveAnswers('2026-12-04', { mood: 5 })
      expect(await phoneB.sync.outbox.size()).toBe(1)
      const consentsBefore = await serverCount('consents', eraseUserId)

      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ status: 'erased', server: 'erased' })
      // The server keeps no row of the health tables, tombstones included; the consent history stays.
      for (const table of ['checkins', 'health_numbers', 'tobacco', 'focus', 'focus_days']) {
        expect({ table, rows: await serverCount(table, eraseUserId) }).toEqual({ table, rows: 0 })
      }
      expect(await serverCount('consents', eraseUserId)).toBe(consentsBefore)
      const { healthEpoch } = await (await phoneA.sync.healthEraseDeps()).local.getState()
      expect(healthEpoch).toBeGreaterThan(0)

      // B's next pass is refused with health_erased; B erases its own copy, takes the epoch and syncs again.
      await syncOk(phoneB)
      for (const table of ['checkins', 'health_numbers', 'tobacco', 'focus', 'focus_days']) {
        expect({ table, rows: await localCount(phoneB, table) }).toEqual({ table, rows: 0 })
      }
      expect(await phoneB.sync.outbox.size()).toBe(0)
      expect(await (await phoneB.sync.healthEraseDeps()).local.getState()).toMatchObject({ healthEpoch, serverErasePending: false })
      expect(await serverCount('checkins', eraseUserId)).toBe(0)

      // After the settle window nothing comes back down to either phone.
      await waitForSettleWindow()
      await syncOk(phoneB)
      await syncOk(phoneA)
      for (const phone of [phoneA, phoneB]) {
        expect({ phone: phone.name, checkins: await localCount(phone, 'checkins'), readings: await localCount(phone, 'health_numbers') }).toEqual({
          phone: phone.name,
          checkins: 0,
          readings: 0,
        })
      }
    } finally {
      await step('delete the erase test user', admin().auth.admin.deleteUser(eraseUserId))
    }
  })

  // RF-210 part A (docs/architecture/rf210-answers-sync.md section 3): the setup answers and the weekly review day.
  it('RF-210: setup answers from phone A reach phone B; each phone then changes another question, and both changes stay', () =>
    withAccount('setup', async (address, accountId) => {
      const phoneA = await openPhone('A', address, {
        beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'yes', mainFocus: 'sleep', weightKg: 70, closePeople: '3-5' }),
      })
      // Two setup answers, the weight, close people and the review day, copied after A's first complete pull.
      expect(await syncOk(phoneA)).toMatchObject({ pushed: 5, parked: [] })
      const [alcohol, mainFocus] = await serverSetupAnswers(accountId)
      expect([alcohol, mainFocus]).toMatchObject([
        { question: 'alcohol', answer: 'yes', deleted: false },
        { question: 'main_focus', answer: 'sleep', deleted: false },
      ])

      const phoneB = await openPhone('B', address)
      // Two tables: a pull can bring one and leave the other for the next (rows just written are held back).
      await syncUntil(phoneB, async () => {
        const choices = await phoneB.sync.setupAnswers.load()
        const periodicAnswers = await phoneB.sync.periodicAnswers.listAnswers('2026-11-01')
        return Object.keys(choices).length === 2 && periodicAnswers.length === 2
      })
      expect(await phoneB.sync.setupAnswers.load()).toEqual({ alcohol: 'yes', main_focus: 'sleep' })
      expect((await setupStoreOn(phoneB).load()).answers).toMatchObject({ alcohol: 'yes', mainFocus: 'sleep' })
      const periodic = await phoneB.sync.periodicAnswers.listAnswers('2026-11-01')
      expect(periodic).toHaveLength(2)
      expect(periodic).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ answerType: 'weight', answeredOn: setupDay, value: 70 }),
          expect.objectContaining({ answerType: 'close_people', answeredOn: setupDay, value: 3 }),
        ]),
      )

      // Neither phone knows of the other's change when it saves its own.
      await chooseAnswer(phoneA, { main_focus: 'stress' }, { mainFocus: 'stress' })
      await chooseAnswer(phoneB, { alcohol: 'noOrRarely' }, { alcohol: 'noOrRarely' })
      expect((await syncOk(phoneA)).pushed).toBe(1)
      expect((await syncOk(phoneB)).pushed).toBe(1)
      const changed = { alcohol: 'noOrRarely', main_focus: 'stress' }
      for (const phone of [phoneA, phoneB]) {
        await syncUntil(phone, async () => {
          const choices = await phone.sync.setupAnswers.load()
          return choices.alcohol === changed.alcohol && choices.main_focus === changed.main_focus
        })
      }
      expect(await serverSetupAnswers(accountId)).toEqual([
        { ...alcohol, answer: 'noOrRarely' },
        { ...mainFocus, answer: 'stress' },
      ])
    }))

  // docs/design/alcohol-questions.md 8, test 7.
  it('2f: phone A says "No or rarely" while B is offline with three alcohol answers: gone from both phones and the account', () =>
    withAccount('alcohol-questions', async (address, accountId) => {
      const phoneA = await openPhone('A', address, { beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'yes' }) })
      expect((await syncOk(phoneA)).parked).toEqual([])
      // B finished setup too, so its answers become rows at once.
      const phoneB = await openPhone('B', address, { beforeFirstSync: (_, db) => finishSetup(db, {}) })
      await syncUntil(phoneB, async () => (await phoneB.sync.setupAnswers.load()).alcohol === 'yes' && (await phoneB.sync.setupAnswers.isCopied()))
      await syncUntil(phoneB, async () => (await phoneB.sync.outbox.size()) === 0)

      // B is offline: its answers wait.
      await chooseAnswer(phoneB, { alcohol_days: '6', alcohol_usual: '2', alcohol_most: '4to5' }, { drinking: { days: '6', usual: '2', most: '4to5' } })
      expect(await phoneB.sync.setupAnswers.load()).toEqual({ alcohol: 'yes', alcohol_days: '6', alcohol_usual: '2', alcohol_most: '4to5' })
      expect(
        await phoneB.db.getAll("SELECT json_extract(record, '$.question') AS question FROM sync_outbox WHERE table_name = 'setup_answers' ORDER BY sequence"),
      ).toEqual([{ question: 'alcohol_days' }, { question: 'alcohol_usual' }, { question: 'alcohol_most' }])
      await chooseAnswer(phoneA, { alcohol: 'noOrRarely' }, { alcohol: 'noOrRarely', drinking: emptyDrinking })
      await syncOk(phoneA)
      const first = await syncOk(phoneB)
      expect(first.parked).toEqual([])

      const isClean = async (phone: Phone) => {
        const choices = await phone.sync.setupAnswers.load()
        return choices.alcohol === 'noOrRarely' && Object.keys(choices).length === 1 && (await phone.sync.outbox.size()) === 0
      }
      await syncUntil(phoneB, () => isClean(phoneB))
      await waitForSettleWindow()
      await syncUntil(phoneA, () => isClean(phoneA))
      await syncUntil(phoneB, () => isClean(phoneB))
      // B's three reached the account, and the clean-up deleted them there.
      expect(await serverSetupAnswers(accountId)).toMatchObject([
        { question: 'alcohol', answer: 'noOrRarely', deleted: false },
        { question: 'alcohol_days', answer: null, deleted: true },
        { question: 'alcohol_most', answer: null, deleted: true },
        { question: 'alcohol_usual', answer: null, deleted: true },
      ])
      for (const phone of [phoneA, phoneB]) expect((await setupStoreOn(phone).load()).answers).toMatchObject({ alcohol: 'noOrRarely', drinking: emptyDrinking })
    }))

  it('2f: phone A clears an answer that phone B, still in setup, had taken over: it stays gone when B finishes setup', () =>
    withAccount('alcohol-clear', async (address, accountId) => {
      const three: OnboardingAnswers['drinking'] = { days: '6', usual: '2', most: '4to5' }
      const cleared = { ...three, days: null }
      const phoneA = await openPhone('A', address, { beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'yes', drinking: three }) })
      expect((await syncOk(phoneA)).parked).toEqual([])
      const phoneB = await openPhone('B', address)
      await syncUntil(phoneB, async () => Object.keys(await phoneB.sync.setupAnswers.load()).length === 4)
      const storeB = setupStoreOn(phoneB)
      const inSetup = (await storeB.load()).answers
      expect(inSetup.drinking).toEqual(three)
      await storeB.save({ answers: inSetup, currentStep: 'alcohol', completed: false })

      await chooseAnswer(phoneA, { alcohol_days: null }, { drinking: cleared })
      expect((await syncOk(phoneA)).pushed).toBe(1)
      await syncUntil(phoneB, async () => (await phoneB.sync.setupAnswers.load()).alcohol_days === undefined)
      const { answers } = await storeB.load()
      expect(answers.drinking).toEqual(cleared)
      await storeB.save({ answers, currentStep: 'save', completed: true })
      await syncUntil(phoneB, async () => (await phoneB.sync.setupAnswers.isCopied()) && (await phoneB.sync.outbox.size()) === 0)

      await waitForSettleWindow()
      for (const phone of [phoneA, phoneB]) {
        await syncOk(phone)
        expect((await setupStoreOn(phone).load()).answers).toMatchObject({ alcohol: 'yes', drinking: cleared })
      }
      expect(await serverSetupAnswers(accountId)).toMatchObject([
        { question: 'alcohol', answer: 'yes', deleted: false },
        { question: 'alcohol_days', answer: null, deleted: true },
        { question: 'alcohol_most', answer: '4to5', deleted: false },
        { question: 'alcohol_usual', answer: '2', deleted: false },
      ])
    }))

  it('RF-210: a changed review day reaches phone B with the same history; the same day changed on both phones stays one row', () =>
    withAccount('review-day', async (address, accountId) => {
      const today = checkInDayFor(new Date())
      const phoneA = await openPhone('A', address, { beforeFirstSync: (_, db) => finishSetup(db, { reviewDay: 'sat' }) })
      expect((await syncOk(phoneA)).pushed).toBe(1)
      const phoneB = await openPhone('B', address)
      await syncReviewDays(phoneB, accountId)
      expect(await reviewDaysOn(phoneB).load()).toEqual([{ fromDay: setupDay, day: 'sat' }])

      await reviewDaysOn(phoneA).change({ fromDay: today, day: 'mon' })
      expect((await syncOk(phoneA)).pushed).toBe(1)
      await syncReviewDays(phoneB, accountId)
      const history = await reviewDaysOn(phoneB).load()
      expect(history).toEqual([
        { fromDay: setupDay, day: 'sat' },
        { fromDay: today, day: 'mon' },
      ])
      expect(history).toEqual(await reviewDaysOn(phoneA).load())
      // The weeks before the change keep their day on B too.
      expect(reviewDayOn(history, addDays(today, -1))).toBe('sat')

      // Both phones, offline, from the same day on: the later one to sync wins.
      const nextStart = addDays(today, 5)
      await reviewDaysOn(phoneA).change({ fromDay: nextStart, day: 'sun' })
      await reviewDaysOn(phoneB).change({ fromDay: nextStart, day: 'sat' })
      await syncOk(phoneA)
      expect((await syncOk(phoneB)).rekeyed).toHaveLength(1)
      const both = [...history, { fromDay: nextStart, day: 'sat' }]
      expect((await serverReviewDays(accountId)).live).toEqual(both)
      for (const phone of [phoneA, phoneB]) {
        await syncReviewDays(phone, accountId)
        expect(await reviewDaysOn(phone).load()).toEqual(both)
      }
    }))

  // Only the review day has deleted rows on the server (a change deletes the ones that start later). A setup answer is
  // only deleted by "Delete my health information": the case after this one answers again after that.
  it('RF-210: a review day set again after it was deleted is live on both phones, next to its deleted row', () =>
    withAccount('review-day-again', async (address, accountId) => {
      const today = checkInDayFor(new Date())
      const later = addDays(today, 5)
      const phoneA = await openPhone('A', address, { beforeFirstSync: (_, db) => finishSetup(db, { reviewDay: 'sun' }) })
      await reviewDaysOn(phoneA).change({ fromDay: later, day: 'mon' })
      await syncOk(phoneA)
      const phoneB = await openPhone('B', address)
      await syncReviewDays(phoneB, accountId)
      expect(await reviewDaysOn(phoneB).load()).toHaveLength(2)

      // An earlier start deletes the later one, on B too.
      await reviewDaysOn(phoneA).change({ fromDay: today, day: 'sat' })
      expect((await syncOk(phoneA)).pushed).toBe(2)
      expect((await serverReviewDays(accountId)).tombstones).toEqual([{ fromDay: later, day: null }])
      await syncReviewDays(phoneB, accountId)
      const earlier = [
        { fromDay: setupDay, day: 'sun' },
        { fromDay: today, day: 'sat' },
      ]
      expect(await reviewDaysOn(phoneB).load()).toEqual(earlier)

      // The same start again, on the phone that only heard of the delete.
      await reviewDaysOn(phoneB).change({ fromDay: later, day: 'mon' })
      expect(await syncOk(phoneB)).toMatchObject({ pushed: 1, parked: [] })
      const again = [...earlier, { fromDay: later, day: 'mon' }]
      expect(await serverReviewDays(accountId)).toEqual({ live: again, tombstones: [{ fromDay: later, day: null }] })
      for (const phone of [phoneA, phoneB]) {
        await syncReviewDays(phone, accountId)
        expect(await reviewDaysOn(phone).load()).toEqual(again)
      }
    }))

  it('RF-210: "Delete my health information" on phone A removes the setup answers from B, B\'s queued ones never arrive, and the review day stays', () =>
    withAccount('setup-erase', async (address, accountId) => {
      const today = checkInDayFor(new Date())
      const phoneA = await openPhone('A', address, {
        beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'yes', weightKg: 70, reviewDay: 'sat' }),
      })
      expect((await syncOk(phoneA)).pushed).toBe(3)
      const phoneB = await openPhone('B', address, { beforeFirstSync: (_, db) => finishSetup(db, {}) })
      await syncUntil(phoneB, async () => (await phoneB.sync.setupAnswers.load()).alcohol === 'yes')
      await syncReviewDays(phoneB, accountId)

      // B, before it hears of the delete: a changed answer, a new one (both health information) and another review day (a
      // setting). The new answer is the hard case: it is sent as an insert, which the server takes once B has the new epoch.
      await chooseAnswer(phoneB, { alcohol: 'noOrRarely' }, { alcohol: 'noOrRarely' })
      await chooseAnswer(phoneB, { main_focus: 'stress' }, { mainFocus: 'stress' })
      await reviewDaysOn(phoneB).change({ fromDay: today, day: 'mon' })
      expect(await phoneB.sync.outbox.pendingIds('setup_answers')).toHaveProperty('size', 2)
      expect(await phoneB.sync.outbox.pendingIds('setup_answers', 'insert')).toHaveProperty('size', 1)
      expect(await phoneB.sync.outbox.size()).toBe(3)

      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ status: 'erased', server: 'erased' })
      expect(await serverCount('setup_answers', accountId)).toBe(0)
      expect(await serverCount('periodic_answers', accountId)).toBe(0)
      expect((await serverReviewDays(accountId)).live).toEqual([{ fromDay: setupDay, day: 'sat' }])

      await syncOk(phoneB)
      expect(await phoneB.sync.outbox.size()).toBe(0)
      // Past the settle window: nothing of it comes back, on the server or to either phone.
      await waitForSettleWindow()
      const reviewDays = [
        { fromDay: setupDay, day: 'sat' },
        { fromDay: today, day: 'mon' },
      ]
      for (const phone of [phoneB, phoneA]) {
        await syncOk(phone)
        expect({ phone: phone.name, setup: await localCount(phone, 'setup_answers'), periodic: await localCount(phone, 'periodic_answers') }).toEqual({ phone: phone.name, setup: 0, periodic: 0 })
        const { answers } = await setupStoreOn(phone).load()
        expect({ alcohol: answers.alcohol, mainFocus: answers.mainFocus, weightKg: answers.profile.weightKg }).toEqual({ alcohol: null, mainFocus: null, weightKg: null })
        // The setting stays, and B's change of it arrives.
        expect(await reviewDaysOn(phone).load()).toEqual(reviewDays)
      }
      expect(await serverCount('setup_answers', accountId)).toBe(0)
      expect((await serverReviewDays(accountId)).live).toEqual(reviewDays)

      // A new answer after the delete goes to the account and to B.
      await chooseAnswer(phoneA, { main_focus: 'eating' }, { mainFocus: 'eating' })
      expect((await syncOk(phoneA)).pushed).toBe(1)
      await syncUntil(phoneB, async () => (await phoneB.sync.setupAnswers.load()).main_focus === 'eating')
      expect(await phoneB.sync.setupAnswers.load()).toEqual({ main_focus: 'eating' })
    }))

  it('RF-210: setup repeated on phone B, first pass inside the settle window: A\'s answers and review day win, B adds only what was missing', () =>
    withAccount('setup-copy', async (address, accountId) => {
      const phoneA = await openPhone('A', address, { beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'noOrRarely', weightKg: 70, reviewDay: 'sat' }) })
      const beforePush = Date.now()
      expect((await syncOk(phoneA)).pushed).toBe(3)
      const [alcohol] = await serverSetupAnswers(accountId)
      const reviewDays = [{ fromDay: setupDay, day: 'sat' }]

      const phoneB = await openPhone('B', address, {
        beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'yes', mainFocus: 'stress', weightKg: 81, closePeople: '1-2', reviewDay: 'mon' }),
      })
      await syncOk(phoneB)
      const secondPassEndedAfterMs = Date.now() - beforePush
      // Without this the case proves nothing: A's rows would already be past the window on B's first pull.
      if (secondPassEndedAfterMs >= settleWindowMs) {
        throw new Error(`B's second pass ended ${secondPassEndedAfterMs} ms after A's push; it must end inside the ${settleWindowMs} ms window`)
      }
      // The server held A's rows back, so B sent nothing and still has its own answers.
      expect(await phoneB.sync.outbox.size()).toBe(0)
      expect(await serverSetupAnswers(accountId)).toEqual([alcohol])
      expect((await setupStoreOn(phoneB).load()).answers).toMatchObject({ alcohol: 'yes', mainFocus: 'stress' })

      await syncUntil(phoneB, async () => (await phoneB.sync.setupAnswers.load()).main_focus === 'stress')
      await syncOk(phoneB)
      expect(await phoneB.sync.outbox.size()).toBe(0)
      expect(await phoneB.sync.setupAnswers.load()).toEqual({ alcohol: 'noOrRarely', main_focus: 'stress' })
      expect(await reviewDaysOn(phoneB).load()).toEqual(reviewDays)
      expect(await serverSetupAnswers(accountId)).toMatchObject([alcohol, { question: 'main_focus', answer: 'stress', deleted: false }])
      expect(await serverPeriodicAnswers(accountId)).toEqual([
        { answer_type: 'close_people', answered_on: setupDay, value: 1 },
        { answer_type: 'weight', answered_on: setupDay, value: 70 },
      ])
      expect(await serverReviewDays(accountId)).toEqual({ live: reviewDays, tombstones: [] })

      await syncUntil(phoneA, async () => (await phoneA.sync.setupAnswers.load()).main_focus === 'stress')
      expect(await phoneA.sync.setupAnswers.load()).toEqual({ alcohol: 'noOrRarely', main_focus: 'stress' })
    }))

  it('RF-210: a review day the server refuses (a wrong clock) leaves phone A again and never reaches B', () =>
    withAccount('review-day-refused', async (address, accountId) => {
      const today = checkInDayFor(new Date())
      const phoneA = await openPhone('A', address, { beforeFirstSync: (_, db) => finishSetup(db, { reviewDay: 'sat' }) })
      await syncOk(phoneA)
      const reviewDays = [{ fromDay: setupDay, day: 'sat' }]

      await reviewDaysOn(phoneA).change({ fromDay: addDays(today, 30), day: 'mon' })
      expect(await reviewDaysOn(phoneA).load()).toHaveLength(2)
      for (let pass = 0; pass < maxRejections; pass += 1) await syncOk(phoneA)
      expect(await serverReviewDays(accountId)).toEqual({ live: reviewDays, tombstones: [] })
      expect(await reviewDaysOn(phoneA).load()).toEqual(reviewDays)
      expect(await phoneA.sync.outbox.size()).toBe(0)

      const phoneB = await openPhone('B', address)
      await syncReviewDays(phoneB, accountId)
      expect(await reviewDaysOn(phoneB).load()).toEqual(reviewDays)
    }))

  // RF-134, on the real `health_erase_status`: the entries from before the sign-in stay, and only a later erase removes them.
  it('a new phone after an earlier erase keeps and sends its entries, and follows the next erase', async () => {
    const newPhoneEmail = `two-phones-new-${randomUUID()}@example.test`
    const newPhoneUserId = await createTestUser(newPhoneEmail)
    try {
      const phoneA = await openPhone('A', newPhoneEmail)
      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3 })
      await syncOk(phoneA)
      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      const erasedOn = await phoneA.sync.healthImportFloor()

      const options = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID })
      const phoneB = await openPhone('B', newPhoneEmail, {
        beforeFirstSync: async (sync) => {
          await sync.checkIns.saveAnswers('2026-12-05', { mood: 5 }, options())
          await sync.scoreSnapshots.saveScoreSnapshot('2026-12-05', { score: 61, measuredCount: 7, configVersion: '1', pillarFractions: { activity: 0.5 } }, options())
        },
      })
      expect(await serverRows(newPhoneUserId)).toMatchObject([{ day: '2026-12-05', mood: 5, deleted: false }])
      expect(await serverCount('score_snapshots', newPhoneUserId)).toBe(0)
      expect(await phoneB.sync.checkIns.loadDay('2026-12-05')).toMatchObject({ mood: 5 })
      expect(await localCount(phoneB, 'score_snapshots')).toBe(0)
      expect(await phoneB.sync.healthImportFloor()).toEqual(erasedOn)

      expect(await step('A: delete again', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      await syncOk(phoneB)
      expect(await localCount(phoneB, 'checkins')).toBe(0)
      expect(await serverCount('checkins', newPhoneUserId)).toBe(0)
    } finally {
      await step('delete the new-phone test user', admin().auth.admin.deleteUser(newPhoneUserId))
    }
  })

  // RF-134 with RF-127's rule: a "no" on another phone counts here too, and the entries are neither sent nor deleted.
  it('a new phone after an erase and a later "no": sends nothing and keeps its entries, unused', async () => {
    const address = `two-phones-no-${randomUUID()}@example.test`
    const accountId = await createTestUser(address)
    try {
      const saidYesAt = new Date().toISOString()
      const phoneA = await openPhone('A', address)
      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3 })
      await syncOk(phoneA)
      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      await openOnboardingRepository(phoneA.db).withdrawHealthConsent({ version: healthVersion, recordedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId, newId: randomUUID })
      await syncOk(phoneA)
      await waitForSettleWindow()

      // On B the person agreed and answered before the sign-in, and before the "no" on A.
      const phoneB = await openPhone('B', address, {
        consent: false,
        beforeFirstSync: (sync) => sync.checkIns.saveAnswers('2026-12-05', { mood: 5 }, { updatedAt: saidYesAt, newId: randomUUID }),
      })
      const healthB = openOnboardingRepository(phoneB.db)
      await healthB.recordConsent({ id: randomUUID(), purpose: healthConsentPurpose, version: healthVersion, granted: true, recordedAt: saidYesAt })
      const agrees = async () => (await healthB.latestConsent(healthConsentPurpose))?.granted
      expect(await agrees()).toBe(true)

      expect(isConsentRequired(await syncNow(phoneB))).toBe(true)
      expect(await agrees()).toBe(false)
      // From here on only the country and the answers sync (RF-152).
      expect((await syncOk(phoneB)).pushed).toBe(0)
      expect(await serverRows(accountId)).toEqual([])
      expect(await phoneB.sync.checkIns.loadDay('2026-12-05')).toMatchObject({ mood: 5 })
      expect(await phoneB.sync.outbox.size()).toBe(1)
    } finally {
      await step('delete the test user', admin().auth.admin.deleteUser(accountId))
    }
  })

  it('a new phone after an erase, then a delete on that phone: its entries are gone from both phones and the server', async () => {
    const address = `two-phones-deletes-${randomUUID()}@example.test`
    const accountId = await createTestUser(address)
    try {
      const phoneA = await openPhone('A', address)
      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3 })
      await syncOk(phoneA)
      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })

      const phoneB = await openPhone('B', address, {
        beforeFirstSync: (sync) => sync.checkIns.saveAnswers('2026-12-05', { mood: 5 }, { updatedAt: new Date().toISOString(), newId: randomUUID }),
      })
      await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay('2026-12-05'))?.mood === 5)

      expect(await step('B: delete my health information', phoneB.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      expect(await serverCount('checkins', accountId)).toBe(0)
      await waitForSettleWindow()
      for (const phone of [phoneA, phoneB]) {
        await syncOk(phone)
        expect({ phone: phone.name, checkins: await localCount(phone, 'checkins') }).toEqual({ phone: phone.name, checkins: 0 })
      }
      expect(await serverCount('checkins', accountId)).toBe(0)
    } finally {
      await step('delete the test user', admin().auth.admin.deleteUser(accountId))
    }
  })

  // RF-161: the server tells of an erase only on the health tables, which a phone with health off never asks for.
  it.each([
    ['is on, with nothing waiting', false],
    ['is off already, with nothing waiting', true],
  ])('health is turned off on phone A, then deleted there; phone B %s: its copy goes at its next syncs', async (_name, isOffFirst) => {
    const address = `two-phones-off-${randomUUID()}@example.test`
    const accountId = await createTestUser(address)
    try {
      const phoneA = await openPhone('A', address)
      const phoneB = await openPhone('B', address)
      const latestOnB = async () => (await openOnboardingRepository(phoneB.db).latestConsent(healthConsentPurpose))?.granted
      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3 })
      await syncOk(phoneA)
      await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay('2026-12-02'))?.mood === 3)
      expect(await phoneB.sync.outbox.size()).toBe(0)

      await openOnboardingRepository(phoneA.db).withdrawHealthConsent({ version: healthVersion, recordedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId, newId: randomUUID })
      await syncOk(phoneA)
      if (isOffFirst) {
        await waitForSettleWindow()
        expect(isConsentRequired(await syncNow(phoneB))).toBe(true)
        await syncOk(phoneB)
        expect(await latestOnB()).toBe(false)
        expect(await localCount(phoneB, 'checkins')).toBe(1)
      }
      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      if (!isOffFirst) {
        await waitForSettleWindow()
        expect(isConsentRequired(await syncNow(phoneB))).toBe(true)
      }
      const consentsBefore = await serverCount('consents', accountId)
      expect((await syncOk(phoneB)).pushed).toBe(0)
      expect(await localCount(phoneB, 'checkins')).toBe(0)
      expect(await latestOnB()).toBe(false)
      expect(await serverCount('consents', accountId)).toBe(consentsBefore)
      expect(await (await phoneB.sync.healthEraseDeps()).local.getState()).toMatchObject({ healthEpoch: 1, serverErasePending: false })
    } finally {
      await step('delete the test user', admin().auth.admin.deleteUser(accountId))
    }
  })

  // RF-129, on the real function: one request deletes once, and a late one deletes all health data on the server.
  it('an erase whose answer is lost is not run again: what phone B added since stays on the server and both phones', async () => {
    const lostEmail = `two-phones-lost-${randomUUID()}@example.test`
    const lostUserId = await createTestUser(lostEmail)
    try {
      let losesEraseAnswer = true
      const phoneA = await openPhone('A', lostEmail, {
        throughNetwork: (rpc) => async (fn, args, accessToken) => {
          const answer = await rpc(fn, args, accessToken)
          if (fn === 'erase_my_health_data' && losesEraseAnswer) throw new TypeError('Network request failed')
          return answer
        },
      })
      const phoneB = await openPhone('B', lostEmail)
      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3 })
      await syncOk(phoneA)

      expect(await step('A: delete, answer lost', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'pending' })
      expect(await serverCount('checkins', lostUserId)).toBe(0)
      await phoneB.checkIns.saveAnswers('2026-12-03', { mood: 5 })
      // The first pass meets the erase and drops what B had; B's next entry is newer than the erase.
      await syncOk(phoneB)
      await phoneB.checkIns.saveAnswers('2026-12-04', { mood: 4 })
      expect((await syncOk(phoneB)).pushed).toBe(1)

      losesEraseAnswer = false
      await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay('2026-12-04')) !== null)
      expect(await (await phoneA.sync.healthEraseDeps()).local.getState()).toMatchObject({ healthEpoch: 1, serverErasePending: false })
      expect(await serverRows(lostUserId)).toMatchObject([{ day: '2026-12-04', mood: 4, deleted: false }])
      await syncOk(phoneB)
      expect(await phoneB.sync.checkIns.loadDay('2026-12-04')).toMatchObject({ mood: 4 })
    } finally {
      await step('delete the lost-answer test user', admin().auth.admin.deleteUser(lostUserId))
    }
  })

  it('a late erase deletes what phone B added after the tap; what phone A added stays, and so does a new health "yes"', async () => {
    const lateEmail = `two-phones-late-${randomUUID()}@example.test`
    const lateUserId = await createTestUser(lateEmail)
    try {
      let isOffline = false
      const phoneA = await openPhone('A', lateEmail, {
        throughNetwork: (rpc) => async (fn, args, accessToken) => {
          if (isOffline) throw new TypeError('Network request failed')
          return rpc(fn, args, accessToken)
        },
      })
      const phoneB = await openPhone('B', lateEmail)
      isOffline = true
      expect(await step('A: delete offline', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'pending' })
      await phoneA.checkIns.saveAnswers('2026-12-05', { mood: 2 })

      await phoneB.checkIns.saveAnswers('2026-12-04', { mood: 4 })
      await createOnboardingRepository(phoneB.db).recordConsent({ id: randomUUID(), purpose: healthConsentPurpose, version: healthVersion, granted: true, recordedAt: new Date().toISOString() })
      await syncOk(phoneB)
      expect(await serverCount('checkins', lateUserId)).toBe(1)
      const consentsBefore = await serverCount('consents', lateUserId)

      isOffline = false
      await syncOk(phoneA)
      expect(await serverRows(lateUserId)).toMatchObject([{ day: '2026-12-05', mood: 2, deleted: false }])
      expect(await serverCount('consents', lateUserId)).toBe(consentsBefore)
      await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay('2026-12-05')) !== null)
      expect(await phoneB.sync.checkIns.loadDay('2026-12-04')).toBeNull()
      expect(await phoneA.sync.checkIns.loadDay('2026-12-05')).toMatchObject({ mood: 2 })
    } finally {
      await step('delete the late-erase test user', admin().auth.admin.deleteUser(lateUserId))
    }
  })

  // RF-132, on the real function and with the server's own clock.
  it('a request that waited while phone B erased deletes nothing on the server, and phone A follows B\'s erase', async () => {
    const olderEmail = `two-phones-older-${randomUUID()}@example.test`
    const olderUserId = await createTestUser(olderEmail)
    try {
      let isOffline = false
      const phoneA = await openPhone('A', olderEmail, {
        throughNetwork: (rpc) => async (fn, args, accessToken) => {
          if (isOffline) throw new TypeError('Network request failed')
          return rpc(fn, args, accessToken)
        },
      })
      const phoneB = await openPhone('B', olderEmail)
      isOffline = true
      expect(await step('A: delete offline', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'pending' })
      await phoneA.checkIns.saveAnswers('2026-12-05', { mood: 2 })
      await new Promise((resolve) => setTimeout(resolve, 1500))
      expect(await step('B: delete', phoneB.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      await phoneB.checkIns.saveAnswers('2026-12-06', { mood: 5 })
      await syncOk(phoneB)

      isOffline = false
      await syncOk(phoneA)
      expect(await serverRows(olderUserId)).toMatchObject([{ day: '2026-12-06', mood: 5, deleted: false }])
      expect(await phoneA.sync.checkIns.loadDay('2026-12-05')).toBeNull()
      expect(await (await phoneA.sync.healthEraseDeps()).local.getState()).toMatchObject({ healthEpoch: 1, serverErasePending: false })
      await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay('2026-12-06'))?.mood === 5)
    } finally {
      await step('delete the older-request test user', admin().auth.admin.deleteUser(olderUserId))
    }
  })

  // RF-131, on the real functions: the pass has what was deleted in memory, from a download and for an upload.
  it.each(['sync_pull', 'sync_push'] as const)(
    'an erase while phone A has a %s on its way back: the record is gone on phone A, the server and phone B, and a later entry is not',
    async (heldCall) => {
      const raceEmail = `two-phones-race-${randomUUID()}@example.test`
      const raceUserId = await createTestUser(raceEmail)
      try {
        let isArmed = false
        let markReached: () => void = () => undefined
        let release: () => void = () => undefined
        const reached = new Promise<void>((resolve) => (markReached = resolve))
        const released = new Promise<void>((resolve) => (release = resolve))
        const phoneA = await openPhone('A', raceEmail, {
          throughNetwork: (rpc) => async (fn, args, accessToken) => {
            const answer = await rpc(fn, args, accessToken)
            if (isArmed && fn === heldCall && args.p_table === 'checkins') {
              isArmed = false
              markReached()
              await released
            }
            return answer
          },
        })
        const phoneB = await openPhone('B', raceEmail)
        await phoneB.checkIns.saveAnswers('2026-12-02', { mood: 3 })
        await syncOk(phoneB)
        await waitForSettleWindow()
        // A check-in and a food day: two batches, the second still in memory when the first comes back.
        await phoneA.checkIns.saveAnswers('2026-12-03', { mood: 4 })
        await phoneA.sync.foodDays.addLog(
          '2026-12-03',
          { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 0, source: 'photo' },
          { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId },
        )
        isArmed = true
        const pass = phoneA.sync.syncNow()
        await step('A: the call is on its way back', reached)
        expect(await step('A: delete', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
        await phoneA.checkIns.saveAnswers('2026-12-04', { mood: 5 })
        release()
        expect(await step('A: the running pass', pass, syncDeadlineMs)).toMatchObject({ status: 'complete' })
        await syncOk(phoneA)

        expect(await serverRows(raceUserId)).toMatchObject([{ day: '2026-12-04', mood: 5, deleted: false }])
        expect(await serverCount('food_days', raceUserId)).toBe(0)
        await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay('2026-12-04')) !== null)
        for (const phone of [phoneA, phoneB]) {
          expect(await phone.sync.checkIns.listDays('2026-12-01', '2026-12-31')).toMatchObject([{ day: '2026-12-04', mood: 5 }])
          expect(await localCount(phone, 'checkins')).toBe(1)
          expect(await localCount(phone, 'food_days')).toBe(0)
        }
      } finally {
        await step('delete the race test user', admin().auth.admin.deleteUser(raceUserId))
      }
    },
  )

  it('RF-127: a new install saves its market with the agreement, syncs health data and can turn a sharing item on', async () => {
    const createBareUser = async (name: string) => {
      const address = `${name}-${randomUUID()}@example.test`
      const { data, error } = await step(`create ${name}`, admin().auth.admin.createUser({ email: address, email_confirm: true }))
      if (error || !data.user) throw new Error(`Could not create ${name}`)
      return { id: data.user.id, email: address }
    }
    const owner = await createBareUser('new-install')
    const buddy = await createBareUser('buddy')
    try {
      const phone = await openPhone('new', owner.email, { newInstallRegion: 'GB' })
      const settings = await step('read the market', admin().from('user_settings').select('consent_market').eq('user_id', owner.id))
      expect(settings.data).toEqual([{ consent_market: 'uk' }])
      const agreement = await step('read the agreement', admin().from('consents').select('consent_version, language, granted').eq('user_id', owner.id))
      expect(agreement.data).toEqual([{ consent_version: '0.1-uk', language: 'en', granted: true }])

      const day = new Date().toISOString().slice(0, 10)
      await phone.checkIns.saveAnswers(day, { mood: 4 })
      await phone.sync.scoreSnapshots.saveScoreSnapshot(
        day,
        { score: 72, measuredCount: 8, configVersion: 'v1', pillarFractions: {} },
        { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phone.sync.deviceId },
      )
      await syncOk(phone)
      expect(await serverRows(owner.id)).toMatchObject([{ day, mood: 4 }])
      await waitForSettleWindow()
      await syncOk(phone)

      // The link, as an accepted invite will make it (F10 PR 2a).
      const link = randomUUID()
      const links = await step(
        'link the buddy',
        admin().from('buddies').insert([
          { id: link, user_id: owner.id, buddy_user_id: buddy.id },
          { id: randomUUID(), user_id: buddy.id, buddy_user_id: owner.id },
        ]),
      )
      expect(links.error).toBeNull()
      const buddyPhone = await openPhone('buddy', buddy.email, { consent: false })
      const sharedScore = async () => {
        const { data, error } = await step('what the buddy sees', buddyPhone.client.rpc('buddy_shared_status'))
        expect(error).toBeNull()
        return (data as { score: number | null }[]).map((row) => row.score)
      }
      expect(await sharedScore()).not.toContain(72)
      const yes = await step(
        'agree to share the score',
        phone.client.rpc('sync_push', {
          p_table: 'consents',
          p_records: [
            {
              op: 'insert',
              record: { id: randomUUID(), purpose: 'buddy_sharing', item: 'score', buddy_link_id: link, consent_version: '1.0-en', language: 'en', granted: true, decided_at: new Date().toISOString() },
            },
          ],
        }),
      )
      expect(yes.error).toBeNull()
      expect(yes.data).toMatchObject({ accepted: [{ item: 'score' }] })
      // The switch itself is written by a server function that PR 2a adds; until then as the service role.
      const turnedOn = await step('turn the score on', admin().from('buddies').update({ share_score: true }).eq('id', link))
      expect(turnedOn.error).toBeNull()
      expect(await sharedScore()).toEqual([72])
    } finally {
      await step('delete the owner', admin().auth.admin.deleteUser(owner.id))
      await step('delete the buddy', admin().auth.admin.deleteUser(buddy.id))
    }
  })

  it('RF-127, case A: health turned off on phone A goes off on phone B in the pass that the server refuses', async () => {
    const address = `refused-${randomUUID()}@example.test`
    const { data, error } = await step('create the user', admin().auth.admin.createUser({ email: address, email_confirm: true }))
    if (error || !data.user) throw new Error('Could not create the user')
    const accountId = data.user.id
    try {
      const phoneA = await openPhone('A', address, { newInstallRegion: 'GB' })
      const phoneB = await openPhone('B', address, { newInstallRegion: 'GB' })
      const [healthA, healthB] = [openOnboardingRepository(phoneA.db), openOnboardingRepository(phoneB.db)]
      expect(await healthB.hasHealthConsent()).toBe(true)

      await healthA.withdrawHealthConsent({ version: '0.1-uk', language: 'en', recordedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId, newId: randomUUID })
      await syncOk(phoneA)
      await waitForSettleWindow()
      await phoneB.checkIns.saveAnswers('2026-12-05', { mood: 3 })

      const refused = await syncNow(phoneB)
      expect(isConsentRequired(refused)).toBe(true)
      expect(refused).toMatchObject({ phase: 'push', table: 'checkins' })
      expect(await healthB.hasHealthConsent()).toBe(false)
      expect(await serverRows(accountId)).toEqual([])
      // Kept on the phone, for when health is turned on again.
      expect(await phoneB.sync.outbox.size()).toBe(1)
    } finally {
      await step('delete the user', admin().auth.admin.deleteUser(accountId))
    }
  })

  it('RF-225: a "no" on phone B counts everywhere, though phone A\'s clock was three days ahead at the "yes"', () =>
    withAccount('clock-ahead', async (address, accountId) => {
      const phoneA = await openPhone('A', address, { consent: false })
      const phoneB = await openPhone('B', address, { consent: false })
      const [healthA, healthB] = [openOnboardingRepository(phoneA.db), openOnboardingRepository(phoneB.db)]
      const answer = (granted: boolean, recordedAt: Date) => ({
        id: randomUUID(),
        purpose: healthConsentPurpose,
        version: healthVersion,
        granted,
        recordedAt: recordedAt.toISOString(),
      })
      const isOnFor = async (health: typeof healthA) => (await health.latestConsent(healthConsentPurpose))?.granted

      await healthA.recordConsent(answer(true, new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)))
      await syncOk(phoneA)
      expect(await isOnFor(healthA)).toBe(true)

      // B has not seen the "yes" and its clock is right.
      await healthB.recordConsent(answer(false, new Date()))
      await syncNow(phoneB)

      await phoneA.checkIns.saveAnswers('2026-12-05', { mood: 3 })
      expect(isConsentRequired(await syncNow(phoneA))).toBe(true)
      expect(await serverRows(accountId)).toEqual([])
      await syncUntil(phoneA, async () => (await isOnFor(healthA)) === false, { consentRequiredIsOk: true })
      await syncUntil(phoneB, async () => (await localCount(phoneB, 'consents')) === 2, { consentRequiredIsOk: true })
      expect(await isOnFor(healthB)).toBe(false)
    }))

  // RF-226 (architecture 5.3.13): a "yes" beats another phone's "no" only if its phone had downloaded that "no". The answers go
  // through the app's own gate, each phone on its own clock; the notice is what Home reads.
  const hourMs = 60 * 60 * 1000
  const dayMs = 24 * hourMs
  const farBehind = Date.parse('2000-01-01T00:00:00.000Z') - Date.now()
  const checkInDay = '2026-12-05'
  const laterDay = '2026-12-06'

  const openClockPhone = (name: string, address: string, offsetMs = 0, options: Omit<NonNullable<Parameters<typeof openPhone>[2]>, 'clock' | 'consent'> = {}) =>
    openPhone(name, address, { ...options, consent: false, clock: { offsetMs } })
  const gateOn = ({ db, now, sync }: Pick<Phone, 'db' | 'now'> & Partial<Pick<Phone, 'sync'>>) =>
    createAiConsentGate({ openConsents: async () => openOnboardingRepository(db), openSync: async () => sync ?? null, newId: randomUUID, now })
  const sayHealth = (phone: Parameters<typeof gateOn>[0], granted: boolean) => gateOn(phone).answerHealth({ granted, market: 'ww', language: 'en' })
  const isHealthOn = (phone: Phone) => gateOn(phone).hasHealthConsent()
  const noticesOn = async (phone: Phone) => (await readHealthAnswersDiffer(phone.db)).length

  // One pass. The server refusing the health tables is a normal end while the "no" counts.
  const pass = async (phone: Phone) => {
    const result = await syncNow(phone)
    if (!isConsentRequired(result) && (result === 'notAllowed' || result.status !== 'complete')) throw new Error(`${phone.name}: sync did not complete (${whyFailed(result)})`)
  }

  type Decision = { id: string; purpose: string; item: string | null; granted: boolean; device_id: string | null; made_after: string | null; order_unknown_with: string | null; sharing_stopped: unknown }
  // In the server's order: the last one counts.
  const decisionsOf = async (accountId: string, purpose = 'health_processing'): Promise<Decision[]> => {
    const { data, error } = await step(
      'read the server decisions',
      admin()
        .from('consents')
        .select('id, purpose, item, granted, device_id, made_after, order_unknown_with, sharing_stopped')
        .eq('user_id', accountId)
        .eq('purpose', purpose)
        .order('decided_at')
        .order('updated_at'),
    )
    if (error) throw new Error('Could not read the server decisions')
    return data
  }
  // Who said what, in the server's order, and which one is marked with which.
  const orderOf = async (accountId: string, phones: readonly Phone[], purpose?: string) => {
    const rows = await decisionsOf(accountId, purpose)
    const nameOf = (row: Decision | undefined) => (row ? `${phones.find(({ sync }) => sync.deviceId === row.device_id)?.name ?? '?'} ${row.granted ? 'yes' : 'no'}` : 'nothing')
    return rows.map((row) => (row.order_unknown_with === null ? nameOf(row) : `${nameOf(row)}, order unknown with ${nameOf(rows.find(({ id }) => id === row.order_unknown_with))}`))
  }
  const serverCountsHealth = async (phone: Phone) => {
    const { data, error } = await step('ask the server whether health counts', phone.client.rpc('health_consent_ok'))
    if (error) throw new Error('Could not ask the server')
    return data as boolean
  }

  // Until the phone has every health answer of the account, with the server's marks.
  const downloadAnswers = async (phone: Phone, accountId: string) => {
    const wanted = JSON.stringify((await decisionsOf(accountId)).map(({ id, order_unknown_with }) => [id, order_unknown_with]).sort())
    await syncUntil(
      phone,
      async () => {
        const rows = await phone.db.getAll<{ id: string; mark: string | null }>('SELECT id, order_unknown_with AS mark FROM consents WHERE purpose = ?', [healthConsentPurpose])
        return JSON.stringify(rows.map(({ id, mark }) => [id, mark]).sort()) === wanted
      },
      { consentRequiredIsOk: true },
    )
  }
  const expectHealthEverywhere = async (phones: readonly Phone[], isOn: boolean) => {
    for (const phone of phones) expect([phone.name, await isHealthOn(phone), await serverCountsHealth(phone)]).toEqual([phone.name, isOn, isOn])
  }

  it.each([
    { clock: 'five hours ahead', offsetMs: 5 * hourMs, first: 'no' },
    { clock: 'five hours ahead', offsetMs: 5 * hourMs, first: 'yes' },
    { clock: 'five hours behind', offsetMs: -5 * hourMs, first: 'no' },
    { clock: 'five hours behind', offsetMs: -5 * hourMs, first: 'yes' },
  ])('RF-226: phone B (clock $clock) says "yes" offline after A\'s "no", and the "$first" is sent first: "no" counts, marked, and health data stays put', ({ offsetMs, first }) =>
    withAccount('order-unknown', async (address, accountId) => {
      const phoneA = await openClockPhone('A', address)
      const phoneB = await openClockPhone('B', address, offsetMs)
      const phones = [phoneA, phoneB]
      await sayHealth(phoneA, false)
      await sayHealth(phoneB, true)
      await phoneA.checkIns.saveAnswers(laterDay, { mood: 2 })
      await phoneB.checkIns.saveAnswers(checkInDay, { mood: 3 })
      expect(await isHealthOn(phoneB)).toBe(true)

      for (const phone of first === 'no' ? [phoneA, phoneB] : [phoneB, phoneA]) await pass(phone)
      expect(await orderOf(accountId, phones)).toEqual(first === 'no' ? ['B yes, order unknown with A no', 'A no'] : ['B yes', 'A no, order unknown with B yes'])

      for (const phone of phones) await downloadAnswers(phone, accountId)
      await expectHealthEverywhere(phones, false)
      for (const phone of phones) expect([phone.name, await noticesOn(phone)]).toEqual([phone.name, 1])

      // What went up while only the "yes" was known stays. Nothing goes up or comes down after that.
      const sent = first === 'no' ? [] : [{ day: checkInDay, mood: 3, deleted: false }]
      await phoneB.checkIns.saveAnswers('2026-12-07', { mood: 4 })
      for (const phone of phones) await pass(phone)
      expect(await serverRows(accountId)).toMatchObject(sent)
      expect(await serverRows(accountId)).toHaveLength(sent.length)
      expect([await localCount(phoneA, 'checkins'), await localCount(phoneB, 'checkins')]).toEqual([1, 2])
    }),
  )

  it('RF-226: the notice comes once on each phone, "OK" on one leaves the other, and a "yes" after it counts on both', () =>
    withAccount('order-notice', async (address, accountId) => {
      const phoneA = await openClockPhone('A', address)
      const phoneB = await openClockPhone('B', address, -5 * hourMs)
      const phones = [phoneA, phoneB]
      await sayHealth(phoneA, false)
      await sayHealth(phoneB, true)
      await phoneB.checkIns.saveAnswers(checkInDay, { mood: 3 })
      for (const phone of phones) await pass(phone)
      for (const phone of phones) await downloadAnswers(phone, accountId)
      expect([await noticesOn(phoneA), await noticesOn(phoneB)]).toEqual([1, 1])

      await storeHealthAnswersDifferSeen(phoneA.db, await readHealthAnswersDiffer(phoneA.db))
      await pass(phoneA)
      expect([await noticesOn(phoneA), await noticesOn(phoneB)]).toEqual([0, 1])
      expect(await decisionsOf(accountId)).toHaveLength(2)

      await sayHealth(phoneB, true)
      expect(await noticesOn(phoneB)).toBe(0)
      await syncOk(phoneB)
      expect(await orderOf(accountId, phones)).toEqual(['B yes, order unknown with A no', 'A no', 'B yes'])
      await downloadAnswers(phoneA, accountId)
      await expectHealthEverywhere(phones, true)
      expect([await noticesOn(phoneA), await noticesOn(phoneB)]).toEqual([0, 0])
      // The check-in that waited goes up now, and reaches phone A.
      await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay(checkInDay))?.mood === 3)
    }))

  // Someone with health on can only say "yes" again after a "no", so phone B has a "no" of its own in between.
  it.each([
    { clock: 'five hours ahead', offsetMs: 5 * hourMs },
    { clock: 'five hours behind', offsetMs: -5 * hourMs },
  ])('RF-226: health is on; offline, phone B (clock $clock) turns it off and on again while A turns it off: it goes off, and both phones say so', ({ offsetMs }) =>
    withAccount('order-off-and-on', async (address, accountId) => {
      const phoneA = await openClockPhone('A', address)
      const phoneB = await openClockPhone('B', address, offsetMs)
      const phones = [phoneA, phoneB]
      for (const phone of phones) await sayHealth(phone, true)
      for (const phone of phones) await syncOk(phone)
      for (const phone of phones) await downloadAnswers(phone, accountId)

      await sayHealth(phoneB, false)
      await sayHealth(phoneB, true)
      await sayHealth(phoneA, false)
      for (const phone of phones) await pass(phone)
      for (const phone of phones) await downloadAnswers(phone, accountId)
      await expectHealthEverywhere(phones, false)
      expect([await noticesOn(phoneA), await noticesOn(phoneB)]).toEqual([1, 1])
    }),
  )

  // Every clock is right: A "no", then B "no" and "yes", and A is sent first. B's own "no" is then the last one on the server.
  const answersThatDiffer = async (address: string, accountId: string) => {
    const phoneA = await openClockPhone('A', address)
    const phoneB = await openClockPhone('B', address)
    const phones = [phoneA, phoneB] as const
    await sayHealth(phoneA, false)
    await sayHealth(phoneB, false)
    await sayHealth(phoneB, true)
    for (const phone of phones) await pass(phone)
    expect(await orderOf(accountId, phones)).toEqual(['B yes, order unknown with A no', 'A no', 'B no'])
    for (const phone of phones) await downloadAnswers(phone, accountId)
    await expectHealthEverywhere(phones, false)
    expect([await noticesOn(phoneA), await noticesOn(phoneB)]).toEqual([1, 1])
    return phones
  }

  it('RF-226: with right clocks, A says "no", then B "no" and "yes", and A is sent first: health goes off, with one notice on each phone', () =>
    withAccount('order-right-clocks', async (address, accountId) => {
      const phones = await answersThatDiffer(address, accountId)
      for (const phone of phones) {
        await storeHealthAnswersDifferSeen(phone.db, await readHealthAnswersDiffer(phone.db))
        await pass(phone)
        expect([phone.name, await noticesOn(phone)]).toEqual([phone.name, 0])
      }
    }))

  it('RF-226: the same, but B has downloaded everything and says "no" again before anyone saw the notice: no notice on either phone', () =>
    withAccount('order-no-again', async (address, accountId) => {
      const [phoneA, phoneB] = await answersThatDiffer(address, accountId)
      await sayHealth(phoneB, false)
      expect(await noticesOn(phoneB)).toBe(0)
      await pass(phoneB)
      await downloadAnswers(phoneA, accountId)
      await downloadAnswers(phoneB, accountId)
      await expectHealthEverywhere([phoneA, phoneB], false)
      expect([await noticesOn(phoneA), await noticesOn(phoneB)]).toEqual([0, 0])
    }))

  it.each([
    { clock: 'five hours ahead', offsetMs: 5 * hourMs },
    { clock: 'five hours behind', offsetMs: -5 * hourMs },
    { clock: 'at the year 2000', offsetMs: farBehind },
  ])('RF-226: phone B (clock $clock) has downloaded A\'s "no" and then says "yes": "yes" counts, without a mark or a notice', ({ offsetMs }) =>
    withAccount('order-known', async (address, accountId) => {
      const phoneA = await openClockPhone('A', address)
      const phoneB = await openClockPhone('B', address, offsetMs)
      const phones = [phoneA, phoneB]
      await sayHealth(phoneB, true)
      await syncOk(phoneB)
      await sayHealth(phoneA, false)
      await pass(phoneA)
      await downloadAnswers(phoneB, accountId)
      expect(await isHealthOn(phoneB)).toBe(false)

      await sayHealth(phoneB, true)
      await phoneB.checkIns.saveAnswers(checkInDay, { mood: 3 })
      await syncOk(phoneB)
      expect(await orderOf(accountId, phones)).toEqual(['B yes', 'A no, order unknown with B yes', 'B yes'])
      await downloadAnswers(phoneA, accountId)
      await expectHealthEverywhere(phones, true)
      expect([await noticesOn(phoneA), await noticesOn(phoneB)]).toEqual([0, 0])
      await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay(checkInDay))?.mood === 3)
    }),
  )

  it.each([
    { knows: 'had not received', hasReceived: false },
    { knows: 'had received', hasReceived: true },
  ])('RF-226: a "no" from a phone at the year 2000 that $knows the "yes" of a phone three days ahead gets through', ({ hasReceived }) =>
    withAccount('order-no', async (address, accountId) => {
      const phoneA = await openClockPhone('A', address, 3 * dayMs)
      const phoneB = await openClockPhone('B', address, farBehind)
      const phones = [phoneA, phoneB]
      if (hasReceived) {
        // Only a phone with an answer downloads the other's.
        await sayHealth(phoneB, true)
        await syncOk(phoneB)
      }
      await sayHealth(phoneA, true)
      await phoneA.checkIns.saveAnswers(checkInDay, { mood: 3 })
      await syncOk(phoneA)
      if (hasReceived) await downloadAnswers(phoneB, accountId)

      await sayHealth(phoneB, false)
      await pass(phoneB)
      expect(await orderOf(accountId, phones)).toEqual(hasReceived ? ['B yes', 'A yes', 'B no'] : ['A yes', 'B no, order unknown with A yes'])
      await phoneA.checkIns.saveAnswers(laterDay, { mood: 4 })
      await downloadAnswers(phoneA, accountId)
      await downloadAnswers(phoneB, accountId)
      await expectHealthEverywhere(phones, false)
      expect([await noticesOn(phoneA), await noticesOn(phoneB)]).toEqual(hasReceived ? [0, 0] : [1, 1])
      // The "no" deletes nothing, and lets nothing more through.
      expect(await serverRows(accountId)).toMatchObject([{ day: checkInDay, mood: 3, deleted: false }])
      expect(await serverRows(accountId)).toHaveLength(1)
    }),
  )

  it('RF-226: a "yes" and a "no" sent at the same moment: "no" counts, whichever the server takes first', () =>
    withAccount('order-together', async (address, accountId) => {
      const phoneA = await openClockPhone('A', address, -5 * hourMs)
      const phoneB = await openClockPhone('B', address, 5 * hourMs)
      const phones = [phoneA, phoneB]
      await sayHealth(phoneA, false)
      await sayHealth(phoneB, true)
      await Promise.all(phones.map(pass))
      const rows = await decisionsOf(accountId)
      expect(rows.map(({ granted }) => granted)).toEqual([true, false])
      expect(rows.filter((row) => row.order_unknown_with !== null)).toHaveLength(1)
      for (const phone of phones) await downloadAnswers(phone, accountId)
      await expectHealthEverywhere(phones, false)
    }))

  it('RF-226: one phone says "yes", its clock goes back a day, it says "no", and both are sent together: "no" counts, no notice', () =>
    withAccount('order-one-no', async (address, accountId) => {
      const phone = await openClockPhone('A', address)
      await sayHealth(phone, true)
      phone.clock.offsetMs = -dayMs
      await sayHealth(phone, false)
      await phone.checkIns.saveAnswers(checkInDay, { mood: 3 })
      await pass(phone)
      expect(await orderOf(accountId, [phone])).toEqual(['A yes', 'A no'])
      await expectHealthEverywhere([phone], false)
      expect(await noticesOn(phone)).toBe(0)
      expect(await serverRows(accountId)).toEqual([])
    }))

  // The person says "no" while the "yes" is on its way, so the phone can't know yet that the "yes" fails and keeps it queued.
  // `lost`: the server stored it, but the answer never came. `refused`: the server refuses it in this pass and the next one.
  it.each(['lost', 'refused'] as const)(
    'RF-226: one phone\'s "yes" is %s on its way, its clock goes back a day, it says "no", and the "yes" is sent again: "no" counts everywhere',
    (ending) =>
      withAccount('order-one-again', async (address, accountId) => {
        let duringFirstPush: (() => Promise<void>) | null = null
        let refusals = ending === 'refused' ? 2 : 0
        let isLosing = ending === 'lost'
        const timesYesSent = { value: 0 }
        type Change = { record: { id: string; granted?: boolean } }
        const phoneA = await openClockPhone('A', address, 0, {
          throughNetwork: (rpc) => async (fn, args, accessToken) => {
            if (fn !== 'sync_push' || args.p_table !== 'consents') return rpc(fn, args, accessToken)
            const changes = args.p_records as Change[]
            const yes = changes.filter(({ record }) => record.granted === true)
            if (yes.length > 0) timesYesSent.value += 1
            const isRefused = yes.length > 0 && refusals > 0
            if (isRefused) refusals -= 1
            const answer = await rpc(fn, isRefused ? { ...args, p_records: changes.filter((change) => !yes.includes(change)) } : args, accessToken)
            const during = duringFirstPush
            duringFirstPush = null
            await during?.()
            // 57014: the server ended the call. A failure the app doesn't try again within the pass would do as well.
            if (isLosing) return { data: null, error: { code: '57014', message: 'lost' }, status: 500 }
            if (!isRefused || answer.error) return answer
            const data = answer.data as { rejected: unknown[] }
            return { ...answer, data: { ...data, rejected: [...data.rejected, ...yes.map(({ record }) => ({ id: record.id, reason: 'forbidden' }))] } }
          },
        })
        const phoneB = await openClockPhone('B', address)
        await sayHealth(phoneA, true)
        duringFirstPush = async () => {
          phoneA.clock.offsetMs = -dayMs
          await sayHealth(phoneA, false)
        }
        await syncNow(phoneA)
        expect(await isHealthOn(phoneA)).toBe(false)
        isLosing = false
        const sentBefore = timesYesSent.value
        for (let round = 0; round < 3; round += 1) await pass(phoneA)
        expect(timesYesSent.value).toBeGreaterThan(sentBefore)
        expect(await phoneA.sync.outbox.size()).toBe(0)

        await phoneA.checkIns.saveAnswers(checkInDay, { mood: 3 })
        await downloadAnswers(phoneA, accountId)
        expect((await decisionsOf(accountId)).map(({ granted }) => granted)).toEqual([true, false])
        await expectHealthEverywhere([phoneA], false)
        expect(await serverRows(accountId)).toEqual([])
        // A second phone that says "yes" without having received it changes nothing.
        await sayHealth(phoneB, true)
        await pass(phoneB)
        await downloadAnswers(phoneB, accountId)
        await expectHealthEverywhere([phoneA, phoneB], false)
      }),
  )

  it('RF-226: one phone says "no" and downloads it, its clock goes back a day, it says "yes": "yes" counts, no notice', () =>
    withAccount('order-one-yes', async (address, accountId) => {
      const phone = await openClockPhone('A', address)
      await sayHealth(phone, false)
      await pass(phone)
      await waitForSettleWindow()
      await pass(phone)
      phone.clock.offsetMs = -dayMs
      await sayHealth(phone, true)
      await syncOk(phone)
      expect(await orderOf(accountId, [phone])).toEqual(['A no', 'A yes'])
      await expectHealthEverywhere([phone], true)
      expect(await noticesOn(phone)).toBe(0)
    }))

  // A notice here is accepted (Hirao's review), so it is not checked.
  it('RF-226: the same without the download, both sent together: "yes" counts', () =>
    withAccount('order-one-together', async (address, accountId) => {
      const phone = await openClockPhone('A', address)
      await sayHealth(phone, false)
      phone.clock.offsetMs = -dayMs
      await sayHealth(phone, true)
      await phone.checkIns.saveAnswers(checkInDay, { mood: 3 })
      await pass(phone)
      await expectHealthEverywhere([phone], true)
      expect(await serverRows(accountId)).toMatchObject([{ day: checkInDay, mood: 3 }])
    }))

  it('RF-226: installed again after a "no", signed in before setup: the "yes" counts and there is no notice', () =>
    withAccount('order-reinstall-first', async (address, accountId) => {
      const before = await openClockPhone('before', address)
      await sayHealth(before, false)
      await pass(before)
      await waitForSettleWindow()

      const after = await openClockPhone('after', address, -5 * hourMs, { readsAccountFirst: true })
      expect(await localCount(after, 'consents')).toBe(0)
      await sayHealth(after, true)
      await after.checkIns.saveAnswers(checkInDay, { mood: 3 })
      await syncOk(after)
      expect(await orderOf(accountId, [before, after])).toEqual(['before no', 'after yes'])
      await expectHealthEverywhere([after], true)
      expect(await noticesOn(after)).toBe(0)
      expect(await serverRows(accountId)).toMatchObject([{ day: checkInDay, mood: 3 }])
    }))

  it('RF-226: the same, but the "no" is only seconds old, so the read after sign-in does not have it: "no" counts', () =>
    withAccount('order-reinstall-young', async (address, accountId) => {
      const phoneA = await openClockPhone('A', address)
      await sayHealth(phoneA, false)
      await pass(phoneA)
      const phoneB = await openClockPhone('B', address, 5 * hourMs, { readsAccountFirst: true })
      await sayHealth(phoneB, true)
      await pass(phoneB)
      expect((await decisionsOf(accountId)).map(({ made_after }) => made_after)).toEqual([null, null])
      expect(await orderOf(accountId, [phoneA, phoneB])).toEqual(['B yes, order unknown with A no', 'A no'])
      await downloadAnswers(phoneB, accountId)
      await expectHealthEverywhere([phoneA, phoneB], false)
    }))

  it('RF-226: installed again after a "no", signed in at the end of setup: health goes off, one notice, and the next "yes" counts', () =>
    withAccount('order-reinstall-last', async (address, accountId) => {
      const before = await openClockPhone('before', address)
      await sayHealth(before, false)
      await pass(before)
      await waitForSettleWindow()

      const after = await openClockPhone('after', address, 5 * hourMs, { setupBeforeSignIn: (phone) => sayHealth(phone, true) })
      expect(await isHealthOn(after)).toBe(true)
      await after.checkIns.saveAnswers(checkInDay, { mood: 3 })
      await pass(after)
      await downloadAnswers(after, accountId)
      await expectHealthEverywhere([after], false)
      expect(await serverRows(accountId)).toEqual([])
      expect(await noticesOn(after)).toBe(1)
      await storeHealthAnswersDifferSeen(after.db, await readHealthAnswersDiffer(after.db))
      await pass(after)
      expect(await noticesOn(after)).toBe(0)

      await sayHealth(after, true)
      await syncOk(after)
      await expectHealthEverywhere([after], true)
      expect(await noticesOn(after)).toBe(0)
      expect(await serverRows(accountId)).toMatchObject([{ day: checkInDay, mood: 3 }])
    }))

  it('RF-226: a new phone set up before sign-in while the account\'s "yes" counts after an older "no": nobody is asked again', () =>
    withAccount('order-new-phone', async (address, accountId) => {
      const phoneA = await openClockPhone('A', address)
      await sayHealth(phoneA, false)
      await sayHealth(phoneA, true)
      await syncOk(phoneA)
      const phoneB = await openClockPhone('B', address, -5 * hourMs, { setupBeforeSignIn: (phone) => sayHealth(phone, true) })
      await syncOk(phoneB)
      expect((await decisionsOf(accountId)).filter((row) => row.order_unknown_with !== null)).toEqual([])
      await downloadAnswers(phoneB, accountId)
      await downloadAnswers(phoneA, accountId)
      await expectHealthEverywhere([phoneA, phoneB], true)
      expect([await noticesOn(phoneA), await noticesOn(phoneB)]).toEqual([0, 0])
    }))

  it('RF-226: an app from before the update neither sends nor gets the new fields: a newer phone\'s "no" still wins, and its own later "yes" goes by its clock', () =>
    withAccount('order-older-app', async (address, accountId) => {
      const withoutNewFields = (value: unknown): unknown => {
        if (Array.isArray(value)) return value.map(withoutNewFields)
        if (typeof value !== 'object' || value === null) return value
        const isNew = (name: string) => ['phone_decided_at', 'made_after', 'order_unknown_with', 'sharing_stopped'].includes(name)
        return Object.fromEntries(Object.entries(value).filter(([name]) => !isNew(name)).map(([name, field]) => [name, withoutNewFields(field)]))
      }
      const older = await openClockPhone('older', address, 0, {
        throughNetwork: (rpc) => async (fn, args, accessToken) => {
          const answer = await rpc(fn, withoutNewFields(args) as typeof args, accessToken)
          return { ...answer, data: withoutNewFields(answer.data) }
        },
      })
      const newer = await openClockPhone('newer', address, -5 * hourMs)
      const phones = [older, newer]
      await sayHealth(older, true)
      await syncOk(older)
      await sayHealth(newer, false)
      await pass(newer)
      expect(await orderOf(accountId, phones)).toEqual(['older yes', 'newer no, order unknown with older yes'])
      await older.checkIns.saveAnswers(checkInDay, { mood: 3 })
      await syncUntil(older, async () => !(await isHealthOn(older)), { consentRequiredIsOk: true })
      expect(await serverRows(accountId)).toEqual([])
      expect(await noticesOn(older)).toBe(0)

      await sayHealth(older, true)
      await syncOk(older)
      expect((await orderOf(accountId, phones)).at(-1)).toBe('older yes')
      await downloadAnswers(newer, accountId)
      await expectHealthEverywhere(phones, true)
    }))

  // The four questions the server asks before an AI read, as the person (missingAiConsentWithSupabase in the backend's
  // functions/_shared/supabaseRest.ts, which an app test can't import): the missing agreement, or null.
  const aiMissingOnServer = async (phone: Phone) => {
    if (!(await serverCountsHealth(phone))) return 'health_processing'
    const latest = await step(
      'ask for the latest AI answer',
      phone.client.from('consents').select('granted, consent_version, language, decided_at').eq('purpose', 'ai_logging').eq('deleted', false).order('decided_at', { ascending: false }).order('updated_at', { ascending: false }).limit(1),
    )
    if (latest.error) throw new Error('Could not read the AI answer')
    const [ai] = latest.data
    const saved = await step('ask for the saved country', phone.client.from('user_settings').select('consent_market').eq('deleted', false).limit(1))
    if (saved.error) throw new Error('Could not read the saved country')
    // RF-172: an answer for another country, or without a language, doesn't count. The real check is in aiConsent.ts there.
    const isForSavedCountry = ai?.language !== null && ai?.consent_version.split('-')[1] === saved.data[0]?.consent_market
    if (!ai?.granted || !isForSavedCountry) return 'ai_logging'
    const healthNo = await step(
      'ask for a health "no" since',
      phone.client.from('consents').select('id').eq('purpose', 'health_processing').eq('granted', false).eq('deleted', false).gte('decided_at', ai.decided_at).limit(1),
    )
    if (healthNo.error) throw new Error('Could not read the health answers')
    return healthNo.data.length > 0 ? 'ai_logging' : null
  }

  it('RF-226: AI reading and product improvement: B\'s "yes" that had not received A\'s "no" loses, health stays on, and there is no notice', () =>
    withAccount('order-ai', async (address, accountId) => {
      const phoneA = await openClockPhone('A', address)
      const phoneB = await openClockPhone('B', address, 5 * hourMs)
      const phones = [phoneA, phoneB]
      const say = async (phone: Phone, granted: boolean) => {
        await gateOn(phone).decide(granted, 'en', 'ww')
        await openOnboardingRepository(phone.db).recordConsent({ id: randomUUID(), purpose: productImprovementConsentPurpose, version: '0.1-en', granted, recordedAt: phone.now().toISOString() })
      }
      const isProductOn = async (phone: Phone) => (await openOnboardingRepository(phone.db).latestConsent(productImprovementConsentPurpose))?.granted
      for (const phone of phones) await sayHealth(phone, true)
      for (const phone of phones) await syncOk(phone)

      await say(phoneA, false)
      await say(phoneB, true)
      for (const phone of phones) await syncOk(phone)
      for (const purpose of ['ai_logging', 'product_improvement']) {
        expect([purpose, await orderOf(accountId, phones, purpose)]).toEqual([purpose, ['B yes, order unknown with A no', 'A no']])
      }
      for (const phone of phones) expect([await gateOn(phone).status(), await isProductOn(phone), await aiMissingOnServer(phone)]).toEqual(['needed', false, 'ai_logging'])
      await waitForSettleWindow()
      for (const phone of phones) await syncOk(phone)
      await expectHealthEverywhere(phones, true)
      expect([await noticesOn(phoneA), await noticesOn(phoneB)]).toEqual([0, 0])

      // B has both now, so its next "yes" counts.
      await say(phoneB, true)
      await syncOk(phoneB)
      expect([await gateOn(phoneB).status(), await isProductOn(phoneB), await aiMissingOnServer(phoneB)]).toEqual(['granted', true, null])
      await syncUntil(phoneA, async () => (await gateOn(phoneA).status()) === 'granted' && (await isProductOn(phoneA)) === true)
    }))

  it('RF-226: a health "no" that phone B missed, already replaced by a health "yes", still ends B\'s AI "yes"', () =>
    withAccount('order-ai-health', async (address, accountId) => {
      const phoneA = await openClockPhone('A', address)
      const phoneB = await openClockPhone('B', address, 5 * hourMs)
      const phones = [phoneA, phoneB]
      for (const phone of phones) await sayHealth(phone, true)
      for (const phone of phones) await syncOk(phone)
      for (const phone of phones) await downloadAnswers(phone, accountId)

      await sayHealth(phoneA, false)
      await sayHealth(phoneA, true)
      await syncOk(phoneA)
      await gateOn(phoneB).decide(true, 'en', 'ww')
      expect(await gateOn(phoneB).status()).toBe('granted')
      await syncOk(phoneB)

      const missed = (await decisionsOf(accountId)).find(({ granted }) => !granted)
      expect(await decisionsOf(accountId, 'ai_logging')).toMatchObject([{ granted: true, order_unknown_with: missed?.id }])
      for (const phone of phones) await downloadAnswers(phone, accountId)
      await expectHealthEverywhere(phones, true)
      for (const phone of phones) expect([await gateOn(phone).status(), await aiMissingOnServer(phone)]).toEqual(['needed', 'ai_logging'])

      await gateOn(phoneB).decide(true, 'en', 'ww')
      await syncOk(phoneB)
      expect([await gateOn(phoneB).status(), await aiMissingOnServer(phoneB)]).toEqual(['granted', null])
    }))

  it('RF-226: an uncertain health "no" stops sharing without a sharing "no", deletes nothing, and a health "yes" does not bring sharing back; a certain "no" is recorded', () =>
    withAccount('order-sharing', async (address, accountId) =>
      withAccount('order-buddy', async (buddyAddress, buddyId) => {
        const phoneA = await openClockPhone('A', address, -5 * hourMs)
        const phoneB = await openClockPhone('B', address)
        const phones = [phoneA, phoneB]
        const buddyPhone = await openPhone('buddy', buddyAddress, { consent: false })
        const link = randomUUID()
        const links = await step(
          'link the buddy',
          admin().from('buddies').insert([
            { id: link, user_id: accountId, buddy_user_id: buddyId },
            { id: randomUUID(), user_id: buddyId, buddy_user_id: accountId },
          ]),
        )
        expect(links.error).toBeNull()
        // As in the RF-127 case: the person's decision, and the switch that a server function sets.
        const shareScore = async () => {
          const record = { id: randomUUID(), purpose: 'buddy_sharing', item: 'score', buddy_link_id: link, consent_version: '1.0-en', language: 'en', granted: true, decided_at: new Date().toISOString() }
          const yes = await step('agree to share the score', phoneB.client.rpc('sync_push', { p_table: 'consents', p_records: [{ op: 'insert', record }] }))
          expect(yes.data).toMatchObject({ accepted: [{ item: 'score' }] })
          expect((await step('turn the score on', admin().from('buddies').update({ share_score: true }).eq('id', link))).error).toBeNull()
        }
        const sharedScores = async () => {
          const { data, error } = await step('what the buddy sees', buddyPhone.client.rpc('buddy_shared_status'))
          expect(error).toBeNull()
          return (data as { score: number | null }[]).map(({ score }) => score)
        }
        const shareSwitch = async () => (await step('read the switch', admin().from('buddies').select('share_score, status').eq('id', link))).data
        const sharingAnswers = async () => (await decisionsOf(accountId, 'buddy_sharing')).map(({ granted }) => granted)
        const eraseStatus = async () => (await step('read the erase count', phoneB.client.rpc('health_erase_status'))).data

        await sayHealth(phoneB, true)
        await phoneB.sync.scoreSnapshots.saveScoreSnapshot(
          new Date().toISOString().slice(0, 10),
          { score: 72, measuredCount: 8, configVersion: 'v1', pillarFractions: {} },
          { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneB.sync.deviceId },
        )
        await syncOk(phoneB)
        await shareScore()
        expect(await sharedScores()).toEqual([72])
        const erasesBefore = await eraseStatus()

        // A had received nothing.
        await sayHealth(phoneA, false)
        await pass(phoneA)
        expect(await sharedScores()).not.toContain(72)
        expect(await shareSwitch()).toEqual([{ share_score: false, status: 'active' }])
        expect(await sharingAnswers()).toEqual([true])
        expect(await decisionsOf(accountId)).toMatchObject([{ granted: true }, { granted: false, sharing_stopped: [{ link_id: link, item: 'score' }] }])
        expect(await serverCount('score_snapshots', accountId)).toBe(1)
        expect(await eraseStatus()).toEqual(erasesBefore)

        await downloadAnswers(phoneB, accountId)
        await sayHealth(phoneB, true)
        await syncOk(phoneB)
        await expectHealthEverywhere([phoneB], true)
        expect(await sharedScores()).not.toContain(72)
        expect(await shareSwitch()).toEqual([{ share_score: false, status: 'active' }])

        // Shared again. This "no" is from the phone that said "yes", so it is certain.
        await shareScore()
        expect(await sharedScores()).toEqual([72])
        await sayHealth(phoneB, false)
        await pass(phoneB)
        expect(await sharedScores()).not.toContain(72)
        expect(await sharingAnswers()).toEqual([true, true, false])
        expect((await decisionsOf(accountId)).at(-1)).toMatchObject({ granted: false, order_unknown_with: null, sharing_stopped: null })
        await downloadAnswers(phoneA, accountId)
        await expectHealthEverywhere(phones, false)
      }),
    ))
})
