import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { currentScoringConfig } from '@tothe100/core-scoring'
import {
  createScoreSnapshotRepository,
  eraseHealthData,
  type CheckInRecord,
  type ScoreSnapshotRepository,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { useState, type ReactNode } from 'react'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { HomeScreen } from './components'
import { keepsSeeWhatChangedRoom, keepsSeeWhyRoom } from './components/HomeScreen/scoreText'
import { checkInHistoryFor } from './checkInScore'
import { emptySnapshot, useCheckIn, useHomeView, useOnboarding, ReviewDaysContext, WeeklyReviewContext, type CheckInContextValue } from './hooks'
import type { ScoreCardView } from './homeState'
import { ScoreCard } from './components/HomeScreen/ScoreCard'
import { createI18n } from '@tothe100/core-i18n'
import { I18nextProvider } from 'react-i18next'
import type { WeeklyReviewContextValue } from './hooks/useWeeklyReview'
import { glyph } from './iconTestHarness'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import type { ReviewDays } from './reviewDays'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, type DayScoringSources } from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'
import type { WeeklyScoringData } from './weeklyReviewScore'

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
const sources: DayScoringSources = { answers, records: seeded, country: 'GB', health: null, weekly: null, quitPlan: null, tobaccoRow: null, readings: null, setupDay: '2026-11-20' }

// Today's live score is today scored as a past day (the writer's gate test), so the expected change is known up front.
const todayScore = scoreForDay(today, sources)
const reviewDayScore = scoreForDay(reviewDay, sources)

let db: SqlDatabase
let repository: ScoreSnapshotRepository
let floor: HealthImportFloor = { canReadHealth: true, healthImportSince: null }
let ids = 0
// "Delete my health information" ran: the check-in reloads from scratch (MF-21).
let eraseListeners = new Set<() => void>()
// Every status Home's score card had, render by render, so a status that showed for one render is caught.
let seen: string[] = []

beforeEach(async () => {
  db = await openAgreedDatabase()
  repository = createScoreSnapshotRepository(db)
  floor = { canReadHealth: true, healthImportSince: null }
  firstPullDone = true
  firstPullListeners = new Set()
  ids = 0
  eraseListeners = new Set()
  seen = []
  linkRows = []
  cards = []
  loadDelayMs = 0
})

// The score card's link row, render by render (RF-117): the room the waiting card keeps, or the real link.
let linkRows: string[] = []
const linkRowOf = (scoreCard: ScoreCardView): string => {
  if (scoreCard.kind !== 'number') return `${scoreCard.kind}:none`
  const { status } = scoreCard
  if (status.kind === 'pending') return keepsSeeWhyRoom(scoreCard) ? 'pending:seeWhyRoom' : keepsSeeWhatChangedRoom(scoreCard) ? 'pending:seeWhatChangedRoom' : 'pending:none'
  if (status.kind === 'trend') return status.seeWhy ? 'trend:seeWhy' : 'trend:none'
  return `${status.kind}:${status.kind === 'updated' ? 'seeWhatChanged' : 'none'}`
}

// The score card of every render once Home can show (the tabs layout waits for onboarding to be read), for RF-119.
let cards: ScoreCardView[] = []

// The rows a card reserves, counted from what ScoreCard renders for it: "out of 100" under the ring, the status line
// (or its copy under the grey bar), the areas line and the link row (a link, or invisible room for one).
const reservedRowsOf = async (scoreCard: ScoreCardView): Promise<number> => {
  await render(
    <I18nextProvider i18n={createI18n({ language: 'en' })}>
      <ScoreCard card={scoreCard} layout="default" failed={false} onOpen={jest.fn()} />
    </I18nextProvider>,
  )
  const hidden = { includeHiddenElements: true }
  const has = (testID: RegExp) => screen.queryAllByTestId(testID, hidden).length > 0
  return [
    screen.queryAllByText('out of 100', hidden).length > 0,
    has(/^home\.score\.status(\.sample)?$/),
    has(/^home\.score\.areas/),
    has(/^home\.score\.(seeWhy|seeWhatChanged|howItWorks)(\.room)?$/),
  ].filter(Boolean).length
}

