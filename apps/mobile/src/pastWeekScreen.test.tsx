import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { currentScoringConfig, type ScoringConfig } from '@tothe100/core-scoring'
import { createScoreSnapshotRepository, eraseHealthData, type WeeklyAnswers } from '@tothe100/platform-storage'
import { NavigationContext } from 'expo-router/react-navigation'
import type { ContextType } from 'react'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { PastWeekScreen } from './components'
import { focusIdeaById, pillarLabelKeys } from './consts'
import { createMemoryFocusDaysStore } from './focusDaysStore'
import { useOnboarding, useOptionalWeeklyReview } from './hooks'
import { emptyBaseline, emptyProfile, emptyTobacco } from './onboardingAnswers'
import { createScoreSnapshotStore, type ScoreSnapshotStore } from './scoreSnapshots'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// An opened past week (docs/design/home-and-pillars.md, Progress tab, step 3a). The checks of the spec are numbered.

// Tuesday 1 December 2026, 15:00. Onboarding on Monday 2 November; the review day is Sunday. The week is 16 to 22 November.
const now = new Date(2026, 11, 1, 15, 0)
const [firstDay, reviewDay] = ['2026-11-16', '2026-11-22']

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))

beforeEach(() => {
  mockFontScale = 1
})
afterEach(() => {
  jest.restoreAllMocks()
})

// Everything measured and "Good", with the changes of a test. `undefined`: not measured.
const fractions = (change: Partial<Record<string, number | undefined>> = {}) =>
  Object.fromEntries(
    Object.entries({ ...Object.fromEntries(Object.keys(pillarLabelKeys).map((id) => [id, 0.5])), smokeFree: 1, ...change }).filter((entry): entry is [string, number] => entry[1] !== undefined),
  )

type Setup = {
  day?: string
  // The week with the stored score, focus and answers, by its review day.
  storedOn?: string
  completedOn?: Date
  score?: number | null
  stored?: Record<string, number>
  configVersion?: string
  history?: readonly ScoringConfig[]
  answers?: Partial<WeeklyAnswers>
  isReviewSaved?: boolean
  focus?: { action: string; countsFrom?: string | null } | null
  focusDays?: readonly string[]
  store?: Partial<ScoreSnapshotStore>
  setup?: Partial<WeeklyReviewSetup>
  // The page's place in the navigation. Without it nothing can be on top.
  navigation?: ReturnType<typeof createNavigation>
  // The read of exactly that week's days fails.
  failsExtras?: boolean
}

let loadDaysBefore: WeeklyReviewSetupStore['loadDays'] | null = null
type WeeklyReviewSetupStore = Awaited<ReturnType<typeof setUpWeeklyReview>>['checkInStore']

const createNavigation = () => {
  const listeners = new Set<() => void>()
  const navigation = {
    focused: true,
    isFocused: () => navigation.focused,
    addListener: (_name: 'focus', listener: () => void) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    comeToFront: async () => {
      navigation.focused = true
      await act(async () => listeners.forEach((listener) => listener()))
    },
  }
  return navigation
}

let account: ReturnType<typeof useOnboarding> | null = null
let weekly: ReturnType<typeof useOptionalWeeklyReview> = null
const Probe = () => {
  account = useOnboarding()
  weekly = useOptionalWeeklyReview()
  return null
}

