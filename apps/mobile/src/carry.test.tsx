import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { en } from '@tothe100/core-i18n'
import type { FocusDay } from '@tothe100/core-scoring'
import { createFocusRepository } from '@tothe100/platform-storage'
import { CheckInFinishedScreen, FocusDetailScreen, FocusPickerScreen, HomeScreen, WeeklyReviewScreen } from './components'
import { createMemoryFocusDaysStore } from './focusDaysStore'
import { storeSyncedHealthYes } from './healthConsentTestHarness'
import { QuitPlanContext, useFocusDays, useFocusOffer, useFocusRows, type FocusDaysContextValue, type FocusOffer, type QuitPlanContextValue } from './hooks'
import { emptyBaseline, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// RF-295: what the providers give the rule in carriedFocus.ts. The focus started on Monday 23 November; the review on Sunday
// the 29th was skipped. Today is Monday 30 November.

const lastMonday = '2026-11-23'
const today = '2026-11-30'
const walk = 'activity.walkAfterDinner'
const trySomething = 'familyFriends.trySomething'

const onboarding: Partial<OnboardingAnswers> = {
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  profile: { birthYear: 1960, sex: 'female', heightCm: 165, weightKg: 70, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
}
const lowWeight = { ...onboarding, profile: { ...onboarding.profile!, weightKg: 45 } }

const day = (weekStart: string, date: string): FocusDay => ({ id: date, weekStart, day: date, action: trySomething, source: 'tap', markedOn: date })

type Given = WeeklyReviewSetup & { action: string; days?: FocusDay[]; quitPlan?: Partial<QuitPlanContextValue> }

const setUp = async ({ action, days = [], quitPlan, ...setup }: Given) => {
  const store = createMemoryFocusDaysStore(days)
  const harness = await setUpWeeklyReview({
    now: new Date(2026, 10, 30, 15, 0),
    onboarding,
    focusDaysStore: store,
    ...setup,
    seed: async (db) => {
      // The focus was chosen while the agreement counted.
      await storeSyncedHealthYes(db)
      await createFocusRepository(db).saveFocus({ weekStart: lastMonday, pillar: action.split('.')[0] ?? '', action, progressDays: 0, dismissedPillars: [] }, { updatedAt: 't', newId: () => 'focus' })
    },
  })
  const probe: { rows: [string, string][]; focusDays?: FocusDaysContextValue; offer?: FocusOffer } = { rows: [] }
  const Probe = () => {
    probe.rows = useFocusRows(today).map(({ weekStart, action: id }) => [weekStart, id])
    probe.focusDays = useFocusDays()
    probe.offer = useFocusOffer()
    return null
  }
  const withPlan = (children: React.ReactNode) =>
    quitPlan ? <QuitPlanContext.Provider value={quitPlan as QuitPlanContextValue}>{children}</QuitPlanContext.Provider> : <>{children}</>
  const show = (view: React.ReactNode = null) =>
    render(
      withPlan(
        <harness.Providers>
          <Probe />
          {view}
        </harness.Providers>,
      ),
    )
  return { probe, show, store, harness }
}

const rowsAfterLoading = async (given: Given) => {
  const { probe, show } = await setUp(given)
  await show()
  await waitFor(() => expect(probe.focusDays).toMatchObject({ status: 'ready', recentLoaded: true }))
  return probe.rows
}

const noPlan = { isRead: true, status: 'ready', activeQuitDate: null } as const
const plan = { isRead: true, status: 'ready', activeQuitDate: '2026-11-25' } as const
const formerSmoker: Partial<OnboardingAnswers> = { ...onboarding, tobacco: { ...emptyTobacco, status: 'usedTo', smokeAtHome: false } }

it.each<[string, Given]>([
  ['a normal focus', { action: walk }],
  ['a one-off that was not done', { action: trySomething }],
  ['a one-off done after it started again', { action: trySomething, days: [day(today, today)] }],
  ['Body without the low-weight protection', { action: 'body.eatSlowly' }],
  ['Smoke-free without a quit plan', { action: 'smokeFree.cravingPlan', onboarding: formerSmoker, quitPlan: noPlan }],
  ['another area with a quit plan', { action: walk, quitPlan: plan }],
])('%s starts again', async (_name, given) => {
  expect(await rowsAfterLoading(given)).toEqual([[today, given.action]])
})

it.each<[string, Given]>([
  ['a one-off that was done', { action: trySomething, days: [day(lastMonday, '2026-11-25')] }],
  ['Body with the low-weight protection on', { action: 'body.eatSlowly', onboarding: lowWeight }],
  ['Smoke-free with an active quit plan', { action: 'smokeFree.cravingPlan', onboarding: formerSmoker, quitPlan: plan }],
  ['Smoke-free while the quit plan can not be read', { action: 'smokeFree.cravingPlan', onboarding: formerSmoker, quitPlan: { isRead: false, status: 'error', activeQuitDate: null } }],
  ['a walking idea without an answer about a wheelchair', { action: walk, onboarding: { ...onboarding, profile: { ...onboarding.profile!, wheelchair: null } } }],
])('%s does not', async (_name, given) => {
  expect(await rowsAfterLoading(given)).toEqual([])
})

it.each([['health information off', false], ['the agreement waiting for a new answer', 'paused'], ['never agreed', 'neverAnswered']] as const)(
  'no valid health agreement (%s): nothing starts again',
  async (_name, consent) => {
    const { probe, show } = await setUp({ action: walk, consent })
    await show()
    await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 100))))
    expect(probe.rows).toEqual([])
    expect(probe.focusDays?.carry).toEqual({ offer: null, isPending: false })
  },
)

