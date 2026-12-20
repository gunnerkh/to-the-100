import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { createScoreSnapshotRepository, type CheckInRecord, type ScoreSnapshotRepository } from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { WeeklyReviewScreen } from './components'
import { useCheckIn } from './hooks'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, type DayScoringSources } from './scoreSnapshots'
import { reviewSunday, setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// Weekly review step 1 (weekly-review 4): Home's trend line and "See why" (score display rules rows 7 and 8), worked
// out when step 1 opens and fixed while the review is open.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))

// Sunday 29 November 2026 is review day; the last completed review day is Sunday 22 November. Onboarding was on
// 20 November, so 22 November was the first review and this one is not.
const today = '2026-11-29'
const reviewDay = '2026-11-22'

const onboarding: Partial<OnboardingAnswers> = {
  alcohol: 'yes',
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'never' },
  baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
}
const records: CheckInRecord[] = Array.from({ length: 40 }, (_, index) =>
  checkInRecord(addDays(today, index - 39), { mood: 2 + (index % 4), drinks: index % 3, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }),
)
const sources: DayScoringSources = {
  answers: { ...emptyAnswers, ...onboarding },
  records,
  country: 'GB',
  health: null,
  weekly: null,
  quitPlan: null,
  tobaccoRow: null,
}
// The review day's areas, so a row with them has no area added or paused (row 7).
const reviewDayFractions = toScoreSnapshotInput(scoreForDay(reviewDay, sources)).pillarFractions as Record<string, number>

const setup: WeeklyReviewSetup = {
  onboarding,
  records: [...records],
  seed: async (db) => {
    await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('typicalDay', 'mostlySitting', 't')")
  },
}

let repository: ScoreSnapshotRepository
let floor: HealthImportFloor
let ids = 0
// What Home would compare with right now, render by render (the probe below).
let liveWeekly: number | null | 'pending' = 'pending'
let answerToday: ((drinks: number) => void) | null = null

beforeEach(() => {
  mockFontScale = 1
  floor = { canReadHealth: true, healthImportSince: null }
  ids = 0
  liveWeekly = 'pending'
  answerToday = null
})

// Reads the live comparison and can answer today's check-in, as Home and the check-in sheet would during the review.
const Probe = () => {
  const checkIn = useCheckIn()
  liveWeekly = checkIn.lastWeeklyScore.status === 'pending' ? 'pending' : (checkIn.lastWeeklyScore.weekly?.score ?? null)
  answerToday = (drinks) => checkIn.answer(today, { drinks })
  return null
}

type ReviewDayRow = { score: number; pillarFractions?: Record<string, number> } | null

const renderReview = async ({ row, setupOverride = {} }: { row: ReviewDayRow; setupOverride?: Partial<WeeklyReviewSetup> }) => {
  const harness = await setUpWeeklyReview({ ...setup, ...setupOverride })
  repository = createScoreSnapshotRepository(harness.db)
  if (row) await saveReviewDay(row)
  harness.checkInStore.scoreSnapshots = createScoreSnapshotStore(repository, {
    now: () => setupOverride.now ?? reviewSunday,
    newId: () => `s-${(ids += 1)}`,
    readHealthImportFloor: async () => floor,
  })
  const onOpenScoreReason = jest.fn()
  await render(
    <harness.Providers>
      <WeeklyReviewScreen
        mode="review"
        onClose={jest.fn()}
        onNeedHelp={jest.fn()}
        onOpenQuitPlan={jest.fn()}
        onOpenPaywall={jest.fn()}
        onOpenScoreReason={onOpenScoreReason}
      />
      <Probe />
    </harness.Providers>,
  )
  await screen.findByTestId('weeklyReview.week.score', {}, { timeout: 4000 })
  return { onOpenScoreReason }
}

const saveReviewDay = async ({ score, pillarFractions = reviewDayFractions }: NonNullable<ReviewDayRow>) => {
  const base = toScoreSnapshotInput(scoreForDay(reviewDay, sources))
  await repository.saveScoreSnapshot(reviewDay, { ...base, score, pillarFractions }, { updatedAt: 't', newId: () => `seed-${(ids += 1)}` })
}

const cardLabel = () => screen.getByTestId('weeklyReview.week.score').props.accessibilityLabel as string
// The score step 1 shows, from its screen reader label ("To-the-100 score 72 out of 100. …").
const shownScore = () => Number(/score (\d+) out of 100/.exec(cardLabel())?.[1])