const StatusRecorder = () => {
  const { scoreCard } = useHomeView()
  const { status: onboardingStatus } = useOnboarding()
  if (onboardingStatus === 'ready' && cards.at(-1) !== scoreCard) cards.push(scoreCard)
  const status = scoreCard.kind !== 'number' ? scoreCard.kind : scoreCard.status.kind === 'baseline' ? `baseline:${scoreCard.status.day}` : scoreCard.status.kind
  if (seen.at(-1) !== status) seen.push(status)
  const linkRow = linkRowOf(scoreCard)
  if (linkRows.at(-1) !== linkRow) linkRows.push(linkRow)
  return null
}

// The check-in, for a test that answers today.
let checkIn: CheckInContextValue | null = null
const CheckInProbe = () => {
  checkIn = useCheckIn()
  return null
}

// The weekly review context, changed by a test (null: no review provider).
let setWeekly: ((value: WeeklyReviewContextValue | null) => void) | null = null
const WeeklyHost = ({ initial, children }: { initial: WeeklyReviewContextValue | null; children: ReactNode }) => {
  const [value, setValue] = useState(initial)
  setWeekly = setValue
  return value ? <WeeklyReviewContext.Provider value={value}>{children}</WeeklyReviewContext.Provider> : <>{children}</>
}
const weeklyValue = (status: WeeklyReviewContextValue['status'], data: WeeklyScoringData = { weeks: [], periodic: [] }) =>
  ({ status, data: { ...emptySnapshot, weeks: data.weeks, periodic: data.periodic } }) as unknown as WeeklyReviewContextValue
// A weekly review row (Family and friends counts social days from 2 answered weeks).
const weekRow = (weekStart: string, updatedAt: string) => ({
  id: weekStart, weekStart, socialDays: 0, callShare: null, strengthDays: null, sittingHours: null, tvHours: null, cigarettes: null, completedAt: 't', updatedAt,
})
// Sync pulled check-ins from another phone (the check-in store's `onExternalChange`).
let pullListeners = new Set<() => void>()

// A row as the writer saves it, with another score (and other areas, or another config, when given).
const seedReviewDay = (score: number, change: { configVersion?: string; pillarFractions?: Record<string, number> } = {}) =>
  repository.saveScoreSnapshot(
    reviewDay,
    { ...toScoreSnapshotInput(reviewDayScore), score, ...change },
    { updatedAt: 't', newId: () => `seed-${(ids += 1)}` },
  )

// Every `loadDays` call, so a test can count the review day's recalculations.
let loads: (readonly string[])[] = []
// How long each `loadDays` call takes (RF-119: the stored score shows while the check-ins are read).
let loadDelayMs = 0

// False: a reinstall or a second phone before its first full pull, so past days are held back (RF-113 2).
let firstPullDone = true
// appSync's `onFirstPullFinished` listeners: a test ends the first pull by calling them.
let firstPullListeners = new Set<() => void>()

const renderHome = async ({ weekly = null, completedAt, reviewDays = null, isRefused = false }: { weekly?: WeeklyReviewContextValue | null; completedAt?: string; reviewDays?: ReviewDays | null; isRefused?: boolean } = {}) => {
  const { Providers, store } = setUpCheckIn({ onboarding, records: [...seeded], now, completedAt })
  const loadDays = store.loadDays
  loads = []
  store.loadDays = async (dateKeys) => {
    loads.push(dateKeys)
    // A phone reads its check-ins for a moment (and Health after them): a test can make that wait visible.
    if (loadDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, loadDelayMs))
    return loadDays(dateKeys)
  }
  store.scoreSnapshots = createScoreSnapshotStore(repository, {
    now: () => now,
    newId: () => `s-${(ids += 1)}`,
    readHealthImportFloor: async () => floor,
    hasFinishedFirstPull: async () => firstPullDone,
    onFirstPullFinished: (listener) => {
      firstPullListeners.add(listener)
      return () => firstPullListeners.delete(listener)
    },
    readStoredHealthImportSince: async () => (floor.canReadHealth ? floor.healthImportSince : null),
  })
  // Only the database knows that the health agreement stopped counting (RF-250).
  if (isRefused) jest.spyOn(store.scoreSnapshots, 'noteAnswers').mockResolvedValue(null)
  pullListeners = new Set()
  store.onExternalChange = (listener) => {
    pullListeners.add(listener)
    return () => pullListeners.delete(listener)
  }
  store.onHealthErased = (listener) => {
    eraseListeners.add(listener)
    return () => eraseListeners.delete(listener)
  }
  const onOpen = jest.fn()
  await render(
    <ReviewDaysContext.Provider value={reviewDays}>
      <WeeklyHost initial={weekly}>
        <Providers>
          <HomeScreen onOpen={onOpen} />
          <StatusRecorder />
          <CheckInProbe />
        </Providers>
      </WeeklyHost>
    </ReviewDaysContext.Provider>,
  )
  await screen.findByTestId('home.score.state.number')
  return { onOpen, store }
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