it('"An alcohol-free day" does not start again, also when it may be offered', async () => {
  const noDrinks = Array.from({ length: 8 }, (_, index) => `2026-11-${23 + index}`)
  const { probe, show } = await setUp({
    action: 'alcohol.oneMoreFreeDay',
    onboarding: { ...onboarding, alcohol: 'yes', drinking: { days: '1', usual: 'upTo1', most: '2' } },
    records: noDrinks.map((date) => ({ id: date, day: date, doneAt: null, updatedAt: 't', mood: null, moodTags: null, rested: null, drinks: 0, smokeFree: null, goodGroups: null, limitAnswer: null, limitGroups: null, extras: null, sleepStart: null }) as never),
  })
  await show()
  await waitFor(() => expect(probe.offer?.canOfferAlcoholFreeDay).toBe(true))
  await waitFor(() => expect(probe.focusDays?.status).toBe('ready'))
  expect(probe.rows).toEqual([])
})

it('while the counted days are read, Home and focus detail wait instead of saying there is no focus', async () => {
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const slow = createMemoryFocusDaysStore()
  const { probe, show } = await setUp({ action: walk, focusDaysStore: { ...slow, listFocusDays: async (weekStart) => gate.then(() => slow.listFocusDays(weekStart)) } })
  await show(
    <>
      <HomeScreen onOpen={jest.fn()} />
      <FocusDetailScreen onBack={jest.fn()} onChange={jest.fn()} onChoose={jest.fn()} onClose={jest.fn()} />
    </>,
  )
  await waitFor(() => expect(probe.focusDays?.carry.isPending).toBe(true))
  expect(screen.queryByText(en.home.focus.pick)).toBeNull()
  await act(async () => release())
  expect(await screen.findByTestId('home.focus.action')).toHaveTextContent(en.focusIdea.activity.walkAfterDinner)
  expect(await screen.findByTestId('focus.detail.action')).toHaveTextContent(en.focusIdea.activity.walkAfterDinner)
  expect(probe.focusDays?.carry.isPending).toBe(false)
})

it('the finished check-in screen names it too', async () => {
  const { show } = await setUp({ action: walk })
  await show(<CheckInFinishedScreen onClose={jest.fn()} />)
  expect(await screen.findByTestId('checkIn.finished.focusProgress')).toHaveTextContent('0 of 5 days · starts today')
})

it('the counted days can not be read: a normal focus starts again, a one-off that may be done does not', async () => {
  for (const [action, rows] of [[walk, [[today, walk]]], [trySomething, []]] as const) {
    const { probe, show, store } = await setUp({ action })
    store.failReads = true
    await show()
    await waitFor(() => expect(probe.focusDays?.recentLoaded).toBe(true))
    await waitFor(() => expect(probe.rows).toEqual(rows))
    expect(probe.focusDays?.carry.isPending).toBe(false)
    await screen.unmount()
  }
})

// An older focus from another phone, whose counted days are still being read until the returned function is called.
const pullOlderFocus = async ({ probe, store, harness }: Pick<Awaited<ReturnType<typeof setUp>>, 'probe' | 'store' | 'harness'>) => {
  const read = store.listFocusDays
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  store.listFocusDays = (weekStart) => gate.then(() => read(weekStart))
  await createFocusRepository(harness.db).saveFocus({ weekStart: '2026-11-16', pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: [] }, { updatedAt: 't', newId: () => 'older' })
  await act(async () => harness.pullFromOtherPhone())
  await waitFor(() => expect(probe.focusDays?.carry.isPending).toBe(true))
  return release
}

