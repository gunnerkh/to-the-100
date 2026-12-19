import { act, render, screen, waitFor } from '@testing-library/react-native'
import { scoringConfigV1 } from '@tothe100/core-scoring'
import { createScoreSnapshotRepository, type ScoreSnapshotRepository, type TobaccoInput } from '@tothe100/platform-storage'
import { setUpCheckIn } from './checkInTestHarness'
import { checkInHistoryFor } from './checkInScore'
import { DebugSeedScreen, HomeScreen } from './components'
import {
  seedClockOffsetMs,
  seedOldConfigVersion,
  seedOnboardingFinishFor,
  seedReviewDayFor,
  trendReviewDayFor,
  type SeedScenarioName,
} from './debugSeed'
import { addDays } from './checkInAnswers'
import { lastReviewDayBefore } from './scoreTrend'
import { createDevClock, type DevClockStorage } from './devClock'
import { useHomeView } from './hooks'
import { emptyAnswers, parseAnswers, type OnboardingAnswers } from './onboardingAnswers'
import type { SyncedProfile } from './onboardingStore'
import { createScoreSnapshotStore, scoreForDay } from './scoreSnapshots'
import { openTestDatabase } from './sync/testDatabase'

// The Home trend seed scenarios (debugSeed.ts: trendUp, trendDown, trendWaiting, trendOldConfig) take Home to the trend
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
})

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
}

// A fresh install, as in the Maestro flows: no clock offset (`offset`: one left by an earlier review scenario).
const seed = async (
  scenario: SeedScenarioName,
  { withSnapshots = true, offset = null, onboarding, tobacco, withTobaccoStore = true, syncedProfile }: SeedOptions = {},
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
      <HomeScreen onOpen={jest.fn()} />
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
  it.each(['trendUp', 'trendDown', 'trendWaiting', 'trendOldConfig'] as const)('%s keeps the real clock and moves onboarding 10 days back', (name) => {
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
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toMatchObject([{ score: current - 3, configVersion: scoringConfigV1.version }])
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
