import { act, render, screen } from '@testing-library/react-native'
import { currentScoringConfig, type PillarId } from '@tothe100/core-scoring'
import {
  addScoreChange,
  createCheckInRepository,
  createHealthNumbersRepository,
  createPeriodicAnswersRepository,
  createScoreSnapshotRepository,
  eraseHealthData,
  isScoreNumberGone,
  readScoreChanges,
  type CheckInAnswers,
  type CheckInSyncRecord,
  type ScoreChangeKind,
  type ScoreSnapshotRecord,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { newTestId, setUpAreasToAdd } from './areasToAddTestHarness'
import { addDays } from './checkInAnswers'
import { HomeScreen, ProgressScreen } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useCheckIn, useOnboarding, type CheckInContextValue } from './hooks'
import { emptyAnswers, emptyBaseline, emptyTobacco, parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import type { ScoreSnapshotStoreDependencies } from './scoreSnapshots'

// The score history (RF-223, SCO-001, SCO-002, RF-237; scoring spec 8.1): how the app writes, keeps and removes the daily
// scores. On the phone's own tables, over several starts of the app.

// Wednesday 2 December 2026. The review day is Sunday 29 November; setup finished on 20 November.
const today = '2026-12-02'
const yesterday = addDays(today, -1)
const reviewDay = '2026-11-29'
const at = (day: string) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), 15, 0)
const options = { updatedAt: at(today).toISOString(), newId: newTestId }

// Smoke-free, Family and friends, Body and Alcohol from the setup answers; Food and Mood from the check-ins: 6 areas, the
// fewest for a score. Health adds Activity and Sleep.
const six: Partial<OnboardingAnswers> = {
  profile: { ...emptyAnswers.profile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
  alcohol: 'yes',
}
const withHealth: Partial<OnboardingAnswers> = { ...six, healthConnection: 'connected' }
const withoutHeight = { ...six, profile: { ...six.profile!, heightCm: null } }

const dayAnswers: Partial<CheckInAnswers> = { mood: 3, drinks: 1, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }

type Phone = { steps: number | null; sleeps: boolean }
type App = Awaited<ReturnType<typeof setUpAreasToAdd>>

let db: SqlDatabase
let phone: Phone
let latest: CheckInContextValue | null = null
let account: ReturnType<typeof useOnboarding> | null = null
// Every stored score offered to Home while today's is worked out.
let offered: number[] = []
let open: (() => Promise<void>) | null = null

const Probe = () => {
  latest = useCheckIn()
  account = useOnboarding()
  if (latest.storedScore) offered.push(latest.storedScore.score)
  return null
}

const settle = async (ticks = 14) => {
  for (let tick = 0; tick < ticks; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
}
const close = async () => {
  await open?.()
  open = null
}

const healthApp = () => ({
  ...createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }),
  readDailySteps: async (range: { dateKeys: readonly string[] }) => range.dateKeys.map((date) => ({ date, steps: phone.steps })),
  readSleepSegments: async (range: { dateKeys: readonly string[] }) =>
    phone.sleeps
      ? range.dateKeys.map((date) => ({ start: new Date(`${addDays(date, -1)}T23:00:00`), end: new Date(`${date}T06:30:00`), kind: 'asleep' as const, sourceId: 'watch' }))
      : [],
})

type Start = { day?: string; stores?: Partial<ScoreSnapshotStoreDependencies>; prepare?: (app: App) => void; screens?: React.ReactNode }

// One start of the app on the phone's database. The start before it is closed.
const start = async ({ day = today, stores = {}, prepare = () => undefined, screens = null }: Start = {}) => {
  await close()
  latest = null
  offered = []
  const app = await setUpAreasToAdd({ restartOn: db, now: at(day), storesScores: stores, services: { healthAdapter: healthApp() } })
  prepare(app)
  const view = await render(<app.Providers><Probe />{screens}</app.Providers>)
  open = async () => void (await view.unmount())
  await settle()
  return app
}
const scoresOf = ({ scoreSnapshots }: App) => scoreSnapshots!