it('"Change focus": an older focus comes from another phone, and the ticked idea stays', async () => {
  const { probe, show, store, harness } = await setUp({ action: walk })
  const onClose = jest.fn()
  await show(<FocusPickerScreen mode="change" onClose={onClose} />)
  const idea = await screen.findByTestId('weeklyReview.focus.idea0')
  const tickedLabel = String(idea.props.accessibilityLabel)
  await fireEvent.press(idea)
  expect(screen.getByTestId('weeklyReview.focus.idea0')).toBeSelected()
  const release = await pullOlderFocus({ probe, store, harness })
  expect(screen.getByTestId('weeklyReview.focus.idea0')).toBe(idea)
  expect(screen.queryByTestId('weeklyReview.focus.save')).toBeNull()
  await act(async () => release())
  expect(screen.getByTestId('weeklyReview.focus.idea0')).toBeSelected()
  await fireEvent.press(await screen.findByTestId('weeklyReview.focus.save'))
  await waitFor(() => expect(onClose).toHaveBeenCalledWith(true))
  const saved = await harness.repositories.focus.listFocus(today, today)
  expect(saved).toHaveLength(1)
  const [area = '', name = ''] = (saved[0]?.action ?? '').split('.')
  expect(tickedLabel).toContain((en.focusIdea as Record<string, Record<string, string>>)[area]?.[name] ?? 'no such idea')
})

describe('the next weekly review, on Sunday 6 December', () => {
  const sunday = new Date(2026, 11, 6, 15, 0)
  const review = <WeeklyReviewScreen mode="review" onClose={jest.fn()} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenScoreReason={jest.fn()} />
  const marked = ['2026-12-01', '2026-12-03'].map((date) => ({ ...day(today, date), action: walk }))

  it('opened straight away, without Home first: it counts the days of the focus that started again', async () => {
    const { show } = await setUp({ action: walk, now: sunday, days: marked })
    await show(review)
    expect(await screen.findByTestId('weeklyReview.week.focusDays')).toHaveTextContent('2 of 5 days')
  })

  it('opened while the days of a focus that only now started again are read: it waits for them', async () => {
    const { probe, store, harness } = await setUp({ action: trySomething, now: sunday, days: [day(today, '2026-12-01')] })
    const read = store.listFocusDays
    store.failReads = true
    const Probe = () => {
      probe.focusDays = useFocusDays()
      return null
    }
    const tree = (isReviewOpen: boolean) => (
      <harness.Providers>
        <Probe />
        {isReviewOpen ? review : null}
      </harness.Providers>
    )
    const view = await render(tree(false))
    await waitFor(() => expect(probe.focusDays).toMatchObject({ status: 'ready', recentLoaded: true, week: null }))

    // The next read of the history works; then the focus starts again, and the read of its own days is held.
    store.failReads = false
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    store.listFocusDays = (weekStart) => (probe.focusDays?.week ? gate.then(() => read(weekStart)) : read(weekStart))
    await act(async () => probe.focusDays?.retry())
    await waitFor(() => expect(probe.focusDays?.week?.weekStart).toBe(today))
    await view.rerender(tree(true))
    await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 50))))
    expect(screen.queryByTestId('weeklyReview.continue')).toBeNull()
    await act(async () => release())
    expect(await screen.findByTestId('weeklyReview.week.focusDays')).toHaveTextContent(/^1 of/)
  })

  it('an older focus comes from another phone while it is open: the person stays at their step', async () => {
    const { probe, show, store, harness } = await setUp({ action: walk, now: sunday, days: marked })
    await show(review)
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    const step = await screen.findByTestId('weeklyReview.skip')
    const release = await pullOlderFocus({ probe, store, harness })
    expect(screen.queryByTestId('weeklyReview.screen')).toBeNull()
    expect(screen.getByTestId('weeklyReview.skip')).toBe(step)
    await act(async () => release())
    expect(screen.getByTestId('weeklyReview.skip')).toBe(step)
  })

  it('the same at the last step: "Save my week" waits, so this week\'s focus is not lost', async () => {
    const { probe, show, store, harness } = await setUp({ action: walk, now: sunday, days: marked })
    await show(review)
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    while (screen.queryByTestId('weeklyReview.skip')) await fireEvent.press(screen.getByTestId('weeklyReview.skip'))
    expect(await screen.findByTestId('weeklyReview.focus.save')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('weeklyReview.focus.keep'))
    const release = await pullOlderFocus({ probe, store, harness })
    expect(screen.queryByTestId('weeklyReview.focus.save')).toBeNull()
    expect(screen.getByTestId('weeklyReview.focus.keep')).toBeSelected()
    await act(async () => release())
    expect(screen.getByTestId('weeklyReview.focus.keep')).toBeSelected()
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.save'))
    await waitFor(async () => expect((await harness.repositories.focus.listFocus('2026-12-07', '2026-12-07')).map(({ action }) => action)).toEqual([walk]))
  })
})
