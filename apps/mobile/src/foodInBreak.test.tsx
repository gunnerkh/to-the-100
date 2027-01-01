import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'
import { checkInDayFor, currentScoringConfig } from '@tothe100/core-scoring'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { createScoreSnapshotRepository, type CheckInRecord, type ScoreSnapshotRepository } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { calculateCheckInScore, checkInHistoryFor, checkInScoringInputFor, historyDayCount } from './checkInScore'
import { checkInRecord, type createMemoryCheckInStore, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { AreaDetailScreen, HomeScreen, MealLogProvider, WhyScoreMovedScreen } from './components'
import { createMemoryMealLogStore } from './mealLogTestHarness'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, writePastScoreSnapshots, type DayScoringSources } from './scoreSnapshots'
import { withStoredAreas } from './scoringAnswers'
import { openAgreedDatabase } from './healthConsentTestHarness'

// SCO-003: in a break Food keeps its last measured value until 14 days after the newest logged day in it, that day
// included (scoring spec 5).

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))
let appStateListeners: ((state: AppStateStatus) => void)[] = []
beforeEach(() => {
  mockFontScale = 1
  appStateListeners = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListeners.push(listener as (state: AppStateStatus) => void)
    return { remove: () => undefined }
  })
})
afterEach(() => {
  jest.restoreAllMocks()
})

// Thursday, 15:00. The review day is Sunday 29 November.
const today = '2026-12-03'
const now = new Date(2026, 11, 3, 15, 0)

const onboarding: Partial<OnboardingAnswers> = {
  alcohol: 'noOrRarely',
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'never' },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
}
const answers: OnboardingAnswers = { ...emptyAnswers, ...onboarding }

const food = { goodGroups: ['vegetables', 'fruit', 'fishSeafood'], limitAnswer: false }
const foodDays = (newest: string, count = 3): CheckInRecord[] => Array.from({ length: count }, (_, index) => checkInRecord(addDays(newest, index - count + 1), food))
/** 9 mood taps before the food days, so that Mood is measured: 5 areas without Food, 6 with it. */
const withMood = (records: CheckInRecord[], day = today): CheckInRecord[] => [
  ...Array.from({ length: 9 }, (_, index) => checkInRecord(addDays(day, index - 29), { mood: 4 })),
  ...records,
]

const contextOn = (day: string) => ({ now: new Date(`${day}T15:00:00`), country: 'GB', dateKeys: checkInHistoryFor(day), setupDay: '2026-11-20', health: null })
const foodOn = (day: string, records: CheckInRecord[]) => checkInScoringInputFor(answers, records, contextOn(day)).food

describe('the score', () => {
  it('reads enough days: 14 to the newest logged day and 6 before it', () => {
    const { foodCarryDays, foodDays: windowDays } = currentScoringConfig.windows
    expect(foodCarryDays + windowDays).toBe(21)
    expect(historyDayCount).toBeGreaterThanOrEqual(21)
  })

  it.each([5, 13, 14])('stays at 6 areas %i days after the newest logged day', (daysSince) => {
    const result = calculateCheckInScore(answers, withMood(foodDays(addDays(today, -daysSince))), contextOn(today))
    expect(result.measuredCount).toBe(6)
    expect(result.score).not.toBeNull()
  })

  it('leaves Food out on day 15', () => {
    const result = calculateCheckInScore(answers, withMood(foodDays(addDays(today, -15))), contextOn(today))
    expect(result.measuredCount).toBe(5)
    expect(result.pillars.find(({ id }) => id === 'food')).toMatchObject({ measured: false, fraction: null })
  })

  // Clocks change on 29 March and 25 October 2026 in Europe, and on 8 March and 1 November in the US.
  it.each(['2026-03-05', '2026-03-22', '2026-10-20', '2026-10-28'])('counts check-in days, also over a clock change (from %s)', (newest) => {
    const records = foodDays(newest)
    expect(foodOn(addDays(newest, 14), records)?.carriedDaysLeft).toBe(0)
    expect(foodOn(addDays(newest, 15), records)).toMatchObject({ loggedDays: 0 })
    // The last day ends at 04:00 the next morning.
    const lastDay = addDays(newest, 14)
    expect(checkInDayFor(new Date(`${addDays(newest, 15)}T03:59:00`))).toBe(lastDay)
    expect(checkInDayFor(new Date(`${addDays(newest, 15)}T04:00:00`))).toBe(addDays(newest, 15))
  })
})

