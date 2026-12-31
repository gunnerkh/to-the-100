import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type * as CoreScoring from '@tothe100/core-scoring'
import { createScoreSnapshotRepository, type CheckInRecord, type ScoreSnapshotRepository } from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import type { ReactNode } from 'react'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { HomeScreen, WeeklyReviewScreen, WhyScoreMovedScreen } from './components'
import type { OnboardingServices } from './hooks'
import { expectFlushLink } from './linkTestHarness'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, type DayScoringSources } from './scoreSnapshots'
import { derivationOnlyConfig, historyAfter, olderScoringConfig, sameScoreConfig } from './scoringUpdateTestConfigs'
import { openAgreedDatabase, storeSyncedHealthYes } from './healthConsentTestHarness'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// Score display rules row 6, "Scoring updated" (RF-113 item 8), worked out in memory from the versioned configs (Hirao,
// #423 review, answer 1) and shown on Home, weekly review step 1 and Why your score moved. Only v1 exists (released on
// 2 December 2026 here, whatever its own day is), so each test passes a config history with an older test version before it.

jest.mock('@tothe100/core-scoring', () => {
  const actual = jest.requireActual<typeof CoreScoring>('@tothe100/core-scoring')
  return { ...actual, currentScoringConfig: { ...actual.currentScoringConfig, releasedOn: '2026-12-02' } }
})
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const reviewDay = '2026-11-29'
const onboarding: Partial<OnboardingAnswers> = {
  alcohol: 'yes',
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'never' },
  baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
}
const recordsUpTo = (today: string): CheckInRecord[] =>
  Array.from({ length: 40 }, (_, index) =>
    checkInRecord(addDays(today, index - 39), { mood: 2 + (index % 4), drinks: index % 3, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }),
  )
const sourcesFor = (records: CheckInRecord[]): DayScoringSources => ({
  answers: { ...emptyAnswers, ...onboarding },
  records,
  country: 'GB',
  health: null,
  weekly: null,
  quitPlan: null,
  tobaccoRow: null,
  readings: null,
  setupDay: '2026-11-20',
})

let ids = 0
const floor = async (): Promise<HealthImportFloor> => ({ canReadHealth: true, healthImportSince: null })

// The review day's row as the writer saves it under the current config: without row 6, Home shows the trend.
const seedReviewDay = async (repository: ScoreSnapshotRepository, records: CheckInRecord[], day = reviewDay) => {
  const row = toScoreSnapshotInput(scoreForDay(day, sourcesFor(records)))
  await repository.saveScoreSnapshot(day, row, { updatedAt: 't', newId: () => `seed-${(ids += 1)}` })
}

