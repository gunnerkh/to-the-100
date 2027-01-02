import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { currentScoringConfig } from '@tothe100/core-scoring'
import {
  createFocusRepository,
  createHealthWeightRepository,
  createPeriodicAnswersRepository,
  createScoreSnapshotRepository,
  createWeeklyAnswersRepository,
  createWeeklyReviewStateRepository,
  eraseHealthData,
  type FocusRecord, type ScoreSnapshotRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { NavigationContext } from 'expo-router/react-navigation'
import { useState, type ComponentProps } from 'react'
import { AccessibilityInfo, StyleSheet } from 'react-native'
import { historyFromSetup, withReviewDay, type ReviewDayHistory } from './reviewDays'
import { expectFlushLink } from './linkTestHarness'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { ProgressScreen } from './components'
import { PastWeeksSection } from './components/ProgressScreen/PastWeeksSection'
import { deletingLineDelayMs, healthConsentPurpose, minTapTarget, pastWeeksWaitMs } from './consts'
import { emptySnapshot, useOnboarding, usePastWeeks, WeeklyReviewContext, type WeeklyReviewContextValue } from './hooks'
import { noWeeklyReviewSafeguards } from './noSafeguardsTestHarness'
import { emptyBaseline, emptyProfile, emptyTobacco } from './onboardingAnswers'
import { pastWeeksFor, weekDatesLabel } from './pastWeeks'
import { focusSlotFor } from './focusDays'
import { createScoreSnapshotStore, type PastScore, type ScoreSnapshotStore } from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'
import { createWeeklyReviewStore } from './weeklyReviewStore'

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

// The test renderer has no native views, so here findNodeHandle answers the testID: a test then sees what got focus.
jest.mock('react-native', () =>
  Object.setPrototypeOf({ findNodeHandle: (view: { props?: { testID?: string } } | null) => view?.props?.testID ?? 'view' }, jest.requireActual('react-native')),
)

let mockIsConnected = true
jest.mock('expo-network', () => ({ useNetworkState: () => ({ isConnected: mockIsConnected, isInternetReachable: mockIsConnected }) }))

let db: SqlDatabase
let repository: ScoreSnapshotRepository
let importSince: string | null = null
let eraseListeners = new Set<() => void>()
let account: ReturnType<typeof useOnboarding> | null = null
let ids = 0

beforeEach(async () => {
  mockFontScale = 1
  mockIsConnected = true
  db = await openAgreedDatabase()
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

// The list without the chart and the rest of the tab.
const ListAlone = () => {
  const { state, retry } = usePastWeeks()
  return <PastWeeksSection state={state} locale="en-GB" onRetry={retry} onOpenWeek={jest.fn()} />
}

type Setup = { focus?: FocusRecord[]; language?: string; consent?: boolean; weeklyStatus?: WeeklyReviewContextValue['status']; completedAt?: string; store?: Partial<ScoreSnapshotStore>; failsToLoad?: boolean; weeks?: { weekStart: string; completedAt: string }[]; at?: Date; isPaused?: boolean; isListOnly?: boolean }

const renderProgress = async ({ focus = [], language = 'en', consent, weeklyStatus = 'ready', completedAt = '2026-11-02T10:00:00.000Z', store: change = {}, failsToLoad = false, weeks = [], at = now, isPaused = false, isListOnly = false }: Setup = {}) => {
  const { Providers, store, repository: onboardingRepository } = setUpCheckIn({ onboarding, records: [...seeded], now: at, completedAt, language, consent, ...(isPaused ? { services: { region: 'GB' } } : null) })
  if (isPaused) {
    // A "yes" for another country: it waits for a new answer (scorePaused.test.tsx).
    onboardingRepository.market = 'uk'
    onboardingRepository.consents.length = 0
    onboardingRepository.consents.push({ id: 'earlier', purpose: healthConsentPurpose, granted: true, recordedAt: 't0', version: '0.1-eu' })
  }
  const scoreSnapshots: ScoreSnapshotStore = {
    ...createScoreSnapshotStore(repository, {
      now: () => at,
      newId: () => `s-${(ids += 1)}`,
      readHealthImportFloor: async () => ({ canReadHealth: true, healthImportSince: importSince }),
      readStoredHealthImportSince: async () => importSince,
    }),
    ...change,
  }
  store.scoreSnapshots = scoreSnapshots
  if (failsToLoad) store.loadDays = async () => Promise.reject(new Error('cannot read'))
  store.onHealthErased = (listener) => {
    eraseListeners.add(listener)
    return () => eraseListeners.delete(listener)
  }
  const retryWeekly = jest.fn()
  const weekly = { status: weeklyStatus, data: { ...emptySnapshot, focus, weeks }, retry: retryWeekly } as unknown as WeeklyReviewContextValue
  const onOpen = jest.fn()
  // Only the tab's own count goes up: a new render of the providers would load everything again.
  let comeBack = () => undefined as void
  const Tab = () => {
    const [refreshKey, setRefreshKey] = useState(0)
    comeBack = () => setRefreshKey((key) => key + 1)
    return isListOnly ? <ListAlone /> : <ProgressScreen onOpen={onOpen} refreshKey={refreshKey} />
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
// What is seen of a row, without its arrow.
const weekText = (lastDay: string) => within(week(lastDay)).getAllByText(/./).map((node) => String(node.props.children)).join('')
const weekIDs = () => screen.queryAllByTestId(/^progress\.past\.week\./).map((node) => (node.props.testID as string).slice(-10))

describe('Progress, past weeks', () => {
  it('lists every finished week, newest first, also weeks without a review, with its dates, focus and stored score', async () => {
    await storeScore('2026-11-22', 63)
    await storeScore('2026-11-15', 61)
    await renderProgress({ focus: [focusRow('2026-11-16', 'sleep')] })
    await listShows()

    expect(screen.getByTestId('progress.past.title')).toHaveTextContent('Past weeks')
    expect(weekIDs()).toEqual(['2026-11-29', '2026-11-22', '2026-11-15', '2026-11-08'])
    expect(weekText('2026-11-22')).toBe('16 – 22 NovSleep63')
    // No focus that week: only the dates.
    expect(weekText('2026-11-15')).toBe('9 – 15 Nov61')
    expect(week('2026-11-22').props.accessibilityLabel).toBe('16 – 22 November. Your score: 63 out of 100. Sleep.')
  })

  it('a review day without a stored score is "—", never the score of the day before or after', async () => {
    await storeScore('2026-11-14', 58)
    await storeScore('2026-11-16', 59)
    await renderProgress()
    await listShows()

    expect(weekText('2026-11-15')).toBe('9 – 15 Nov—')
    expect(week('2026-11-15').props.accessibilityLabel).toBe('9 – 15 November. No score for that week.')
    expect(await repository.listScoreSnapshots('2026-11-15', '2026-11-15')).toEqual([])
  })

  it('shows a score from an older scoring version as it was stored', async () => {
    await storeScore('2026-11-29', 12, 'v0')
    await renderProgress()
    await listShows()

    expect(weekText('2026-11-29')).toBe('23 – 29 Nov12')
  })

  it('every week is a button of at least 48 points that opens it, also one without a score', async () => {
    await storeScore('2026-11-22', 63)
    const { onOpen } = await renderProgress()
    await listShows()

    for (const day of ['2026-11-22', '2026-11-15']) {
      expect(week(day).props.accessibilityRole).toBe('button')
      expect(StyleSheet.flatten(week(day).props.style).minHeight).toBeGreaterThanOrEqual(minTapTarget)
      await fireEvent.press(week(day))
      expect(onOpen).toHaveBeenLastCalledWith({ to: 'pastWeek', day })
    }
  })

  // At 200% on a narrow phone the score and the arrow would leave too little width for "Dözümlülük və güc".
  it.each([[1, false], [1.49, false], [1.5, true], [2, true]])('text at %s: the score is under the dates and the area: %s', async (fontScale, isUnder) => {
    mockFontScale = fontScale
    await storeScore('2026-11-22', 63)
    await renderProgress({ language: 'az', focus: [focusRow('2026-11-16', 'fitness')] })
    await listShows()

    for (const [day, score] of [['2026-11-22', '63'], ['2026-11-15', '—']] as const) {
      const texts = within(screen.getByTestId(`progress.past.rowText.${day}`))
      expect(texts.queryByText(score) !== null).toBe(isUnder)
      expect(within(week(day)).getAllByText(score)).toHaveLength(1)
    }
    expect(weekText('2026-11-22')).toMatch(/Dözümlülük və güc63$/)
    expect(week('2026-11-22').props.accessibilityLabel).toMatch(/63\. Dözümlülük və güc\.$/)
  })

  it('back from a week, the screen reader goes to its row; not when nothing was opened', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    const { comeBack } = await renderProgress()
    await listShows()
    await comeBack()
    await pause()
    expect(focus).not.toHaveBeenCalled()

    await fireEvent.press(week('2026-11-15'))
    await comeBack()
    await pause()
    await comeBack()
    await pause()
    expect(focus.mock.calls).toEqual([['progress.past.week.2026-11-15']])
  })

  // The newest finished week can change while a past week is open: on Monday at 04:00 with Sunday reviews.
  describe('the list loads again while a week is open', () => {
    const weeks = (...days: string[]) => ({
      status: 'ready' as const,
      weeks: days.map((lastDay) => ({ firstDay: addDays(lastDay, -6), lastDay, score: 60, configVersion: 'v1', pillarFractions: {}, pillar: null, focus: null })),
    })
    const before = weeks('2026-11-22', '2026-11-15')
    const after = weeks('2026-11-29', '2026-11-22', '2026-11-15')
    const loading = { status: 'loading' as const }
    const openList = async () => {
      const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
      focus.mockClear()
      const page = { isInFront: true }
      const navigation = { isFocused: () => page.isInFront, addListener: () => () => undefined } as unknown as ComponentProps<typeof NavigationContext.Provider>['value']
      const list = (state: ComponentProps<typeof PastWeeksSection>['state'], returnKey: number) => (
        <NavigationContext.Provider value={navigation}>
          <PastWeeksSection state={state} locale="en-GB" onRetry={jest.fn()} onOpenWeek={() => void (page.isInFront = false)} returnKey={returnKey} />
        </NavigationContext.Provider>
      )
      const { rerender } = await render(list(before, 1))
      const show = async (state: ComponentProps<typeof PastWeeksSection>['state'], returnKey: number) => {
        await rerender(list(state, returnKey))
        await pause()
      }
      await fireEvent.press(week('2026-11-15'))
      const back = () => void (page.isInFront = true)
      const leave = () => void (page.isInFront = false)
      return { show, back, leave, focused: () => focus.mock.calls.map(([node]) => node) }
    }

    it('ready again before the person comes back: the focus goes to the row that is there now, once', async () => {
      const asked = jest.spyOn(jest.requireMock<{ findNodeHandle: (view: object | null) => unknown }>('react-native'), 'findNodeHandle')
      const { show, back, leave, focused } = await openList()
      back()
      await show(before, 2)
      const removedRow = asked.mock.calls[0]?.[0]
      expect(focused()).toEqual(['progress.past.week.2026-11-15'])

      await fireEvent.press(week('2026-11-15'))
      leave()
      await show(loading, 2)
      await show(after, 2)
      expect(focused()).toHaveLength(1)
      back()
      await show(after, 3)
      expect(focused()).toEqual(['progress.past.week.2026-11-15', 'progress.past.week.2026-11-15'])
      // The row on the screen, not the removed one with the same name.
      expect(asked).toHaveBeenCalledTimes(2)
      expect(Object.is(asked.mock.calls[1]?.[0], removedRow)).toBe(false)
      await show(after, 4)
      expect(focused()).toHaveLength(2)
    })

    it('still loading when the person comes back: the focus waits for the list', async () => {
      const { show, back, focused } = await openList()
      await show(loading, 1)
      back()
      await show(loading, 2)
      expect(focused()).toEqual([])
      await show(after, 2)
      expect(focused()).toEqual(['progress.past.week.2026-11-15'])
    })

    it('another screen on top when the list is ready: nothing moves until Progress is in front again', async () => {
      const { show, back, leave, focused } = await openList()
      await show(loading, 1)
      back()
      await show(loading, 2)
      leave()
      await show(after, 2)
      expect(focused()).toEqual([])
      back()
      await show(after, 3)
      expect(focused()).toEqual(['progress.past.week.2026-11-15'])
    })

    it('the week is not in the list any more: the focus goes to "Past weeks"; without a list nothing moves, also later', async () => {
      const first = await openList()
      first.back()
      await first.show(weeks('2026-11-29'), 2)
      expect(first.focused()).toEqual(['progress.past.title'])
      await cleanup()
      jest.restoreAllMocks()
      const second = await openList()
      await second.show({ status: 'hidden' }, 1)
      second.back()
      await second.show({ status: 'hidden' }, 2)
      await second.show(after, 2)
      expect(second.focused()).toEqual([])
    })
  })

  it('back from a week, the list stays while the scores are read again: the page keeps its place', async () => {
    await storeScore('2026-11-22', 63)
    const real = createScoreSnapshotStore(repository, { now: () => now, newId: () => 'x' })
    let isHeld = false
    const { comeBack } = await renderProgress({ store: { scoresBetween: (from, to) => (isHeld ? new Promise(() => undefined) : real.scoresBetween(from, to)) } })
    await listShows()
    await fireEvent.press(week('2026-11-22'))
    isHeld = true
    await comeBack()

    expect(weekText('2026-11-22')).toBe('16 – 22 Nov63')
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
    expect(screen.queryAllByTestId(/^progress\.history\.(dot|numbers)/, { includeHiddenElements: true })).toEqual([])
  })

  // The first read of the past scores answers only when `finishFirst` is called; what comes after is `later`.
  const holdFirstRead = (later: ScoreSnapshotStore['scoresBetween']) => {
    let finishFirst = () => undefined as void
    let reads = 0
    const scoresBetween: ScoreSnapshotStore['scoresBetween'] = (from, to) => {
      reads += 1
      if (reads > 1) return later(from, to)
      return new Promise((resolve) => {
        finishFirst = () => resolve(new Map([['2026-11-22', { score: 63, configVersion: currentScoringConfig.version, pillarFractions: {} }]]))
      })
    }
    return { store: { scoresBetween }, finishFirst: () => act(async () => finishFirst()), reads: () => reads }
  }
  const expectNoOldScore = async () => {
    for (let tick = 0; tick < 15; tick += 1) {
      expect(screen.queryByText('63')).toBeNull()
      await pause()
    }
  }

  it('a read still running when the agreement is withdrawn brings no old score back, also after a new "yes"', async () => {
    const held = holdFirstRead(() => new Promise(() => undefined))
    await renderProgress({ store: held.store })
    await waitUntil(() => held.reads() === 1)

    await act(async () => {
      await account!.recordHealthConsent(false, 'en')
    })
    await held.finishFirst()
    await expectNoOldScore()
    expect(screen.queryByTestId('progress.past')).toBeNull()

    await act(async () => {
      await account!.recordHealthConsent(true, 'en')
    })
    await waitUntil(() => held.reads() > 1)
    await expectNoOldScore()
  })

  it('a read that finishes after a new "yes" brings no old score back', async () => {
    const held = holdFirstRead(() => new Promise(() => undefined))
    await renderProgress({ store: held.store })
    await waitUntil(() => held.reads() === 1)
    for (const granted of [false, true]) {
      await act(async () => {
        await account!.recordHealthConsent(granted, 'en')
      })
    }
    await waitUntil(() => held.reads() > 1)
    await held.finishFirst()
    await expectNoOldScore()
  })

  it.each([
    ['at once', false],
    ['after the new read', true],
  ])('a read still running when the health data is deleted brings no old score back: it finishes %s', async (_when, isLast) => {
    const held = holdFirstRead(async () => new Map())
    await renderProgress({ store: held.store })
    await waitUntil(() => held.reads() === 1)

    importSince = new Date(2026, 11, 1, 9, 0).toISOString()
    await eraseHealthData(db, { at: importSince, serverErasePending: false })
    await act(async () => eraseListeners.forEach((listener) => listener()))
    if (isLast) await waitUntil(() => held.reads() > 1)
    await held.finishFirst()
    await expectNoOldScore()
    expect(weekIDs()).toEqual([])
  })

  it('with the agreement paused no past score is shown', async () => {
    await storeScore('2026-11-22', 63)
    await renderProgress({ isPaused: true })
    await waitUntil(() => screen.queryByTestId('progress.score.state.paused') !== null)
    await expectNoOldScore()
    expect(screen.queryByTestId('progress.past')).toBeNull()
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
    expectFlushLink('progress.past.tryAgain')
    await fireEvent.press(screen.getByTestId('progress.past.tryAgain'))
    await waitUntil(() => weekIDs().length > 0)
    expect(weekText('2026-11-22')).toBe('16 – 22 Nov63')
  })

  it('the focus of each week cannot be read: the same message, and "Try again" reads it again', async () => {
    const { retryWeekly } = await renderProgress({ weeklyStatus: 'error' })
    await waitUntil(() => screen.queryByTestId('progress.past.error') !== null)

    await fireEvent.press(screen.getByTestId('progress.past.tryAgain'))
    expect(retryWeekly).toHaveBeenCalledTimes(1)
  })

  // A new phone, signed in: the first full pull has not finished.
  const firstPull = () => {
    let isFinished = false
    const listeners = new Set<() => void>()
    const requestFirstPull = jest.fn()
    const store: Partial<ScoreSnapshotStore> = {
      hasFinishedFirstPull: async () => isFinished,
      onFirstPullFinished: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      requestFirstPull,
    }
    const finish = () =>
      act(async () => {
        isFinished = true
        listeners.forEach((listener) => listener())
      })
    return { store, requestFirstPull, finish }
  }

  it('offline before the first sync: the message and "Try again", never "Loading…" for ever or "—"', async () => {
    mockIsConnected = false
    const { store, requestFirstPull, finish } = firstPull()
    const real = createScoreSnapshotStore(repository, { now: () => now, newId: () => 'x' })
    const scoresBetween = jest.fn(real.scoresBetween)
    await renderProgress({ store: { ...store, scoresBetween } })
    await waitUntil(() => screen.queryByTestId('progress.past.error') !== null)
    // Not even read: what is on the phone now isn't the whole account.
    expect(scoresBetween).not.toHaveBeenCalled()

    expect(screen.queryByTestId('progress.past.loading')).toBeNull()
    expect(screen.queryByText('—')).toBeNull()
    expect(weekIDs()).toEqual([])
    await fireEvent.press(screen.getByTestId('progress.past.tryAgain'))
    expect(requestFirstPull).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('progress.past.error')).toBeOnTheScreen()

    // The pull finishes later: the list comes by itself.
    await storeScore('2026-11-22', 63)
    await finish()
    await waitUntil(() => weekIDs().length > 0)
    expect(weekText('2026-11-22')).toBe('16 – 22 Nov63')
  })

  it('a first sync that fails or takes too long: "Loading…" ends in the message, and "Try again" waits again', async () => {
    const realSetTimeout = global.setTimeout
    let endWait: (() => void) | null = null
    jest.spyOn(global, 'setTimeout').mockImplementation(((callback: () => void, delay?: number, ...rest: unknown[]) => {
      if (delay !== pastWeeksWaitMs) return realSetTimeout(callback, delay, ...rest)
      endWait = callback
      return realSetTimeout(() => undefined, 0)
    }) as typeof setTimeout)
    const { store, requestFirstPull, finish } = firstPull()
    await renderProgress({ store })
    await waitUntil(() => screen.queryByTestId('progress.past.loading') !== null)
    expect(screen.queryByTestId('progress.past.error')).toBeNull()

    await act(async () => endWait?.())
    expect(screen.getByTestId('progress.past.error')).toBeOnTheScreen()
    expect(screen.queryByText('—')).toBeNull()

    await fireEvent.press(screen.getByTestId('progress.past.tryAgain'))
    expect(requestFirstPull).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('progress.past.error')).toBeNull()
    await waitUntil(() => screen.queryByTestId('progress.past.loading') !== null)

    await finish()
    await waitUntil(() => weekIDs().length > 0)
  })

  it('check-ins that cannot be read: one message, on the score card, and no "Loading…" below it', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    await renderProgress({ failsToLoad: true })
    await waitUntil(() => screen.queryByTestId('progress.score.error') !== null)
    expectFlushLink('progress.score.tryAgain')
    await act(async () => new Promise((resolve) => setTimeout(resolve, deletingLineDelayMs + 100)))

    expect(screen.queryByTestId('progress.past')).toBeNull()
  })

  it('the error replaces only the list: "Change answers" and the score stay', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { onOpen } = await renderProgress({
      weeks: [{ weekStart: '2026-11-23', completedAt: '2026-11-29T10:00:00.000Z' }],
      store: { scoresBetween: async () => Promise.reject(new Error('cannot read')) },
    })
    await waitUntil(() => screen.queryByTestId('progress.past.error') !== null)

    expect(screen.getByTestId('progress.score.state.number')).toBeOnTheScreen()
    expect(screen.getByTestId('progress.whyScoreMoved')).toBeOnTheScreen()
    expectFlushLink('progress.past.changeAnswers')
    await fireEvent.press(screen.getByTestId('progress.past.changeAnswers'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'changeAnswers' })
  })

  it('the error replaces only the list: "Continue" stays on the review day', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { onOpen } = await renderProgress({
      at: new Date(2026, 10, 29, 15, 0),
      store: { scoresBetween: async () => Promise.reject(new Error('cannot read')) },
    })
    await waitUntil(() => screen.queryByTestId('progress.past.error') !== null)

    expect(screen.getByTestId('progress.score.state.number')).toBeOnTheScreen()
    expectFlushLink('progress.past.continue')
    await fireEvent.press(screen.getByTestId('progress.past.continue'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'continueReview' })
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
    expect(weekText('2026-11-22')).toBe('16 – 22 Nov—')

    await storeScore('2026-11-22', 63)
    await comeBack()
    await waitUntil(() => screen.queryByText('63') !== null)
  })

  // A pass of the check-in's own score writing, as after a pull.
  const watchedStore = () => {
    const real = createScoreSnapshotStore(repository, { now: () => now, newId: () => `w-${(ids += 1)}` })
    const listeners = new Set<() => void>()
    const scoresBetween = jest.fn(real.scoresBetween)
    let gate: Promise<void> | null = null
    const store: Partial<ScoreSnapshotStore> = {
      scoresBetween,
      onFirstPullFinished: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      save: async (...input) => {
        await gate
        return real.save(...input)
      },
      saveShown: async (...input) => {
        await gate
        return real.saveShown(...input)
      },
    }
    const holdSaves = () => {
      let release = () => undefined as void
      gate = new Promise((resolve) => {
        release = () => resolve()
      })
      return () => act(async () => release())
    }
    return { store, scoresBetween, holdSaves, startPass: () => act(async () => listeners.forEach((listener) => listener())) }
  }

  it("shows last week's corrected score while the tab stays open", async () => {
    await storeScore('2026-11-29', 60)
    const { store, startPass } = watchedStore()
    await renderProgress({ store })
    await waitUntil(() => screen.queryByText('60') !== null)

    await storeScore('2026-11-29', 64)
    await startPass()
    await waitUntil(() => screen.queryByText('64') !== null)
    expect(weekText('2026-11-29')).toBe('23 – 29 Nov64')
  })

  it('waits for scores that are still being written before it reads them', async () => {
    const { store, scoresBetween, holdSaves, startPass } = watchedStore()
    const { comeBack } = await renderProgress({ store })
    await listShows()

    const release = holdSaves()
    await startPass()
    scoresBetween.mockClear()
    await comeBack()
    for (let tick = 0; tick < 10; tick += 1) await pause()
    expect(scoresBetween).not.toHaveBeenCalled()

    await release()
    await waitUntil(() => scoresBetween.mock.calls.length > 0)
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
    expect(weekText('2026-11-22')).toBe(`${dates}—`)
    expect(week('2026-11-22').props.accessibilityLabel).toContain(t('progress.past.noScore'))
  })
})

