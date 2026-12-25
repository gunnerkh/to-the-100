import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { currentScoringConfig } from '@tothe100/core-scoring'
import { createScoreSnapshotRepository, eraseHealthData, type FocusRecord, type ScoreSnapshotRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { useState } from 'react'
import { StyleSheet } from 'react-native'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { ProgressScreen } from './components'
import { minTapTarget } from './consts'
import { emptySnapshot, useOnboarding, WeeklyReviewContext, type WeeklyReviewContextValue } from './hooks'
import { emptyBaseline, emptyProfile, emptyTobacco } from './onboardingAnswers'
import { pastWeeksFor, weekDatesLabel } from './pastWeeks'
import { createScoreSnapshotStore, type ScoreSnapshotStore } from './scoreSnapshots'
import { openTestDatabase } from './sync/testDatabase'

// The Progress tab in Morning Garden (docs/design/looks-2026-12-25, dark-1.html 5; notes.md 1 and 2).

// Tuesday 1 December 2026, 15:00. Onboarding on Monday 2 November; the review day is Sunday: 8, 15, 22 and 29 November.
const now = new Date(2026, 11, 1, 15, 0)
const today = '2026-12-01'
const onboarding = {
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'never' as const },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const, strengthDays: '2+' as const },
}
const seeded = Array.from({ length: 30 }, (_, index) =>
  checkInRecord(addDays(today, index - 29), { mood: 3, drinks: 1, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }),
)

const focusRow = (weekStart: string, pillar: string): FocusRecord =>
  ({ id: weekStart, weekStart, pillar, action: 'any', progressDays: 0, dismissedPillars: [], countsFrom: null, updatedAt: 't' }) as unknown as FocusRecord

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))

let db: SqlDatabase
let repository: ScoreSnapshotRepository
let importSince: string | null = null
let eraseListeners = new Set<() => void>()
let account: ReturnType<typeof useOnboarding> | null = null
let ids = 0

beforeEach(async () => {
  mockFontScale = 1
  db = await openTestDatabase()
  repository = createScoreSnapshotRepository(db)
  importSince = null
  eraseListeners = new Set()
})

afterEach(() => {
  jest.restoreAllMocks()
})

const storeScore = (day: string, score: number, configVersion: string = currentScoringConfig.version) =>
  repository.saveScoreSnapshot(day, { score, measuredCount: 7, configVersion, pillarFractions: { food: 0.5 } }, { updatedAt: 't', newId: () => `seed-${(ids += 1)}` })

const AccountProbe = () => {
  account = useOnboarding()
  return null
}

type Setup = { focus?: FocusRecord[]; language?: string; consent?: boolean; weeklyStatus?: WeeklyReviewContextValue['status']; completedAt?: string; store?: Partial<ScoreSnapshotStore> }

const renderProgress = async ({ focus = [], language = 'en', consent, weeklyStatus = 'ready', completedAt = '2026-11-02T10:00:00.000Z', store: change = {} }: Setup = {}) => {
  const { Providers, store } = setUpCheckIn({ onboarding, records: [...seeded], now, completedAt, language, consent })
  const scoreSnapshots: ScoreSnapshotStore = {
    ...createScoreSnapshotStore(repository, {
      now: () => now,
      newId: () => `s-${(ids += 1)}`,
      readHealthImportFloor: async () => ({ canReadHealth: true, healthImportSince: importSince }),
      readStoredHealthImportSince: async () => importSince,
    }),
    ...change,
  }
  store.scoreSnapshots = scoreSnapshots
  store.onHealthErased = (listener) => {
    eraseListeners.add(listener)
    return () => eraseListeners.delete(listener)
  }
  const retryWeekly = jest.fn()
  const weekly = { status: weeklyStatus, data: { ...emptySnapshot, focus }, retry: retryWeekly } as unknown as WeeklyReviewContextValue
  const onOpen = jest.fn()
  // Only the tab's own count goes up: a new render of the providers would load everything again.
  let comeBack = () => undefined as void
  const Tab = () => {
    const [refreshKey, setRefreshKey] = useState(0)
    comeBack = () => setRefreshKey((key) => key + 1)
    return <ProgressScreen onOpen={onOpen} refreshKey={refreshKey} />
  }
  await render(
    <WeeklyReviewContext.Provider value={weekly}>
      <Providers>
        <Tab />
        <AccountProbe />
      </Providers>
    </WeeklyReviewContext.Provider>,
  )
  return { onOpen, retryWeekly, comeBack: () => act(async () => comeBack()) }
}

const pause = () => act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
const waitUntil = async (check: () => boolean) => {
  for (let tick = 0; tick < 150 && !check(); tick += 1) await pause()
  expect(check()).toBe(true)
}
const listShows = () => waitUntil(() => screen.queryByTestId('progress.past') !== null)
const week = (lastDay: string) => screen.getByTestId(`progress.past.week.${lastDay}`)
const weekIDs = () => screen.queryAllByTestId(/^progress\.past\.week\./).map((node) => (node.props.testID as string).slice(-10))

