import type { HealthNumberInput } from '@tothe100/platform-storage'
import { createHealthNumberEntryServices } from './healthNumberServices'
import {
  addsToList,
  areasOn,
  beforeScoresAfter,
  closeApp,
  expectSettled,
  goTo,
  openAndSync,
  openApp,
  orders,
  pastScoresOn,
  reviewDay,
  scoresOn,
  seedDays,
  setupDay,
  today,
  weighed as savedOn,
  yesterday,
  type OpenApp,
  type Phone,
  type Scores,
} from './scoreHistoryTestHarness'

// The score history on two phones of one account: deleted, corrected and late health readings (RF-223; scoring spec 8.1).

jest.mock('expo-secure-store', () => ({}))
jest.mock('./onboardingServices', () => ({}))
// Each story opens the app about twenty times.
jest.setTimeout(60_000)

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(async () => {
  await closeApp()
  jest.restoreAllMocks()
})

const dayBefore = '2026-11-26'
const openedDays = [dayBefore, savedOn, reviewDay, yesterday, today]
/** The past days that count a reading saved on 27 November. */
const countedDays = [savedOn, reviewDay, yesterday]
/** Of these, the ones the other phone works out again before it hears of the change. */
const rewrittenDays = [reviewDay, yesterday]

const bloodPressure: HealthNumberInput = { numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn: savedOn, inTargetRange: 'yes', source: 'manual' }
const cholesterol: HealthNumberInput = { numberType: 'non_hdl_cholesterol', value: 3.1, valueSecondary: null, unit: 'mmol/L', measuredOn: savedOn, inTargetRange: 'yes', source: 'manual' }

// The entry screen, the change page and its Delete.
const save = (app: OpenApp, reading: HealthNumberInput) => app.run(() => createHealthNumberEntryServices(app.entry).saveReading(reading))
const idOf = async (app: OpenApp, { numberType, inTargetRange }: HealthNumberInput) => {
  const reading = (await app.entry.readings.listReadings()).find((other) => other.numberType === numberType && other.inTargetRange === inTargetRange)
  if (!reading) throw new Error(`no ${numberType} with ${inTargetRange}`)
  return reading.id
}
const change = async (app: OpenApp, reading: HealthNumberInput, to: Partial<HealthNumberInput>) => {
  const id = await idOf(app, reading)
  await app.run(async () => expect(await createHealthNumberEntryServices(app.entry).changeReading(id, { ...reading, ...to })).toBe(true))
}
const remove = async (app: OpenApp, reading: HealthNumberInput) => {
  const id = await idOf(app, reading)
  await app.run(() => createHealthNumberEntryServices(app.entry).deleteReading(id))
}

const saveOn = (saved: Record<string, readonly HealthNumberInput[]>) => async (day: string, app: OpenApp) => {
  for (const reading of saved[day] ?? []) await save(app, reading)
}

/** A changes its readings offline, while B, offline too, works two past days out again. Then they upload in this order. */
const changeWhileOtherPhoneRewrites = async (a: Phone, b: Phone, changeOn: (app: OpenApp) => Promise<void>, first: (typeof orders)[number] = orders[0]) => {
  const other = await openApp(b)
  for (const day of rewrittenDays) await other.answer(day, { mood: 5 })
  await changeOn(await openApp(a))
  for (const phone of first === orders[0] ? [a, b] : [b, a]) await openAndSync(phone)
}

/** On the days that count the reading only Health numbers is new, and B's late answers. */
const expectHealthNumbers = (before: Scores, after: Scores, isMeasured: boolean) => {
  expect(Object.keys(after)).toEqual([setupDay, ...openedDays])
  expect(after[dayBefore]).toEqual(before[dayBefore])
  for (const day of countedDays) {
    const { healthNumbers, mood, ...others } = after[day]!.pillarFractions
    const { healthNumbers: _before, mood: moodBefore, ...othersBefore } = before[day]!.pillarFractions
    expect([day, healthNumbers]).toEqual([day, isMeasured ? 1 : undefined])
    expect(others).toEqual(othersBefore)
    if (rewrittenDays.includes(day)) expect(mood).toBeGreaterThan(moodBefore!)
    else expect(mood).toBe(moodBefore)
  }
}