// Step 3a (docs/design/home-and-pillars.md, Progress tab). The checks of the spec are numbered.
describe('Progress, score history', () => {
  const hidden = { includeHiddenElements: true }
  const dots = () => screen.queryAllByTestId(/^progress\.history\.dot\./, hidden).map((node) => (node.props.testID as string).slice(-10))
  const lines = () => screen.queryAllByTestId(/^progress\.history\.line\./, hidden).map((node) => (node.props.testID as string).slice(-10))
  const notYet = 'Your score history starts when two weeks have a score.'
  const storeWeeks = async (scores: Record<string, number>) => {
    for (const [day, score] of Object.entries(scores)) await storeScore(day, score)
  }
  const numbers = () => within(screen.getByTestId('progress.history.numbers')).getAllByText(/./).map((node) => String(node.props.children))

  it.each([
    ['no week', {}],
    ['one week', { '2026-11-22': 63 }],
  ])('check 1: with %s with a score, one sentence and no chart', async (_name, scores) => {
    await storeWeeks(scores)
    await renderProgress()
    await listShows()

    expect(screen.getByTestId('progress.history')).toHaveTextContent(`Score history${notYet}`)
    expect(screen.queryByTestId('progress.history.numbers')).toBeNull()
    expect(dots()).toEqual([])
  })

  it('check 1: in the first week too, when there is no past week to list', async () => {
    await renderProgress({ completedAt: '2026-11-30T10:00:00.000Z' })
    await waitUntil(() => screen.queryByTestId('progress.history') !== null)

    expect(screen.getByTestId('progress.history.notYet')).toHaveTextContent(notYet)
    expect(screen.queryByTestId('progress.past')).toBeNull()
  })

  it('check 1: with two weeks a chart; the screen reader reads it as one stop, without "higher" or "lower"', async () => {
    await storeWeeks({ '2026-11-15': 66, '2026-11-22': 58 })
    await renderProgress()
    await listShows()

    expect(screen.queryByText(notYet)).toBeNull()
    expect(dots()).toEqual(['2026-11-15', '2026-11-22'])
    expect(lines()).toEqual(['2026-11-22'])
    const card = screen.getByTestId('progress.history')
    expect(card.props.accessible).toBe(true)
    expect(card.props.accessibilityRole).toBeUndefined()
    // First and latest are weeks with a score: 8 and 29 November have none.
    expect(card.props.accessibilityLabel).toBe(
      'Score history, out of 100. First, 15 November: 66. Latest, 22 November: 58. Every week is in the list below.',
    )
    expect(screen.queryByTestId('progress.history.dot.2026-11-22')).toBeNull()
  })

  it('check 2: 58, none, 62 is two dots, no line and "—", never 0', async () => {
    await storeWeeks({ '2026-11-15': 58, '2026-11-29': 62 })
    await renderProgress({ completedAt: '2026-11-09T10:00:00.000Z' })
    await listShows()

    expect(numbers()).toEqual(['58', '—', '62'])
    expect(dots()).toEqual(['2026-11-15', '2026-11-29'])
    expect(lines()).toEqual([])
    expect(screen.queryByText('0', hidden)).toBeNull()
    expect(screen.getByTestId('progress.history.dates')).toHaveTextContent('15 Nov29 Nov')
  })

  it('check 3: no line between two weeks with other scoring rules', async () => {
    await storeScore('2026-11-15', 58, 'v0')
    await storeScore('2026-11-22', 61)
    await storeScore('2026-11-29', 62)
    await renderProgress()
    await listShows()

    expect(dots()).toEqual(['2026-11-15', '2026-11-22', '2026-11-29'])
    expect(lines()).toEqual(['2026-11-29'])
  })

  it('check 4: the last 8 weeks, with the same numbers as the list from one read, and not the score of today', async () => {
    const days = Array.from({ length: 10 }, (_, index) => addDays('2026-11-29', -7 * index))
    for (const [index, day] of days.entries()) await storeScore(day, 69 - index)
    await storeScore(today, 99)
    const real = createScoreSnapshotStore(repository, { now: () => now, newId: () => 'x' })
    const scoresBetween = jest.fn(real.scoresBetween)
    await renderProgress({ completedAt: '2026-09-21T10:00:00.000Z', store: { scoresBetween } })
    await listShows()

    const listed = weekIDs().map((day) => String(within(week(day)).getByText(/^\d+$/).props.children))
    expect(listed).toHaveLength(10)
    expect(numbers()).toEqual(listed.slice(0, 8).reverse())
    expect(dots()).toEqual(days.slice(0, 8).reverse())
    expect([...numbers(), ...listed]).not.toContain('99')
    const ranges = new Set(scoresBetween.mock.calls.map((range) => range.join()))
    expect(ranges.size).toBe(1)
  })

  it('check 4: the chart adds no read to those of the list', async () => {
    await storeWeeks({ '2026-11-15': 58, '2026-11-22': 62 })
    const real = createScoreSnapshotStore(repository, { now: () => now, newId: () => 'x' })
    const readsOf = async (isListOnly: boolean) => {
      const scoresBetween = jest.fn(real.scoresBetween)
      await renderProgress({ isListOnly, store: { scoresBetween } })
      await listShows()
      for (let tick = 0; tick < 10; tick += 1) await pause()
      await cleanup()
      return scoresBetween.mock.calls.length
    }

    const alone = await readsOf(true)
    expect(alone).toBeGreaterThan(0)
    expect(await readsOf(false)).toBe(alone)
  })

  it.each([
    [2, '2026-11-16', ['12.5%', '37.5%']],
    [4, '2026-11-02', ['12.5%', '37.5%', '62.5%', '87.5%']],
    [5, '2026-10-26', ['6.25%', '18.75%', '31.25%', '43.75%', '56.25%']],
    [8, '2026-10-05', ['6.25%', '18.75%', '31.25%', '43.75%', '56.25%', '68.75%', '81.25%', '93.75%']],
  ])('%s weeks: each dot in the middle of its part, from the start side', async (count, startDay, places) => {
    const days = Array.from({ length: count }, (_, index) => addDays('2026-11-29', -7 * (count - 1 - index)))
    for (const day of days) await storeScore(day, 60)
    await renderProgress({ completedAt: `${startDay}T10:00:00.000Z` })
    await listShows()

    expect(dots()).toEqual(days)
    expect(days.map((day) => screen.getByTestId(`progress.history.dot.${day}`, hidden).props.cx as string)).toEqual(places)
  })

  it('the height is always 0 to 100: a small change looks small', async () => {
    await storeWeeks({ '2026-11-15': 100, '2026-11-22': 0, '2026-11-29': 50 })
    await renderProgress()
    await listShows()

    const heights = ['2026-11-15', '2026-11-22', '2026-11-29'].map((day) => screen.getByTestId(`progress.history.dot.${day}`, hidden).props.cy as number)
    expect(heights).toEqual([6, 106, 56])
  })

  it('check 5: an error shows one message, and no chart or sentence', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    await storeWeeks({ '2026-11-15': 58, '2026-11-22': 62 })
    await renderProgress({ store: { scoresBetween: async () => Promise.reject(new Error('cannot read')) } })
    await waitUntil(() => screen.queryByTestId('progress.past.error') !== null)

    expect(screen.queryByTestId('progress.history')).toBeNull()
    expect(weekIDs()).toEqual([])
  })

  it('check 5: while loading, one "Loading…" and no chart', async () => {
    await renderProgress({ store: { scoresBetween: () => new Promise(() => undefined) } })
    await waitUntil(() => screen.queryByTestId('progress.past.loading') !== null)

    expect(screen.queryByTestId('progress.history')).toBeNull()
    expect(screen.getAllByText('Loading…')).toHaveLength(1)
  })

  it('check 5: with health information off there is nothing, also when it is turned off while the tab is open', async () => {
    await storeWeeks({ '2026-11-15': 58, '2026-11-22': 62 })
    await renderProgress()
    await listShows()
    expect(screen.getByTestId('progress.history')).toBeOnTheScreen()

    await act(async () => {
      await account!.recordHealthConsent(false, 'en')
    })
    expect(screen.queryByTestId('progress.history')).toBeNull()
    expect(screen.queryByText('58')).toBeNull()
  })

  it.each(['en', 'az', 'ja'])('check 10, %s: at 200%% text only the first and the last week stand under the line, and nothing is cut', async (language) => {
    mockFontScale = 2
    await storeWeeks({ '2026-11-15': 58, '2026-11-22': 61, '2026-11-29': 62 })
    await renderProgress({ language })
    await listShows()
    const { t } = createI18n({ language })

    expect(screen.queryByTestId('progress.history.numbers')).toBeNull()
    const ends = within(screen.getByTestId('progress.history.ends')).getAllByText(/./)
    // The first listed week, 8 November, has no score.
    expect([ends[1], ends[3]].map((node) => String(node?.props.children))).toEqual(['—', '62'])
    const card = screen.getByTestId('progress.history')
    expect(card).toHaveTextContent(new RegExp(`^${t('progress.history.title')}${t('progress.history.range')}`))
    for (const text of within(card).getAllByText(/./)) {
      expect(text.props.numberOfLines).toBeUndefined()
      expect(text.props.maxFontSizeMultiplier).toBe(2)
    }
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
  const input = { today, history: historyFromSetup('sun'), startDay: '2026-11-02', scores: new Map<string, PastScore>(), focus: [], reviews: [] }

  it('leaves out a first week whose review day came on day 1 or 2: it has no review', () => {
    expect(pastWeeksFor({ ...input, startDay: '2026-11-21' }).map(({ lastDay }) => lastDay)).toEqual(['2026-11-29'])
    expect(pastWeeksFor({ ...input, startDay: '2026-11-20' }).map(({ lastDay }) => lastDay)).toEqual(['2026-11-29', '2026-11-22'])
  })

  it('leaves out the week that ends today: its score is not final', () => {
    expect(pastWeeksFor({ ...input, today: '2026-11-29' })[0]?.lastDay).toBe('2026-11-22')
  })

  it("a focus that started just before the review day counts up to that day only, and is the next week's too", () => {
    const row = { ...focusRow('2026-11-21', 'food'), action: 'food.fruitSnack' } as FocusRecord
    const [newest, before] = pastWeeksFor({ ...input, focus: [row] })

    expect(before?.focus).toMatchObject({ weekStart: '2026-11-21', lastDay: '2026-11-22', targetDays: 5 })
    expect(newest?.focus).toMatchObject({ weekStart: '2026-11-21', lastDay: '2026-11-29' })
  })

  it('a focus changed after the review day, in its own week: the week before does not name the new one', () => {
    const history = input.history
    // Saturday 21 November: a new focus. The review of Sunday the 22nd isn't saved; on Monday the focus is changed.
    const first = { ...focusRow('2026-11-21', 'food'), action: 'food.fruitSnack' } as FocusRecord
    expect(pastWeeksFor({ ...input, today: '2026-11-23', focus: [first] })[0]).toMatchObject({ lastDay: '2026-11-22', pillar: 'food' })
    const { weekStart, countsFrom } = focusSlotFor([first], '2026-11-23', history)
    expect([weekStart, countsFrom]).toEqual(['2026-11-21', '2026-11-23'])
    const changed = { ...first, pillar: 'sleep', action: 'sleep.sameBedtime', weekStart, countsFrom } as FocusRecord

    const [newest, before] = pastWeeksFor({ ...input, focus: [changed] })
    expect(before).toMatchObject({ lastDay: '2026-11-22', pillar: null, focus: null })
    expect(newest).toMatchObject({ lastDay: '2026-11-29', pillar: 'sleep' })
  })

  it('goes back 25 weeks at most', () => {
    expect(pastWeeksFor({ ...input, startDay: '2025-01-01' })).toHaveLength(25)
  })

  // The real store reads the rows: whatever weekday today is, no listed week may start before what it reads.
  const expectOldestFocus = async (day: string, history: ReviewDayHistory) => {
    const focus = createFocusRepository(db)
    const dates = { ...input, today: day, history, startDay: '2025-01-01' }
    const oldest = pastWeeksFor(dates).at(-1)!
    await focus.saveFocus(
      { weekStart: oldest.firstDay, pillar: 'sleep', action: 'any', progressDays: 0, dismissedPillars: [], countsFrom: null },
      { updatedAt: 't', newId: () => 'oldest-focus' },
    )
    const store = createWeeklyReviewStore(
      { weeklyAnswers: createWeeklyAnswersRepository(db), periodicAnswers: createPeriodicAnswersRepository(db), healthWeights: createHealthWeightRepository(db), focus, state: createWeeklyReviewStateRepository(db) },
      { ...noWeeklyReviewSafeguards, now: () => now, newId: () => 'x' },
    )

    const loaded = await store.load(day)
    expect(pastWeeksFor({ ...dates, focus: loaded.focus, reviews: loaded.weeks }).at(-1)).toMatchObject({ lastDay: oldest.lastDay, pillar: 'sleep' })
    return oldest.firstDay
  }
  const week = Array.from({ length: 7 }, (_, index) => addDays('2026-11-29', index))

  it.each(week)('today %s: the oldest week keeps its focus', async (day) => {
    await expectOldestFocus(day, input.history)
  })

  // On Monday 30 November, itself a review day, the oldest week starts 183 days back.
  it('and after a change from Saturday to Monday, which makes the list 2 days longer', async () => {
    const history = withReviewDay(historyFromSetup('sat'), { fromDay: '2026-09-09', day: 'mon' })
    expect(await expectOldestFocus('2026-11-30', history)).toBe(addDays('2026-11-30', -183))
  })

  it("does not show next week's focus, saved on the review day", () => {
    const weeks = pastWeeksFor({ ...input, focus: [focusRow('2026-11-30', 'food'), focusRow('2026-11-23', 'activity')] })
    expect(weeks[0]).toMatchObject({ lastDay: '2026-11-29', pillar: 'activity' })
    expect(weeks[1]).toMatchObject({ lastDay: '2026-11-22', pillar: null })
  })

  it('a focus that ended with a saved review is not in the next week, also when that week is short', () => {
    // Reviews on Sunday 29 November and, after a change, on Saturday 5 December.
    const history = withReviewDay(historyFromSetup('sun'), { fromDay: '2026-12-05', day: 'sat' })
    const chosenMidWeek = { ...input, today: '2026-12-06', history, focus: [focusRow('2026-11-27', 'activity')] }
    const pillars = (weeks: ReturnType<typeof pastWeeksFor>) => weeks.slice(0, 2).map(({ lastDay, pillar }) => [lastDay, pillar])
    const review = (completedAt: string | null) => ({ weekStart: '2026-11-23', completedAt })
    expect(pillars(pastWeeksFor({ ...chosenMidWeek, reviews: [review('t')] }))).toEqual([['2026-12-05', null], ['2026-11-29', 'activity']])
    // Skipped: it started again by itself, and only a saved focus is named (RF-295).
    expect(pillars(pastWeeksFor({ ...chosenMidWeek, reviews: [review(null)] }))).toEqual([['2026-12-05', null], ['2026-11-29', 'activity']])
  })

  it('a focus that was over before the review day is not named (RF-295)', () => {
    // Started on Friday the 20th; the review on Sunday the 22nd was skipped.
    const weeks = pastWeeksFor({ ...input, focus: [focusRow('2026-11-20', 'activity')] })
    expect(weeks.slice(0, 2).map(({ lastDay, pillar }) => [lastDay, pillar])).toEqual([['2026-11-29', null], ['2026-11-22', 'activity']])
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