const renderWeek = async ({ day = reviewDay, storedOn = reviewDay, completedOn = new Date(2026, 10, 2, 10, 0), score = 66, stored = fractions(), configVersion = currentScoringConfig.version, history, answers, isReviewSaved = false, focus = null, focusDays = [], store = {}, setup = {}, navigation, failsExtras = false }: Setup = {}) => {
  const firstDay = addDays(storedOn, -6)
  let ids = 0
  const options = () => ({ updatedAt: 't', newId: () => `seed-${(ids += 1)}` })
  const { Providers, db, repositories, focusDaysRepository, checkInStore, pullFromOtherPhone } = await setUpWeeklyReview({
    now,
    completedAt: completedOn.toISOString(),
    onboarding: {
      profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74, wheelchair: false },
      tobacco: { ...emptyTobacco, status: 'never' },
      baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
    },
    records: Array.from({ length: 30 }, (_, index) => checkInRecord(addDays('2026-12-01', index - 29), { mood: 3, drinks: 1, goodGroups: ['vegetables'], limitAnswer: false })),
    ...setup,
    services: { region: 'GB', ...(history ? { scoringConfigHistory: history } : null), ...setup.services },
  })
  const repository = createScoreSnapshotRepository(db)
  if (score !== null) await repository.saveScoreSnapshot(storedOn, { score, measuredCount: Object.keys(stored).length, configVersion, pillarFractions: stored }, options())
  if (answers) await repositories.weeklyAnswers.saveAnswers(firstDay, answers, options())
  if (isReviewSaved) await repositories.weeklyAnswers.markCompleted(firstDay, 't', options())
  if (focus) {
    const pillar = focusIdeaById(focus.action)?.pillar ?? 'food'
    await repositories.focus.saveFocus({ weekStart: firstDay, pillar, action: focus.action, progressDays: 0, dismissedPillars: [], countsFrom: focus.countsFrom ?? null }, options())
    await focusDaysRepository.insertFocusDays(focusDays.map((marked) => ({ weekStart: firstDay, day: marked, action: focus.action, source: 'tap' as const, markedOn: marked })), options())
  }
  checkInStore.scoreSnapshots = {
    ...createScoreSnapshotStore(repository, {
      now: () => now,
      newId: () => `s-${(ids += 1)}`,
      readHealthImportFloor: async () => ({ canReadHealth: true, healthImportSince: importSince }),
      readStoredHealthImportSince: async () => importSince,
    }),
    ...store,
  }
  if (failsExtras) {
    const loadDays = checkInStore.loadDays
    loadDaysBefore = loadDays
    checkInStore.loadDays = async (days) => {
      if (days.length === 7 && days[0] === firstDay) throw new Error('disk')
      return loadDays(days)
    }
  }
  let importSince: string | null = null
  const eraseListeners = new Set<() => void>()
  checkInStore.onHealthErased = (listener) => {
    eraseListeners.add(listener)
    return () => eraseListeners.delete(listener)
  }
  // "Delete my health information": the erase, then the listeners, as the app's sync tells them.
  const deleteHealth = async () => {
    importSince = new Date(2026, 11, 1, 9, 0).toISOString()
    await eraseHealthData(db, { at: importSince, serverErasePending: false })
    await act(async () => {
      pullFromOtherPhone()
      eraseListeners.forEach((listener) => listener())
    })
  }
  const onBack = jest.fn()
  const view = (
    <Providers>
      <PastWeekScreen day={day} onBack={onBack} />
      <Probe />
    </Providers>
  )
  await render(navigation ? <NavigationContext.Provider value={navigation as unknown as ContextType<typeof NavigationContext>}>{view}</NavigationContext.Provider> : view)
  return { onBack, repositories, deleteHealth, checkInStore }
}

const pause = () => act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
const waitUntil = async (check: () => boolean) => {
  for (let tick = 0; tick < 150 && !check(); tick += 1) await pause()
  expect(check()).toBe(true)
}
const shows = (testID: string) => waitUntil(() => screen.queryByTestId(testID) !== null)
const page = () => shows('progress.week.title')
const area = (id: string) => screen.getByTestId(`progress.week.area.${id}`)
const pageText = () => screen.getAllByText(/./).map((node) => [node.props.children].flat().join('')).join('\n')
const idea = 'food.fruitSnack'

