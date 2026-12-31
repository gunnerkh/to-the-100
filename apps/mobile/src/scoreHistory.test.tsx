import { act, screen } from '@testing-library/react-native'
import { isScoreNumberGone, type SqlDatabase } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { HomeScreen, ProgressScreen } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { type OnboardingAnswers } from './onboardingAnswers'
import {
  account,
  areasOf,
  changeAnswers,
  daysWithRow,
  db,
  deleted,
  deleteWeight,
  hold,
  latest,
  list,
  offered,
  options,
  phone,
  purposeOn,
  reviewDay,
  rowFromPhoneB,
  rowOf,
  scores,
  settle,
  setUp,
  setUpScoreHistoryTests,
  six,
  start,
  today,
  tombstonesOf,
  typedWeight,
  withHealth,
  withoutHeight,
  yesterday,
} from './scoreHistoryOnePhoneTestHarness'

// The score history (RF-223, SCO-001, SCO-002, RF-237; scoring spec 8.1): how the app writes, keeps and removes the daily
// scores. On the phone's own tables, over several starts of the app.
setUpScoreHistoryTests()

describe('a past day without a row stays empty', () => {
  it('1: the sixth area answered today, two starts: only today has a score', async () => {
    await setUp({ answers: { ...six, alcohol: null } })
    await start({ day: yesterday })
    expect(await daysWithRow()).toEqual([])
    await start()
    await act(async () => account!.update((current) => ({ ...current, alcohol: 'yes' })))
    await settle()
    expect(await daysWithRow()).toEqual([today])
    await start()
    expect(await daysWithRow()).toEqual([today])
  })

  it('2: a removed row does not come back at the next start', async () => {
    await setUp()
    await start({ day: yesterday })
    await start()
    expect(await daysWithRow()).toEqual([yesterday, today])
    await scores().removeScoreSnapshot(yesterday, { updatedAt: options.updatedAt, deviceId: 'phone-a', changes: [], canRemove: true })
    await start()
    expect(await daysWithRow()).toEqual([today])
  })

  it('3: a late food answer for it writes none', async () => {
    await setUp()
    await start()
    await act(async () => latest!.answer(addDays(today, -2), { goodGroups: ['vegetables'] }))
    await settle()
    expect(await daysWithRow()).toEqual([today])
  })
})

