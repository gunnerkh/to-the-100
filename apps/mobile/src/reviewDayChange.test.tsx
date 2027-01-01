import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createMemoryNotifier } from '@tothe100/platform-notifications'
import { setUpAreasToAdd } from './areasToAddTestHarness'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { HomeScreen, ReminderSync, WeeklyReviewScreen } from './components'
import { StrengthEntry } from './components/AreasToAddScreen/StrengthEntry'
import { SocialQuestion, StrengthQuestion } from './components/WeeklyReviewScreen/QuestionScreens'
import { ReviewDaysContext, useAreaAnswers, useCheckIn, useFinishedCheckIn, useReviewDays, useReviewToday, useWeeklyReview } from './hooks'
import { withReviewDay, type ReviewDayEntry, type ReviewDayHistory, type ReviewDays, type ReviewDaysStore } from './reviewDays'
import { reviewWeekFor } from './weeklyReview'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// RF-201: every screen reads the review day from the one history. On Wednesday 25 November Sunday became Monday, so the
// review after Sunday 22 is on Monday 30 (weekly review 2). The day in the setup answers stays Sunday.
const setup: ReviewDayEntry = { fromDay: '2026-11-20', day: 'sun' }
const changed: ReviewDayHistory = [setup, { fromDay: '2026-11-26', day: 'mon' }]
const sunday = new Date(2026, 10, 29, 15, 0)
const monday = new Date(2026, 10, 30, 15, 0)

const createStore = (stored: ReviewDayHistory = changed) => {
  let rows = stored
  const listeners = new Set<() => void>()
  const store = {
    load: jest.fn(async () => rows),
    change: jest.fn(async (entry: ReviewDayEntry) => {
      rows = withReviewDay(rows, entry)
    }),
    onExternalChange: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  } satisfies ReviewDaysStore
  const pull = (pulled: ReviewDayHistory) => {
    rows = pulled
    listeners.forEach((listener) => listener())
  }
  return { store, pull }
}

type Seen = {
  days?: ReviewDays
  review?: ReturnType<typeof useReviewToday>
  weekly?: ReturnType<typeof useWeeklyReview>
  checkIn?: ReturnType<typeof useCheckIn>
  finished?: ReturnType<typeof useFinishedCheckIn>
  areas?: ReturnType<typeof useAreaAnswers>
}

const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))))

const open = async (options: WeeklyReviewSetup, screenUnderTest: React.ReactNode = null) => {
  const app = await setUpWeeklyReview({ completedAt: new Date(2026, 10, 1, 10, 0).toISOString(), ...options })
  const seen: Seen = {}
  const Probe = () => {
    seen.days = useReviewDays()
    seen.review = useReviewToday()
    seen.weekly = useWeeklyReview()
    seen.checkIn = useCheckIn()
    seen.finished = useFinishedCheckIn()
    seen.areas = useAreaAnswers()
    return null
  }
  await render(
    <app.Providers>
      <Probe />
      {screenUnderTest}
    </app.Providers>,
  )
  await waitFor(() => expect(seen.checkIn?.status).toBe('ready'))
  await settle()
  return { app, seen }
}

const failing = () => {
  const { store } = createStore()
  store.load.mockRejectedValueOnce(new Error('disk'))
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  return store
}
afterEach(() => jest.restoreAllMocks())