// A phone after setup, with check-ins for the 30 days up to `lastDay`.
const setUp = async ({ answers = six, lastDay = today, seed }: { answers?: Partial<OnboardingAnswers>; lastDay?: string; seed?: (database: SqlDatabase) => Promise<void> } = {}) => {
  const app = await setUpAreasToAdd({ onboarding: answers })
  db = app.db
  for (let back = 39; back >= 0; back -= 1) {
    const day = addDays(today, -back)
    if (day <= lastDay) await app.checkIns.saveAnswers(day, dayAnswers, { ...options, updatedAt: at(day).toISOString() })
  }
  await seed?.(db)
}
// Changed while the app is closed, as its own screens store it.
const changeAnswers = async (change: Partial<OnboardingAnswers>) => {
  const { answers } = (await db.getFirst<{ answers: string }>('SELECT answers FROM onboarding_state'))!
  await db.run('UPDATE onboarding_state SET answers = ?', [serializeAnswers({ ...parseAnswers(answers), ...change })])
}

const scores = () => createScoreSnapshotRepository(db)
const daysWithRow = async () => (await scores().listScoreSnapshots('2026-01-01', '2026-12-31')).map(({ day }) => day)
const rowOf = async (day: string): Promise<ScoreSnapshotRecord> => {
  const row = (await scores().listScoreSnapshots(day, day))[0]
  if (!row) throw new Error(`no row for ${day}`)
  return row
}
const areasOf = async (day: string) => Object.keys((await rowOf(day)).pillarFractions)
const rowFromPhoneB = (day: string, areas: Partial<Record<PillarId, number>> = { food: 0.5, sleep: 0.5, activity: 1, mood: 1, body: 1, purpose: 1 }) =>
  scores().putSyncRecords([
    { id: `b-${day}`, updatedAt: options.updatedAt, deleted: false, deviceId: 'phone-b', day, score: 88, measuredCount: Object.keys(areas).length, configVersion: currentScoringConfig.version, pillarFractions: areas },
  ])
const tombstonesOf = (day: string) => db.getAll('SELECT id FROM score_snapshots WHERE day = ? AND deleted = 1', [day])
const deleted = (kind: ScoreChangeKind, day: string) => db.transaction((transaction) => addScoreChange(transaction, { kind, day }))
const list = async () => (await readScoreChanges(db)).map(({ kind, day }) => `${kind} ${day}`)

const typedWeight = (day: string) => (database: SqlDatabase) =>
  createPeriodicAnswersRepository(database).saveAnswer({ answerType: 'weight', answeredOn: day, value: 74, itemAnswers: null }, options)
const purposeOn = (day: string) => (database: SqlDatabase) =>
  createPeriodicAnswersRepository(database).saveAnswer({ answerType: 'purpose', answeredOn: day, value: 8, itemAnswers: [4, 4] }, options)
// Storage puts it on the list in the same transaction.
const deleteWeight = async (day: string) => {
  const weight = (await createPeriodicAnswersRepository(db).listAnswersOf(['weight'])).find(({ answeredOn }) => answeredOn === day)!
  await createPeriodicAnswersRepository(db).deleteAnswer(weight.id, { updatedAt: options.updatedAt })
}

// Holds the next call until released.
const hold = <Args extends unknown[], Result>(call: (...args: Args) => Promise<Result>) => {
  let release = () => undefined as void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  return {
    release: () => release(),
    held: async (...args: Args) => {
      await gate
      return call(...args)
    },
  }
}