describe('a score that has no number any more', () => {
  const setHeight = async (heightCm: number | null) => {
    await act(async () => void (await account!.editProfile({ heightCm })))
    await settle()
  }

  it("4: height removed today: today's row is removed, and the next start shows no old number", async () => {
    await setUp()
    await start({ day: yesterday })
    await start()
    const before = await rowOf(yesterday)
    await setHeight(null)
    expect(latest!.score.status === 'ready' && latest!.score.result.score).toBeNull()
    expect(await tombstonesOf(today)).toHaveLength(1)
    expect(await isScoreNumberGone(db)).toBe(true)
    // A changed answer counts from the day it is given.
    expect(await rowOf(yesterday)).toEqual(before)
    await start()
    expect(offered).toEqual([])
    expect(await daysWithRow()).toEqual([yesterday])
  })

  it('the number is back later that day: a new row, offered at the next start', async () => {
    await setUp()
    await start()
    await setHeight(null)
    await setHeight(175)
    expect(await daysWithRow()).toEqual([today])
    await start()
    expect(new Set(offered)).toEqual(new Set([(await rowOf(today)).score]))
  })

  it("6: another phone's row stays, while nothing was deleted", async () => {
    await setUp({ answers: withoutHeight })
    await rowFromPhoneB(yesterday)
    await rowFromPhoneB(today)
    await start()
    await act(async () => latest!.answer(yesterday, { mood: 5 }))
    await settle()
    expect(await daysWithRow()).toEqual([yesterday, today])
  })

  it("7: another phone's row goes when a deletion covers the day", async () => {
    await setUp({ answers: withoutHeight })
    await rowFromPhoneB(addDays(today, -9))
    await rowFromPhoneB(yesterday)
    await rowFromPhoneB(today)
    await deleted('weightDeleted', addDays(today, -2))
    await start()
    expect(await daysWithRow()).toEqual([addDays(today, -9)])
    expect(await list()).toEqual([])
  })

  it('8: it stays while the weekly answers load, and then follows them', async () => {
    await setUp({ answers: withoutHeight, seed: purposeOn(reviewDay) })
    await start()
    const before = await rowOf(today)
    // Removed while the app was closed: the area is gone once the answers are read, not before.
    await db.run("DELETE FROM periodic_answers WHERE answer_type = 'purpose'")

    let release = () => undefined as void
    await start({
      prepare: ({ weekly }) => {
        const { held, release: open } = hold(weekly.load)
        release = open
        jest.spyOn(weekly, 'load').mockImplementation(held)
      },
    })
    expect(latest!.score.status === 'ready' && latest!.score.result.score).toBeNull()
    expect(await rowOf(today)).toEqual(before)
    expect(await isScoreNumberGone(db)).toBe(false)
    release()
    await settle()
    expect(await isScoreNumberGone(db)).toBe(true)
  })

  it('it stays while the setup weight and close people move to the weekly answers (the one-time copy)', async () => {
    await setUp()
    await start({ day: yesterday })
    const app = await start()
    const before = await rowOf(today)
    const yesterdayBefore = await rowOf(yesterday)
    expect(await app.setupAnswers.settleSetupAnswers(options)).toBe('copied')
    const { held, release } = hold(app.weekly.load)
    jest.spyOn(app.weekly, 'load').mockImplementation(held)
    // The setup answers are read again without them, before the weekly answers are read again with them.
    await act(async () => {
      app.weeklyChanges.notify()
      app.setupAnswersChanges.notify()
    })
    await settle()
    expect(latest!.score.status === 'ready' && latest!.score.result.score).toBeNull()
    await act(async () => latest!.answer(yesterday, { mood: 5 }))
    await settle()
    expect(await isScoreNumberGone(db)).toBe(false)
    expect(await daysWithRow()).toEqual([yesterday, today])
    release()
    await settle()
    // Yesterday's late answer is followed now, with its Body and Family and friends.
    const { pillarFractions } = await rowOf(yesterday)
    expect(pillarFractions).toEqual({ ...yesterdayBefore.pillarFractions, mood: pillarFractions.mood })
    expect(pillarFractions.mood).toBeGreaterThan(yesterdayBefore.pillarFractions.mood!)
    expect(await tombstonesOf(today)).toEqual([])
    expect((await rowOf(today)).id).toBe(before.id)
  })

  it('8: it stays before the first full pull, also when something was deleted; the list waits', async () => {
    await setUp()
    await start({ day: yesterday })
    await start()
    await db.run('UPDATE profile SET height_cm = NULL')
    await deleted('weightDeleted', addDays(today, -2))
    let hasPulled = false
    await start({ stores: { hasFinishedFirstPull: async () => hasPulled } })
    expect(latest!.score.status === 'ready' && latest!.score.result.score).toBeNull()
    expect(await daysWithRow()).toEqual([yesterday, today])
    expect(await list()).toEqual([`weightDeleted ${addDays(today, -2)}`])
    hasPulled = true
    await act(async () => latest!.answer(today, { mood: 4 }))
    await settle()
    expect(await daysWithRow()).not.toContain(today)
    expect(await list()).toEqual([])
  })
})

