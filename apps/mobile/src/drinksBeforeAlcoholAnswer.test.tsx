import { act, screen } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'
import { createCheckInRepository, createFoodDayRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { CheckInSheet } from './components'
import { useCheckIn } from './hooks'
import type { AlcoholAnswer } from './onboardingAnswers'
import { account, db, latest, list, options, rowOf, setUp, setUpScoreHistoryTests, settle, start, today, withHealth, yesterday } from './scoreHistoryOnePhoneTestHarness'

// RF-214 (scoring spec 6.8, step 1 ruling 5.10): wine logged while the alcohol question had no answer counts once it is answered.

/** The Alcohol points of every score the screens were given, in order; null is not measured. */
let shown: (number | null)[] = []

const Watch = () => {
  const { score } = useCheckIn()
  const alcohol = score.status === 'ready' ? score.result.pillars.find(({ id }) => id === 'alcohol') : undefined
  if (alcohol) shown.push(alcohol.measured ? alcohol.earned : null)
  return null
}

const logWine = async (database: SqlDatabase, day: string) =>
  void (await createFoodDayRepository(database).addLog(day, { goodGroups: [], limitGroups: [], alcoholGrams: 18, source: 'photo' }, options))

// The alcohol question was skipped, so the check-ins have no drinks answers.
const setUpSkipped = (loggedDays: readonly string[], ownAnswers: Readonly<Record<string, number>> = {}, alcohol: AlcoholAnswer | null = null) =>
  setUp({
    answers: { ...withHealth, alcohol },
    seed: async (database) => {
      await database.run('UPDATE checkins SET drinks = NULL')
      for (const [day, drinks] of Object.entries(ownAnswers)) await createCheckInRepository(database).saveAnswers(day, { drinks }, options)
      for (const day of loggedDays) await logWine(database, day)
    },
  })

const giveAnswer = async (alcohol: AlcoholAnswer) => {
  await act(async () => void (await account!.saveAnswer((answers) => ({ ...answers, alcohol }))))
  await settle()
}

const storedDrinks = (day: string) => createCheckInRepository(db).loadDay(day)

setUpScoreHistoryTests()

beforeEach(() => {
  shown = []
})

it.each(['noOrRarely', 'yes'] as const)('wine yesterday, then "%s": not measured, and never points, not even for a moment', async (alcohol) => {
  await setUpSkipped([yesterday])
  await start({ screens: <Watch /> })
  await giveAnswer(alcohol)
  expect(latest!.answersFor(yesterday)).toMatchObject({ drinks: 2, drinksFromLog: true })
  expect(account!.answers.alcohol).toBe(alcohol)
  expect(shown.length).toBeGreaterThan(0)
  expect(new Set(shown)).toEqual(new Set([null]))
})

it('without logged drinks "No or rarely" gives the full points at once', async () => {
  await setUpSkipped([])
  await start({ screens: <Watch /> })
  await giveAnswer('noOrRarely')
  expect(shown.at(-1)).toBe(6)
})

const tapQuickly = async (taps: readonly AlcoholAnswer[]) => {
  await act(async () => void (await Promise.all(taps.map((alcohol) => account!.saveAnswer((answers) => ({ ...answers, alcohol }))))))
  await settle()
}

it('changed a few times right away: the filled-in day counts', async () => {
  await setUpSkipped([yesterday])
  await start({ screens: <Watch /> })
  await tapQuickly(['yes', 'noOrRarely', 'yes', 'noOrRarely'])
  expect(latest!.answersFor(yesterday)?.drinks).toBe(2)
  expect(new Set(shown)).toEqual(new Set([null]))
})

it('"Yes" and back to the saved "No or rarely" right away: the check-in is read again', async () => {
  await setUpSkipped([yesterday], {}, 'noOrRarely')
  await start({ screens: <Watch /> })
  await tapQuickly(['yes', 'noOrRarely'])
  expect(latest!.answersFor(yesterday)?.drinks).toBe(2)
  expect(shown.at(-1)).toBeNull()
})

it('a "None" the person tapped stays, and gives the full points', async () => {
  await setUpSkipped([yesterday], { [yesterday]: 0 })
  await start({ screens: <Watch /> })
  await giveAnswer('noOrRarely')
  expect(await storedDrinks(yesterday)).toMatchObject({ drinks: 0 })
  expect((await storedDrinks(yesterday))?.drinksFromLog).toBeUndefined()
  expect(shown.at(-1)).toBe(6)
})

it('6 days ago is filled in, 7 days ago is not', async () => {
  await setUpSkipped([addDays(today, -6), addDays(today, -7)])
  await start()
  await giveAnswer('noOrRarely')
  expect(await storedDrinks(addDays(today, -6))).toMatchObject({ drinks: 2, drinksFromLog: true })
  expect((await storedDrinks(addDays(today, -7)))?.drinks).toBeNull()
})

it("yesterday's saved score stays, also after the next start", async () => {
  await setUpSkipped([yesterday])
  await start({ day: yesterday })
  await start()
  const before = await rowOf(yesterday)
  await giveAnswer('noOrRarely')
  expect(await list()).toEqual([])
  await start()
  await start()
  const after = await rowOf(yesterday)
  expect(after.score).toBe(before.score)
  expect(after.pillarFractions).toEqual(before.pillarFractions)
  expect(after.pillarFractions).not.toHaveProperty('alcohol')
})

it('a "no" to the agreement between the tap and the save: nothing is stored, and no points show', async () => {
  await setUpSkipped([yesterday])
  await start({ screens: <Watch /> })
  await db.run('UPDATE consents SET granted = 0')
  await act(async () => void (await account!.saveAnswer((answers) => ({ ...answers, alcohol: 'noOrRarely' })).catch(() => false)))
  await settle()
  expect(account!.answers.alcohol).toBeNull()
  expect((await storedDrinks(yesterday))?.drinks).toBeNull()
  expect(new Set(shown)).toEqual(new Set([null]))
})

it('a save that fails gives no points', async () => {
  await setUpSkipped([yesterday])
  await start({ screens: <Watch /> })
  await db.run("CREATE TRIGGER stop_here BEFORE UPDATE ON checkins BEGIN SELECT RAISE(ABORT, 'stopped'); END")
  await giveAnswer('noOrRarely')
  await db.run('DROP TRIGGER stop_here')
  expect((await storedDrinks(yesterday))?.drinks).toBeNull()
  expect(account!.answers.alcohol).toBeNull()
  expect(new Set(shown)).toEqual(new Set([null]))
})

it('the number shows in the morning, on "Alcohol yesterday"', async () => {
  await setUpSkipped([yesterday])
  const morning = new Date(2026, 11, 2, 8, 0)
  const openCheckIn = () => start({ now: morning, screens: <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} /> })
  await openCheckIn()
  expect(screen.queryByText('Alcohol yesterday')).toBeNull()
  await giveAnswer('noOrRarely')
  await openCheckIn()
  expect(screen.getByText('Alcohol yesterday')).toBeTruthy()
  expect(latest!.answersFor(yesterday)).toMatchObject({ drinks: 2, drinksFromLog: true })
})