beforeEach(async () => {
  phone = { steps: 6000, sleeps: true }
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(async () => {
  await close()
  jest.restoreAllMocks()
})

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
    phone = { steps: null, sleeps: false }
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

describe('sleep times the person cleared', () => {
  const night = (day: string) => ({ sleepStart: new Date(`${addDays(day, -1)}T23:00:00`).toISOString(), sleepEnd: new Date(`${day}T06:30:00`).toISOString() })
  const noTimes = { sleepStart: null, sleepEnd: null }
  const saveNight = (days: readonly string[], times: Partial<CheckInAnswers> | ((day: string) => Partial<CheckInAnswers>)) => async (database: SqlDatabase) => {
    for (const day of days) await createCheckInRepository(database).saveAnswers(day, typeof times === 'function' ? times(day) : times, options)
  }
  // What the pull brings after the other phone changed the night.
  const pullNight = async (day: string, change: Partial<CheckInSyncRecord>) => {
    const checkIns = createCheckInRepository(db)
    const { id } = (await checkIns.loadDay(day))!
    const record = (await checkIns.getSyncRecords([id])).get(id)!
    await checkIns.putSyncRecords([{ ...record, deviceId: 'phone-b', ...change }])
  }
  // The fewest nights for Sleep.
  const fourNightsTo = (day: string) => [-3, -2, -1, 0].map((back) => addDays(day, back))

  it("today's: the number is gone, and so is today's row, without Health", async () => {
    // Without the alcohol answer and any drinks: 5 areas and Sleep.
    await setUp({ answers: { ...six, alcohol: null }, seed: saveNight(fourNightsTo(today), night) })
    await db.run('UPDATE checkins SET drinks = NULL')
    await start()
    expect(await areasOf(today)).toContain('sleep')
    expect((await rowOf(today)).measuredCount).toBe(6)
    await act(async () => latest!.answer(today, { ...noTimes, rested: null }))
    await settle()
    expect(latest!.score.status === 'ready' && latest!.score.result.score).toBeNull()
    expect(await daysWithRow()).toEqual([])
    await start()
    expect(await daysWithRow()).toEqual([])
  })

  it("yesterday's, on the other phone: yesterday loses Sleep and nothing else", async () => {
    await setUp({ seed: saveNight(fourNightsTo(yesterday), night) })
    await start({ day: yesterday })
    const before = (await rowOf(yesterday)).pillarFractions
    expect(before.sleep).toEqual(expect.any(Number))
    await pullNight(yesterday, { ...noTimes, sleepCleared: true })
    await start()
    const { sleep: _cleared, ...others } = before
    expect((await rowOf(yesterday)).pillarFractions).toEqual(others)
  })

  // Sleep came from Health, which is disconnected now.
  const disconnectAfterYesterday = async (seed?: (database: SqlDatabase) => Promise<void>) => {
    await setUp({ answers: withHealth, seed })
    await start({ day: yesterday })
    await changeAnswers({ healthConnection: null })
    return (await rowOf(yesterday)).pillarFractions.sleep
  }

  it('Health turned off and one of the 7 nights cleared: Sleep goes; a night before them changes nothing', async () => {
    const first = addDays(yesterday, -6)
    const eighth = addDays(yesterday, -7)
    const sleep = await disconnectAfterYesterday(saveNight([first, eighth], night))
    await saveNight([eighth], noTimes)(db)
    await start()
    expect((await rowOf(yesterday)).pillarFractions.sleep).toBe(sleep)
    await saveNight([first], noTimes)(db)
    await start()
    expect(await areasOf(yesterday)).not.toContain('sleep')
  })

  it('a night that never had times, here or on the other phone: Sleep stays', async () => {
    const sleep = await disconnectAfterYesterday()
    expect(sleep).toEqual(expect.any(Number))
    await saveNight([addDays(yesterday, -1)], noTimes)(db)
    await pullNight(yesterday, { ...noTimes, mood: 5 })
    await start()
    expect((await rowOf(yesterday)).pillarFractions.sleep).toBe(sleep)
  })

  it('cleared and then confirmed again, here or on the other phone: Sleep stays', async () => {
    const dayBefore = addDays(yesterday, -1)
    const sleep = await disconnectAfterYesterday(saveNight([dayBefore, yesterday], night))
    await saveNight([dayBefore], noTimes)(db)
    await saveNight([dayBefore], night)(db)
    await pullNight(yesterday, { ...noTimes, sleepCleared: true })
    await pullNight(yesterday, night(yesterday))
    await start()
    expect((await rowOf(yesterday)).pillarFractions.sleep).toBe(sleep)
  })

  describe('older days, the other phone, and after the app closed', () => {
    const older = addDays(today, -3)
    const cleared = { ...noTimes, sleepCleared: true }
    // Without the alcohol answer and any drinks Sleep is the sixth area, so a day without it has no score.
    const setUpSixWithSleep = async () => {
      await setUp({ answers: { ...six, alcohol: null }, seed: saveNight(fourNightsTo(older), night) })
      await db.run('UPDATE checkins SET drinks = NULL')
    }

    it('a night 3 days ago: every day since loses Sleep and nothing else, and the list is empty again', async () => {
      await setUp({ seed: saveNight([addDays(older, -3), addDays(older, -2), addDays(older, -1), older, addDays(older, 1)], night) })
      for (const day of [addDays(older, -1), older, addDays(older, 1), yesterday]) await start({ day })
      const before = await rowOf(older)
      const dayBefore = await rowOf(addDays(older, -1))
      expect(before.pillarFractions.sleep).toEqual(expect.any(Number))
      for (const day of [older, addDays(older, 1)]) await pullNight(day, cleared)
      expect(await list()).toEqual([`sleepCleared ${older}`, `sleepCleared ${addDays(older, 1)}`])
      await start()
      const { sleep: _cleared, ...others } = before.pillarFractions
      expect((await rowOf(older)).pillarFractions).toEqual(others)
      expect(await areasOf(addDays(older, 1))).not.toContain('sleep')
      expect(await rowOf(addDays(older, -1))).toEqual(dayBefore)
      expect(await list()).toEqual([])
    })

    it('pulled after that day was scored, app opened a day later: the day is scored again', async () => {
      const dayBefore = addDays(yesterday, -1)
      await setUp({ seed: saveNight(fourNightsTo(dayBefore), night) })
      await start({ day: dayBefore })
      await start({ day: yesterday })
      expect(await areasOf(dayBefore)).toContain('sleep')
      await pullNight(dayBefore, cleared)
      await start()
      expect(await areasOf(dayBefore)).not.toContain('sleep')
    })

    it('pulled while the app is open: older days, yesterday and today follow at once', async () => {
      await setUp({ seed: saveNight(fourNightsTo(older), night) })
      await start({ day: older })
      await start({ day: yesterday })
      const app = await start()
      for (const day of [older, yesterday, today]) expect(await areasOf(day)).toContain('sleep')
      await pullNight(older, cleared)
      // A score worked out before the check-ins are read again doesn't take it off the list.
      await act(async () => latest!.answer(today, { mood: 5 }))
      await settle()
      expect(await list()).toEqual([`sleepCleared ${older}`])
      await act(async () => app.checkInChanges.notify())
      await settle()
      for (const day of [older, yesterday, today]) expect(await areasOf(day)).not.toContain('sleep')
      expect(await list()).toEqual([])
    })

    it("another phone's rows below 6 areas go, an older one stays", async () => {
      await setUpSixWithSleep()
      const eighth = addDays(older, -1)
      for (const day of [eighth, older, yesterday, today]) await rowFromPhoneB(day)
      await start()
      expect(await daysWithRow()).toEqual([eighth, older, yesterday, today])
      await pullNight(older, cleared)
      await start()
      expect(await daysWithRow()).toEqual([eighth])
      expect(await list()).toEqual([])
    })

    it('the whole check-in deleted on the other phone, with Health turned off: Sleep goes', async () => {
      const dayBefore = addDays(yesterday, -1)
      await disconnectAfterYesterday(saveNight([dayBefore], night))
      expect(await areasOf(yesterday)).toContain('sleep')
      await pullNight(dayBefore, { ...noTimes, deleted: true })
      await start()
      expect(await areasOf(yesterday)).not.toContain('sleep')
    })

    it('cleared and then confirmed with other times: Sleep comes from the new ones', async () => {
      await setUp({ seed: saveNight(fourNightsTo(older), night) })
      await start({ day: older })
      const before = (await rowOf(older)).pillarFractions
      await pullNight(older, cleared)
      await pullNight(older, { ...night(older), sleepEnd: new Date(`${older}T00:30:00`).toISOString() })
      await start()
      const { sleep, ...others } = (await rowOf(older)).pillarFractions
      expect(sleep).toEqual(expect.any(Number))
      expect(sleep).not.toBe(before.sleep)
      expect({ ...others, sleep: before.sleep }).toEqual(before)
      expect(await list()).toEqual([])
    })

    it("cleared and then confirmed again: no proof against another phone's row", async () => {
      await setUp({ answers: withoutHeight, seed: saveNight(fourNightsTo(older), night) })
      await db.run('UPDATE checkins SET drinks = NULL')
      await changeAnswers({ alcohol: null })
      for (const day of [older, today]) await rowFromPhoneB(day)
      await pullNight(older, cleared)
      await pullNight(older, night(older))
      await start()
      expect(await daysWithRow()).toEqual([older, today])
      expect(await list()).toEqual([])
    })
  })
})

describe('the list of changes to follow', () => {
  const weighed = addDays(today, -6)
  const weighedAnswers = { ...six, profile: { ...six.profile!, weightKg: null } }
  // Body comes from one typed weight, Purpose makes a seventh area, so a day without Body still has a score.
  const seedTwoDays = async () => {
    await setUp({ answers: weighedAnswers, seed: async (database) => {
      await typedWeight(weighed)(database)
      await purposeOn(addDays(today, -10))(database)
    } })
    for (const day of [yesterday, today]) await start({ day })
    expect(await areasOf(yesterday)).toContain('body')
  }
  const savedDays = (app: App) => jest.spyOn(scoresOf(app), 'save')

  it("31: a past day's write fails, then today's: the change waits, and the next pass finishes it", async () => {
    await seedTwoDays()
    await deleteWeight(weighed)
    await start({ prepare: (app) => void savedDays(app).mockRejectedValueOnce(new Error('disk')) })
    expect(await areasOf(yesterday)).toContain('body')
    expect(await areasOf(today)).not.toContain('body')
    expect(await list()).toEqual([`weightDeleted ${weighed}`])
    await act(async () => latest!.answer(today, { mood: 4 }))
    await settle()
    expect(await areasOf(yesterday)).not.toContain('body')
    expect(await list()).toEqual([])
  })

  it("31: today's write fails: the change waits too", async () => {
    await seedTwoDays()
    await deleteWeight(weighed)
    await start({ prepare: (app) => void jest.spyOn(app.scoreRepository, 'saveShownScore').mockRejectedValueOnce(new Error('disk')) })
    expect(await areasOf(yesterday)).not.toContain('body')
    expect(await list()).toEqual([`weightDeleted ${weighed}`])
    await act(async () => latest!.answer(today, { mood: 4 }))
    await settle()
    expect(await list()).toEqual([])
  })

  it('32: added again while a pass runs: it stays', async () => {
    await seedTwoDays()
    await deleteWeight(weighed)
    let release = () => undefined as void
    await start({
      prepare: (app) => {
        const { held, release: open } = hold(scoresOf(app).save)
        release = open
        savedDays(app).mockImplementationOnce(held)
      },
    })
    await deleted('weightDeleted', weighed)
    release()
    await settle()
    expect(await areasOf(yesterday)).not.toContain('body')
    expect(await list()).toEqual([`weightDeleted ${weighed}`])
  })

  it('33: once followed, the next tap writes no past day, and the next start only yesterday', async () => {
    await seedTwoDays()
    await deleteWeight(weighed)
    const app = await start()
    expect(await list()).toEqual([])
    const save = savedDays(app)
    await act(async () => latest!.answer(today, { mood: 5 }))
    await settle()
    expect(save).not.toHaveBeenCalled()
    let saveAtNextStart: jest.SpyInstance | null = null
    await start({ prepare: (next) => void (saveAtNextStart = savedDays(next)) })
    expect(saveAtNextStart!.mock.calls.map(([day]) => day)).toEqual([yesterday])
  })

  it('34: a health erase removes it, and a pass that runs during the erase writes and removes nothing', async () => {
    await seedTwoDays()
    await deleteWeight(weighed)
    let release = () => undefined as void
    await start({
      prepare: (app) => {
        const { held, release: open } = hold(scoresOf(app).noteAnswers)
        release = open
        jest.spyOn(scoresOf(app), 'noteAnswers').mockImplementationOnce(held)
      },
    })
    await eraseHealthData(db, { at: options.updatedAt, serverErasePending: false })
    const after = await db.getAll('SELECT * FROM score_snapshots')
    expect(await list()).toEqual([])
    release()
    await settle()
    expect(await db.getAll('SELECT * FROM score_snapshots')).toEqual(after)
    expect(await list()).toEqual([])
  })

  describe('37: the readings are read again during a pass', () => {
    // Body is the sixth area, so without it the rows would go; a reading is saved while the pass waits, and can't be read.
    const seedSixth = async () => {
      await setUp({ answers: weighedAnswers, seed: typedWeight(weighed) })
      for (const day of [yesterday, today]) await start({ day })
      await deleteWeight(weighed)
    }
    const replaceReadings = async (app: App) => {
      jest.spyOn(app.readings, 'listReadings').mockRejectedValue(new Error('disk'))
      await createHealthNumbersRepository(db).insertReading({ numberType: 'blood_pressure', value: 131, valueSecondary: 83, unit: 'mmHg', measuredOn: yesterday, inTargetRange: 'yes', source: 'manual' }, options)
      await act(async () => app.readingChanges.notify())
      await settle()
    }

    it('before the past days: no row is written or removed, and the change waits', async () => {
      await seedSixth()
      let release = () => undefined as void
      const app = await start({
        prepare: (next) => {
          const { held, release: open } = hold(scoresOf(next).noteAnswers)
          release = open
          jest.spyOn(scoresOf(next), 'noteAnswers').mockImplementationOnce(held)
        },
      })
      await replaceReadings(app)
      release()
      await settle()
      expect(await daysWithRow()).toEqual([yesterday, today])
      expect(await list()).toEqual([`weightDeleted ${weighed}`, `readingArrived ${today}`])
    })

    // The next read of that day's row waits until released.
    const holdRowOf = (heldDay: string) => {
      const state = { isHeld: false, release: () => undefined as void }
      const prepare = ({ scoreRepository }: App) => {
        const read = scoreRepository.listScoreSnapshots
        const { held, release } = hold(read)
        state.release = release
        jest.spyOn(scoreRepository, 'listScoreSnapshots').mockImplementation(async (from, to) => {
          if (state.isHeld || from !== heldDay || to !== heldDay) return read(from, to)
          state.isHeld = true
          return held(from, to)
        })
      }
      return { state, prepare }
    }

    it("while yesterday's row is looked at: it stays, and the change waits", async () => {
      await seedSixth()
      const { state, prepare } = holdRowOf(yesterday)
      const app = await start({ prepare })
      expect(state.isHeld).toBe(true)
      await replaceReadings(app)
      state.release()
      await settle()
      expect(await daysWithRow()).toEqual([yesterday, today])
      expect(await list()).toEqual([`weightDeleted ${weighed}`, `readingArrived ${today}`])
    })

    it("while today's row is looked at: it stays", async () => {
      await setUp()
      await start()
      await db.run('UPDATE profile SET height_cm = NULL')
      const { state, prepare } = holdRowOf(today)
      const app = await start({ prepare })
      expect(state.isHeld).toBe(true)
      await replaceReadings(app)
      state.release()
      await settle()
      expect(await daysWithRow()).toEqual([today])
    })
  })

  describe('a list that cannot be read', () => {
    const breakList = () => db.run("INSERT INTO sync_state (key, value) VALUES ('scoreSnapshots.changes', 'not json') ON CONFLICT (key) DO UPDATE SET value = excluded.value")

    it("lowers and removes no row another phone wrote; this phone's own rows are worked out again, 7 days back at most", async () => {
      await setUp({ answers: withoutHeight, seed: purposeOn(addDays(today, -20)) })
      const own = addDays(today, -3)
      const old = addDays(today, -8)
      for (const day of [old, own]) await start({ day })
      await db.run("UPDATE score_snapshots SET pillar_fractions = json_set(pillar_fractions, '$.body', 1), measured_count = 7")
      const oldBefore = await rowOf(old)
      for (const day of [addDays(today, -2), yesterday, today]) await rowFromPhoneB(day)
      const others = await Promise.all([addDays(today, -2), yesterday].map(rowOf))
      // Body isn't measured here any more, and the height was changed today: without the list the row keeps it.
      await breakList()
      await start()
      expect(await areasOf(own)).not.toContain('body')
      expect(await rowOf(old)).toEqual(oldBefore)
      expect(await rowOf(addDays(today, -2))).toEqual(others[0])
      expect(await daysWithRow()).toEqual([old, own, addDays(today, -2), yesterday, today])
      // Every start scores yesterday again; the unreadable list alone may not take its row.
      expect((await rowOf(yesterday)).score).toEqual(expect.any(Number))
      expect((await list()).filter((entry) => !entry.startsWith('reading'))).toEqual([])
    })

    it("a night may have been cleared: with Health turned off, only this phone's own rows lose Sleep", async () => {
      await setUp({ answers: withHealth })
      const own = addDays(today, -3)
      const other = addDays(today, -2)
      await start({ day: own })
      await rowFromPhoneB(other)
      const before = await rowOf(other)
      await changeAnswers({ healthConnection: null })
      await breakList()
      await start()
      expect(await areasOf(own)).not.toContain('sleep')
      expect(await rowOf(other)).toEqual(before)
    })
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