describe('Health turned off or disconnected', () => {
  const threeDaysAgo = addDays(today, -3)
  // Rows for the last days and today, with Health.
  const seedDays = async ({ answers = withHealth, seed, days = [threeDaysAgo, addDays(today, -2), yesterday, today] }: { answers?: Partial<OnboardingAnswers>; seed?: (database: SqlDatabase) => Promise<void>; days?: string[] } = {}) => {
    await setUp({ answers, seed })
    for (const day of days) await start({ day })
    expect(await areasOf(days.at(-1)!)).toEqual(expect.arrayContaining(['activity', 'sleep']))
    return new Map(await Promise.all(days.map(async (day) => [day, await rowOf(day)] as const)))
  }

  it('9: no steps any more, sleep still there: yesterday keeps its 8 areas, today has 7', async () => {
    const before = await seedDays()
    expect(before.get(yesterday)).toMatchObject({ measuredCount: 8 })
    phone.steps = null
    await start()
    expect(await rowOf(yesterday)).toEqual(before.get(yesterday))
    expect(await rowOf(today)).toMatchObject({ measuredCount: 7 })
    expect(await areasOf(today)).not.toContain('activity')
  })

  it('10: disconnected: yesterday stays as it was', async () => {
    const before = await seedDays()
    await changeAnswers({ healthConnection: null })
    await start()
    expect(latest!.health).toBeNull()
    expect(await rowOf(yesterday)).toEqual(before.get(yesterday))
    expect(await rowOf(today)).toMatchObject({ measuredCount: 6 })
  })

  it('11: a late food answer changes Food and keeps Activity, also 3 days back', async () => {
    const before = await seedDays()
    phone.steps = null
    await start()
    for (const day of [threeDaysAgo, yesterday]) await act(async () => latest!.answer(day, { goodGroups: [] }))
    await settle()
    for (const day of [threeDaysAgo, yesterday]) {
      const { pillarFractions } = await rowOf(day)
      expect(pillarFractions.food).not.toBe(before.get(day)!.pillarFractions.food)
      expect(pillarFractions).toEqual({ ...before.get(day)!.pillarFractions, food: pillarFractions.food })
    }
  })

  it('11: a late review changes Family and friends and keeps Activity', async () => {
    const before = await seedDays({ days: [addDays(today, -2), yesterday, today] })
    phone.steps = null
    const app = await start()
    for (const weekStart of ['2026-11-16', '2026-11-23']) await app.weekly.saveWeeklyAnswers(weekStart, { socialDays: 0 })
    await act(async () => app.weeklyChanges.notify())
    await settle()
    for (const day of [addDays(today, -2), yesterday]) {
      const { pillarFractions } = await rowOf(day)
      expect(pillarFractions.familyFriends).not.toBe(before.get(day)!.pillarFractions.familyFriends)
      expect(pillarFractions).toEqual({ ...before.get(day)!.pillarFractions, familyFriends: pillarFractions.familyFriends })
    }
  })

  it('12: nothing from Health at all, 4 loads over 3 days: no past day changes', async () => {
    const before = await seedDays({ days: [addDays(today, -4), threeDaysAgo] })
    Object.assign(phone, { steps: null, sleeps: false })
    for (const day of [addDays(today, -2), addDays(today, -2), yesterday, today]) await start({ day })
    for (const day of [addDays(today, -4), threeDaysAgo]) expect(await rowOf(day)).toEqual(before.get(day))
  })

  it('13: late steps still change yesterday', async () => {
    const before = await seedDays()
    phone.steps = 9000
    await start()
    const after = await rowOf(yesterday)
    expect(after.pillarFractions.activity).toBeGreaterThan(before.get(yesterday)!.pillarFractions.activity!)
  })

  it("15: no steps, and yesterday's only weight deleted: Activity stays, Body goes", async () => {
    const weighed = addDays(today, -6)
    await seedDays({ answers: { ...withHealth, profile: { ...six.profile!, weightKg: null } }, seed: typedWeight(weighed) })
    expect(await areasOf(yesterday)).toContain('body')
    phone.steps = null
    await deleteWeight(weighed)
    await start()
    for (const day of [threeDaysAgo, yesterday]) {
      expect(await areasOf(day)).toContain('activity')
      expect(await areasOf(day)).not.toContain('body')
    }
    expect(await list()).toEqual([])
  })

  // Dr. Fatima's three conditions for keeping today's earlier number (28 December 2026).
  const fourAndHealth: Partial<OnboardingAnswers> = { ...withHealth, alcohol: null, profile: { ...six.profile!, weightKg: null } }
  const weighed = addDays(today, -6)
  // Exactly 7 areas with Health (Smoke-free, Family, Food, Mood, Body, Activity, Sleep), 5 without.
  const disconnectToday = async (day = today) => {
    await setUp({ answers: fourAndHealth, seed: typedWeight(weighed) })
    await start({ day })
    const before = await rowOf(day)
    expect(before.measuredCount).toBe(7)
    await changeAnswers({ healthConnection: null })
    return before
  }

  it("today's earlier number stays when only Health is missing", async () => {
    const before = await disconnectToday()
    await start()
    expect(latest!.score.status === 'ready' && latest!.score.result.score).toBeNull()
    expect(await rowOf(today)).toEqual(before)
  })

  it('it goes when the areas would not be enough with Health either', async () => {
    await disconnectToday()
    // Without Food and Mood, Activity and Sleep would only make 5.
    await db.run('DELETE FROM checkins')
    await start()
    expect(await daysWithRow()).toEqual([])
  })

  it("condition 1: a deletion wins, also together with Health turned off: today's row is removed for good", async () => {
    await disconnectToday()
    await deleteWeight(weighed)
    await start()
    expect(await tombstonesOf(today)).toHaveLength(1)
    expect(await daysWithRow()).toEqual([])
    await start()
    expect(await daysWithRow()).toEqual([])
  })

  it('condition 2: Progress shows the kept number, and hides it with the health consent off', async () => {
    // The kept number is the review day's, so a day later it is in the list of past weeks.
    const before = await disconnectToday(reviewDay)
    await start({ day: reviewDay })
    expect(await rowOf(reviewDay)).toEqual(before)
    const progress = <ProgressScreen onOpen={jest.fn()} refreshKey={0} />
    await start({ day: addDays(reviewDay, 1), screens: progress })
    expect(screen.getByText(String(before.score))).toBeOnTheScreen()

    await storeHealthDecision(db, { granted: false })
    await start({ day: addDays(reviewDay, 1), screens: progress })
    expect(screen.queryByText(String(before.score))).toBeNull()
  })

  it('condition 3: Home never shows the kept number as the current score', async () => {
    const before = await disconnectToday()
    const home = <HomeScreen onOpen={jest.fn()} />
    await start({ screens: home })
    expect(await rowOf(today)).toEqual(before)
    await start({ screens: home })
    expect(offered).toEqual([])
    expect(screen.getByTestId('home.score.state.building')).toBeOnTheScreen()
    expect(screen.queryByText(String(before.score))).toBeNull()
  })
})

