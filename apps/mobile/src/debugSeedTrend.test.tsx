import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { currentScoringConfig, type PillarId } from '@tothe100/core-scoring'
import { createScoreSnapshotRepository, type ScoreSnapshotRepository, type TobaccoInput } from '@tothe100/platform-storage'
import { useState } from 'react'
import { setUpCheckIn } from './checkInTestHarness'
import { checkInHistoryFor } from './checkInScore'
import HomeRoute from './app/(tabs)/index'
import { DebugSeedScreen, HomeScreen, WeeklyReviewScreen, WhyScoreMovedScreen } from './components'
import {
  seedScenarios,
  seedClockOffsetMs,
  seedOldConfigVersion,
  seedOnboardingFinishFor,
  seedReviewDayFor,
  trendReviewDayFor,
  type SeedScenario,
  type SeedScenarioName,
} from './debugSeed'
import { addDays } from './checkInAnswers'
import { lastReviewDayBefore } from './scoreTrend'
import { createDevClock, type DevClockStorage } from './devClock'
import { useHomeView } from './hooks'
import { emptyAnswers, parseAnswers, type OnboardingAnswers } from './onboardingAnswers'
import type { SyncedProfile } from './onboardingStore'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput } from './scoreSnapshots'
import { openTestDatabase } from './sync/testDatabase'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// Home's route (app/(tabs)/index.tsx) pushes through the router: `mockPush` records the href, and the test's navigator
// swaps Home for the pushed screen.
const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }) }))

// The Home trend seed scenarios (debugSeed.ts: trendUp, trendDown, trendDownAreas, trendWaiting, trendOldConfig) take Home to the trend
// states of score display rules rows 4b and 7, through the real check-in state and a real SQLite snapshot repository
// (the same setup as homeTrend.test.tsx). Maestro opens the same scenarios on a device (apps/e2e/flows/home-trend-*.yaml).

// Tuesday 1 December 2026, 15:00. The clock stays; the review day becomes Sunday (29 November, 2 days back) and
// onboarding moves to Saturday 21 November, noon.
const realNow = new Date(2026, 11, 1, 15, 0)
const today = '2026-12-01'
const reviewDay = '2026-11-29'

let repository: ScoreSnapshotRepository
let ids = 0
let seen: string[] = []

beforeEach(async () => {
  repository = createScoreSnapshotRepository(await openTestDatabase())
  ids = 0
  seen = []
  mockPush.mockReset()
})

// Home's real route, and Why your score moved once Home has pushed `/why-score-moved` (as the app's stack does).
const HomeNavigator = () => {
  const [path, setPath] = useState('/')
  mockPush.mockImplementation((href: unknown) => {
    if (typeof href === 'string') setPath(href)
  })
  return path === '/why-score-moved' ? <WhyScoreMovedScreen onOpen={jest.fn()} onBack={jest.fn()} /> : <HomeRoute />
}

const StatusRecorder = () => {
  const { scoreCard } = useHomeView()
  const status = scoreCard.kind === 'number' ? scoreCard.status.kind : scoreCard.kind
  if (seen.at(-1) !== status) seen.push(status)
  return null
}

const memoryStorage = (initial: string | null): DevClockStorage & { value: string | null } => {
  const storage = {
    value: initial,
    read: () => storage.value,
    write: (value: string | null) => {
      storage.value = value
    },
  }
  return storage
}

type SeedOptions = {
  withSnapshots?: boolean
  // A clock offset left by an earlier review scenario.
  offset?: string | null
  // The onboarding answers already stored (left out: the harness's drinker).
  onboarding?: Partial<OnboardingAnswers>
  // With the quit plan provider: the stored tobacco row, or null for none (the provider then copies the answer).
  tobacco?: TobaccoInput | null
  // The seed screen gets the quit plan store (the app's route does); false: the provider alone.
  withTobaccoStore?: boolean
  // The synced profile row (RF-89) the onboarding store lays over the answers; the seed writes the scenario's profile to it.
  syncedProfile?: SyncedProfile
  // Home's real route and the screen it pushes (HomeNavigator) instead of the Home screen alone.
  withRoute?: boolean
}