const expectCounted = async (phone: Phone, isCounted: boolean) => {
  for (const day of countedDays) expect((await areasOn(phone, day)).includes('healthNumbers')).toBe(isCounted)
}

describe('a corrected reading', () => {
  // Test 22.
  it.each<[string, Partial<HealthNumberInput>, boolean]>([
    ['"Yes" changed to "No"', { inTargetRange: 'no' }, false],
    ['a new date, today', { measuredOn: today }, true],
  ])('%s: the past days of both phones keep Health numbers', async (_name, to, countsToday) => {
    const { a, b, server, before } = await seedDays(openedDays, { onDay: saveOn({ [savedOn]: [bloodPressure] }) })
    await expectCounted(b, true)
    await changeWhileOtherPhoneRewrites(a, b, (app) => change(app, bloodPressure, to))
    const after = await expectSettled(a, b, server)
    expectHealthNumbers(before, after, true)
    expect('healthNumbers' in after[today]!.pillarFractions).toBe(countsToday)
  })
})

describe('a deleted reading', () => {
  // Test 23.
  it.each([
    ['typed', orders[0], bloodPressure],
    ['read from a photo', orders[1], { ...cholesterol, source: 'lab_photo' as const }],
  ] as const)('%s: Health numbers goes from every day that counted it, on both phones; %s uploads first', async (_name, first, reading) => {
    const { a, b, server, before } = await seedDays(openedDays, { onDay: saveOn({ [savedOn]: [reading] }) })
    await expectCounted(b, true)
    await changeWhileOtherPhoneRewrites(a, b, (app) => remove(app, reading), first)
    const after = await expectSettled(a, b, server)
    expectHealthNumbers(before, after, false)
    expect(after[today]!.pillarFractions).not.toHaveProperty('healthNumbers')
  })

  it("it was the sixth area: the scores go on both phones, also those the other phone wrote", async () => {
    const { a, b, server, before } = await seedDays(openedDays, { hasPurpose: false, onDay: saveOn({ [savedOn]: [bloodPressure] }) })
    expect(Object.keys(before)).toEqual(countedDays)
    const other = await openApp(b)
    for (const day of rewrittenDays) await other.answer(day, { mood: 5 })
    await other.sync()
    // A has B's rows before it deletes.
    const app = await openAndSync(a)
    expect(await pastScoresOn(a)).toEqual(await pastScoresOn(b))
    await remove(app, bloodPressure)
    expect(await scoresOn(a)).toEqual({})
    expect(await expectSettled(a, b, server)).toEqual({})
  })

  // Test 24.
  it('a deleted "No" over an older "Yes": Health numbers comes, on both phones', async () => {
    const olderYes = { ...bloodPressure, measuredOn: dayBefore }
    const newerNo = { ...bloodPressure, inTargetRange: 'no' as const }
    const { a, b, server, before } = await seedDays(openedDays, { onDay: saveOn({ [dayBefore]: [olderYes], [savedOn]: [newerNo] }) })
    expect(before[dayBefore]!.pillarFractions.healthNumbers).toBe(1)
    await expectCounted(b, false)
    await changeWhileOtherPhoneRewrites(a, b, (app) => remove(app, newerNo))
    const after = await expectSettled(a, b, server)
    expectHealthNumbers(before, after, true)
    expect(after[today]!.pillarFractions.healthNumbers).toBe(1)
  })

  // Test 25.
  it('one deleted and another corrected to "No": the past days keep Health numbers, today counts neither', async () => {
    const { a, b, server, before } = await seedDays(openedDays, { onDay: saveOn({ [savedOn]: [bloodPressure, cholesterol] }) })
    await expectCounted(b, true)
    await changeWhileOtherPhoneRewrites(a, b, async (app) => {
      await change(app, bloodPressure, { inTargetRange: 'no' })
      await remove(app, cholesterol)
    })
    const after = await expectSettled(a, b, server)
    expectHealthNumbers(before, after, true)
    expect(after[today]!.pillarFractions).not.toHaveProperty('healthNumbers')
  })
})