const renderFood = async (records: CheckInRecord[], setup: CheckInSetup = {}, prepare?: (store: ReturnType<typeof createMemoryCheckInStore>) => void) => {
  const { Providers, store } = setUpCheckIn({ onboarding, records, now, services: { region: 'GB' }, ...setup })
  prepare?.(store)
  const onOpen = jest.fn()
  const mealLogs = createMemoryMealLogStore()
  await render(
    <Providers>
      <MealLogProvider openStore={async () => mealLogs}>
        <AreaDetailScreen pillar="food" onOpen={onOpen} onBack={jest.fn()} />
      </MealLogProvider>
    </Providers>,
  )
  await screen.findByTestId(/^area\.detail\.state\.(?!loading)/)
  return { onOpen, store }
}

const english = 'Your last food answers still count, up to and including 12 December. Food updates after 3 days of answers within a week.'

describe('the Food page while the last value counts', () => {
  let change: (() => void) | undefined

  it('says until when, with the check-in while the food question is open', async () => {
    const { onOpen } = await renderFood(foodDays('2026-11-28'))
    expect(screen.getByTestId('area.detail.foodCarried')).toHaveTextContent(english)
    expect(screen.getByTestId('area.detail.levelPill')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.part.goodGroups').props.accessibilityLabel).toContain('3 days logged')
    expect(screen.queryByText(/this week/i)).toBeNull()
    await fireEvent.press(screen.getByTestId('area.detail.foodCarried.startCheckIn'))
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'checkIn' })
  })

  it('keeps the date after one new day, without the check-in link once today is answered', async () => {
    await renderFood([...foodDays('2026-11-28'), checkInRecord('2026-12-07', food)], { now: new Date(2026, 11, 7, 15, 0) })
    expect(screen.getByTestId('area.detail.foodCarried')).toHaveTextContent(english)
    expect(screen.queryByTestId('area.detail.foodCarried.startCheckIn')).toBeNull()
  })

  it.each([
    ['az', /^Yeməklə bağlı son cavablarınız hələ də nəzərə alınır: 12 dekabr tarixinədək/],
    ['ja', /12月12日\u2060?まで（当日を含む）/],
  ])('in %s', async (language, text) => {
    await renderFood(foodDays('2026-11-28'), { language })
    expect(screen.getByTestId('area.detail.foodCarried')).toHaveTextContent(text)
  })

  it('is never cut off at 200% text', async () => {
    mockFontScale = 2
    await renderFood(foodDays('2026-11-28'))
    const line = screen.getByText(english)
    expect(line.props.numberOfLines).toBeUndefined()
    expect(line.props.ellipsizeMode).toBeUndefined()
  })

  it.each([
    ['3 days in the last 7', foodDays('2026-12-02')],
    ['the 14 days have ended', foodDays('2026-11-18')],
  ])('not with %s', async (_name, records) => {
    await renderFood(records)
    expect(screen.queryByTestId('area.detail.foodCarried')).toBeNull()
  })

  it('goes at once when a day in it is cleared', async () => {
    const { store } = await renderFood(foodDays('2026-11-28'), {}, (memory) => {
      memory.onExternalChange = (listener) => {
        change = listener
        return () => undefined
      }
    })
    store.records = store.records.filter(({ day }) => day !== '2026-11-27')
    await act(async () => change?.())
    expect(await screen.findByTestId('area.detail.state.building')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.foodCarried')).toBeNull()
  })

  it('nothing after a health erase: Food is not added', async () => {
    const { store } = await renderFood(foodDays('2026-11-28'), {}, (memory) => {
      memory.hasFoodBefore = async (day) => memory.records.some((record) => record.day < day && record.goodGroups !== null)
      memory.onHealthErased = (listener) => {
        change = listener
        return () => undefined
      }
    })
    store.records = []
    await act(async () => change?.())
    expect(await screen.findByTestId('area.detail.state.notAdded')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.foodCarried')).toBeNull()
  })

  it('keeps the date when a new day starts while the page is open, before the new day is read', async () => {
    const clock = { now: new Date(2026, 11, 11, 22, 0) }
    const { store } = await renderFood(foodDays('2026-11-28'), { services: { region: 'GB', now: () => clock.now } })
    expect(screen.getByTestId('area.detail.foodCarried')).toHaveTextContent(english)

    const loadDays = jest.spyOn(store, 'loadDays').mockReturnValue(new Promise(() => undefined))
    clock.now = new Date(2026, 11, 12, 4, 0, 1)
    await act(async () => appStateListeners.forEach((listener) => listener('active')))
    expect(loadDays).toHaveBeenCalled()
    expect(screen.getByTestId('area.detail.foodCarried')).toHaveTextContent(english)
  })

  it('nothing with the score off', async () => {
    await renderFood(foodDays('2026-11-28'), { consent: false })
    expect(screen.queryByTestId('area.detail.foodCarried')).toBeNull()
  })
})

describe('after the last day', () => {
  it.each([
    ['in the loaded days', foodDays('2026-11-18')],
    ['long before them', foodDays('2026-08-10')],
  ])('the page says Building at 0 of 3, with answers %s', async (_name, records) => {
    await renderFood(records, {}, (memory) => {
      memory.hasFoodBefore = async (day) => memory.records.some((record) => record.day < day && record.goodGroups !== null)
    })
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent('Building · 0 of 3 days')
    expect(screen.getByText('0 of 3 days so far. Food joins your score at 3.')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.state.notAdded')).toBeNull()
    expect(screen.getByTestId('area.detail.nextStep.startCheckIn')).toBeOnTheScreen()
    expect(screen.queryByText('Not added yet')).toBeNull()
  })

  it('a failed read of the older answers leaves the check-in working, as if there were none', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    await renderFood([], {}, (memory) => {
      memory.hasFoodBefore = async () => Promise.reject(new Error('locked'))
    })
    expect(screen.queryByTestId('area.detail.state.error')).toBeNull()
    expect(screen.getByTestId('area.detail.state.notAdded')).toBeOnTheScreen()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[storage] checkIn could not load'))
  })

  // Sync can bring older food answers while the check-in is still loading (CodeRabbit on #615).
  describe('older answers that arrive during the load', () => {
    const setUpPull = () => {
      const listeners = new Set<() => void>()
      const prepare = (memory: ReturnType<typeof createMemoryCheckInStore>) => {
        memory.hasFoodBefore = async (day) => memory.records.some((record) => record.day < day && record.goodGroups !== null)
        memory.onExternalChange = (listener) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        }
      }
      const pull = (store: ReturnType<typeof createMemoryCheckInStore>) => {
        store.records = foodDays('2026-08-10')
        listeners.forEach((listener) => listener())
      }
      return { prepare, pull }
    }
    const healthRead = () => {
      const health = createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] })
      const gate = { isHeld: true, isReading: false, release: () => undefined as void }
      const released = new Promise<void>((resolve) => {
        gate.release = resolve
      })
      const readDailySteps: typeof health.readDailySteps = async (range) => {
        if (gate.isHeld) {
          gate.isReading = true
          await released
        }
        return health.readDailySteps(range)
      }
      return { gate, healthAdapter: { ...health, readDailySteps } }
    }
    const connected = { onboarding: { ...onboarding, healthConnection: 'connected' } } as const

    it('while Health is read, after the older answers were looked up', async () => {
      const { prepare, pull } = setUpPull()
      const { gate, healthAdapter } = healthRead()
      let memory: ReturnType<typeof createMemoryCheckInStore> | undefined
      const rendered = renderFood([], { ...connected, services: { region: 'GB', healthAdapter } }, (store) => {
        memory = store
        prepare(store)
      })
      await waitFor(() => expect(gate.isReading).toBe(true))
      await act(async () => {
        pull(memory!)
        gate.release()
      })
      await rendered
      expect(await screen.findByText('Building · 0 of 3 days')).toBeOnTheScreen()
      expect(screen.queryByTestId('area.detail.state.notAdded')).toBeNull()
    })

    it('before they are looked up', async () => {
      const { prepare, pull } = setUpPull()
      await renderFood([], {}, (memory) => {
        prepare(memory)
        const loadDays = memory.loadDays
        let isFirst = true
        memory.loadDays = async (days) => {
          const loaded = await loadDays(days)
          if (isFirst) pull(memory)
          isFirst = false
          return loaded
        }
      })
      expect(await screen.findByText('Building · 0 of 3 days')).toBeOnTheScreen()
    })

    // Food only on the first loaded day: from the next day on it lies before the loaded days (CodeRabbit on #615).
    it('a lookup from before a new day never replaces the new day\'s', async () => {
      const { prepare } = setUpPull()
      const firstDay = checkInHistoryFor(today)[0]!
      const clock = { now: new Date(2026, 11, 3, 22, 0) }
      let isHeld = false
      let release = () => undefined as void
      let pulled: (() => void) | undefined
      await renderFood([checkInRecord(firstDay, food)], { services: { region: 'GB', now: () => clock.now } }, (memory) => {
        prepare(memory)
        memory.onExternalChange = (listener) => {
          pulled = listener
          return () => undefined
        }
        const { hasFoodBefore } = memory
        memory.hasFoodBefore = async (day) => {
          const result = await hasFoodBefore!(day)
          if (isHeld && day === firstDay) await new Promise<void>((resolve) => (release = resolve))
          return result
        }
      })
      isHeld = true
      await act(async () => pulled?.())
      clock.now = new Date(2026, 11, 4, 4, 0, 1)
      await act(async () => appStateListeners.forEach((listener) => listener('active')))
      expect(await screen.findByText('Building · 0 of 3 days')).toBeOnTheScreen()

      await act(async () => release())
      expect(screen.getByText('Building · 0 of 3 days')).toBeOnTheScreen()
      expect(screen.queryByTestId('area.detail.state.notAdded')).toBeNull()
    })

    it('during the quiet reload of a new day', async () => {
      const { prepare, pull } = setUpPull()
      const { gate, healthAdapter } = healthRead()
      gate.isHeld = false
      const clock = { now: new Date(2026, 11, 3, 22, 0) }
      const { store } = await renderFood([], { ...connected, services: { region: 'GB', healthAdapter, now: () => clock.now } }, prepare)
      expect(screen.getByTestId('area.detail.state.notAdded')).toBeOnTheScreen()

      gate.isHeld = true
      clock.now = new Date(2026, 11, 4, 4, 0, 1)
      await act(async () => appStateListeners.forEach((listener) => listener('active')))
      await waitFor(() => expect(gate.isReading).toBe(true))
      await act(async () => pull(store))
      await act(async () => gate.release())
      expect(await screen.findByText('Building · 0 of 3 days')).toBeOnTheScreen()
      expect(screen.queryByTestId('area.detail.state.notAdded')).toBeNull()
    })
  })

  it('without any food answer it stays Not added', async () => {
    await renderFood([])
    expect(screen.getByTestId('area.detail.state.notAdded')).toBeOnTheScreen()
  })

  it('Home reads "not measured yet", and says nothing about it while the last value counts', async () => {
    const homeWith = async (records: CheckInRecord[]) => {
      const { Providers } = setUpCheckIn({ onboarding, records, now, services: { region: 'GB' } })
      const view = await render(<Providers><HomeScreen onOpen={jest.fn()} /></Providers>)
      const row = await screen.findByTestId('home.area.food')
      return { view, row }
    }
    const { view, row } = await homeWith(foodDays('2026-11-18'))
    expect(row.props.accessibilityLabel).toBe('Food, not measured yet')
    expect(row).toHaveTextContent(/—/)
    await view.unmount()
    await homeWith(foodDays('2026-11-28'))
    expect(screen.queryByText(/still count/)).toBeNull()
  })
})

