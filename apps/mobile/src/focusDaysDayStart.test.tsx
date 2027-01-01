import { act, render, screen } from '@testing-library/react-native'
import { createFocusDaysRepository, createFocusRepository, createWeeklyAnswersRepository } from '@tothe100/platform-storage'
import type { ReactElement } from 'react'
import { checkInRecord } from './checkInTestHarness'
import { AreaDetailScreen, FocusDetailScreen, HomeScreen } from './components'
import { focusLibrary } from './consts'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// RF-292: one page stays open over 04:00 on the Monday after the review. Last week had 4 counted days; the focus saved for
// this week starts at 04:00 and has none.

const oldWeek = '2026-11-23'
const newWeek = '2026-11-30'
const action = focusLibrary.find((idea) => idea.pillar === 'food')?.id ?? ''
const counted = ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27']
const clock = { now: new Date() }

// Only the check-in clock waits this long. The test runs it; every other timer runs as usual.
let clockTimers: (() => void)[] = []
const realSetTimeout = global.setTimeout

beforeEach(() => {
  clock.now = new Date(2026, 10, 30, 3, 59)
  clockTimers = []
  // Not a jest mock: the test library would take that for fake timers.
  global.setTimeout = ((run: () => void, ms?: number) => {
    if (!ms || ms < 60_000) return realSetTimeout(run, ms)
    clockTimers.push(run)
    return 0 as unknown as ReturnType<typeof setTimeout>
  }) as typeof setTimeout
})

afterEach(() => {
  global.setTimeout = realSetTimeout
})

const pageOpen = async (page: ReactElement) => {
  const harness = await setUpWeeklyReview({
    now: clock.now,
    services: { now: () => clock.now },
    onboarding: {
      tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
      alcohol: 'noOrRarely',
      profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
      baseline: { ...emptyBaseline, closePeople: '3-5' },
    },
    // Food needs answers for its page to show the next step.
    records: ['2026-11-27', '2026-11-28', '2026-11-29'].map((day) => checkInRecord(day, { goodGroups: ['vegetables', 'fruit', 'fishSeafood'], limitAnswer: false })),
    seed: async (db) => {
      for (const weekStart of [oldWeek, newWeek]) {
        const row = { weekStart, pillar: 'food', action, progressDays: 0, dismissedPillars: [], countsFrom: null }
        await createFocusRepository(db).saveFocus(row, { updatedAt: 't', newId: () => `focus-${weekStart}` })
      }
      const days = counted.map((day) => ({ weekStart: oldWeek, day, action, source: 'tap' as const, markedOn: day }))
      let ids = 0
      await createFocusDaysRepository(db).insertFocusDays(days, { updatedAt: 't', newId: () => `day-${(ids += 1)}` })
      await createWeeklyAnswersRepository(db).markCompleted(oldWeek, '2026-11-29T14:00:00.000Z', { updatedAt: 't', newId: () => 'week' })
    },
  })
  await render(<harness.Providers>{page}</harness.Providers>)
}

const clockReaches4 = async () => {
  clock.now = new Date(2026, 10, 30, 4, 0, 1)
  expect(clockTimers).not.toHaveLength(0)
  await act(async () => clockTimers.splice(0).forEach((run) => run()))
}

describe('a page left open over 04:00 shows the new focus with its own days (RF-292)', () => {
  it('Home', async () => {
    await pageOpen(<HomeScreen onOpen={jest.fn()} />)
    expect(await screen.findByText('Starts tomorrow')).toBeOnTheScreen()
    await clockReaches4()
    expect(await screen.findByTestId('home.focus.progress')).toHaveTextContent('0 of 5 days · starts today')
  })

  it('the area page', async () => {
    await pageOpen(<AreaDetailScreen pillar="food" onOpen={jest.fn()} onBack={jest.fn()} />)
    expect(await screen.findByText('Starts tomorrow')).toBeOnTheScreen()
    await clockReaches4()
    expect(await screen.findByTestId('area.detail.nextStep.isFocus')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.nextStep')).toHaveTextContent('0 of 5 days', { exact: false })
  })

  it('focus detail: the new focus, and "Done today" for its first day', async () => {
    await pageOpen(<FocusDetailScreen onBack={jest.fn()} onChange={jest.fn()} onChoose={jest.fn()} onClose={jest.fn()} />)
    expect(await screen.findByTestId('focus.detail.progress')).toHaveTextContent('Starts tomorrow')
    await clockReaches4()
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeOnTheScreen()
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent(/^0 of 5 days/)
  })
})