const settle = async () => {
  for (let tick = 0; tick < 30; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
}

// Thursday 3 December 2026, 15:00: day 2 of v1. Onboarding on 20 November, so the baseline week is over.
const inWindow = new Date(2026, 11, 3, 15, 0)

const renderWithCheckIn = async (node: ReactNode, { now = inWindow, services = {}, lastReviewDay = reviewDay }: { now?: Date; services?: Partial<OnboardingServices>; lastReviewDay?: string } = {}) => {
  const today = addDays('2026-12-03', Math.round((now.getTime() - inWindow.getTime()) / 86_400_000))
  const records = recordsUpTo(today)
  const repository = createScoreSnapshotRepository(await openAgreedDatabase())
  await seedReviewDay(repository, records, lastReviewDay)
  const { Providers, store } = setUpCheckIn({ onboarding, records: [...records], now, services })
  store.scoreSnapshots = createScoreSnapshotStore(repository, { now: () => now, newId: () => `s-${(ids += 1)}`, readHealthImportFloor: floor })
  await render(<Providers>{node}</Providers>)
  await settle()
}

// Rows 7 and 8: "3 higher than last week", "Same as last week", "2 lower than last week".
const trendLine = /than last week|Same as last week/

const updatedServices = { scoringConfigHistory: historyAfter(olderScoringConfig) }

describe('Home (row 6)', () => {
  it('"Scoring updated · See what changed" in the trend\'s place, no arrow, no "See why"', async () => {
    const onOpen = jest.fn()
    await renderWithCheckIn(<HomeScreen onOpen={onOpen} />, { services: updatedServices })

    expect(screen.getByTestId('home.score.status')).toHaveTextContent('Scoring updated')
    expect(screen.queryByTestId('home.score.trendIcon', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByTestId('home.score.seeWhy')).toBeNull()
    expect(screen.getByTestId('home.score.state.number').props.accessibilityLabel).toContain('Scoring updated.')
    await fireEvent.press(screen.getByTestId('home.score.seeWhatChanged'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'whatChanged' })
  })

  it('a version that changes only how inputs are derived (the check-in windows), not the points, shows it too', async () => {
    await renderWithCheckIn(<HomeScreen onOpen={jest.fn()} />, { services: { scoringConfigHistory: historyAfter(derivationOnlyConfig) } })
    expect(screen.getByTestId('home.score.status')).toHaveTextContent('Scoring updated')
  })

  it('the trend with only v1 shipped (the app today)', async () => {
    await renderWithCheckIn(<HomeScreen onOpen={jest.fn()} />)
    expect(screen.getByTestId('home.score.status')).toHaveTextContent(trendLine)
    expect(screen.queryByTestId('home.score.seeWhatChanged')).toBeNull()
  })

  it('the trend when the update did not change this user\'s score', async () => {
    await renderWithCheckIn(<HomeScreen onOpen={jest.fn()} />, { services: { scoringConfigHistory: historyAfter(sameScoreConfig) } })
    expect(screen.getByTestId('home.score.status')).toHaveTextContent(trendLine)
  })

  it('the trend again from the 8th day after the release (Wednesday 9 December)', async () => {
    await renderWithCheckIn(<HomeScreen onOpen={jest.fn()} />, { now: new Date(2026, 11, 9, 15, 0), services: updatedServices, lastReviewDay: '2026-12-06' })
    expect(screen.getByTestId('home.score.status')).toHaveTextContent(trendLine)
    expect(screen.queryByTestId('home.score.seeWhatChanged')).toBeNull()
  })
})

describe('Why your score moved (row 6)', () => {
  it('summary line 3 is "Scoring updated", as on Home', async () => {
    await renderWithCheckIn(<WhyScoreMovedScreen onOpen={jest.fn()} onBack={jest.fn()} />, { services: updatedServices })
    expect(screen.getByTestId('progress.why.state.number')).toBeTruthy()
    expect(screen.getByTestId('progress.why.trend')).toHaveTextContent('Scoring updated')
  })
})

describe('Weekly review step 1 (row 6)', () => {
  // Sunday 6 December 2026, review day, day 5 of v1; the last completed review day is 29 November.
  const reviewSunday = new Date(2026, 11, 6, 15, 0)
  const records = recordsUpTo('2026-12-06')

  const renderStep1 = async (services: Partial<OnboardingServices>) => {
    const harness = await setUpWeeklyReview({
      onboarding,
      records: [...records],
      now: reviewSunday,
      services,
      seed: async (db) => {
        await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('typicalDay', 'mostlySitting', 't')")
      },
    })
    await storeSyncedHealthYes(harness.db)
    const repository = createScoreSnapshotRepository(harness.db)
    await seedReviewDay(repository, records)
    harness.checkInStore.scoreSnapshots = createScoreSnapshotStore(repository, { now: () => reviewSunday, newId: () => `s-${(ids += 1)}`, readHealthImportFloor: floor })
    const onOpenScoreReason = jest.fn()
    await render(
      <harness.Providers>
        <WeeklyReviewScreen mode="review" onClose={jest.fn()} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenPaywall={jest.fn()} onOpenScoreReason={onOpenScoreReason} />
      </harness.Providers>,
    )
    await screen.findByTestId('weeklyReview.week.score', {}, { timeout: 4000 })
    return { onOpenScoreReason }
  }

  it('"Scoring updated" and "See what changed" instead of the trend and "See why"', async () => {
    const { onOpenScoreReason } = await renderStep1(updatedServices)
    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent('Scoring updated')
    expect(screen.queryByTestId('weeklyReview.week.trendIcon', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByTestId('weeklyReview.week.seeWhy')).toBeNull()
    expect(screen.getByTestId('weeklyReview.week.score').props.accessibilityLabel).toContain('Scoring updated.')
    expectFlushLink('weeklyReview.week.seeWhatChanged')
    await fireEvent.press(screen.getByTestId('weeklyReview.week.seeWhatChanged'))
    expect(onOpenScoreReason).toHaveBeenCalledWith({ to: 'whatChanged' })
  })

  it('the trend with only v1 shipped', async () => {
    await renderStep1({})
    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent(trendLine)
    expect(screen.queryByTestId('weeklyReview.week.seeWhatChanged')).toBeNull()
  })
})