describe('a changed review day, on every screen', () => {
  it('Home: no review card on the old Sunday, and the card on the new Monday', async () => {
    await open({ now: sunday, openReviewDays: async () => createStore().store }, <HomeScreen onOpen={jest.fn()} />)
    expect(screen.queryByTestId('home.review')).toBeNull()
    await screen.unmount()
    await open({ now: monday, openReviewDays: async () => createStore().store }, <HomeScreen onOpen={jest.fn()} />)
    expect(screen.getByTestId('home.review')).toBeOnTheScreen()
  })

  it('the review, Progress and the check-in: the week that ends on Monday 30', async () => {
    const { seen } = await open({ now: monday, openReviewDays: async () => createStore().store })
    expect(seen.review?.review?.week).toMatchObject({ reviewDay: '2026-11-30', weekStart: '2026-11-24' })
    expect(seen.areas?.isReviewDay).toBe(true)
  })

  it('"Week saved" names the next review', async () => {
    const { seen } = await open({ now: monday, openReviewDays: async () => createStore().store }, <HomeScreen onOpen={jest.fn()} />)
    await act(async () => seen.checkIn?.showToast('weekSaved'))
    expect(screen.getByText('Week saved. See you next Monday.')).toBeOnTheScreen()
  })

  it('"Change answers" names the next review', async () => {
    const saved = `INSERT INTO weekly_answers (id, week_start, social_days, completed_at, updated_at) VALUES ('w', '2026-11-16', 2, 't', 't')`
    await open(
      { now: new Date(2026, 10, 25, 15, 0), openReviewDays: async () => createStore().store, seed: (db) => db.run(saved).then(() => undefined) },
      <WeeklyReviewScreen mode="edit" onClose={jest.fn()} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenScoreReason={jest.fn()} />,
    )
    expect(await screen.findByTestId('weeklyReview.edit.hint')).toHaveTextContent('You can change these until Monday.')
  })

  it('Areas to add: the strength days go to the week of the new day', async () => {
    const app = await setUpAreasToAdd({ now: sunday })
    await render(
      <ReviewDaysContext.Provider value={{ status: 'ready', history: changed, change: null, retry: jest.fn() }}>
        <app.Providers>
          <StrengthEntry onSaved={jest.fn()} onBack={jest.fn()} onRefused={jest.fn()} />
        </app.Providers>
      </ReviewDaysContext.Provider>,
    )
    await fireEvent.press(await screen.findByTestId('area.add.strength.days.increase'))
    await fireEvent.press(screen.getByTestId('area.add.save'))
    await waitFor(async () => expect(await app.db.getAll('SELECT week_start FROM weekly_answers WHERE strength_days IS NOT NULL')).toEqual([{ week_start: '2026-11-24' }]))
  })

  it('a pulled change from another phone shows at once', async () => {
    const { store, pull } = createStore([setup])
    const { seen } = await open({ now: sunday, openReviewDays: async () => store })
    expect(seen.review?.review).not.toBeNull()
    await act(async () => pull(changed))
    await settle()
    expect(seen.review?.review).toBeNull()
    expect(seen.weekly?.status).toBe('ready')
  })
})

describe('"Same as last week" in the weekly review', () => {
  const Questions = ({ reviewDay }: { reviewDay: string }) => {
    const { data } = useWeeklyReview()
    const props = { week: reviewWeekFor(reviewDay), weeks: data.weeks, record: null, answer: jest.fn() }
    return (
      <>
        <StrengthQuestion {...props} />
        <SocialQuestion {...props} />
      </>
    )
  }

  it('is the review before, not the half-filled week from Areas to add, after the day moved to Saturday', async () => {
    // Strength days on Wednesday 25 for the week to Sunday 29, then Saturday: reviews on 28 November and 5 December.
    const { store } = createStore([setup, { fromDay: '2026-11-26', day: 'sat' }])
    const seed = async (db: Awaited<ReturnType<typeof setUpWeeklyReview>>['db']) => {
      const insert = 'INSERT INTO weekly_answers (id, week_start, strength_days, social_days, updated_at) VALUES (?, ?, ?, ?, ?)'
      await db.run(insert, ['early', '2026-11-23', 3, null, 't'])
      await db.run(insert, ['reviewed', '2026-11-22', 5, 4, 't'])
    }
    await open({ now: new Date(2026, 11, 5, 15, 0), openReviewDays: async () => store, seed }, <Questions reviewDay="2026-12-05" />)
    expect(screen.getByTestId('weeklyReview.strength.days.sameAsLastWeek')).toHaveTextContent('Same as last week · 5 days')
    expect(screen.getByTestId('weeklyReview.social.days.sameAsLastWeek')).toHaveTextContent('Same as last week · 4 days')
  })

  it('is the strength answer from setup in the first review', async () => {
    const onboarding = { baseline: { strengthDays: '2+', closePeople: null } as never }
    const completedAt = new Date(2026, 10, 25, 10, 0).toISOString()
    await open({ onboarding, completedAt, now: sunday }, <Questions reviewDay="2026-11-29" />)
    expect(screen.getByTestId('weeklyReview.strength.days.sameAsLastWeek')).toHaveTextContent('Same as last week · 2 days')
    expect(screen.queryByTestId('weeklyReview.social.days.sameAsLastWeek')).toBeNull()
  })
})

