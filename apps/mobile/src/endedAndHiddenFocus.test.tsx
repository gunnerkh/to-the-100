import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { en } from '@tothe100/core-i18n'
import { createFocusRepository, createWeeklyAnswersRepository, type SqlDatabase } from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { FocusDetailScreen, FocusPickerScreen, HomeScreen } from './components'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { historyFromSetup, withReviewDay } from './reviewDays'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// Two rules about a saved focus meet here. A saved review ends the focus of its week (RF-267), and a walking focus is hidden
// until someone answers "No" to "Do you use a wheelchair?" (RF-249).

const walk = 'activity.walkAfterLunch'
const goodThing = 'mood.goodThing'

type Saved = { focus: readonly [weekStart: string, action: string][]; reviewed?: readonly string[] }

const seedOf = ({ focus, reviewed = [] }: Saved) => async (db: SqlDatabase) => {
  for (const [weekStart, action] of focus) {
    await createFocusRepository(db).saveFocus({ weekStart, pillar: action.split('.')[0] ?? '', action, progressDays: 0, dismissedPillars: [] }, { updatedAt: 't', newId: () => `focus-${weekStart}` })
  }
  for (const weekStart of reviewed) {
    await createWeeklyAnswersRepository(db).markCompleted(weekStart, `${weekStart}T15:00:00.000Z`, { updatedAt: 't', newId: () => `week-${weekStart}` })
  }
}

const open = async (view: ReactNode, now: Date, wheelchair: boolean | null, saved: Saved) => {
  // Reviews on Sunday 29 November and, after a change, on Saturday 5 December.
  const history = withReviewDay(historyFromSetup('sun'), { fromDay: '2026-12-05', day: 'sat' })
  const harness = await setUpWeeklyReview({
    now,
    onboarding: {
      tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
      alcohol: 'noOrRarely',
      profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair, hideWeight: false },
      baseline: { ...emptyBaseline, closePeople: '3-5' },
    },
    openReviewDays: async () => ({ load: async () => history, change: async () => undefined }),
    seed: seedOf(saved),
  })
  await render(<harness.Providers>{view}</harness.Providers>)
  const rows = async () => (await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')).map(({ weekStart, action }) => [weekStart, action]).sort()
  return { ...harness, rows }
}

const home = <HomeScreen onOpen={jest.fn()} />
const expectNoFocusOnHome = async () => {
  expect(await screen.findByText(en.home.focus.pick)).toBeOnTheScreen()
  expect(screen.getByTestId('home.focus.choose')).toBeOnTheScreen()
}

describe('a hidden walking focus in a week whose review was saved', () => {
  const monday = new Date(2026, 10, 30, 15, 0)
  const hidden: Saved = { focus: [['2026-11-23', walk]] }

  it.each([null, false])('has ended the next day, also for a later "No" (answer %s)', async (wheelchair) => {
    const { rows } = await open(home, monday, wheelchair, { ...hidden, reviewed: ['2026-11-23'] })
    await expectNoFocusOnHome()
    expect(await rows()).toEqual([['2026-11-23', walk]])
  })

  it('without a saved review it waits for the "No", and after the review day it starts again with it (RF-295)', async () => {
    const sunday = new Date(2026, 10, 29, 15, 0)
    await open(home, sunday, null, hidden)
    await expectNoFocusOnHome()
    await screen.unmount()
    await open(home, sunday, false, hidden)
    expect(await screen.findByTestId('home.focus.action')).toHaveTextContent(en.focusIdea.activity.walkAfterLunch)
    await screen.unmount()
    await open(home, monday, null, hidden)
    await expectNoFocusOnHome()
    await screen.unmount()
    await open(home, monday, false, hidden)
    expect(await screen.findByTestId('home.focus.action')).toHaveTextContent(en.focusIdea.activity.walkAfterLunch)
    expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('0 of 5 days · starts today')
  })
})

describe('an ended focus, and a hidden one for next week', () => {
  const saturday = new Date(2026, 11, 5, 15, 0)
  const saved: Saved = { focus: [['2026-11-27', goodThing], ['2026-12-06', walk]], reviewed: ['2026-11-23', '2026-11-29'] }

  it('Home and the focus page show neither', async () => {
    await open(home, saturday, null, saved)
    await expectNoFocusOnHome()
    await screen.unmount()
    await open(<FocusDetailScreen onBack={jest.fn()} onChange={jest.fn()} onChoose={jest.fn()} onClose={jest.fn()} />, saturday, null, saved)
    expect(await screen.findByTestId('focus.detail.state.noFocus')).toBeOnTheScreen()
  })

  it('after "No", Home shows the one for next week', async () => {
    await open(home, saturday, false, saved)
    expect(await screen.findByTestId('home.focus.action')).toHaveTextContent(en.focusIdea.activity.walkAfterLunch)
  })

  it('"Choose a focus" is for next week: no "Keep", and the pick takes the hidden one\'s place', async () => {
    const onClose = jest.fn()
    const { rows } = await open(<FocusPickerScreen onClose={onClose} />, saturday, null, saved)
    expect(await screen.findByText(en.weeklyReview.focus.title)).toBeOnTheScreen()
    expect(screen.queryByTestId('weeklyReview.focus.keep')).toBeNull()
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.otherArea'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.areaPicker.area.familyFriends'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.idea0'))
    await fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true))
    expect(await rows()).toEqual([['2026-11-27', goodThing], ['2026-12-06', 'familyFriends.callSomeone']])
  })
})