const waitUntil = async (check: () => boolean) => {
  for (let tick = 0; tick < 150 && !check(); tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
  expect(check()).toBe(true)
}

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
    expect(cardLabel()).toBe(`Your score: ${current} out of 100. 3 higher than last week. ${todayScore.measuredCount} of 11 areas measured.`)
    expect(screen.queryByTestId('home.score.seeWhy')).toBeNull()
  })

  it('row 7, same: "Same as last week" with a level arrow, never a minus sign (RF-113 item 10)', async () => {
    const current = todayScore.score!
    await seedReviewDay(current)
    await renderHome()

    expect(await statusLine()).toHaveTextContent('Same as last week')
    const icon = screen.getByTestId('home.score.trendIcon', { includeHiddenElements: true })
    expect(icon).toHaveTextContent(glyph('arrow-forward'))
    expect(icon.props.accessibilityElementsHidden).toBe(true)
  })

  it('row 7: lower shows "See why", which opens Why my score moved', async () => {
    const current = todayScore.score!
    await seedReviewDay(current + 2)
    const { onOpen } = await renderHome()

    expect(await statusLine()).toHaveTextContent('2 lower than last week')
    await fireEvent.press(screen.getByTestId('home.score.seeWhy'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'whyScoreMoved' })
  })

  it('RF-117 and RF-119: on a cold start after the baseline week the card never grows, from the first frame Home can show', async () => {
    // Malik's iPhone check (21 Dec): the baseline start and the last weekly score are read together, so the waiting
    // card the user sees is the one whose baseline start is still being read.
    await seedReviewDay(todayScore.score! + 2)
    loadDelayMs = 40
    await renderHome()

    expect(await statusLine()).toHaveTextContent('2 lower than last week')
    expect(screen.getByTestId('home.score.seeWhy')).toBeTruthy()
    expect(screen.queryByTestId('home.score.seeWhy.room', { includeHiddenElements: true })).toBeNull()
    // The states in the order the app gives them: consent and score being read, the number with its line waiting (the
    // baseline start and the weekly score still read), then the trend. The waiting card already has the link row.
    expect(seen).toEqual(['off', 'loading', 'pending', 'trend'])
    expect(linkRows).toEqual(['off:none', 'loading:none', 'pending:seeWhyRoom', 'trend:seeWhy'])

    // RF-119 (iPhone check, AZ at 200%, 21 Dec): from the first frame Home can show, no card reserves fewer rows than a
    // later one, so the card never grows. The loading card is laid out like the waiting one (Halimat's ruling).
    const rows: number[] = []
    for (const card of cards) rows.push(await reservedRowsOf(card))
    expect(cards[0]).toEqual({ kind: 'loading' })
    rows.forEach((count, index) => expect(count).toBeGreaterThanOrEqual(Math.max(...rows.slice(index))))
    expect(rows[0]).toBe(4)
    // Build spec 3.4: a stored score exists (the review day's row), so Home shows it while today's score is calculated,
    // with its line waiting, and today's score replaces it in place.
    const numbers = cards.filter((card): card is Extract<ScoreCardView, { kind: 'number' }> => card.kind === 'number')
    expect(numbers[0]).toMatchObject({ score: todayScore.score! + 2, status: { kind: 'pending', afterBaseline: true } })
    expect(numbers.at(-1)).toMatchObject({ score: todayScore.score!, status: { kind: 'trend' } })
  })

  it('RF-121: after a scoring update the stored score from the older config never shows; the loading card waits for today\'s', async () => {
    // Hirao's #480 review, note 3: the latest row was scored under another config, so its number is not one the current
    // method gives, and the jump to today's score would come before "Scoring updated" could explain it.
    await seedReviewDay(12, { configVersion: 'v0' })
    loadDelayMs = 40
    await renderHome()
    expect(await statusLine()).toHaveTextContent(trendText(todayScore.score! - reviewDayScore.score!))

    const numbers = cards.flatMap((card) => (card.kind === 'number' ? [card.score] : []))
    expect(numbers).not.toContain(12)
    expect(numbers.length).toBeGreaterThan(0)
    expect(new Set(numbers)).toEqual(new Set([todayScore.score!]))
    expect(seen).toEqual(['off', 'loading', 'pending', 'trend'])
    // Same geometry rule as RF-119: the card never grows from the first frame.
    const rows: number[] = []
    for (const card of cards) rows.push(await reservedRowsOf(card))
    rows.forEach((count, index) => expect(count).toBeGreaterThanOrEqual(Math.max(...rows.slice(index))))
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

  it('a review day the app was not opened on has no score: the waiting line, and none is written for it (RF-223)', async () => {
    // Its check-ins would give a number.
    expect(reviewDayScore.score).not.toBeNull()
    await renderHome()
    expect(await statusLine()).toHaveTextContent('First comparison after your review on Sunday')
    expect(seen).not.toContain('trend')
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toEqual([])
  })

  it('row 7 after a config change: compares with the review day recalculated in memory, and leaves the old row as it is', async () => {
    await seedReviewDay(12, { configVersion: 'v0' })
    await renderHome()

    // The old row's 12 is never the comparison.
    expect(reviewDayScore.score).not.toBe(12)
    expect(await statusLine()).toHaveTextContent(trendText(todayScore.score! - reviewDayScore.score!))
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toMatchObject([{ score: 12, configVersion: 'v0' }])
    expect(currentScoringConfig.version).not.toBe('v0')
  })

  it('row 7 after a config change, refused by the health agreement: no comparison is shown (RF-250)', async () => {
    await seedReviewDay(12, { configVersion: 'v0' })
    await renderHome({ isRefused: true })
    expect(await statusLine()).toHaveTextContent('First comparison after your review on Sunday')
    expect(seen).not.toContain('trend')
  })

  it('row 7 after a config change: the review day is recalculated once per load, not after every answer (Hirao, #423 review 3)', async () => {
    await seedReviewDay(12, { configVersion: 'v0' })
    await renderHome()
    expect(await statusLine()).toHaveTextContent(trendText(todayScore.score! - reviewDayScore.score!))
    const reviewDayHistory = checkInHistoryFor(reviewDay).join()
    const recalculations = () => loads.filter((keys) => keys.join() === reviewDayHistory).length
    expect(recalculations()).toBe(1)

    // Each answer recalculates today's score and reads the weekly score again.
    for (const mood of [1, 4, 2]) {
      await act(async () => checkIn!.answer(today, { mood }))
      for (let tick = 0; tick < 5; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
    }
    expect(checkIn!.answersFor(today)).toMatchObject({ mood: 2 })
    expect(recalculations()).toBe(1)
  })

  it('row 7 after a config change: a late review in the same load refreshes the review day\'s recalculation', async () => {
    await seedReviewDay(12, { configVersion: 'v0' })
    // The week before the review day's week is answered; the review day's own week is filed late, today.
    const earlier = weekRow(addDays(reviewDay, -13), 't1')
    await renderHome({ weekly: weeklyValue('ready', { weeks: [earlier], periodic: [] }) })
    await statusLine()
    const reviewDayHistory = checkInHistoryFor(reviewDay).join()
    const recalculations = () => loads.filter((keys) => keys.join() === reviewDayHistory).length
    await waitUntil(() => recalculations() === 1)

    const filed: WeeklyScoringData = { weeks: [earlier, weekRow(addDays(reviewDay, -6), 't2')], periodic: [] }
    await act(async () => setWeekly!(weeklyValue('ready', filed)))
    await waitUntil(() => recalculations() === 2)
    const withWeek = { ...sources, weekly: filed }
    const expected = scoreForDay(today, withWeek).score! - scoreForDay(reviewDay, withWeek).score!
    // The late week changes the review day's score, so a stale recalculation would show another number.
    expect(scoreForDay(reviewDay, withWeek).score).not.toBe(scoreForDay(reviewDay, { ...sources, weekly: { weeks: [earlier], periodic: [] } }).score)
    await waitUntil(() => cardLabel().includes(`. ${trendText(expected)}.`))
  })

  it('row 7 after a config change: check-ins pulled from another phone refresh the review day\'s recalculation', async () => {
    await seedReviewDay(12, { configVersion: 'v0' })
    const { store } = await renderHome()
    await statusLine()
    const reviewDayHistory = checkInHistoryFor(reviewDay).join()
    const recalculations = () => loads.filter((keys) => keys.join() === reviewDayHistory).length
    await waitUntil(() => recalculations() === 1)

    // The other phone answered the review day: many drinks that day.
    const pulled = checkInRecord(reviewDay, { mood: 1, drinks: 12, goodGroups: [], limitAnswer: true })
    store.records = [...store.records.filter((record) => record.day !== reviewDay), pulled].sort((a, b) => a.day.localeCompare(b.day))
    await act(async () => pullListeners.forEach((listener) => listener()))
    await waitUntil(() => recalculations() === 2)
    const withPull = { ...sources, records: store.records }
    expect(scoreForDay(reviewDay, withPull).score).not.toBe(reviewDayScore.score)
    const expected = scoreForDay(today, withPull).score! - scoreForDay(reviewDay, withPull).score!
    await waitUntil(() => cardLabel().includes(`. ${trendText(expected)}.`))
  })

  it('row 4b: no row for the review day shows the waiting line, never an old trend', async () => {
    // The review day is on or before the Health import floor, so it is never rescored. An earlier row keeps the baseline
    // start on the onboarding day (day 12); with no rows at all the baseline week starts again (see the baseline tests).
    floor = { canReadHealth: true, healthImportSince: new Date(2026, 10, 30, 9, 0).toISOString() }
    await repository.saveScoreSnapshot('2026-11-20', toScoreSnapshotInput(reviewDayScore), { updatedAt: 't', newId: () => 'seed-first' })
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

  it('after "Delete my health information" and the reload, the baseline week starts again and the old trend never shows', async () => {
    await seedReviewDay(todayScore.score! - 3)
    await renderHome()
    expect(await statusLine()).toHaveTextContent('3 higher than last week')

    // The erase this morning removes the rows; the review day is before the new floor, so it is never rescored.
    floor = { canReadHealth: true, healthImportSince: new Date(2026, 11, 1, 9, 0).toISOString() }
    await eraseHealthData(db, { at: floor.healthImportSince!, serverErasePending: false })
    seen = []
    await act(async () => eraseListeners.forEach((listener) => listener()))
    for (let tick = 0; tick < 150 && !screen.queryByText('Building your baseline · day 1 of 7'); tick += 1) {
      await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
    }

    // Only today's row is left (Hirao's #423 answer 2: after an erase the baseline week starts again).
    expect(screen.getByTestId('home.score.status')).toHaveTextContent('Building your baseline · day 1 of 7')
    expect(seen).toContain('baseline:1')
    expect(seen).not.toContain('trend')
    expect(screen.queryByTestId('home.score.seeWhy')).toBeNull()
  })

  it('after "Delete my health information" the baseline week starts again even when today\'s new row is not stored yet', async () => {
    await seedReviewDay(todayScore.score! - 3)
    await renderHome()
    expect(await statusLine()).toHaveTextContent('3 higher than last week')

    // The erase removes every row; today's row then fails to save, so no row is left to count from.
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    repository.saveShownScore = async () => {
      throw new Error('disk')
    }
    floor = { canReadHealth: true, healthImportSince: new Date(2026, 11, 1, 9, 0).toISOString() }
    await eraseHealthData(db, { at: floor.healthImportSince!, serverErasePending: false })
    seen = []
    await act(async () => eraseListeners.forEach((listener) => listener()))
    await waitUntil(() => seen.includes('baseline:1'))

    expect(await repository.earliestSnapshotDay()).toBeNull()
    expect(screen.getByTestId('home.score.status')).toHaveTextContent('Building your baseline · day 1 of 7')
    expect(seen).not.toContain('trend')
    expect(seen).not.toContain('waiting')
    warn.mockRestore()
  })

  it('a weekly review load that failed ends the wait: the trend shows, never a pending line left up', async () => {
    // An earlier row keeps the baseline start.
    await repository.saveScoreSnapshot('2026-11-20', toScoreSnapshotInput(reviewDayScore), { updatedAt: 't', newId: () => 'seed-first' })
    await seedReviewDay(todayScore.score! - 3)
    await renderHome({ weekly: weeklyValue('error') })
    expect(await statusLine()).toHaveTextContent('3 higher than last week')
    expect(screen.queryByTestId('home.score.status.pending')).toBeNull()
  })

  it('waits for late weekly answers: pending, then the trend from the review day, never the waiting line between', async () => {
    await seedReviewDay(todayScore.score! - 3)
    await renderHome({ weekly: weeklyValue('loading') })
    for (let tick = 0; tick < 10; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(screen.getByTestId('home.score.status.pending')).toBeTruthy()
    expect(screen.queryByTestId('home.score.status')).toBeNull()

    await act(async () => setWeekly!(weeklyValue('ready')))
    expect(await statusLine()).toHaveTextContent(/than last week$|^Same as last week$/)
    expect(seen).toContain('pending')
    expect(seen).not.toContain('waiting')
    expect(seen.at(-1)).toBe('trend')
  })
})

// Baseline day 1 (RF-113 14, Hirao's #460 review): the onboarding day, or after an erase the day after the floor's day;
// a stored row from before it wins.
describe('Home baseline from the daily score rows', () => {
  it('a reinstall before its first pull waits, offline too, then shows the right line, never "day 1" (Hirao, #462)', async () => {
    // The onboarding day is phone-only, so after a reinstall it is today; the account's rows are not pulled yet.
    firstPullDone = false
    await renderHome({ completedAt: new Date(2026, 11, 1, 9, 0).toISOString() })
    for (let tick = 0; tick < 15; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(await repository.earliestSnapshotDay()).toBe(today)
    expect(screen.getByTestId('home.score.status.pending')).toBeTruthy()
    expect(screen.queryByTestId('home.score.status')).toBeNull()

    // The first pull brings the account's rows from 20 November on, the review day's included.
    await repository.saveScoreSnapshot('2026-11-20', toScoreSnapshotInput(reviewDayScore), { updatedAt: 't', newId: () => 'pulled-20' })
    await seedReviewDay(todayScore.score! - 3)
    firstPullDone = true
    await act(async () => firstPullListeners.forEach((listener) => listener()))

    expect(await statusLine()).toHaveTextContent('3 higher than last week')
    expect(seen.some((status) => status.startsWith('baseline'))).toBe(false)
    expect(seen).not.toContain('waiting')
  })

  it('no erase, rows missing for the first days: counts from the onboarding day', async () => {
    // Rows from 28 November on, from another phone; the weekly answers failed to load.
    await repository.saveScoreSnapshot('2026-11-28', toScoreSnapshotInput(reviewDayScore), { updatedAt: 't', newId: () => 'seed-28' })
    await seedReviewDay(todayScore.score! - 3)
    await renderHome({ weekly: weeklyValue('error') })

    expect(await statusLine()).toHaveTextContent('3 higher than last week')
    expect(seen.some((status) => status.startsWith('baseline'))).toBe(false)
  })

  it('no erase, a pulled row from before onboarding (onboarded again after a reinstall): counts from that row', async () => {
    // Onboarding on 28 November would be day 4; the account's rows start on 22 November, day 10.
    await repository.saveScoreSnapshot('2026-11-22', toScoreSnapshotInput(reviewDayScore), { updatedAt: 't', newId: () => 'seed-22' })
    await seedReviewDay(todayScore.score! - 3)
    await renderHome({ completedAt: new Date(2026, 10, 28, 10, 0).toISOString() })

    expect(await statusLine()).toHaveTextContent('3 higher than last week')
    expect(seen.some((status) => status.startsWith('baseline'))).toBe(false)
  })

  it('an erase floor, the days after it not stored: counts from the day after the floor, not from today\'s row', async () => {
    // Erased on 27 November; the app was not opened from the 28th to the 30th.
    floor = { canReadHealth: true, healthImportSince: new Date(2026, 10, 27, 9, 0).toISOString() }
    await renderHome({ weekly: weeklyValue('error') })

    expect(await statusLine()).toHaveTextContent('Building your baseline · day 4 of 7')
    expect(await repository.earliestSnapshotDay()).toBe(today)
    expect(seen.filter((status) => status.startsWith('baseline'))).toEqual(['baseline:4'])
  })

  it('after "Delete my health information" the baseline week starts again from the earliest row, not the onboarding day', async () => {
    // Onboarding was on 20 November (day 12). Erased on 27 November: the rows start on 28 November.
    await repository.saveScoreSnapshot('2026-11-28', toScoreSnapshotInput(reviewDayScore), { updatedAt: 't', newId: () => 'seed-28' })
    floor = { canReadHealth: true, healthImportSince: new Date(2026, 10, 27, 9, 0).toISOString() }
    await renderHome()

    expect(await statusLine()).toHaveTextContent('Building your baseline · day 4 of 7')
    expect(await repository.earliestSnapshotDay()).toBe('2026-11-28')
    expect(seen).not.toContain('trend')
    expect(seen).not.toContain('waiting')
  })

  it('waits for the earliest row before the baseline line, so the day count never changes on screen', async () => {
    // Onboarding on 28 November would be day 4; the rows start on 30 November (an erase on the 29th), day 2.
    floor = { canReadHealth: true, healthImportSince: new Date(2026, 10, 29, 9, 0).toISOString() }
    await renderHome({ completedAt: new Date(2026, 10, 28, 10, 0).toISOString() })

    expect(await statusLine()).toHaveTextContent('Building your baseline · day 2 of 7')
    expect(seen.filter((status) => status.startsWith('baseline'))).toEqual(['baseline:2'])
  })

  it('falls back to the onboarding day when the rows cannot be read', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    repository.earliestSnapshotDay = async () => {
      throw new Error('disk')
    }
    const current = todayScore.score!
    await seedReviewDay(current - 3)
    await renderHome()

    // Onboarding day 12: no baseline line, the trend.
    expect(await statusLine()).toHaveTextContent('3 higher than last week')
    expect(seen.some((status) => status.startsWith('baseline'))).toBe(false)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('checkIn could not load'))
    warn.mockRestore()
  })
})

describe('a changed review day (RF-201)', () => {
  // Reviews on Sunday 22 November and, after the change, Monday 30.
  const days = (status: ReviewDays['status']): ReviewDays => ({ status, change: null, retry: jest.fn(), history: [{ fromDay: '2026-11-20', day: 'sun' }, { fromDay: '2026-11-26', day: 'mon' }] })

  it("compares with the last real review day's score, not with the old day's", async () => {
    await seedReviewDay(3)
    await repository.saveScoreSnapshot('2026-11-30', toScoreSnapshotInput(scoreForDay('2026-11-30', sources)), { updatedAt: 't', newId: () => 'seed-30' })
    await renderHome({ reviewDays: days('ready') })
    expect(await statusLine()).toHaveTextContent(trendText(todayScore.score! - scoreForDay('2026-11-30', sources).score!))
  })

  it.each(['loading', 'error'] as const)('%s: the line waits, and never compares with the day from setup', async (status) => {
    await seedReviewDay(3)
    await renderHome({ reviewDays: days(status) })
    await act(async () => new Promise((resolve) => setTimeout(resolve, 300)))
    expect(seen.at(-1)).toBe('pending')
    expect(screen.queryByText(/than last week/)).toBeNull()
  })
})
