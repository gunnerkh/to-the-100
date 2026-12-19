import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { scoringConfigV1 } from '@tothe100/core-scoring'
import { createScoreSnapshotRepository, type CheckInRecord, type ScoreSnapshotRepository } from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { HomeScreen } from './components'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, type DayScoringSources } from './scoreSnapshots'
import { openTestDatabase } from './sync/testDatabase'

// RF-23 reader 1: Home's trend reads the last review day's daily score row (score display rules rows 4b, 7 and 8).

// Tuesday 1 December 2026, 15:00. Onboarding was on 20 November (baseline day 12); the review day is Sunday 29 November.
const now = new Date(2026, 11, 1, 15, 0)
const today = '2026-12-01'
const reviewDay = '2026-11-29'

const onboarding: Partial<OnboardingAnswers> = {
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'never' },
  baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
}
const answers: OnboardingAnswers = { ...emptyAnswers, alcohol: 'yes', ...onboarding }

const seeded: CheckInRecord[] = Array.from({ length: 40 }, (_, index) => {
  const day = addDays(today, index - 39)
  return checkInRecord(day, { mood: 2 + (index % 4), drinks: index % 3, goodGroups: ['vegetables', 'fruit'], limitAnswer: false })
})
const sources: DayScoringSources = { answers, records: seeded, country: 'GB', health: null, weekly: null, quitPlan: null, tobaccoRow: null }

// Today's live score is the backfill of today (the writer's gate test), so the expected change is known up front.
const todayScore = scoreForDay(today, sources)
const reviewDayScore = scoreForDay(reviewDay, sources)

let repository: ScoreSnapshotRepository
let floor: HealthImportFloor = { canReadHealth: true, healthImportSince: null }
let ids = 0

beforeEach(async () => {
  repository = createScoreSnapshotRepository(await openTestDatabase())
  floor = { canReadHealth: true, healthImportSince: null }
  ids = 0
})

// A row as the writer saves it, with another score (and other areas, or another config, when given).
const seedReviewDay = (score: number, change: { configVersion?: string; pillarFractions?: Record<string, number> } = {}) =>
  repository.saveScoreSnapshot(
    reviewDay,
    { ...toScoreSnapshotInput(reviewDayScore), score, ...change },
    { updatedAt: 't', newId: () => `seed-${(ids += 1)}` },
  )

const renderHome = async () => {
  const { Providers, store } = setUpCheckIn({ onboarding, records: [...seeded], now })
  store.scoreSnapshots = createScoreSnapshotStore(repository, {
    now: () => now,
    newId: () => `s-${(ids += 1)}`,
    readHealthImportFloor: async () => floor,
  })
  const onOpen = jest.fn()
  await render(
    <Providers>
      <HomeScreen onOpen={onOpen} />
    </Providers>,
  )
  await screen.findByTestId('home.score.state.number')
  return { onOpen }
}

const statusLine = async () => {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    const line = screen.queryByTestId('home.score.status')
    if (line) return line
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
  }
  throw new Error('the status line never showed')
}

const trendText = (change: number) =>
  change > 0 ? `${change} higher than last week` : change < 0 ? `${-change} lower than last week` : 'Same as last week'

const cardLabel = () => screen.getByTestId('home.score.state.number').props.accessibilityLabel as string

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
beforeEach(() => {
  mockFontScale = 1
})

describe('Home trend from the daily score rows', () => {
  it('row 7: "3 higher than last week" against the review day\'s row, with the screen reader label and no "See why"', async () => {
    const current = todayScore.score!
    await seedReviewDay(current - 3)
    await renderHome()

    expect(await statusLine()).toHaveTextContent('3 higher than last week')
    expect(cardLabel()).toBe(`To-the-100 score ${current} out of 100. 3 higher than last week. ${todayScore.measuredCount} of 11 areas measured.`)
    expect(screen.queryByTestId('home.score.seeWhy')).toBeNull()
  })

  it('row 7: lower shows "See why", which opens Why my score moved', async () => {
    const current = todayScore.score!
    await seedReviewDay(current + 2)
    const { onOpen } = await renderHome()

    expect(await statusLine()).toHaveTextContent('2 lower than last week')
    await fireEvent.press(screen.getByTestId('home.score.seeWhy'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'whyScoreMoved' })
  })

  it('row 8: an area measured now that was not on the review day shows "See why" when higher too', async () => {
    const current = todayScore.score!
    const { food: _dropped, ...fewer } = toScoreSnapshotInput(reviewDayScore).pillarFractions as Record<string, number>
    expect(_dropped).toBeDefined()
    await seedReviewDay(current - 4, { pillarFractions: fewer })
    await renderHome()

    expect(await statusLine()).toHaveTextContent('4 higher than last week')
    expect(screen.getByTestId('home.score.seeWhy')).toBeTruthy()
  })

  it('a review day the app was not opened on is backfilled, then compared', async () => {
    await renderHome()
    expect(await statusLine()).toHaveTextContent(trendText(todayScore.score! - reviewDayScore.score!))
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toMatchObject([{ score: reviewDayScore.score }])
  })

  it('row 7 after a config change: compares with the review day recalculated in memory, and leaves the old row as it is', async () => {
    await seedReviewDay(12, { configVersion: 'v0' })
    await renderHome()

    // The old row's 12 is never the comparison.
    expect(reviewDayScore.score).not.toBe(12)
    expect(await statusLine()).toHaveTextContent(trendText(todayScore.score! - reviewDayScore.score!))
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toMatchObject([{ score: 12, configVersion: 'v0' }])
    expect(scoringConfigV1.version).not.toBe('v0')
  })

  it('row 4b: no row for the review day (erased with health information) shows the waiting line, never an old trend', async () => {
    // "Delete my health information" yesterday: the review day is on or before the floor, so it is never rescored.
    floor = { canReadHealth: true, healthImportSince: new Date(2026, 10, 30, 9, 0).toISOString() }
    await renderHome()

    expect(await statusLine()).toHaveTextContent('First comparison after your review on Sunday')
    expect(screen.queryByTestId('home.score.seeWhy')).toBeNull()
  })

  it('keeps the trend whole at 200% text: the line is not cut to one line', async () => {
    mockFontScale = 2
    await seedReviewDay(todayScore.score! + 2)
    await renderHome()

    const line = await statusLine()
    expect(line).toHaveTextContent('2 lower than last week')
    expect(line.props.numberOfLines).toBeUndefined()
    expect(screen.getByTestId('home.score.seeWhy')).toBeTruthy()
  })
})
