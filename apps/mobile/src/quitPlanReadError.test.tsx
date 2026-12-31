import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'
import { createScoreSnapshotRepository, type CheckInRecord, type ScoreSnapshotRepository, type TobaccoInput } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn, type MemoryQuitPlanStore } from './checkInTestHarness'
import { HomeScreen } from './components'
import { useHomeView, useOnboarding, useQuitPlan } from './hooks'
import type { ScoreCardView } from './homeState'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { scoringQuitPlanFor } from './quitPlan'
import { createScoreSnapshotStore, scoreForDay, type DayScoringSources } from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'

// RF-123 (Malik's #489 check; Sulaman and Hirao, #489 reviews): the quit plan is read before anything is scored
// (architecture 6.3 section 3). A failed read must never let Home score from the onboarding tobacco answer instead,
// so someone 20 days into a quit plan is never shown, or stored, as a smoker.
// - A failed read again mid-session (a sync pull, a later check-in day, a retry) keeps the last good plan: the number
//   does not change, and the score writer stores nothing until a read succeeds.
// - A failed first read: the score card's failed state with Try again, no number, nothing stored.

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

// Tuesday 1 December 2026, 15:00. Onboarding answered "smoker" on 20 November.
const now = new Date(2026, 11, 1, 15, 0)
const today = '2026-12-01'

const onboarding: Partial<OnboardingAnswers> = {
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], perDay: 10 },
  baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
}
const answers: OnboardingAnswers = { ...emptyAnswers, alcohol: 'yes', ...onboarding }
const seeded: CheckInRecord[] = Array.from({ length: 40 }, (_, index) => {
  const day = addDays(today, index - 39)
  return checkInRecord(day, { mood: 2 + (index % 4), drinks: index % 3, goodGroups: ['vegetables', 'fruit'], limitAnswer: false })
})

// The live row: a quit plan that started 20 days ago.
const quitting: TobaccoInput = {
  status: 'quitting',
  quitDate: addDays(today, -20),
  products: ['cigarettes'],
  smokingAtHome: false,
  answeredOn: '2026-11-20',
  stoppedAgo: null,
}
const sources = (tobaccoRow: TobaccoInput | null): DayScoringSources => ({
  answers,
  records: seeded,
  country: 'GB',
  health: null,
  weekly: null,
  quitPlan: tobaccoRow ? scoringQuitPlanFor(tobaccoRow) : null,
  tobaccoRow,
  readings: null,
  setupDay: '2026-11-20',
})
const scoreWithPlan = scoreForDay(today, sources(quitting)).score!
// What Home scored on main after a failed read: the onboarding answer, a smoker.
const scoreAsSmoker = scoreForDay(today, sources(null)).score!

// Every score card Home renders, in order, once onboarding is read (as in #489's quitPlanReloadHome.test.tsx).
let cards: ScoreCardView[] = []
const Recorder = () => {
  const { scoreCard } = useHomeView()
  const { status } = useOnboarding()
  if (status === 'ready' && cards.at(-1) !== scoreCard) cards.push(scoreCard)
  return null
}
let quitPlanStatus: string | null = null
const QuitPlanProbe = () => {
  quitPlanStatus = useQuitPlan().status
  return null
}

const settle = async (steps = 10) => {
  for (let step = 0; step < steps; step += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
}
const waitUntil = async (check: () => boolean) => {
  for (let tick = 0; tick < 150 && !check(); tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
  expect(check()).toBe(true)
}
const numberOf = (card: ScoreCardView | undefined) => (card?.kind === 'number' ? card.score : null)

let repository: ScoreSnapshotRepository
// Every AppState listener the app holds (the quit plan's and the check-in's), so a test can send the app away and back.
const appStateListeners = new Set<(state: AppStateStatus) => void>()
const sendAppState = async (state: AppStateStatus) => {
  await act(async () => appStateListeners.forEach((listener) => listener(state)))
}
let saves: { day: string; score: number | null }[]

// Home inside the app's providers, with the real snapshot store over SQLite and the tobacco row read through `load`.
const setUp = (load: (original: () => Promise<MemoryQuitPlanStore['row']>) => Promise<MemoryQuitPlanStore['row']>) => {
  const { Providers, store, quitPlanStore } = setUpCheckIn({ onboarding, records: [...seeded], now, tobacco: quitting })
  let ids = 0
  store.scoreSnapshots = createScoreSnapshotStore(repository, {
    now: () => now,
    newId: () => `s-${(ids += 1)}`,
    readHealthImportFloor: async () => ({ canReadHealth: true, healthImportSince: null }),
    hasFinishedFirstPull: async () => true,
    onFirstPullFinished: () => () => undefined,
    readStoredHealthImportSince: async () => null,
  })
  const pullListeners = new Set<() => void>()
  quitPlanStore!.onExternalChange = (listener) => {
    pullListeners.add(listener)
    return () => pullListeners.delete(listener)
  }
  const original = quitPlanStore!.load
  quitPlanStore!.load = () => load(original)
  const ui = (
    <Providers>
      <HomeScreen onOpen={jest.fn()} />
      <Recorder />
      <QuitPlanProbe />
    </Providers>
  )
  return { ui, pullListeners }
}

const storedToday = async () => (await repository.listScoreSnapshots(today, today))[0]?.score ?? null

beforeEach(async () => {
  repository = createScoreSnapshotRepository(await openAgreedDatabase())
  saves = []
  const save = repository.saveScoreSnapshot
  repository.saveScoreSnapshot = (day, input, options) => {
    saves.push({ day, score: input.score })
    return save(day, input, options)
  }
  const saveShown = repository.saveShownScore
  repository.saveShownScore = (day, input, options) => {
    saves.push({ day, score: input.score })
    return saveShown(day, input, options)
  }
  cards = []
  quitPlanStatus = null
  // Each failed read is logged in development builds (logStorageFailure); expected here.
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  appStateListeners.clear()
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
    const changed = listener as (state: AppStateStatus) => void
    if (type === 'change') appStateListeners.add(changed)
    return { remove: () => appStateListeners.delete(changed) }
  })
})

