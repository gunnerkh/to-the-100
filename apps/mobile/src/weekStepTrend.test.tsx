import Ionicons from '@expo/vector-icons/Ionicons'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { AppState, StyleSheet, type AppStateStatus } from 'react-native'
import { createScoreSnapshotRepository, type CheckInRecord, type ScoreSnapshotRepository } from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { WeeklyReviewScreen } from './components'
import { maxFontSizeMultiplier, weeklyReviewConfig } from './consts'
import { useCheckIn } from './hooks'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, type DayScoringSources } from './scoreSnapshots'
import { reviewSunday, setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// The icon font renders its glyph as text: the character for an Ionicons name.
const glyph = (name: keyof typeof Ionicons.glyphMap): string => {
  const code = Ionicons.glyphMap[name]
  return typeof code === 'number' ? String.fromCodePoint(code) : code
}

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
let liveDay: string | null = null

beforeEach(() => {
  mockFontScale = 1
  floor = { canReadHealth: true, healthImportSince: null }
  ids = 0
  liveWeekly = 'pending'
  answerToday = null
  liveDay = null
})

// Reads the live comparison and can answer today's check-in, as Home and the check-in sheet would during the review.
const Probe = () => {
  const checkIn = useCheckIn()
  liveWeekly = checkIn.lastWeeklyScore.status === 'pending' ? 'pending' : (checkIn.lastWeeklyScore.weekly?.score ?? null)
  answerToday = (drinks) => checkIn.answer(today, { drinks })
  liveDay = checkIn.checkInDay
  return null
}

type ReviewDayRow = { score: number; pillarFractions?: Record<string, number> } | null

type RenderOptions = {
  row: ReviewDayRow
  setupOverride?: Partial<WeeklyReviewSetup>
  mode?: 'review' | 'edit'
  // The time the app reads, moved by a test (a new check-in day).
  clock?: { now: Date }
  // The review day's row can't be read, or the read never finishes.
  rowRead?: 'fails' | 'never'
  // Wait for step 1 before returning.
  awaitsStep1?: boolean
}

const renderReview = async ({ row, setupOverride = {}, mode = 'review', clock, rowRead, awaitsStep1 = mode === 'review' }: RenderOptions) => {
  const now = () => clock?.now ?? setupOverride.now ?? reviewSunday
  const harness = await setUpWeeklyReview({ ...setup, ...setupOverride, ...(clock ? { services: { now } } : {}) })
  repository = createScoreSnapshotRepository(harness.db)
  if (row) await saveReviewDay(row)
  const store = createScoreSnapshotStore(repository, { now, newId: () => `s-${(ids += 1)}`, readHealthImportFloor: async () => floor })
  harness.checkInStore.scoreSnapshots =
    rowRead === 'fails'
      ? { ...store, rowFor: async () => Promise.reject(new Error('the row could not be read')) }
      : rowRead === 'never'
        ? { ...store, rowFor: () => new Promise(() => undefined) }
        : store
  const onOpenScoreReason = jest.fn()
  const onClose = jest.fn()
  await render(
    <harness.Providers>
      <WeeklyReviewScreen
        mode={mode}
        onClose={onClose}
        onNeedHelp={jest.fn()}
        onOpenQuitPlan={jest.fn()}
        onOpenPaywall={jest.fn()}
        onOpenScoreReason={onOpenScoreReason}
      />
      <Probe />
    </harness.Providers>,
  )
  if (awaitsStep1) await screen.findByTestId('weeklyReview.week.score', {}, { timeout: 4000 })
  return { onOpenScoreReason, onClose }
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

  // Section 15: the score card stacks as on Home (Home's rule, `homeLayoutFor`: 150% and up), and "out of 100" moves
  // out of the ring beside it, as on Home, so nothing is cut at the ring's edge.
  it.each([1.5, 2])('stacks the ring above the text at %s text, with "out of 100" beside the ring, not in it', async (fontScale) => {
    mockFontScale = fontScale
    await renderReview({ row: { score: 100 } })

    expect(StyleSheet.flatten(screen.getByTestId('weeklyReview.week.score').props.style).flexDirection).not.toBe('row')
    expect(within(screen.getByTestId('weeklyReview.week.ring', { includeHiddenElements: true })).queryByText('out of 100', { includeHiddenElements: true })).toBeNull()
    const outOf100 = screen.getByText('out of 100')
    expect(outOf100.props.allowFontScaling).not.toBe(false)
    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent(/lower than last week$/)
  })

  // Below 150% (Home 3.1, "out of 100" placement, 20 Dec): the number is alone in the 88 pt ring and "out of 100" sits
  // under it as secondary text that grows, so it never touches the ring line.
  it.each([1, 1.4])('keeps the ring beside the text at %s text, with "out of 100" under the ring, not in it', async (fontScale) => {
    mockFontScale = fontScale
    await renderReview({ row: { score: 100 } })

    expect(StyleSheet.flatten(screen.getByTestId('weeklyReview.week.score').props.style).flexDirection).toBe('row')
    const ring = screen.getByTestId('weeklyReview.week.ring', { includeHiddenElements: true })
    expect(within(ring).queryByText('out of 100', { includeHiddenElements: true })).toBeNull()
    const outOf100 = screen.getByText('out of 100', { includeHiddenElements: true })
    expect(outOf100.props.allowFontScaling).not.toBe(false)
    expect(outOf100.props.maxFontSizeMultiplier).toBe(maxFontSizeMultiplier)
    expect(outOf100.props.numberOfLines).toBeUndefined()
    // The card's label already says "out of 100"; the visible label is never read on its own.
    expect(screen.queryByText('out of 100')).toBeNull()
    expect(cardLabel()).toMatch(/^To-the-100 score \d+ out of 100\./)
  })

  it('change 0: "Same as last week" with Home\'s screen reader text and no "See why"', async () => {
    // The same score as now: read it from a first opening, then open again with a row that equals it.
    await renderReview({ row: { score: 0 } })
    const score = shownScore()
    screen.unmount()
    await renderReview({ row: { score } })

    expect(shownScore()).toBe(score)
    expect(screen.getByTestId('weeklyReview.week.status')).toHaveTextContent('Same as last week')
    // A level arrow, never a minus sign (RF-113 item 10).
    expect(screen.getByTestId('weeklyReview.week.trendIcon', { includeHiddenElements: true })).toHaveTextContent(glyph('arrow-forward'))
    expect(cardLabel()).toBe(`To-the-100 score ${score} out of 100. Same as last week.`)
    expect(screen.queryByTestId('weeklyReview.week.seeWhy')).toBeNull()
  })

  it('the last weekly score can\'t be read: step 1 opens with the number alone', async () => {
    await renderReview({ row: { score: 0 }, rowRead: 'fails' })

    expect(liveWeekly).toBeNull()
    expect(screen.queryByTestId('weeklyReview.week.status')).toBeNull()
    expect(screen.queryByTestId('weeklyReview.week.seeWhy')).toBeNull()
    expect(cardLabel()).toBe(`To-the-100 score ${shownScore()} out of 100.`)
  })

  it('the read never finishes: step 1 waits at most weeklyScoreWaitMs, then opens with the number alone', async () => {
    // Only the review's wait is held; every other timer runs as usual.
    const waits: (() => void)[] = []
    const realSetTimeout = global.setTimeout
    jest.spyOn(global, 'setTimeout').mockImplementation(((run: () => void, ms?: number) => {
      if (ms !== weeklyReviewConfig.weeklyScoreWaitMs) return realSetTimeout(run, ms)
      waits.push(run)
      return 0 as unknown as ReturnType<typeof setTimeout>
    }) as typeof setTimeout)
    try {
      await renderReview({ row: { score: 0 }, rowRead: 'never', awaitsStep1: false })
      await waitFor(() => waits.length > 0)
      expect(screen.queryByTestId('weeklyReview.week')).toBeNull()
      expect(liveWeekly).toBe('pending')

      await act(async () => waits.at(-1)!())
      expect(await screen.findByTestId('weeklyReview.week.score')).toBeTruthy()
      expect(screen.queryByTestId('weeklyReview.week.status')).toBeNull()
      expect(screen.queryByTestId('weeklyReview.week.seeWhy')).toBeNull()
    } finally {
      jest.restoreAllMocks()
    }
  })
})