describe('changed answers and the first pull', () => {
  it('no answer is noted before the first full pull is finished', async () => {
    await setUp()
    const noted = () => db.getFirst("SELECT value FROM sync_state WHERE key = 'scoreSnapshots.answers'")
    let hasPulled = false
    await start({ stores: { hasFinishedFirstPull: async () => hasPulled } })
    expect(await noted()).toBeNull()
    await start({ stores: { hasFinishedFirstPull: async () => Promise.reject(new Error('disk')) } })
    expect(await noted()).toBeNull()
    hasPulled = true
    await start({ stores: { hasFinishedFirstPull: async () => hasPulled } })
    expect(await noted()).not.toBeNull()
  })
})

describe('Home after a deletion removed a row', () => {
  const weighed = addDays(today, -10)
  const answers = { ...six, profile: { ...six.profile!, weightKg: null } }
  const home = <HomeScreen onOpen={jest.fn()} />

  it("the review day's row: Home shows the waiting line and no comparison", async () => {
    await setUp({ answers, seed: typedWeight(weighed) })
    for (const day of [reviewDay, yesterday, today]) await start({ day })
    await start({ screens: home })
    expect(screen.getByTestId('home.score.status')).toHaveTextContent(/last week/)

    await deleteWeight(weighed)
    // Purpose is answered today, so today still has a score.
    await purposeOn(today)(db)
    await start({ screens: home })
    expect(await daysWithRow()).toEqual([today])
    expect(screen.getByTestId('home.score.status')).toHaveTextContent('First comparison after your review on Sunday')
  })

  it('the earliest row: the baseline still starts on the onboarding day, never later', async () => {
    // Four days after setup: in the baseline week.
    const day = '2026-11-23'
    await setUp({ answers, seed: typedWeight('2026-11-20') })
    for (const other of ['2026-11-20', day]) await start({ day: other })
    await start({ day, screens: home })
    expect(screen.getByTestId('home.score.status')).toHaveTextContent('Building your baseline · day 4 of 7')
    await deleteWeight('2026-11-20')
    await purposeOn(day)(db)
    await start({ day, screens: home })
    expect(await daysWithRow()).toEqual([day])
    expect(screen.getByTestId('home.score.status')).toHaveTextContent('Building your baseline · day 4 of 7')
  })
})