describe('Progress, past weeks', () => {
  it('lists every finished week, newest first, also weeks without a review, with its dates, focus and stored score', async () => {
    await storeScore('2026-11-22', 63)
    await storeScore('2026-11-15', 61)
    await renderProgress({ focus: [focusRow('2026-11-16', 'sleep')] })
    await listShows()

    expect(screen.getByTestId('progress.past.title')).toHaveTextContent('Past weeks')
    expect(weekIDs()).toEqual(['2026-11-29', '2026-11-22', '2026-11-15', '2026-11-08'])
    expect(week('2026-11-22')).toHaveTextContent('16 – 22 NovSleep63')
    // No focus that week: only the dates.
    expect(week('2026-11-15')).toHaveTextContent('9 – 15 Nov61')
    expect(week('2026-11-22').props.accessibilityLabel).toBe('16 – 22 November. Your score: 63 out of 100. Sleep.')
  })

  it('a review day without a stored score is "—", never the score of the day before or after', async () => {
    await storeScore('2026-11-14', 58)
    await storeScore('2026-11-16', 59)
    await renderProgress()
    await listShows()

    expect(week('2026-11-15')).toHaveTextContent('9 – 15 Nov—')
    expect(week('2026-11-15').props.accessibilityLabel).toBe('9 – 15 November. No score for that week.')
    expect(await repository.listScoreSnapshots('2026-11-15', '2026-11-15')).toEqual([])
  })

  it('shows a score from an older scoring version as it was stored', async () => {
    await storeScore('2026-11-29', 12, 'v0')
    await renderProgress()
    await listShows()

    expect(week('2026-11-29')).toHaveTextContent('23 – 29 Nov12')
  })

  it('a week is not a button and has no arrow', async () => {
    await storeScore('2026-11-22', 63)
    await renderProgress()
    await listShows()

    expect(week('2026-11-22').props.accessibilityRole).toBeUndefined()
    expect(within(screen.getByTestId('progress.past')).queryAllByRole('button')).toEqual([])
  })

  it('without the health agreement no past score is shown, also when it is withdrawn while the tab is open', async () => {
    await storeScore('2026-11-22', 63)
    await renderProgress()
    await listShows()
    expect(screen.getByText('63')).toBeOnTheScreen()

    await act(async () => {
      await account!.recordHealthConsent(false, 'en')
    })
    expect(screen.queryByText('63')).toBeNull()
    expect(screen.queryByTestId('progress.past')).toBeNull()
  })

  it('after the health data is deleted no past score is shown', async () => {
    await storeScore('2026-11-22', 63)
    await renderProgress()
    await listShows()

    importSince = new Date(2026, 11, 1, 9, 0).toISOString()
    await eraseHealthData(db, { at: importSince, serverErasePending: false })
    await act(async () => eraseListeners.forEach((listener) => listener()))
    await waitUntil(() => screen.queryByTestId('progress.score.state.number') !== null)
    for (let tick = 0; tick < 10; tick += 1) await pause()

    expect(screen.queryByText('63')).toBeNull()
    expect(weekIDs()).toEqual([])
  })

  it('scores that cannot be read show the message and "Try again", never "No score for that week"', async () => {
    await storeScore('2026-11-22', 63)
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    let fails = true
    const real = createScoreSnapshotStore(repository, { now: () => now, newId: () => 'x' })
    await renderProgress({
      store: {
        scoresBetween: async (from, to) => {
          if (fails) throw new Error('cannot read')
          return real.scoresBetween(from, to)
        },
      },
    })
    await waitUntil(() => screen.queryByTestId('progress.past.error') !== null)

    expect(screen.getByText("Couldn't load your past weeks.")).toBeOnTheScreen()
    expect(weekIDs()).toEqual([])
    expect(screen.queryByText('—')).toBeNull()

    fails = false
    await fireEvent.press(screen.getByTestId('progress.past.tryAgain'))
    await waitUntil(() => weekIDs().length > 0)
    expect(week('2026-11-22')).toHaveTextContent('16 – 22 Nov63')
  })

  it('the focus of each week cannot be read: the same message, and "Try again" reads it again', async () => {
    const { retryWeekly } = await renderProgress({ weeklyStatus: 'error' })
    await waitUntil(() => screen.queryByTestId('progress.past.error') !== null)

    await fireEvent.press(screen.getByTestId('progress.past.tryAgain'))
    expect(retryWeekly).toHaveBeenCalledTimes(1)
  })

  it('scores still being read are never shown as missing', async () => {
    await renderProgress({ store: { scoresBetween: () => new Promise(() => undefined) } })
    await waitUntil(() => screen.queryByTestId('progress.past.loading') !== null)

    expect(weekIDs()).toEqual([])
    expect(screen.queryByText('—')).toBeNull()
  })

  it("reads the scores again when the tab comes back into view (another phone's were pulled)", async () => {
    const { comeBack } = await renderProgress()
    await listShows()
    expect(week('2026-11-22')).toHaveTextContent('16 – 22 Nov—')

    await storeScore('2026-11-22', 63)
    await comeBack()
    await waitUntil(() => screen.queryByText('63') !== null)
  })

  it('a new person, before the first full week, sees no empty list', async () => {
    await renderProgress({ completedAt: '2026-11-30T10:00:00.000Z' })
    await waitUntil(() => screen.queryByTestId('progress.score.status') !== null)
    for (let tick = 0; tick < 10; tick += 1) await pause()

    expect(screen.queryByTestId('progress.past')).toBeNull()
    expect(screen.getByTestId('progress.whyScoreMoved')).toBeOnTheScreen()
  })

  it.each([
    ['az', '16 – 22 noy'],
    ['ja', '11月16日〜22日'],
  ])('%s: heading, dates and the text for a week without a score', async (language, dates) => {
    await renderProgress({ language })
    await listShows()
    const { t } = createI18n({ language })

    expect(screen.getByTestId('progress.past.title')).toHaveTextContent(t('progress.past.title'))
    expect(week('2026-11-22')).toHaveTextContent(`${dates}—`)
    expect(week('2026-11-22').props.accessibilityLabel).toContain(t('progress.past.noScore'))
  })
})