// A fresh install, as in the Maestro flows: no clock offset (`offset`: one left by an earlier review scenario).
const seed = async (
  scenario: SeedScenarioName,
  { withSnapshots = true, offset = null, onboarding, tobacco, withTobaccoStore = true, syncedProfile, withRoute = false }: SeedOptions = {},
) => {
  const storage = memoryStorage(offset)
  const clock = createDevClock({ storage, realNow: () => realNow })
  // A fresh install: onboarding finished on the real today, no score consent yet.
  const harness = setUpCheckIn({ consent: false, completedAt: realNow.toISOString(), services: { now: clock.now }, onboarding, tobacco, syncedProfile })
  const saveSyncedProfile = jest.fn(async ({ birthYear, sex, heightCm, wheelchair, hideWeight }: OnboardingAnswers['profile']) => {
    harness.profileRow.value = { birthYear, sex, heightCm, wheelchair, hideWeight }
  })
  const quitPlanStore = harness.quitPlanStore
  const openQuitPlanStore = quitPlanStore && withTobaccoStore ? async () => quitPlanStore : undefined
  if (withSnapshots) harness.store.scoreSnapshots = createScoreSnapshotStore(repository, { now: clock.now, newId: () => `s-${(ids += 1)}` })
  const moveOnboardingFinish = jest.fn(async (completedAt: string) => {
    const state = harness.repository.state
    if (!state) throw new Error('no onboarding state')
    harness.repository.state = { ...state, completedAt }
  })
  const onFinished = jest.fn()
  await render(
    <harness.Providers>
      <DebugSeedScreen
        scenario={scenario}
        openCheckInStore={async () => harness.store}
        onFinished={onFinished}
        clock={clock}
        moveOnboardingFinish={moveOnboardingFinish}
        saveSyncedProfile={syncedProfile ? saveSyncedProfile : undefined}
        openQuitPlanStore={openQuitPlanStore}
      />
      {withRoute ? <HomeNavigator /> : <HomeScreen onOpen={jest.fn()} />}
      <StatusRecorder />
    </harness.Providers>,
  )
  return { ...harness, storage, onFinished, moveOnboardingFinish, saveSyncedProfile }
}

const statusLine = async () => {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    const line = screen.queryByTestId('home.score.status')
    // Settled on a comparison: the trend or the waiting line (not loading, building, baseline days or pending).
    if (line && (seen.at(-1) === 'trend' || seen.at(-1) === 'waiting')) return line
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
  }
  throw new Error('the status line never settled')
}

// Today's score as the app works it out, from what the seed stored.
const todayScoreOf = (harness: Awaited<ReturnType<typeof seed>>) =>
  scoreForDay(today, {
    answers: parseAnswers(harness.repository.state?.answers),
    records: harness.store.records.filter((record) => checkInHistoryFor(today).includes(record.day)),
    country: '',
    health: null,
    weekly: null,
    quitPlan: null,
    tobaccoRow: null,
  })