describe('a new check-in day while the review screen is open (Hirao, #447)', () => {
  let appStateListeners: ((state: AppStateStatus) => void)[] = []
  beforeEach(() => {
    appStateListeners = []
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      appStateListeners.push(listener as (state: AppStateStatus) => void)
      return { remove: () => undefined }
    })
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  // Back in the foreground on Monday 30 November at 08:30: the check-in reloads quietly for the new day, and the
  // weekly score it compares with is pending again for a moment.
  const comeBackOnMonday = async (clock: { now: Date }) => {
    clock.now = new Date(2026, 10, 30, 8, 30)
    await act(async () => appStateListeners.forEach((listener) => listener('active')))
    await waitFor(() => liveDay === '2026-11-30' && liveWeekly !== 'pending')
  }

  it('"Change answers" stays on its question: the quiet reload never takes it down to the spinner', async () => {
    const clock = { now: reviewSunday }
    await renderReview({
      row: { score: 0 },
      mode: 'edit',
      clock,
      setupOverride: {
        seed: async (db) => {
          await setup.seed?.(db)
          await db.run("INSERT INTO weekly_answers (id, week_start, social_days, completed_at, updated_at) VALUES ('w', '2026-11-23', 2, 't', 't')")
        },
      },
    })
    await fireEvent.press(await screen.findByTestId('weeklyReview.skip', {}, { timeout: 4000 }))
    expect(await screen.findByTestId('weeklyReview.strength')).toBeTruthy()

    await comeBackOnMonday(clock)

    expect(screen.getByTestId('weeklyReview.strength')).toBeTruthy()
    expect(screen.queryByTestId('weeklyReview.social')).toBeNull()
  })

  it('a review left open past its day closes on the new day, as before #447 (section 14)', async () => {
    const clock = { now: reviewSunday }
    const { onClose } = await renderReview({ row: { score: 0 }, clock })

    await comeBackOnMonday(clock)

    // Monday is not review day, so the screen closes (section 14), as before #447.
    expect(onClose).toHaveBeenCalledWith(null)
  })
})