describe('changing the day', () => {
  it('stores the entry, and everything follows; one that fails is false and changes nothing', async () => {
    const { store } = createStore([setup])
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { seen } = await open({ now: sunday, openReviewDays: async () => store })
    const entry = { fromDay: '2026-12-03', day: 'mon' } as const
    store.change.mockRejectedValueOnce(new Error('disk'))
    let isSaved: boolean | undefined
    await act(async () => void (isSaved = await seen.days?.change?.(entry)))
    expect([isSaved, seen.days?.history]).toEqual([false, [setup]])
    await act(async () => void (isSaved = await seen.days?.change?.(entry)))
    expect([isSaved, seen.days?.history]).toEqual([true, [setup, entry]])
  })

  it('nothing is stored yet: the day from setup counts', async () => {
    const { seen } = await open({ now: sunday, openReviewDays: async () => createStore([]).store })
    expect(seen.review?.review?.week.reviewDay).toBe('2026-11-29')
  })

  it("without the store (until R3) the day is setup's and can't be changed", async () => {
    const { seen } = await open({ now: sunday })
    expect(seen.days).toMatchObject({ status: 'ready', change: null })
    expect(seen.review?.review?.week.reviewDay).toBe('2026-11-29')
  })
})

describe('the review days are loading or could not be read', () => {
  // The same answers as in useWeeklyReview's own tests: the strength answer from setup is stored once, for a week.
  const strengthRows = (app: Awaited<ReturnType<typeof open>>['app']) => app.db.getAll('SELECT week_start FROM weekly_answers')
  const withStrength = { onboarding: { baseline: { strengthDays: '2+', closePeople: null } as never } }

  it('loading: no review on the day from setup, and nothing is stored for a guessed week', async () => {
    const { app, seen } = await open({ ...withStrength, now: sunday, openReviewDays: () => new Promise<ReviewDaysStore>(() => undefined) }, <HomeScreen onOpen={jest.fn()} />)
    expect([seen.weekly?.status, seen.review?.review, seen.days?.change]).toEqual(['loading', null, null])
    expect(screen.queryByTestId('home.review')).toBeNull()
    expect(await strengthRows(app)).toEqual([])
  })

  it('not read: the review says so, and "Try again" opens the right week', async () => {
    const store = failing()
    const { app, seen } = await open(
      { ...withStrength, now: monday, openReviewDays: async () => store },
      <WeeklyReviewScreen mode="review" onClose={jest.fn()} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenScoreReason={jest.fn()} />,
    )
    expect(screen.getByTestId('weeklyReview.state.error')).toBeOnTheScreen()
    expect(await strengthRows(app)).toEqual([])
    await fireEvent.press(screen.getByTestId('weeklyReview.tryAgain'))
    expect(await screen.findByTestId('weeklyReview.week')).toBeOnTheScreen()
    expect(seen.review?.review?.week.reviewDay).toBe('2026-11-30')
    expect(await strengthRows(app)).toHaveLength(1)
  })

  it('no reminder is planned or cancelled until the days are read', async () => {
    const plannedDays = (notifier: ReturnType<typeof createMemoryNotifier>) => notifier.waiting().filter(({ kind }) => kind === 'weeklyReview').map(({ day }) => day)
    const notifier = createMemoryNotifier()
    const cancel = jest.spyOn(notifier, 'cancel')
    const store = failing()
    const { seen } = await open({ now: sunday, openReviewDays: async () => store }, <ReminderSync notifier={notifier} timeZone={() => 'Asia/Baku'} />)
    expect(seen.days?.status).toBe('error')
    expect([notifier.waiting(), cancel.mock.calls]).toEqual([[], []])
    await act(async () => seen.days?.retry())
    await waitFor(() => expect(plannedDays(notifier)[0]).toBe('2026-11-30'))
    expect(plannedDays(notifier).every((day) => new Date(`${day}T12:00:00`).getDay() === 1)).toBe(true)
  })

  it('the days with a check-in are counted in the week of the new day', async () => {
    const records = [-6, -5, 0].map((back) => checkInRecord(addDays('2026-11-29', back), { mood: 3 }))
    const { seen } = await open({ now: sunday, records, openReviewDays: async () => createStore().store })
    // Monday 23 is before the week that ends on Monday 30.
    expect(seen.finished?.checkInDays).toBe(2)
  })
})