const waitFor = async (check: () => boolean) => {
  for (let tick = 0; tick < 150 && !check(); tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
  expect(check()).toBe(true)
}

describe('weekly review step 1 trend (RF-23)', () => {
  it('row 7, higher: Home\'s trend line with the arrow (hidden from screen readers) and Home\'s screen reader text, no "See why"', async () => {
    await renderReview({ row: { score: 0 } })
    const score = shownScore()

    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent(`${score} higher than last week`)
    expect(screen.getByTestId('weeklyReview.week.trendIcon', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true)
    expect(cardLabel()).toBe(`To-the-100 score ${score} out of 100. ${score} higher than last week.`)
    expect(screen.queryByTestId('weeklyReview.week.seeWhy')).toBeNull()
  })

  it('row 7, lower: "See why" is a link that opens Why your score moved', async () => {
    const { onOpenScoreReason } = await renderReview({ row: { score: 100 } })
    const score = shownScore()

    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent(`${100 - score} lower than last week`)
    expect(screen.getByTestId('weeklyReview.week.trendIcon', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true)
    expect(cardLabel()).toBe(`To-the-100 score ${score} out of 100. ${100 - score} lower than last week.`)
    const link = screen.getByTestId('weeklyReview.week.seeWhy')
    expect(link).toHaveTextContent('See why')
    expect(link.props.accessibilityRole).toBe('link')
    await fireEvent.press(link)
    expect(onOpenScoreReason).toHaveBeenCalledWith({ to: 'whyScoreMoved' })
  })

  it('row 8: an area measured now that was not on the review day shows "See why" when higher too, to What changed', async () => {
    const { food: dropped, ...fewer } = reviewDayFractions
    expect(dropped).toBeDefined()
    const { onOpenScoreReason } = await renderReview({ row: { score: 0, pillarFractions: fewer } })

    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent(`${shownScore()} higher than last week`)
    await fireEvent.press(screen.getByTestId('weeklyReview.week.seeWhy'))
    expect(onOpenScoreReason).toHaveBeenCalledWith({ to: 'whatChanged' })
  })

  it('row 4b: no row for the last review day shows the number alone: no trend line, no "See why"', async () => {
    // "Delete my health information" yesterday: the review day is before the floor, so it is never rescored.
    floor = { canReadHealth: true, healthImportSince: new Date(2026, 10, 28, 9, 0).toISOString() }
    await renderReview({ row: null })

    expect(liveWeekly).toBeNull()
    expect(screen.queryByTestId('weeklyReview.week.status')).toBeNull()
    expect(screen.queryByTestId('weeklyReview.week.trendIcon', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByTestId('weeklyReview.week.seeWhy')).toBeNull()
    expect(cardLabel()).toBe(`To-the-100 score ${shownScore()} out of 100.`)
  })

  it('the first review keeps its baseline line: no trend and no "See why" even with an earlier row', async () => {
    // Onboarding on 26 November: Sunday 29 November is the first review.
    await renderReview({ row: { score: 100 }, setupOverride: { completedAt: new Date(2026, 10, 26, 10, 0).toISOString() } })

    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent("Your first week · here's your baseline")
    expect(screen.queryByTestId('weeklyReview.week.trendIcon', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByTestId('weeklyReview.week.seeWhy')).toBeNull()
  })

  it('the score and trend are the ones from when step 1 opened: a later change does not reach it while the review is open', async () => {
    await renderReview({ row: { score: 0 } })
    const score = shownScore()
    const label = cardLabel()
    expect(liveWeekly).toBe(0)

    // The review day's row changes (another phone's sync) and a check-in answer is saved: Home would now show a fall.
    await saveReviewDay({ score: 100 })
    await act(async () => answerToday!(5))
    await waitFor(() => liveWeekly === 100)

    expect(cardLabel()).toBe(label)
    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent(`${score} higher than last week`)
    expect(screen.queryByTestId('weeklyReview.week.seeWhy')).toBeNull()

    // On to the next step and back: still the same.
    await fireEvent.press(screen.getByTestId('weeklyReview.continue'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.back'))
    expect(await screen.findByTestId('weeklyReview.week.score')).toBeTruthy()
    expect(cardLabel()).toBe(label)
    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent(`${score} higher than last week`)
  })

  it('keeps the trend whole at 200% text, like Home: the line is not cut to one line', async () => {
    mockFontScale = 2
    await renderReview({ row: { score: 100 } })

    const line = screen.getByTestId('weeklyReview.week.status')
    expect(line).toHaveTextContent(/lower than last week$/)
    expect(line.props.numberOfLines).toBeUndefined()
    expect(screen.getByTestId('weeklyReview.week.seeWhy')).toBeTruthy()
  })
})