afterEach(() => jest.restoreAllMocks())

describe('RF-123: Home while the quit plan read fails', () => {
  it('a failed read again mid-session keeps the number: never the onboarding answer, never another card', async () => {
    expect(scoreAsSmoker).not.toBe(scoreWithPlan)
    let fails = false
    const { ui, pullListeners } = setUp(async (original) => {
      if (fails) throw new Error('database is locked')
      return original()
    })
    await render(ui)
    await waitUntil(() => numberOf(cards.at(-1)) === scoreWithPlan)
    await settle()
    expect(pullListeners.size).toBe(1)

    // A sync pull of `tobacco` lands and the read again fails.
    fails = true
    const from = cards.length - 1
    await act(async () => pullListeners.forEach((listener) => listener()))
    await waitUntil(() => quitPlanStatus === 'error')
    await settle()

    const window = cards.slice(from)
    expect(window.every((card) => card.kind === 'number')).toBe(true)
    expect(new Set(window.map(numberOf))).toEqual(new Set([scoreWithPlan]))
    expect(screen.getByTestId('home.score.state.number')).toBeTruthy()
    expect(screen.queryByTestId('home.score.state.error')).toBeNull()
  })

  it('a failed first read shows the score card failed state with Try again, no number; Try again reads the plan', async () => {
    let fails = true
    const { ui } = setUp(async (original) => {
      if (fails) throw new Error('database is locked')
      return original()
    })
    await render(ui)
    await waitUntil(() => quitPlanStatus === 'error')
    await settle()

    expect(screen.getByTestId('home.score.state.error')).toBeTruthy()
    expect(screen.queryByTestId('home.score.state.number')).toBeNull()
    expect(cards.some((card) => card.kind === 'number')).toBe(false)

    fails = false
    await act(async () => fireEvent.press(screen.getByTestId('home.score.tryAgain')))
    await waitUntil(() => numberOf(cards.at(-1)) === scoreWithPlan)
    expect(screen.queryByTestId('home.score.state.error')).toBeNull()
    expect(screen.queryByTestId('home.score.tryAgain')).toBeNull()
  })
})

describe('RF-123: the score writer while the quit plan read fails', () => {
  it('stores nothing after a failed read again mid-session; the stored row keeps the plan', async () => {
    let fails = false
    const { ui, pullListeners } = setUp(async (original) => {
      if (fails) throw new Error('database is locked')
      return original()
    })
    await render(ui)
    await waitUntil(() => numberOf(cards.at(-1)) === scoreWithPlan)
    await settle()
    expect(await storedToday()).toBe(scoreWithPlan)

    fails = true
    const before = saves.length
    await act(async () => pullListeners.forEach((listener) => listener()))
    await waitUntil(() => quitPlanStatus === 'error')
    await settle()

    expect(saves.slice(before)).toEqual([])
    expect(await storedToday()).toBe(scoreWithPlan)
  })

  it('after a failed read again, back in the foreground on the same day reads again and stores today again (Hirao, #490)', async () => {
    let fails = false
    const { ui, pullListeners } = setUp(async (original) => {
      if (fails) throw new Error('database is locked')
      return original()
    })
    await render(ui)
    await waitUntil(() => numberOf(cards.at(-1)) === scoreWithPlan)
    await settle()

    fails = true
    await act(async () => pullListeners.forEach((listener) => listener()))
    await waitUntil(() => quitPlanStatus === 'error')
    await settle()
    const before = saves.length

    // The disk is back; the app goes to the background and comes back on the same check-in day.
    fails = false
    await sendAppState('background')
    await sendAppState('active')
    await waitUntil(() => quitPlanStatus === 'ready')
    await waitUntil(() => saves.slice(before).some((save) => save.day === today))
    expect(saves.slice(before).filter((save) => save.day === today)).toEqual([{ day: today, score: scoreWithPlan }])
    expect(await storedToday()).toBe(scoreWithPlan)
  })

  it('after a failed read again, a later sync pull reads again and stores today again', async () => {
    let fails = false
    const { ui, pullListeners } = setUp(async (original) => {
      if (fails) throw new Error('database is locked')
      return original()
    })
    await render(ui)
    await waitUntil(() => numberOf(cards.at(-1)) === scoreWithPlan)
    await settle()

    fails = true
    await act(async () => pullListeners.forEach((listener) => listener()))
    await waitUntil(() => quitPlanStatus === 'error')
    await settle()
    const before = saves.length

    fails = false
    expect(pullListeners.size).toBe(1)
    await act(async () => pullListeners.forEach((listener) => listener()))
    await waitUntil(() => quitPlanStatus === 'ready')
    await waitUntil(() => saves.slice(before).some((save) => save.day === today))
    expect(await storedToday()).toBe(scoreWithPlan)
  })

  it('stores nothing while the first read has failed', async () => {
    const { ui } = setUp(async () => {
      throw new Error('database is locked')
    })
    await render(ui)
    await waitUntil(() => quitPlanStatus === 'error')
    await settle()

    expect(saves).toEqual([])
    expect(await storedToday()).toBeNull()
  })
})
