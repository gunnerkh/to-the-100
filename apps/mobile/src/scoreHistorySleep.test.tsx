import { sleepWindowFor } from './checkInAnswers'
import {
  addsToList,
  areasOn,
  beforeScoresAfter,
  closeApp,
  expectSettled,
  openAndSync,
  openApp,
  orders,
  pastScoresOn,
  reviewDay,
  scoresOn,
  seedDays,
  setupDay,
  today,
  yesterday,
  type OpenApp,
  type Phone,
  type Scores,
} from './scoreHistoryTestHarness'

// The score history on two phones of one account: confirmed sleep times that are cleared later, for a night 3 days back
// (RF-223; scoring spec 8.1). No phone has sleep from Health, so without the clearing the past days would keep Sleep.

jest.mock('expo-secure-store', () => ({}))
// Each story opens the app about twenty times.
jest.setTimeout(60_000)

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(async () => {
  await closeApp()
  jest.restoreAllMocks()
})

// The review day is 3 days back. Four nights are the fewest for Sleep, and the seven nights of each later day hold them all.
const cleared = reviewDay
const fourNights = ['2026-11-26', '2026-11-27', '2026-11-28', cleared]
const fiveNights = ['2026-11-25', ...fourNights]
const dayBetween = '2026-11-30'
/** The past days with a score that count the cleared night. */
const countedDays = [cleared, dayBetween, yesterday]
const openedDays = ['2026-11-26', ...countedDays, today]

const hour = 60
const confirmed = (day: string) => sleepWindowFor(day, day === cleared ? { fellAsleep: 3 * hour, wokeUp: 5 * hour } : { fellAsleep: 23 * hour, wokeUp: 6.5 * hour })
const clearNight = (app: OpenApp) => app.answer(cleared, { sleepStart: null, sleepEnd: null })

/** The person confirms these nights on the first day the app is opened after them. */
const seedNights = async (nights: readonly string[], { hasPurpose = true } = {}) => {
  let waiting = [...nights]
  const account = await seedDays(openedDays, {
    hasPurpose,
    onDay: async (day, app) => {
      for (const night of waiting.filter((other) => other <= day)) await app.answer(night, confirmed(night))
      waiting = waiting.filter((other) => other > day)
    },
  })
  for (const day of countedDays) for (const phone of [account.a, account.b]) expect(await areasOn(phone, day)).toContain('sleep')
  return account
}

/** B, offline, works out again the days after the night, still with Sleep. The night's own check-in stays untouched there. */
const rewriteOn = async (b: Phone, closeBefore?: Parameters<typeof beforeScoresAfter>[0]) => {
  const app = await openApp(b, { closeBefore })
  for (const day of [dayBetween, yesterday]) {
    await app.answer(day, { mood: 5 })
    expect(await areasOn(b, day)).toContain('sleep')
  }
  return app
}

const withoutSleepAndMood = ({ pillarFractions }: Scores[string]) => {
  const { sleep: _sleep, mood: _mood, ...rest } = pillarFractions
  return rest
}
/** Only Sleep changed, and Mood where B answered late. */
const expectOnlySleepChanged = (before: Scores, after: Scores) => {
  expect(Object.keys(after)).toEqual([setupDay, ...openedDays])
  expect(after[openedDays[0]!]).toEqual(before[openedDays[0]!])
  for (const day of countedDays) expect(withoutSleepAndMood(after[day]!)).toEqual(withoutSleepAndMood(before[day]!))
  for (const day of [dayBetween, yesterday]) expect(after[day]!.pillarFractions.mood).toBeGreaterThan(before[day]!.pillarFractions.mood!)
}
const expectNoSleep = (scores: Scores) => {
  for (const day of [...countedDays, today]) expect([day, scores[day]!.pillarFractions]).toEqual([day, expect.not.objectContaining({ sleep: expect.anything() })])
}

describe('a night that is cleared on one phone', () => {
  it.each(orders)('too few nights are left: Sleep goes from every day that counted it, on both phones; %s uploads first', async (first) => {
    const { a, b, server, before } = await seedNights(fourNights)
    await rewriteOn(b)
    await clearNight(await openApp(a))
    for (const phone of first === orders[0] ? [a, b] : [b, a]) await openAndSync(phone)
    const after = await expectSettled(a, b, server)
    expectOnlySleepChanged(before, after)
    expectNoSleep(after)
  })

  it('enough nights are left: Sleep is worked out from them, on both phones', async () => {
    const { a, b, server, before } = await seedNights(fiveNights)
    await rewriteOn(b)
    await clearNight(await openApp(a))
    for (const phone of [a, b]) await openAndSync(phone)
    const after = await expectSettled(a, b, server)
    expectOnlySleepChanged(before, after)
    // The cleared night was very short, the others all the same.
    for (const day of countedDays) expect(after[day]!.pillarFractions.sleep).toBeGreaterThan(before[day]!.pillarFractions.sleep!)
    expect(new Set(countedDays.map((day) => after[day]!.pillarFractions.sleep)).size).toBe(1)
  })

  it('the other phone answers something else for that day: the times do not come back', async () => {
    const { a, b, server } = await seedNights(fourNights)
    const other = await openApp(b)
    await other.answer(cleared, { mood: 5 })
    expect(await areasOn(b, cleared)).toContain('sleep')
    await clearNight(await openApp(a))
    for (const phone of [a, b]) await openAndSync(phone)
    expectNoSleep(await expectSettled(a, b, server))
    for (const phone of [a, b]) {
      const app = await openApp(phone)
      expect(app.checkIn().answersFor(cleared)).toMatchObject({ sleepStart: null, sleepEnd: null, mood: 5 })
    }
  })

  it('Sleep was the sixth area: the scores go on both phones and stay away', async () => {
    const { a, b, server, before } = await seedNights(fourNights, { hasPurpose: false })
    expect(Object.keys(before)).toEqual(countedDays)
    await rewriteOn(b)
    await clearNight(await openApp(a))
    for (const phone of [a, b]) await openAndSync(phone)
    expect(await expectSettled(a, b, server)).toEqual({})
  })
})

describe('the app closes too early', () => {
  it('between clearing the night and the scores: the next start follows it, on both phones', async () => {
    const { a, b, server, before } = await seedNights(fourNights)
    const app = await openApp(a, { closeBefore: beforeScoresAfter((sql) => /^\s*UPDATE checkins/.test(sql)) })
    await clearNight(app)
    expect(app.isClosed()).toBe(true)
    expect(await pastScoresOn(a)).toEqual(before)

    await openApp(a)
    expectNoSleep(await scoresOn(a))
    const after = await expectSettled(a, b, server)
    expectNoSleep(after)
    for (const day of countedDays) expect(withoutSleepAndMood(after[day]!)).toEqual(withoutSleepAndMood(before[day]!))
  })

  it('on the other phone, between the pulled clearing and the scores: its next start follows it', async () => {
    const { a, b, server, before } = await seedNights(fourNights)
    const first = await openApp(a)
    await clearNight(first)
    await first.sync()
    const other = await rewriteOn(b, beforeScoresAfter(addsToList))
    await expect(other.sync()).rejects.toThrow()
    expect(other.isClosed()).toBe(true)
    expect(await areasOn(b, dayBetween)).toContain('sleep')

    const after = await expectSettled(a, b, server)
    expectOnlySleepChanged(before, after)
    expectNoSleep(after)
  })
})