describe('An opened past week', () => {
  it('shows the dates, the score and the review day, to read only', async () => {
    const { onBack } = await renderWeek({ answers: { socialDays: 5 }, focus: { action: idea } })
    await page()

    const title = screen.getByTestId('progress.week.title')
    expect(title).toHaveTextContent('16 – 22 Nov')
    expect(title.props.accessibilityLabel).toBe('16 – 22 November')
    const score = screen.getByTestId('progress.week.score')
    expect(score).toHaveTextContent(/^66out of 100Your score22 November$/)
    expect(score.props.accessibilityLabel).toBe('On your review day, 22 November:\u00A066')
    // Back is the only thing to press.
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.queryAllByRole('link')).toEqual([])
    await fireEvent.press(screen.getByTestId('progress.week.back'))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it("the areas stand in Home's groups and order, with a level and no points", async () => {
    await renderWeek({ stored: fractions({ activity: 0.2, food: 0.9 }) })
    await page()

    const order = screen.getAllByTestId(/^progress\.week\.area\./).map((node) => (node.props.testID as string).split('.').at(-1))
    expect(order).toEqual(['activity', 'fitness', 'sleep', 'body', 'food', 'smokeFree', 'alcohol', 'mood', 'familyFriends', 'purpose', 'healthNumbers'])
    expect(area('activity')).toHaveTextContent('ActivityGetting started')
    expect(area('sleep')).toHaveTextContent('SleepGood')
    expect(area('sleep').props.accessibilityLabel).toBe('Sleep, Good')
    expect(area('food')).toHaveTextContent(/^Food.*Great$/)
  })

  const own: Partial<WeeklyAnswers> = { socialDays: 5, strengthDays: 0, sittingHours: 6.5, cigarettes: 3 }
  it('check 6: own answers of that week, only answered ones, an own 0 as 0; the same with and without a saved review', async () => {
    const texts: string[] = []
    for (const isReviewSaved of [true, false]) {
      await renderWeek({ answers: own, isReviewSaved })
      await page()
      expect(screen.getByTestId('progress.week.answers')).toHaveTextContent(
        /^Days with a real conversation5\sdaysDays with strength exercise0\sdaysHours sitting a day6.5\shoursCigarettes a day3\scigarettes$/,
      )
      texts.push(pageText())
      await screen.unmount()
    }
    expect(texts[0]).toBe(texts[1])
    expect(texts[0]).toContain('Weekly review')
  })

  it('check 6: without an answer there is no heading and no card, and nothing says "missed"', async () => {
    await renderWeek({ isReviewSaved: true })
    await page()

    expect(screen.queryByTestId('progress.week.answers')).toBeNull()
    expect(screen.queryByText('Weekly review')).toBeNull()
    expect(pageText()).not.toMatch(/miss|not finished|lower|worse|higher/i)
  })

  it('the answers of another week are not here', async () => {
    const { repositories } = await renderWeek()
    await repositories.weeklyAnswers.saveAnswers('2026-11-23', { socialDays: 2 }, { updatedAt: 't', newId: () => 'other' })
    await act(async () => void (await weekly!.reload()))
    await page()

    expect(screen.queryByTestId('progress.week.answers')).toBeNull()
  })

  it("the last card: that week's Extras, from its first to its last day, in the check-in's order", async () => {
    const ticks: Record<string, string[]> = { '2026-11-15': ['sunscreen'], '2026-11-16': ['adventure', 'waterGoal'], '2026-11-22': ['adventure'], '2026-11-23': ['adventure', 'hobby'] }
    await renderWeek({
      answers: own,
      setup: { records: Array.from({ length: 30 }, (_, index) => addDays('2026-12-01', index - 29)).map((date) => checkInRecord(date, { mood: 3, extras: ticks[date] ?? null })) },
    })
    await page()

    const card = screen.getByTestId('progress.week.extras')
    expect(card).toHaveTextContent(/^Extras.?Water goal1\sday.?A small adventure2\sdays$/u)
    expect(screen.queryByTestId('progress.week.extras.hobby')).toBeNull()
    expect(pageText()).toMatch(/A small adventure\n2\sdays$/)
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  it('a week without a ticked Extra has no such card and no word about it', async () => {
    await renderWeek()
    await page()
    expect(screen.queryByTestId('progress.week.extras')).toBeNull()
    expect(pageText()).not.toContain('Extras')
  })

  it('Extras of a week far before the days in memory are there too', async () => {
    await renderWeek({ day: '2026-07-05', storedOn: '2026-07-05', completedOn: new Date(2026, 5, 1, 10, 0), setup: { records: [checkInRecord('2026-07-01', { extras: ['sauna'] })] } })
    await page()
    expect(screen.getByTestId('progress.week.extras.sauna')).toHaveTextContent(/1\sday$/)
  })

  it('when its Extras cannot be read the page says so, and "Try again" shows them', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { checkInStore } = await renderWeek({ failsExtras: true, setup: { records: [checkInRecord('2026-11-18', { extras: ['sauna'] })] } })
    await shows('progress.week.error')
    checkInStore.loadDays = loadDaysBefore!
    await fireEvent.press(screen.getByTestId('progress.week.tryAgain'))
    await page()
    expect(screen.getByTestId('progress.week.extras.sauna')).toBeOnTheScreen()
  })

  it('a week of 5 months ago, far before the days in memory, shows its score, focus days and answers too', async () => {
    await renderWeek({
      day: '2026-07-05',
      storedOn: '2026-07-05',
      completedOn: new Date(2026, 5, 1, 10, 0),
      answers: { socialDays: 4 },
      focus: { action: idea },
      focusDays: ['2026-06-29', '2026-07-01'],
    })
    await page()

    expect(screen.getByTestId('progress.week.title')).toHaveTextContent('29 Jun – 5 Jul')
    expect(screen.getByTestId('progress.week.score')).toHaveTextContent(/^66/)
    expect(screen.getByTestId('progress.week.focus')).toHaveTextContent(/2 of 5 days$/)
    expect(screen.getByTestId('progress.week.answers')).toHaveTextContent(/4\sdays$/)
  })

  it('check 7: a week without a score opens, says how a week gets one, and shows its focus and answers', async () => {
    await renderWeek({ score: null, answers: { tvHours: 2 }, focus: { action: idea }, focusDays: ['2026-11-17'] })
    await page()

    expect(screen.queryByTestId('progress.week.score')).toBeNull()
    expect(screen.getByTestId('progress.week.noScore')).toHaveTextContent(
      'No score for that weekA week can only get a score if you open the app on your review day and at least 6 areas are measured.',
    )
    expect(screen.queryAllByTestId(/^progress\.week\.area\./)).toEqual([])
    expect(screen.queryByText('Your areas')).toBeNull()
    expect(screen.queryByTestId('progress.week.notMeasured')).toBeNull()
    expect(screen.getByTestId('progress.week.focus')).toBeOnTheScreen()
    expect(screen.getByTestId('progress.week.answers')).toBeOnTheScreen()
  })

  it('check 8: an area that is not in the stored row is "—", with the sentence; the screen reader gets its own', async () => {
    await renderWeek({ stored: fractions({ healthNumbers: undefined }) })
    await page()

    expect(area('healthNumbers')).toHaveTextContent('Health numbers—')
    expect(area('healthNumbers').props.accessibilityLabel).toBe('Health numbers, not measured')
    const sentence = screen.getByTestId('progress.week.notMeasured')
    expect(sentence).toHaveTextContent("— means not measured. It isn't counted as 0.")
    expect(sentence.props.accessibilityLabel).toBe("Areas that weren't measured aren't counted as 0.")
  })

  it('check 8: with all areas measured there is no sentence', async () => {
    await renderWeek()
    await page()

    expect(screen.queryByTestId('progress.week.notMeasured')).toBeNull()
    expect(screen.queryByText('—')).toBeNull()
  })

  it('check 9: Smoke-free stored as 0 is "Quit plan", without an arrow', async () => {
    await renderWeek({ stored: fractions({ smokeFree: 0 }) })
    await page()

    expect(area('smokeFree')).toHaveTextContent(/^Smoke-freeQuit plan$/)
    expect(area('smokeFree').props.accessibilityLabel).toBe('Smoke-free. Quit plan')
  })

  it('Smoke-free between 0 and "Great" is its name alone: no word, no "—" and no sentence', async () => {
    await renderWeek({ stored: fractions({ smokeFree: 6 / 13 }) })
    await page()

    expect(area('smokeFree')).toHaveTextContent(/^Smoke-free$/)
    expect(area('smokeFree').props.accessibilityLabel).toBe('Smoke-free')
    expect(screen.queryByTestId('progress.week.notMeasured')).toBeNull()
  })

  it('the level words follow the limits of that week, not those of today', async () => {
    const older: ScoringConfig = { ...currentScoringConfig, version: 'v0', levels: { good: 0.3, great: 0.5 } }
    await renderWeek({ configVersion: 'v0', history: [older, currentScoringConfig] })
    await page()

    expect(area('sleep')).toHaveTextContent(/Great$/)
  })

  it('scoring rules this app does not know: the score stays and the areas are left out', async () => {
    await renderWeek({ configVersion: 'v9', stored: fractions({ food: undefined }) })
    await page()

    expect(screen.getByTestId('progress.week.score')).toHaveTextContent(/^66/)
    expect(screen.queryByText('Your areas')).toBeNull()
    expect(screen.queryAllByTestId(/^progress\.week\.area\./)).toEqual([])
    expect(screen.queryByTestId('progress.week.notMeasured')).toBeNull()
  })
})

describe("An opened past week, that week's focus", () => {
  const action = (language = 'en') => createI18n({ language }).t(focusIdeaById(idea)!.labelKey)
  const marked = ['2026-11-16', '2026-11-18', '2026-11-20', '2026-11-22']

  it('shows the area, the action, the bar and the counted days', async () => {
    await renderWeek({ focus: { action: idea }, focusDays: marked })
    await page()

    expect(screen.getByTestId('progress.week.focus')).toHaveTextContent(`Focus · Food${action()}4 of 5 days`)
    expect(screen.getByTestId('progress.week.focus.bar')).toBeOnTheScreen()
  })

  it('counts as the review does: a day before a change of focus does not count', async () => {
    await renderWeek({ focus: { action: idea, countsFrom: '2026-11-18' }, focusDays: marked })
    await page()

    expect(screen.getByTestId('progress.week.focus')).toHaveTextContent(/3 of 5 days$/)
  })

  it('never more days than the target', async () => {
    await renderWeek({ focus: { action: idea }, focusDays: Array.from({ length: 7 }, (_, index) => addDays(firstDay, index)) })
    await page()

    expect(screen.getByTestId('progress.week.focus')).toHaveTextContent(/5 of 5 days$/)
  })

  it('with 0 days the action stands alone, without a bar or a count', async () => {
    await renderWeek({ focus: { action: idea } })
    await page()

    expect(screen.getByTestId('progress.week.focus')).toHaveTextContent(`Focus · Food${action()}`)
    expect(screen.queryByTestId('progress.week.focus.bar')).toBeNull()
  })

  it('days that cannot be read: the action alone, never 0', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const focusDaysStore = createMemoryFocusDaysStore()
    focusDaysStore.failReads = true
    await renderWeek({ focus: { action: idea }, setup: { focusDaysStore } })
    await page()

    expect(screen.getByTestId('progress.week.focus')).toHaveTextContent(`Focus · Food${action()}`)
  })

  it('without a focus there is no card', async () => {
    await renderWeek()
    await page()

    expect(screen.queryByTestId('progress.week.focus')).toBeNull()
  })

  it('a walking idea is not shown to someone who uses a wheelchair, as in the review', async () => {
    await renderWeek({ focus: { action: 'activity.walkAfterDinner' }, setup: { onboarding: { profile: { ...emptyProfile, birthYear: 1965, wheelchair: true } } } })
    await page()

    expect(screen.queryByTestId('progress.week.focus')).toBeNull()
  })
})

describe('An opened past week, when there is nothing to show', () => {
  it('health information turned off: everything is gone at once, and the page closes', async () => {
    const { onBack } = await renderWeek({ answers: { socialDays: 5 } })
    await page()

    await act(async () => {
      await account!.recordHealthConsent(false, 'en')
    })
    expect(screen.queryByText('66')).toBeNull()
    expect(screen.queryByTestId('progress.week.answers')).toBeNull()
    expect(onBack).toHaveBeenCalled()
  })

  it('health information turned off with another screen on top: that one stays, and the page closes when it is in front again', async () => {
    const navigation = createNavigation()
    const { onBack } = await renderWeek({ answers: { socialDays: 5 }, navigation })
    await page()

    navigation.focused = false
    await act(async () => {
      await account!.recordHealthConsent(false, 'en')
    })
    await pause()
    expect(screen.queryByText('66')).toBeNull()
    // "Back" closes the screen on top, and that is not this one.
    expect(onBack).not.toHaveBeenCalled()

    await navigation.comeToFront()
    await waitUntil(() => onBack.mock.calls.length > 0)
    await pause()
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('health information deleted while the page is open: score, areas, focus and answers go, and the page closes', async () => {
    const { onBack, deleteHealth } = await renderWeek({ answers: { socialDays: 5 }, focus: { action: idea }, focusDays: ['2026-11-17'] })
    await page()
    const parts = ['score', 'area.food', 'focus', 'answers'].map((part) => `progress.week.${part}`)
    for (const part of parts) expect(screen.getByTestId(part)).toBeOnTheScreen()

    await deleteHealth()
    await waitUntil(() => onBack.mock.calls.length > 0)
    for (let tick = 0; tick < 10; tick += 1) {
      for (const part of parts) expect(screen.queryByTestId(part)).toBeNull()
      await pause()
    }
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it.each(['2026-11-21', '2020-01-05', 'nonsense'])('a link to %s, which is no past week, closes', async (day) => {
    const { onBack } = await renderWeek({ day })
    await waitUntil(() => onBack.mock.calls.length > 0)

    expect(screen.queryByTestId('progress.week.title')).toBeNull()
  })

  it('a score that cannot be read: the message and "Try again", never "No score for that week"', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    let fails = true
    await renderWeek({
      store: {
        scoresBetween: async () => {
          if (fails) throw new Error('cannot read')
          return new Map([[reviewDay, { score: 66, configVersion: currentScoringConfig.version, pillarFractions: fractions() }]])
        },
      },
    })
    await shows('progress.week.error')
    expect(screen.queryByTestId('progress.week.noScore')).toBeNull()

    fails = false
    await fireEvent.press(screen.getByTestId('progress.week.tryAgain'))
    await page()
    expect(screen.getByTestId('progress.week.score')).toBeOnTheScreen()
  })

  it('while the score is read: "Loading…", never "No score for that week"', async () => {
    await renderWeek({ store: { scoresBetween: () => new Promise(() => undefined) } })
    await shows('progress.week.loading')

    expect(screen.queryByTestId('progress.week.noScore')).toBeNull()
    expect(screen.getByTestId('progress.week.back')).toBeOnTheScreen()
  })
})

it.each(['en', 'az', 'ja'] as const)('check 10, %s: at 200%% text nothing is cut, and every text is there', async (language) => {
  mockFontScale = 2
  await renderWeek({ stored: fractions({ healthNumbers: undefined }), answers: { socialDays: 5 }, focus: { action: idea }, focusDays: ['2026-11-17'], setup: { language } })
  await page()
  const { t } = createI18n({ language })

  expect(screen.getByText(t('progress.week.focus', { area: t('term.pillar.food') }))).toBeOnTheScreen()
  expect(screen.getByTestId('progress.week.notMeasured')).toHaveTextContent(t('progress.week.notMeasured'))
  expect(screen.getByTestId('progress.week.notMeasured').props.accessibilityLabel).toBe(t('progress.week.notMeasuredA11y'))
  expect(screen.getByText(t('settings.notifications.review.heading'))).toBeOnTheScreen()
  for (const text of within(screen.getByTestId('progress.week')).getAllByText(/./)) {
    expect(text.props.numberOfLines).toBeUndefined()
    // The number in the ring has a fixed size, as on Home.
    if (text.props.allowFontScaling !== false) expect(text.props.maxFontSizeMultiplier).toBe(2)
  }
})