describe('scores saved before this rule', () => {
  let ids = 0
  // Mood and sleep every day, food for three days and then not: 6 areas without Food.
  const daily = (foodDates: readonly string[]) =>
    Array.from({ length: 40 }, (_, index) => {
      const day = addDays(today, index - 39)
      const sleep = { sleepStart: `${addDays(day, -1)}T23:00:00.000Z`, sleepEnd: `${day}T06:30:00.000Z` }
      return checkInRecord(day, { mood: 4, ...sleep, ...(foodDates.includes(day) ? food : {}) })
    })
  const records = daily(['2026-11-21', '2026-11-22', '2026-11-23'])
  const sources: DayScoringSources = {
    answers,
    records,
    country: 'GB',
    health: null,
    weekly: null,
    quitPlan: null,
    tobaccoRow: null,
    readings: null,
    setupDay: '2026-11-20',
  }
  /** The day's row as the app saved it before: no Food in a break. */
  const oldRow = (day: string) => toScoreSnapshotInput(withStoredAreas(scoreForDay(day, sources), {}, new Set(['food'])))
  const seed = async (repository: ScoreSnapshotRepository, days: string[]) => {
    for (const day of days) await repository.saveScoreSnapshot(day, oldRow(day), { updatedAt: 't', newId: () => `row-${(ids += 1)}` })
  }
  const setUp = async (days: string[]) => {
    const repository = createScoreSnapshotRepository(await openAgreedDatabase())
    await seed(repository, days)
    const store = createScoreSnapshotStore(repository, { now: () => now, newId: () => `s-${(ids += 1)}` })
    const rowOf = async (day: string) => (await repository.listScoreSnapshots(day, day))[0]
    return { repository, store, rowOf }
  }
  const [yesterday, older] = ['2026-12-02', '2026-11-30']

  it('yesterday gains Food by its own date; an older day scored again for another reason does not', async () => {
    const { store, rowOf } = await setUp([older, yesterday])
    expect((await rowOf(yesterday))?.pillarFractions).not.toHaveProperty('food')
    await writePastScoreSnapshots(store, [older, yesterday], { loadRecords: async () => records, sources, answerChanges: {}, today })
    expect((await rowOf(yesterday))?.pillarFractions).toEqual(toScoreSnapshotInput(scoreForDay(yesterday, sources)).pillarFractions)
    expect((await rowOf(yesterday))?.pillarFractions).toHaveProperty('food')
    expect(await rowOf(older)).toMatchObject(oldRow(older))
  })

  it('an older day that has Food in its row follows a deleted day', async () => {
    const { repository, store, rowOf } = await setUp([])
    await repository.saveScoreSnapshot(older, toScoreSnapshotInput(scoreForDay(older, sources)), { updatedAt: 't', newId: () => 'new' })
    expect((await rowOf(older))?.pillarFractions).toHaveProperty('food')
    const left = daily(['2026-11-21', '2026-11-23'])
    await writePastScoreSnapshots(store, [older], { loadRecords: async () => left, sources, answerChanges: {}, today })
    expect((await rowOf(older))?.pillarFractions).not.toHaveProperty('food')
  })

  // The app itself, on the first start after the update.
  const firstStart = async (days: string[], at: Date, node: 'home' | 'why') => {
    const { repository, rowOf } = await setUp(days)
    const { Providers, store } = setUpCheckIn({ onboarding, records: records.filter(({ day }) => day <= checkInDayFor(at)), now: at, services: { region: 'GB' } })
    store.scoreSnapshots = createScoreSnapshotStore(repository, { now: () => at, newId: () => `s-${(ids += 1)}` })
    await render(<Providers>{node === 'home' ? <HomeScreen onOpen={jest.fn()} /> : <WhyScoreMovedScreen onOpen={jest.fn()} onBack={jest.fn()} />}</Providers>)
    for (let tick = 0; tick < 30; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
    return rowOf
  }

  it('the review day was yesterday: the comparison uses its new value, so Food is no change', async () => {
    const rowOf = await firstStart(['2026-11-29'], new Date(2026, 10, 30, 15, 0), 'why')
    expect((await rowOf('2026-11-29'))?.pillarFractions).toHaveProperty('food')
    expect(screen.queryByText('Now counted in your score: Food.')).toBeNull()
    expect(screen.getByTestId('progress.why.state.number')).toHaveTextContent(/Same as last week/)
  })

  it('an older review day stays, and the difference is named as a newly counted area, never as a Food change', async () => {
    const rowOf = await firstStart(['2026-11-29'], now, 'why')
    expect((await rowOf('2026-11-29'))?.pillarFractions).not.toHaveProperty('food')
    expect(screen.getByText('Now counted in your score: Food.')).toBeOnTheScreen()
    expect(screen.queryByText(/Food.*points?/)).toBeNull()
  })

  it('Home links that difference to its reason', async () => {
    await firstStart(['2026-11-29'], now, 'home')
    expect(screen.getByTestId('home.score.seeWhy')).toBeOnTheScreen()
  })
})