describe('Progress, score and "Why your score moved"', () => {
  it('shows the score and opens "Why your score moved" from a row of at least 48 points', async () => {
    const { onOpen } = await renderProgress()
    await waitUntil(() => screen.queryByTestId('progress.score.state.number') !== null)

    expect(screen.getByTestId('progress.score.state.number').props.accessibilityRole).toBeUndefined()
    const row = screen.getByRole('button', { name: 'Why your score moved' })
    expect(StyleSheet.flatten(row.props.style).minHeight).toBeGreaterThanOrEqual(minTapTarget)
    await fireEvent.press(row)
    expect(onOpen).toHaveBeenCalledWith({ to: 'whyScoreMoved' })
  })

  it('score off: the line opens the health agreement, with no number anywhere', async () => {
    await storeScore('2026-11-22', 63)
    const { onOpen } = await renderProgress({ consent: false })
    await waitUntil(() => screen.queryByTestId('progress.score.consent') !== null)

    expect(screen.queryByText('63')).toBeNull()
    await fireEvent.press(screen.getByTestId('progress.score.consent'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'scoreConsent' })
  })

  it('at 200% every text may grow to twice its size and none is cut', async () => {
    mockFontScale = 2
    await storeScore('2026-11-22', 63)
    await renderProgress()
    await listShows()

    const texts = [screen.getByText('63'), screen.getByText('16 – 22 Nov'), screen.getByTestId('progress.past.title')]
    texts.forEach((text) => {
      expect(text.props.maxFontSizeMultiplier).toBe(2)
      expect(text.props.numberOfLines).toBeUndefined()
    })
  })
})

describe('pastWeeksFor', () => {
  const input = { today, reviewDay: 'sun' as const, startDay: '2026-11-02', scores: new Map<string, number>(), focus: [] }

  it('leaves out a first week whose review day came on day 1 or 2: it has no review', () => {
    expect(pastWeeksFor({ ...input, startDay: '2026-11-21' }).map(({ lastDay }) => lastDay)).toEqual(['2026-11-29'])
    expect(pastWeeksFor({ ...input, startDay: '2026-11-20' }).map(({ lastDay }) => lastDay)).toEqual(['2026-11-29', '2026-11-22'])
  })

  it('leaves out the week that ends today: its score is not final', () => {
    expect(pastWeeksFor({ ...input, today: '2026-11-29' })[0]?.lastDay).toBe('2026-11-22')
  })

  it('goes back 26 weeks at most', () => {
    expect(pastWeeksFor({ ...input, startDay: '2025-01-01' })).toHaveLength(26)
  })

  it("does not show next week's focus, saved on the review day", () => {
    const weeks = pastWeeksFor({ ...input, focus: [focusRow('2026-11-30', 'food'), focusRow('2026-11-23', 'activity')] })
    expect(weeks[0]).toMatchObject({ lastDay: '2026-11-29', pillar: 'activity' })
    expect(weeks[1]).toMatchObject({ lastDay: '2026-11-22', pillar: null })
  })
})

describe('weekDatesLabel', () => {
  const inOneMonth = { firstDay: '2026-12-07', lastDay: '2026-12-13' }
  const overTwo = { firstDay: '2026-11-30', lastDay: '2026-12-06' }
  it.each([
    ['en-GB', '7 – 13 Dec', '30 Nov – 6 Dec'],
    ['en-US', 'Dec 7 – 13', 'Nov 30 – Dec 6'],
    ['ja-JP', '12月7日〜13日', '11月30日〜12月6日'],
  ])('%s', (locale, one, two) => {
    expect(weekDatesLabel(inOneMonth, locale)).toBe(one)
    expect(weekDatesLabel(overTwo, locale)).toBe(two)
  })
})
