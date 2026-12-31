import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { NavigationContext } from 'expo-router/react-navigation'
import {
  createHealthNumbersRepository,
  createPeriodicAnswersRepository,
  createScoreSnapshotRepository,
  eraseHealthData,
  isScoreNumberGone,
  type HealthNumberInput,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { currentScoringConfig } from '@tothe100/core-scoring'
import type { ContextType } from 'react'
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native'
import { areasNow, newTestId, setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { AreaDetailScreen, HomeScreen, ProgressScreen } from './components'
import { useCheckIn, type CheckInContextValue } from './hooks'
import { emptyAnswers, emptyBaseline, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { purposeAnswer } from './weeklyReview'

// The test renderer has no native views, so here findNodeHandle answers the testID: a test then sees what got focus.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (view: { props?: { testID?: string } } | null) => view?.props?.testID ?? 'view without a testID' },
    jest.requireActual('react-native'),
  ),
)

// The saved health readings read again (2h; Sulaman's and Halimat's reviews, 27 Dec 2026): a change during a read, a
// failed read, a reading saved after midnight, and a cold start after the number has gone. Wednesday 2 December 2026, 15:00.
const today = '2026-12-02'
const options = { updatedAt: areasNow.toISOString(), newId: newTestId }
const reading = (measuredOn: string, inTargetRange: HealthNumberInput['inTargetRange'] = 'yes', change: Partial<HealthNumberInput> = {}): HealthNumberInput => ({
  numberType: 'blood_pressure',
  value: 131,
  valueSecondary: 83,
  unit: 'mmHg',
  measuredOn,
  inTargetRange,
  source: 'manual',
  ...change,
})

// Smoke-free, Family and friends, Body and Alcohol; Purpose and a reading below make 6.
const onboarding: Partial<OnboardingAnswers> = {
  profile: { ...emptyAnswers.profile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
  alcohol: 'noOrRarely',
}
const seedSix = async (db: SqlDatabase, savedAt = areasNow) => {
  await createPeriodicAnswersRepository(db).saveAnswer(purposeAnswer([4, 4], '2026-11-29'), options)
  await createHealthNumbersRepository(db).insertReading(reading('2026-11-30'), { ...options, updatedAt: savedAt.toISOString() })
}
// The reading was saved on Monday, so yesterday has 6 areas too.
const sixSinceMonday = (db: SqlDatabase) => seedSix(db, new Date(2026, 10, 30, 12, 0))

type App = Awaited<ReturnType<typeof setUpAreasToAdd>>

let latest: CheckInContextValue | null = null
// Every stored score the check-in offered Home, in order.
let storedScores: number[] = []
const Probe = () => {
  latest = useCheckIn()
  if (latest.storedScore) storedScores.push(latest.storedScore.score)
  return null
}
const settle = async () => {
  for (let tick = 0; tick < 15; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
}
const start = async (setup: AreasToAddSetup = {}, prepare: (app: App) => void = () => undefined) => {
  const app = await setUpAreasToAdd({ onboarding, seed: seedSix, storesScores: true, ...setup })
  prepare(app)
  const view = await render(<app.Providers><Probe /></app.Providers>)
  await settle()
  return { app, view }
}
const isMeasured = () => latest?.score.status === 'ready' && latest.score.result.pillars.some(({ id, measured }) => id === 'healthNumbers' && measured)
const rowToday = async ({ db }: App) => (await createScoreSnapshotRepository(db).listScoreSnapshots(today, today))[0]
const save = async (app: App, input: HealthNumberInput) => {
  await act(async () => {
    await createHealthNumbersRepository(app.db).insertReading(input, options)
    app.readingChanges.notify()
  })
}
const failNextRead = (app: App) => void jest.spyOn(app.readings, 'listReadings').mockRejectedValueOnce(new Error('disk'))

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
const scoresOf = ({ scoreSnapshots }: App) => {
  if (!scoreSnapshots) throw new Error('storesScores is off')
  return scoreSnapshots
}
const holdNextWrite = (app: App) => {
  const scoreSnapshots = scoresOf(app)
  const { held, release } = hold(scoreSnapshots.noteAnswers)
  jest.spyOn(scoreSnapshots, 'noteAnswers').mockImplementationOnce(held)
  return release
}
// Yesterday's row, as the app saved it that day; its number is none the answers give now.
const seedYesterday = ({ db }: App) =>
  createScoreSnapshotRepository(db).saveScoreSnapshot(
    '2026-12-01',
    { score: 41, measuredCount: 6, configVersion: currentScoringConfig.version, pillarFractions: { smokeFree: 1, familyFriends: 1, body: 1, alcohol: 1, healthNumbers: 1, purpose: 0.1 } },
    { ...options, deviceId: 'phone-a' },
  )
const scoreByDay = async (app: App) => Object.fromEntries((await allRows(app)).map(({ day, score }) => [day, score]))
const allRows = ({ db }: App) => createScoreSnapshotRepository(db).listScoreSnapshots('2026-11-01', today)

const appStateListeners = new Set<(state: AppStateStatus) => void>()
const returnToApp = async () => {
  await act(async () => [...appStateListeners].forEach((listener) => listener('active')))
  await settle()
}

beforeEach(() => {
  latest = null
  storedScores = []
  appStateListeners.clear()
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const changed = listener as (state: AppStateStatus) => void
    appStateListeners.add(changed)
    return { remove: () => appStateListeners.delete(changed) } as ReturnType<typeof AppState.addEventListener>
  })
})
afterEach(() => {
  jest.restoreAllMocks()
})

describe('a change during the first read', () => {
  // The rows are read, but the answer waits until released.
  const startHeld = async () => {
    let release = () => undefined as void
    const { app } = await start({}, ({ readings }) => {
      const original = readings.listReadings
      const gate = new Promise<void>((resolve) => {
        release = resolve
      })
      jest.spyOn(readings, 'listReadings').mockImplementationOnce(async () => {
        const rows = await original()
        await gate
        return rows
      })
    })
    return { app, release: () => release() }
  }

  it('an erase: the erased reading is not in the score', async () => {
    const { app, release } = await startHeld()
    await act(async () => {
      await eraseHealthData(app.db, { at: options.updatedAt, serverErasePending: false })
      app.readingChanges.notify()
    })
    release()
    await settle()
    expect(isMeasured()).toBe(false)
  })

  it('a "No" pulled from another phone decides, not the older "Yes"', async () => {
    const { app, release } = await startHeld()
    await save(app, reading('2026-12-01', 'no'))
    release()
    await settle()
    expect(isMeasured()).toBe(false)
    expect(await rowToday(app)).toBeUndefined()
  })
})

describe('while the readings are read again', () => {
  it('the last good number stays on screen, and nothing is stored from the old readings', async () => {
    const { app } = await start()
    await app.db.run('DELETE FROM score_snapshots')
    const { held, release } = hold(app.readings.listReadings)
    jest.spyOn(app.readings, 'listReadings').mockImplementationOnce(held)
    await save(app, reading('2026-12-01', 'no'))
    await act(async () => latest?.answer(today, { mood: 4 }))
    await settle()
    expect(isMeasured()).toBe(true)
    expect(await rowToday(app)).toBeUndefined()
    release()
    await settle()
    expect(isMeasured()).toBe(false)
    // Five areas: no number, so still no row.
    expect(await rowToday(app)).toBeUndefined()
  })

  it('a write of past days that waited is thrown away, and done again with the new readings', async () => {
    let release = () => undefined as void
    const { app } = await start({ seed: sixSinceMonday }, (setup) => {
      release = holdNextWrite(setup)
    })
    expect(await allRows(app)).toEqual([])
    await seedYesterday(app)
    await save(app, reading('2026-12-01', 'yes', { numberType: 'ldl_cholesterol', value: 2.6, valueSecondary: null, unit: 'mmol/L' }))
    await settle()
    release()
    await settle()
    expect(await scoreByDay(app)).toEqual({ '2026-12-01': expect.any(Number), [today]: expect.any(Number) })
    expect((await scoreByDay(app))['2026-12-01']).not.toBe(41)
  })
})

describe('a failed read', () => {
  it('again: writes that already waited store nothing, today or yesterday, until a read succeeds', async () => {
    const { app } = await start({ seed: sixSinceMonday })
    await app.db.run('DELETE FROM score_snapshots')
    await seedYesterday(app)
    const release = holdNextWrite(app)
    await act(async () => latest?.answer('2026-12-01', { mood: 4 }))
    await act(async () => latest?.answer(today, { mood: 4 }))
    await settle()
    failNextRead(app)
    await act(async () => app.readingChanges.notify())
    await settle()
    release()
    await settle()
    expect(await scoreByDay(app)).toEqual({ '2026-12-01': 41 })
    await returnToApp()
    expect(await scoreByDay(app)).toEqual({ '2026-12-01': expect.any(Number), [today]: expect.any(Number) })
    expect((await scoreByDay(app))['2026-12-01']).not.toBe(41)
  })

  it('again: the last good readings stay on screen, nothing is stored from them, and a return to the app reads again', async () => {
    const { app } = await start()
    expect((await rowToday(app))?.pillarFractions.healthNumbers).toBe(1)
    await app.db.run('DELETE FROM score_snapshots')
    failNextRead(app)
    await save(app, reading('2026-12-01', 'yes', { numberType: 'ldl_cholesterol', value: 2.6, valueSecondary: null, unit: 'mmol/L' }))
    await settle()
    await act(async () => latest?.answer(today, { mood: 4 }))
    await settle()
    expect(isMeasured()).toBe(true)
    expect(await rowToday(app)).toBeUndefined()
    await returnToApp()
    expect((await rowToday(app))?.pillarFractions.healthNumbers).toBe(1)
  })

  it('again, after a health erase: the erased readings do not stay on screen', async () => {
    const { app } = await start()
    failNextRead(app)
    await act(async () => {
      await eraseHealthData(app.db, { at: options.updatedAt, serverErasePending: false })
      app.readingChanges.notify()
    })
    await settle()
    expect(isMeasured()).toBe(false)
  })

  it('again, and whether the health information was erased is not known: the old readings do not stay', async () => {
    const { app } = await start()
    // The read itself, then the check after it.
    app.readReadingsEraseCount.mockRejectedValueOnce(new Error('disk')).mockRejectedValueOnce(new Error('disk'))
    await act(async () => app.readingChanges.notify())
    await settle()
    expect(isMeasured()).toBe(false)
    await returnToApp()
    expect(isMeasured()).toBe(true)
  })

  it('first: a return to the app, or a pull, reads again', async () => {
    const { app } = await start({}, failNextRead)
    expect(isMeasured()).toBe(false)
    expect(await rowToday(app)).toBeUndefined()
    failNextRead(app)
    await returnToApp()
    expect(isMeasured()).toBe(false)
    await act(async () => app.readingChanges.notify())
    await settle()
    expect(isMeasured()).toBe(true)
    expect((await rowToday(app))?.pillarFractions.healthNumbers).toBe(1)
  })

  it.each([
    ['Home', <HomeScreen key="home" onOpen={jest.fn()} />, 'home.score'],
    ['Progress', <ProgressScreen key="progress" onOpen={jest.fn()} refreshKey={0} />, 'progress.score'],
  ])('first, with 5 areas measured: %s says it could not load, and "Try again" brings the number', async (_name, page, id) => {
    const app = await setUpAreasToAdd({ onboarding, seed: seedSix, storesScores: true })
    failNextRead(app)
    await render(<app.Providers>{page}</app.Providers>)
    await settle()
    expect(screen.queryByTestId(`${id}.state.building`)).toBeNull()
    await fireEvent.press(screen.getByTestId(`${id}.tryAgain`))
    await settle()
    expect(screen.queryByTestId(`${id}.tryAgain`)).toBeNull()
    expect(screen.getByTestId(`${id}.state.number`)).toBeOnTheScreen()
  })

  it('first, with fewer areas: a reading would not bring a number, so Home shows the areas so far', async () => {
    const app = await setUpAreasToAdd({ onboarding: { ...onboarding, alcohol: null }, seed: seedSix })
    failNextRead(app)
    await render(<app.Providers><HomeScreen onOpen={jest.fn()} /></app.Providers>)
    await settle()
    expect(screen.getByTestId('home.score.state.building')).toBeOnTheScreen()
  })
})

it('a "Yes" saved at 01:00 with the new date counts at once, and its page shows that date', async () => {
  const now = new Date(2026, 11, 2, 1, 0)
  const app = await setUpAreasToAdd({ onboarding, now, seed: async (db) => void (await createHealthNumbersRepository(db).insertReading(reading(today), { ...options, updatedAt: now.toISOString() })) })
  await render(<app.Providers><AreaDetailScreen pillar="healthNumbers" onOpen={jest.fn()} onBack={jest.fn()} /></app.Providers>)
  await settle()
  expect(screen.queryByText(/doesn't count in your score/)).toBeNull()
  expect(screen.getByTestId('area.detail.reading.bloodPressure')).toHaveTextContent(/Measured .*2 .*Dec/)
})

describe('a cold start after the number has gone', () => {
  it('never offers the old number; its row is removed; a new number is offered again', async () => {
    const first = await start()
    expect((await rowToday(first.app))?.score).toEqual(expect.any(Number))
    await save(first.app, reading('2026-12-01', 'no'))
    await settle()
    expect(await rowToday(first.app)).toBeUndefined()
    await first.view.unmount()

    storedScores = []
    const second = await start({ restartOn: first.app.db })
    expect(storedScores).toEqual([])
    await save(second.app, reading(today))
    await settle()
    await second.view.unmount()

    await start({ restartOn: first.app.db })
    expect(storedScores).toContain((await rowToday(first.app))?.score)
  })

  it('a new number that could not be stored: the old one is still not offered', async () => {
    const first = await start()
    await save(first.app, reading('2026-12-01', 'no'))
    await settle()
    jest.spyOn(scoresOf(first.app), 'saveShown').mockRejectedValue(new Error('disk'))
    await save(first.app, reading(today))
    await settle()
    expect(isMeasured()).toBe(true)
    await first.view.unmount()
    storedScores = []
    const second = await setUpAreasToAdd({ restartOn: first.app.db, storesScores: true })
    expect(await scoresOf(second).latestRow(today)).toBeNull()
  })

  it('a failed read of the readings is not a number that has gone', async () => {
    const { app } = await start({}, failNextRead)
    expect(latest?.score.status === 'ready' && latest.score.result.score).toBeNull()
    expect(await isScoreNumberGone(app.db)).toBe(false)
  })
})

it('back from the entry screen with nothing left to add: the card is gone and screen-reader focus goes to the title', async () => {
  const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  const cholesterol = { numberType: 'ldl_cholesterol', value: 2.6, valueSecondary: null, unit: 'mmol/L' } as const
  const app = await setUpAreasToAdd({
    onboarding,
    seed: async (db) => {
      await createHealthNumbersRepository(db).insertReading(reading('2026-11-30', 'no'), options)
      await createHealthNumbersRepository(db).insertReading(reading('2026-11-30', 'yes', cholesterol), options)
    },
  })
  let isFocused = true
  const focusListeners: (() => void)[] = []
  const navigation = {
    isFocused: () => isFocused,
    addListener: (_type: string, listener: () => void) => {
      focusListeners.push(listener)
      return () => undefined
    },
  }
  const onOpen = jest.fn(() => {
    isFocused = false
  })
  await render(
    <NavigationContext.Provider value={navigation as unknown as ContextType<typeof NavigationContext>}>
      <app.Providers><AreaDetailScreen pillar="healthNumbers" onOpen={onOpen} onBack={jest.fn()} /></app.Providers>
    </NavigationContext.Provider>,
  )
  await settle()
  await fireEvent.press(screen.getByTestId('area.detail.nextStep.addReading'))
  await save(app, reading('2026-12-01', 'yes', { numberType: 'hba1c', value: 5.4, valueSecondary: null, unit: 'percent' }))
  await settle()
  expect(screen.queryByText(/You have all/)).toBeNull()
  expect(screen.queryByTestId('area.detail.nextStep.addReading')).toBeNull()
  // Not while the entry screen is still on top.
  expect(focus).not.toHaveBeenCalled()
  isFocused = true
  await act(async () => focusListeners.forEach((listener) => listener()))
  await settle()
  expect(focus.mock.calls).toEqual([['area.detail.header']])
})