describe('the check-ins cannot be read after the answer is saved', () => {
  // Wine yesterday and "None" on the other days: with "Yes" the area has points for 2 drinks in the week.
  const ownNone = Object.fromEntries([0, 2, 3, 4, 5, 6].map((back) => [addDays(today, -back), 0]))
  let appListeners: ((state: AppStateStatus) => void)[] = []
  let isFailing = true
  let reads = 0

  const answerWithFailingReads = async () => {
    await setUpSkipped([yesterday], ownNone)
    const app = await start({ screens: <Watch /> })
    const { listDays } = app.checkIns
    jest.spyOn(app.checkIns, 'listDays').mockImplementation(async (...range) => {
      reads += 1
      if (isFailing) throw new Error('database is locked')
      return listDays(...range)
    })
    await giveAnswer('yes')
    expect(await storedDrinks(yesterday)).toMatchObject({ drinks: 2, drinksFromLog: true })
    expect(new Set(shown)).toEqual(new Set([null]))
    return app
  }
  const pull = async (app: Awaited<ReturnType<typeof start>>) => {
    await act(async () => app.checkInChanges.notify())
    await settle()
  }
  const comeBack = async () => {
    await act(async () => appListeners.forEach((listener) => listener('active')))
    await settle()
  }
  // The points a full load gives.
  const pointsAfterRestart = async () => {
    await start({ screens: <Watch /> })
    return shown.at(-1)
  }

  beforeEach(() => {
    appListeners = []
    isFailing = true
    reads = 0
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      const added = listener as (state: AppStateStatus) => void
      appListeners.push(added)
      return { remove: () => void (appListeners = appListeners.filter((other) => other !== added)) } as ReturnType<typeof AppState.addEventListener>
    })
  })
  afterEach(() => jest.restoreAllMocks())

  it.each(['the next pull', 'coming back to the app'])('%s: read again, and the score uses the new answer with the filled-in drinks', async (moment) => {
    const app = await answerWithFailingReads()
    isFailing = false
    shown = []
    await (moment === 'the next pull' ? pull(app) : comeBack())
    expect(latest!.answersFor(yesterday)).toMatchObject({ drinks: 2, drinksFromLog: true })
    const points = shown.at(-1)
    expect(points).toEqual(expect.any(Number))
    // Never the new answer with the old days.
    expect(new Set(shown)).toEqual(new Set([null, points]))
    expect(points).toBe(await pointsAfterRestart())
  })

  it('reading keeps failing: one try each time, no loop, and the old score stays', async () => {
    const app = await answerWithFailingReads()
    expect(reads).toBe(1)
    await settle()
    expect(reads).toBe(1)
    await comeBack()
    expect(reads).toBe(2)
    await pull(app)
    expect(reads).toBe(3)
    expect(new Set(shown)).toEqual(new Set([null]))
  })

  it('a pull that started before the answer was saved does not let the score follow with its old days', async () => {
    await setUpSkipped([yesterday], ownNone)
    const app = await start({ screens: <Watch /> })
    const { listDays } = app.checkIns
    let finishOldRead = () => undefined as void
    const gate = new Promise<void>((resolve) => void (finishOldRead = resolve))
    jest.spyOn(app.checkIns, 'listDays').mockImplementation(async (...range) => {
      reads += 1
      if (reads === 2) throw new Error('database is locked')
      const isOldRead = reads === 1
      const days = await listDays(...range)
      if (isOldRead) await gate
      return days
    })
    await act(async () => app.checkInChanges.notify())
    await settle(2)
    await giveAnswer('yes')
    shown = []
    await act(async () => finishOldRead())
    await settle()
    const points = shown.at(-1)
    expect(points).toEqual(expect.any(Number))
    expect(shown.filter((value) => value !== null && value !== points)).toEqual([])
    expect(points).toBe(await pointsAfterRestart())
  })
})