describe('Home trend seed scenarios', () => {
  it.each(['trendUp', 'trendDown', 'trendDownAreas', 'trendWaiting', 'trendOldConfig'] as const)('%s keeps the real clock and moves onboarding 10 days back', (name) => {
    expect(seedClockOffsetMs(name, realNow)).toBe(0)
    expect(seedOnboardingFinishFor(name, today)).toBe(new Date(2026, 10, 21, 12, 0).toISOString())
    expect(seedReviewDayFor(name, today)).toBe('sun')
  })

  // Sunday 29 November to Saturday 5 December 2026.
  it.each([
    ['2026-11-29', 'mon', 6],
    ['2026-11-30', 'sat', 2],
    ['2026-12-01', 'sun', 2],
    ['2026-12-02', 'sun', 3],
    ['2026-12-03', 'sun', 4],
    ['2026-12-04', 'sun', 5],
    ['2026-12-05', 'mon', 5],
  ] as const)('on %s the review day is %s, %i days back: never today or yesterday', (day, expected, back) => {
    expect(trendReviewDayFor(day)).toBe(expected)
    expect(lastReviewDayBefore(day, expected)).toBe(addDays(day, -back))
  })

  it('trendUp: "3 higher than last week", no "See why", against the review day\'s row', async () => {
    const harness = await seed('trendUp')
    await waitFor(() => expect(harness.onFinished).toHaveBeenCalledTimes(1))
    expect(harness.storage.value).toBeNull()
    expect(parseAnswers(harness.repository.state?.answers).rhythm.reviewDay).toBe('sun')

    const line = await statusLine()
    const current = todayScoreOf(harness).score!
    expect(line).toHaveTextContent('3 higher than last week')
    expect(screen.queryByTestId('home.score.seeWhy')).toBeNull()
    expect(screen.getByTestId('home.score.state.number').props.accessibilityLabel).toBe(
      `To-the-100 score ${current} out of 100. 3 higher than last week. 6 of 11 areas measured.`,
    )
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toMatchObject([{ score: current - 3, configVersion: currentScoringConfig.version }])
    expect(seen).not.toContain('waiting')
  })

  it('trendDown: "2 lower than last week" with "See why"', async () => {
    const harness = await seed('trendDown')
    await waitFor(() => expect(harness.onFinished).toHaveBeenCalledTimes(1))

    const line = await statusLine()
    expect(line).toHaveTextContent('2 lower than last week')
    expect(screen.getByTestId('home.score.seeWhy')).toBeTruthy()
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toMatchObject([{ score: todayScoreOf(harness).score! + 2 }])
  })

  // The coordinator, 20 Dec: trendDown's row has today's fractions, so Why your score moved only ever showed part 6 on a
  // device. trendDownAreas has real area moves: today Food 0.78 and Family and friends 0.75; on the review day 0.89 and
  // 1, and Sleep 0.97 (today 1), out of the 56 weight measured.
  it('trendDownAreas: the row is today with three area fractions changed, scored by the config (no hand-set total)', async () => {
    const harness = await seed('trendDownAreas')
    await waitFor(() => expect(harness.onFinished).toHaveBeenCalledTimes(1))
    await statusLine()

    const todayFractions = toScoreSnapshotInput(todayScoreOf(harness)).pillarFractions as Partial<Record<PillarId, number>>
    expect(todayFractions).toEqual({ food: 0.78, smokeFree: 1, sleep: 1, familyFriends: 0.75, alcohol: 1, body: 1 })
    const [row] = await repository.listScoreSnapshots(reviewDay, reviewDay)
    const rowFractions = row!.pillarFractions as Partial<Record<PillarId, number>>
    expect(rowFractions).toEqual({ ...todayFractions, food: 0.89, familyFriends: 1, sleep: 0.97 })
    // The score from the weights in the config, worked out here on its own: round(Σ hundredths × weight / Σ weight).
    const measured = Object.entries(rowFractions) as [PillarId, number][]
    const weightSum = measured.reduce((sum, [id]) => sum + currentScoringConfig.weights[id], 0)
    const hundredths = measured.reduce((sum, [id, fraction]) => sum + Math.round(fraction * 100) * currentScoringConfig.weights[id], 0)
    expect(weightSum).toBe(56)
    expect(row).toMatchObject({ score: Math.round(hundredths / weightSum), measuredCount: 6, configVersion: currentScoringConfig.version })
    expect(row!.score).toBe(97)
    expect(todayScoreOf(harness).score).toBe(91)
  })

  it('trendDownAreas: Home says "6 lower", See why opens /why-score-moved, and it shows two area lines, biggest first, each in two texts', async () => {
    const harness = await seed('trendDownAreas', { withRoute: true })
    await waitFor(() => expect(harness.onFinished).toHaveBeenCalledTimes(1))

    const line = await statusLine()
    expect(line).toHaveTextContent('6 lower than last week')
    expect(screen.getByTestId('home.score.state.number').props.accessibilityLabel).toBe(
      'To-the-100 score 91 out of 100. 6 lower than last week. 6 of 11 areas measured.',
    )
    expect(screen.queryByTestId('home.score.seeWhatChanged')).toBeNull()
    await fireEvent.press(screen.getByTestId('home.score.seeWhy'))
    expect(mockPush).toHaveBeenCalledWith('/why-score-moved')

    expect(await screen.findByTestId('progress.why.state.number')).toBeTruthy()
    expect(screen.getByTestId('progress.why.trend')).toHaveTextContent('6 lower than last week')
    expect(screen.getByTestId('progress.why.moved')).toHaveTextContent('Areas that moved')
    const areaLines = screen.getAllByTestId(/^progress\.why\.area\./)
    expect(areaLines.map((node) => node.props.testID)).toEqual(['progress.why.area.familyFriends', 'progress.why.area.food'])
    const texts = areaLines.map((node) => within(node).getAllByText(/./).filter((text) => text.props.accessibilityElementsHidden !== true).map((text) => text.props.children))
    expect(texts).toEqual([
      ['Family and friends · ', '4 lower'],
      ['Food · ', '3 lower'],
    ])
    expect(areaLines.map((node) => node.props.accessibilityLabel)).toEqual(['Family and friends, 4 points lower.', 'Food, 3 points lower.'])
    // Sleep's rise (0.43 of a point) has no line; part 3 and part 6 stay hidden (no area added or paused, two lines shown).
    expect(screen.queryByTestId('progress.why.area.sleep')).toBeNull()
    expect(screen.queryByTestId('progress.why.whatChanged')).toBeNull()
    expect(screen.queryByTestId('progress.why.small')).toBeNull()
  })

  it('trendWaiting: the waiting line, and no row for the review day even after the backfill', async () => {
    const harness = await seed('trendWaiting')
    await waitFor(() => expect(harness.onFinished).toHaveBeenCalledTimes(1))

    const line = await statusLine()
    expect(line).toHaveTextContent('First comparison after your review on Sunday')
    expect(screen.queryByTestId('home.score.seeWhy')).toBeNull()
    expect(screen.getByTestId('home.score.state.number').props.accessibilityLabel).toMatch(/ 6 of 11 areas measured\.$/)
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toEqual([])
    expect(seen).not.toContain('trend')
  })

  it('trendOldConfig: "Same as last week" from the review day recalculated in memory; the old row is kept as it is', async () => {
    const harness = await seed('trendOldConfig')
    await waitFor(() => expect(harness.onFinished).toHaveBeenCalledTimes(1))

    const line = await statusLine()
    expect(line).toHaveTextContent('Same as last week')
    expect(screen.queryByTestId('home.score.seeWhy')).toBeNull()
    const current = todayScoreOf(harness).score!
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toMatchObject([
      { score: current >= 50 ? current - 30 : current + 30, configVersion: seedOldConfigVersion },
    ])
  })

  // Malik, 19 Dec: today's score was worked out with no tobacco row, while Home scored the stored row.
  it('trendDown over a stored vape-only row: the row is reset to "never" and Home says "2 lower than last week"', async () => {
    const vapeOnly: TobaccoInput = { status: 'current', quitDate: null, products: ['vape'], smokingAtHome: false, answeredOn: '2026-11-21', stoppedAgo: null }
    const harness = await seed('trendDown', { tobacco: vapeOnly })
    await waitFor(() => expect(harness.onFinished).toHaveBeenCalledTimes(1))

    const line = await statusLine()
    expect(line).toHaveTextContent('2 lower than last week')
    expect(screen.getByTestId('home.score.seeWhy')).toBeTruthy()
    expect(harness.quitPlanStore?.row).toMatchObject({ status: 'never', quitDate: null, products: [], smokingAtHome: false, stoppedAgo: null })
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toMatchObject([{ score: todayScoreOf(harness).score! + 2 }])
  })

  it('without the tobacco store a stored row that disagrees stops the seed with the error state', async () => {
    const vapeOnly: TobaccoInput = { status: 'current', quitDate: null, products: ['vape'], smokingAtHome: false, answeredOn: '2026-11-21', stoppedAgo: null }
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const harness = await seed('trendDown', { tobacco: vapeOnly, withTobaccoStore: false })
    // The quit plan provider has read the row before the seed starts.
    expect(await screen.findByTestId('debug.seed.state.error')).toBeTruthy()
    expect(harness.onFinished).not.toHaveBeenCalled()
    expect(harness.quitPlanStore?.row).toMatchObject({ status: 'current', products: ['vape'] })
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toEqual([])
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('disagrees with the scenario'))
    warn.mockRestore()
  })

  // The coordinator, 19 Dec: complete-onboarding.yaml on a fresh install (nothing picked, consent declined, "Looks right"
  // with nothing set, "Not now" to the score) leaves an empty synced profile row. Every load lays it over the answers,
  // so the seeded height was blanked by the reload and Body went unmeasured: 5 of 11, "add 1 more area".
  it('trendDown after a fresh onboarding with an empty synced profile row: 6 of 11 and "2 lower than last week"', async () => {
    const harness = await seed('trendDown', {
      onboarding: { ...emptyAnswers },
      tobacco: null,
      syncedProfile: { birthYear: null, sex: null, heightCm: null, wheelchair: null, hideWeight: false },
    })
    await waitFor(() => expect(harness.onFinished).toHaveBeenCalledTimes(1))

    const line = await statusLine()
    expect(line).toHaveTextContent('2 lower than last week')
    expect(screen.getByTestId('home.score.state.number').props.accessibilityLabel).toMatch(/ 6 of 11 areas measured\.$/)
    expect(harness.profileRow.value).toEqual({ birthYear: 1965, sex: 'male', heightCm: 175, wheelchair: false, hideWeight: false })
    expect(harness.quitPlanStore?.row).toMatchObject({ status: 'never' })
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toMatchObject([{ score: todayScoreOf(harness).score! + 2 }])
  })

  it('sets an earlier review scenario\'s clock offset back to the real time', async () => {
    const harness = await seed('trendUp', { offset: String(3 * 24 * 60 * 60 * 1000) })
    await waitFor(() => expect(harness.onFinished).toHaveBeenCalledTimes(1))
    expect(harness.storage.value).toBeNull()
  })

  it('without the snapshot store a trend scenario says so and never finishes', async () => {
    const harness = await seed('trendUp', { withSnapshots: false })
    expect(await screen.findByTestId('debug.seed.state.error')).toBeTruthy()
    expect(harness.onFinished).not.toHaveBeenCalled()
  })
})