describe('a reading that a past day does not have yet', () => {
  // Test 28.
  it('saved, the app closes before the score, opened two days later: the day it was saved gets it', async () => {
    const { a, b, server, before } = await seedDays([dayBefore, reviewDay])
    const rowOfDay = before[reviewDay]!
    expect(rowOfDay.pillarFractions).not.toHaveProperty('healthNumbers')
    const app = await openApp(a, { closeBefore: beforeScoresAfter((sql) => /INSERT INTO health_numbers/.test(sql)) })
    await save(app, { ...bloodPressure, measuredOn: reviewDay })
    expect(app.isClosed()).toBe(true)
    expect((await scoresOn(a))[reviewDay]).toEqual(rowOfDay)

    goTo(yesterday)
    await openApp(a)
    expect(await areasOn(a, reviewDay)).toContain('healthNumbers')
    const after = await expectSettled(a, b, server)
    expect(Object.keys(after)).toEqual([setupDay, dayBefore, reviewDay, yesterday])
    expect(after[dayBefore]).toEqual(before[dayBefore])
    expect(after[reviewDay]!.pillarFractions).toEqual({ ...rowOfDay.pillarFractions, healthNumbers: 1 })
  })

  it('it arrives on the other phone, which closes before the score: its next start gives it to the day', async () => {
    const { a, b, server } = await seedDays([dayBefore, reviewDay])
    const app = await openApp(a)
    await save(app, { ...bloodPressure, measuredOn: reviewDay })
    await app.sync()
    goTo(yesterday)
    // B, still without the reading, works the day out again, so its row goes over the one of A.
    const other = await openApp(b, { closeBefore: beforeScoresAfter(addsToList) })
    await other.answer(reviewDay, { mood: 5 })
    expect(await areasOn(b, reviewDay)).not.toContain('healthNumbers')
    await expect(other.sync()).rejects.toThrow()
    expect(other.isClosed()).toBe(true)
    expect(await areasOn(b, reviewDay)).not.toContain('healthNumbers')

    const after = await expectSettled(a, b, server)
    expect(after[reviewDay]!.pillarFractions.healthNumbers).toBe(1)
  })
})

describe('readings that are not new for the account', () => {
  const manyReadings = Array.from({ length: 10 }, (_, index) => [
    { ...bloodPressure, value: 120 + index },
    { ...cholesterol, value: 3 + index / 10 },
  ]).flat()

  // The app of A closed right after a late answer for the review day, on a version that didn't put it on the stored list yet
  // (before RF-243), so that day's row doesn't have it. Who scores that day again changes it, and a download of old readings is no reason to. Yesterday counts the
  // answer too, and every start scores yesterday again.
  const seedStaleDay = async (readings: readonly HealthNumberInput[] = manyReadings) => {
    const account = await seedDays(openedDays, { onDay: saveOn({ [savedOn]: readings }) })
    const { a, before } = account
    const app = await openApp(a, { closeBefore: beforeScoresAfter((sql, params) => /^\s*UPDATE checkins/.test(sql) && params.includes(5)) })
    await app.answer(reviewDay, { mood: 5 })
    expect(app.isClosed()).toBe(true)
    await a.db.run("DELETE FROM sync_state WHERE key = 'scoreSnapshots.changes'")
    await openAndSync(a)
    const stale = await pastScoresOn(a)
    expect({ ...stale, [yesterday]: before[yesterday] }).toEqual(before)
    expect(stale[yesterday]!.pillarFractions.mood).toBeGreaterThan(before[yesterday]!.pillarFractions.mood!)
    return { ...account, before: stale }
  }

  // Test 30.
  it.each([
    ['20 readings', manyReadings],
    ['no readings, only the check-ins and the purpose answer', []],
  ])("a new phone's first full download with %s changes no past score", async (_name, readings) => {
    const { a, addPhone, before } = await seedStaleDay(readings)
    const c = await addPhone('phone C')
    for (let starts = 0; starts < 2; starts += 1) {
      const app = await openAndSync(c)
      expect(await app.entry.readings.listReadings()).toHaveLength(readings.length)
      expect(await pastScoresOn(c)).toEqual(before)
    }
    await openAndSync(a)
    expect(await pastScoresOn(a)).toEqual(before)
  })

  it('the other phone downloads everything again: no past score changes', async () => {
    const { a, b, before } = await seedStaleDay()
    await closeApp()
    await b.db.run("DELETE FROM sync_state WHERE key LIKE 'cursor.%'")
    for (const phone of [b, b, a]) {
      await openAndSync(phone)
      expect(await pastScoresOn(phone)).toEqual(before)
    }
  })
})