// Weekly review step 1 with Home's trend (#447): the review opens only on the review day, so these scenarios move the
// clock there (as `reviewDay`) and write the row for the review day a week back (as the trend scenarios). Maestro:
// apps/e2e/flows/weeklyreview-trend.yaml. Real time Tuesday 1 December 15:00; the clock moves to Sunday 6 December
// 15:00, onboarding to Thursday 26 November, noon (10 days back), and the row is for Sunday 29 November.
describe('Weekly review trend seed scenarios', () => {
  const dayMs = 24 * 60 * 60 * 1000
  const reviewToday = '2026-12-06'
  const weekBack = '2026-11-29'
  const movedNow = new Date(2026, 11, 6, 15, 0)

  it.each(['reviewDayTrendDown', 'reviewDayAreaAdded'] as const)('%s moves the clock to Sunday and onboarding 10 days before it; the row is for the Sunday a week back', (name) => {
    expect(seedClockOffsetMs(name, realNow)).toBe(5 * dayMs)
    expect(seedReviewDayFor(name, reviewToday)).toBe('sun')
    expect(seedOnboardingFinishFor(name, reviewToday)).toBe(new Date(2026, 10, 26, 12, 0).toISOString())
    expect(lastReviewDayBefore(reviewToday, 'sun')).toBe(weekBack)
  })

  // `onboardingDaysAgo` is read from `reviewDay` first: a scenario with both must not say two things.
  it('every scenario with a review day and a trend row moves onboarding the same number of days for both', () => {
    const both = Object.entries(seedScenarios).flatMap(([name, scenario]: [string, SeedScenario]) =>
      scenario.reviewDay && scenario.trend ? [[name, scenario.reviewDay.onboardingDaysAgo, scenario.trend.onboardingDaysAgo] as const] : [],
    )
    expect(both.map(([name]) => name)).toEqual(['reviewDayTrendDown', 'reviewDayAreaAdded'])
    for (const [, reviewDays, trendDays] of both) expect(reviewDays).toBe(trendDays)
  })

  // Seeds on the weekly review harness (real weekly review stores over SQLite), then opens the review as the app does
  // once the seed hands back: step 1 is worked out from what the seed stored.
  const seedAndOpenReview = async (scenario: 'reviewDayTrendDown' | 'reviewDayAreaAdded') => {
    const storage = memoryStorage(null)
    const clock = createDevClock({ storage, realNow: () => realNow })
    // A fresh install: onboarding finished on the real today (Tuesday 1 December).
    const harness = await setUpWeeklyReview({ onboarding: { ...emptyAnswers }, consent: false, now: movedNow, completedAt: realNow.toISOString(), services: { now: clock.now } })
    repository = createScoreSnapshotRepository(harness.db)
    harness.checkInStore.scoreSnapshots = createScoreSnapshotStore(repository, { now: clock.now, newId: () => `s-${(ids += 1)}` })
    const moveOnboardingFinish = jest.fn(async (completedAt: string) => {
      const state = harness.onboardingRepository.state
      if (!state) throw new Error('no onboarding state')
      harness.onboardingRepository.state = { ...state, completedAt }
    })
    const onOpenScoreReason = jest.fn()
    let finish: () => void = () => undefined
    const SeedThenReview = () => {
      const [isSeeded, setSeeded] = useState(false)
      finish = () => setSeeded(true)
      return isSeeded ? (
        <WeeklyReviewScreen mode="review" onClose={jest.fn()} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenPaywall={jest.fn()} onOpenScoreReason={onOpenScoreReason} />
      ) : (
        <DebugSeedScreen scenario={scenario} openCheckInStore={async () => harness.checkInStore} onFinished={() => finish()} clock={clock} moveOnboardingFinish={moveOnboardingFinish} />
      )
    }
    await render(
      <harness.Providers>
        <SeedThenReview />
      </harness.Providers>,
    )
    await screen.findByTestId('weeklyReview.week.score', {}, { timeout: 4000 })
    const today = scoreForDay(reviewToday, {
      answers: parseAnswers(harness.onboardingRepository.state?.answers),
      records: harness.checkInStore.records.filter((record) => checkInHistoryFor(reviewToday).includes(record.day)),
      country: '',
      health: null,
      weekly: null,
      quitPlan: null,
      tobaccoRow: null,
    })
    return { storage, onOpenScoreReason, harness, today }
  }

  it('reviewDayTrendDown: step 1 says "2 lower than last week" with See why to Why your score moved', async () => {
    const { storage, onOpenScoreReason, harness, today } = await seedAndOpenReview('reviewDayTrendDown')
    expect(storage.value).toBe(String(5 * dayMs))
    expect(parseAnswers(harness.onboardingRepository.state?.answers).rhythm.reviewDay).toBe('sun')
    expect(harness.onboardingRepository.state?.completedAt).toBe(new Date(2026, 10, 26, 12, 0).toISOString())
    // One seeded row, a week back; today's 37 days of check-ins end on the moved today.
    expect(harness.checkInStore.records.map((record) => record.day).at(-1)).toBe(reviewToday)
    expect(await repository.listScoreSnapshots(weekBack, weekBack)).toMatchObject([{ score: today.score! + 2, configVersion: currentScoringConfig.version }])
    expect(toScoreSnapshotInput(today).measuredCount).toBe(6)

    // Not the first review: Home's trend, never the baseline line.
    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent('2 lower than last week')
    expect(screen.getByTestId('weeklyReview.week.score').props.accessibilityLabel).toBe(`To-the-100 score ${today.score} out of 100. 2 lower than last week.`)
    expect(screen.queryByText(/Your first week/)).toBeNull()
    await fireEvent.press(screen.getByTestId('weeklyReview.week.seeWhy'))
    expect(onOpenScoreReason).toHaveBeenCalledWith({ to: 'whyScoreMoved' })
  })

  it('reviewDayAreaAdded: Mood added since last week (7 areas, the row has 6); See why goes to What changed this week', async () => {
    const { onOpenScoreReason, today } = await seedAndOpenReview('reviewDayAreaAdded')
    const todayFractions = toScoreSnapshotInput(today).pillarFractions as Partial<Record<PillarId, number>>
    expect(todayFractions).toEqual({ food: 0.78, smokeFree: 1, sleep: 1, familyFriends: 0.75, alcohol: 1, body: 1, mood: 0.75 })
    const [row] = await repository.listScoreSnapshots(weekBack, weekBack)
    const { mood: _mood, ...withoutMood } = todayFractions
    expect(row?.pillarFractions).toEqual(withoutMood)
    expect(row).toMatchObject({ measuredCount: 6, score: 91, configVersion: currentScoringConfig.version })
    expect(today.score).toBe(89)

    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent('2 lower than last week')
    expect(screen.getByTestId('weeklyReview.week.score').props.accessibilityLabel).toBe('To-the-100 score 89 out of 100. 2 lower than last week.')
    await fireEvent.press(screen.getByTestId('weeklyReview.week.seeWhy'))
    expect(onOpenScoreReason).toHaveBeenCalledWith({ to: 'whatChanged' })
  })
})
