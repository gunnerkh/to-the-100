import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Stack, router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { StyleSheet, Text } from 'react-native'
import * as accessibilityFocus from './accessibilityFocus'
import CheckInRoute from './app/check-in'
import CheckInFinishedRoute from './app/check-in-finished'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { CheckInFinishedScreen } from './components'
import { emptySnapshot, FocusDaysContext, WeeklyReviewContext, type FocusDaysContextValue, type WeeklyReviewContextValue } from './hooks'
import { emptyAnswers } from './onboardingAnswers'

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 640, scale: 3, fontScale: mockFontScale }),
}))
beforeEach(() => {
  mockFontScale = 1
})
afterEach(() => jest.restoreAllMocks())

const today = '2026-11-30'
const doneToday = checkInRecord(today, { mood: 4, doneAt: 'done' })
// Today is a Monday. With the review on Monday, this review week began on Tuesday 24 November.
const reviewOnMonday: CheckInSetup['onboarding'] = { rhythm: { ...emptyAnswers.rhythm, reviewDay: 'mon' } }

const walk = { id: 'f1', weekStart: '2026-11-26', pillar: 'activity', action: 'activity.walkAfterDinner', progressDays: 0, dismissedPillars: [], countsFrom: null, updatedAt: 't' }

type Setup = CheckInSetup & { daysDone?: number }

const renderFinished = async ({ daysDone, ...setup }: Setup = {}) => {
  const { Providers } = setUpCheckIn({ records: [doneToday], ...setup })
  const onClose = jest.fn()
  const weekly = daysDone === undefined ? null : ({ status: 'ready', data: { ...emptySnapshot, focus: [walk] } } as unknown as WeeklyReviewContextValue)
  const focusDays = daysDone === undefined ? null : ({ view: { done: daysDone } } as unknown as FocusDaysContextValue)
  await render(
    <Providers>
      <WeeklyReviewContext.Provider value={weekly}>
        <FocusDaysContext.Provider value={focusDays}>
          <CheckInFinishedScreen onClose={onClose} />
        </FocusDaysContext.Provider>
      </WeeklyReviewContext.Provider>
    </Providers>,
  )
  await screen.findByTestId('checkIn.finished.done')
  return { onClose }
}

describe('the finished check-in screen', () => {
  it('shows the title, the check-in days and one main button', async () => {
    const { onClose } = await renderFinished()
    expect(screen.getByRole('header', { name: 'All done for today. See you tomorrow.' })).toBeTruthy()
    expect(screen.getByText('Your week')).toBeTruthy()
    expect(await screen.findByText('Check-ins on 1 day')).toBeTruthy()
    expect(screen.queryByTestId('checkIn.finished.focus')).toBeNull()
    expect(screen.getAllByRole('button')).toHaveLength(1)
    await fireEvent.press(screen.getByTestId('checkIn.finished.done'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('counts only days with an answer, in the review week so far', async () => {
    const answered = [-7, -6, -3, -1].map((back) => checkInRecord(addDays(today, back), { mood: 3 }))
    // Saturday 28: nothing left in it.
    await renderFinished({ onboarding: reviewOnMonday, records: [...answered, checkInRecord('2026-11-28'), doneToday] })
    // Monday 23 belongs to the week before; Tuesday 24, Friday 27, Sunday 29 and today count.
    expect(await screen.findByText('Check-ins on 4 days')).toBeTruthy()
  })

  it("shows this week's focus as Home does", async () => {
    await renderFinished({ onboarding: reviewOnMonday, daysDone: 3 })
    expect(await screen.findByText("This week's focus · Activity")).toBeTruthy()
    expect(screen.getByTestId('checkIn.finished.focusProgress')).toHaveTextContent('3 of 5 days')
  })

  it('without the health-data consent it shows no focus (H1)', async () => {
    await renderFinished({ consent: false, daysDone: 3 })
    expect(await screen.findByText('Check-ins on 1 day')).toBeTruthy()
    expect(screen.queryByTestId('checkIn.finished.focus')).toBeNull()
  })

  it('says nothing about the score', async () => {
    await renderFinished({ daysDone: 3 })
    expect(screen.queryByText(/score|out of 100/i)).toBeNull()
  })

  it('screen readers start at the title and skip the drawing', async () => {
    const focusOn = jest.spyOn(accessibilityFocus, 'focusOn')
    await renderFinished()
    expect(focusOn).toHaveBeenCalledTimes(1)
    expect(focusOn.mock.calls[0]?.[0].current).toBeTruthy()
    expect(screen.queryByTestId('checkIn.finished.drawing')).toBeNull()
    expect(screen.getByTestId('checkIn.finished.drawing', { includeHiddenElements: true })).toBeTruthy()
  })

  it.each([1, 1.5, 2])('text size %s: Done stands below the scrolling part, never in it', async (fontScale) => {
    mockFontScale = fontScale
    await renderFinished()
    const scroll = screen.getByTestId('checkIn.finished.scroll')
    expect(scroll).toContainElement(screen.getByTestId('checkIn.finished.title'))
    expect(scroll).not.toContainElement(screen.getByTestId('checkIn.finished.done'))
    expect(StyleSheet.flatten(screen.getByTestId('checkIn.finished').props.style)).toMatchObject({ flex: 1 })
  })

  it('closes by itself when today is not done (a link, deleted answers, the next day)', async () => {
    const { onClose } = await renderFinished({ records: [checkInRecord(today, { mood: 4 })] })
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })
})

describe('where it opens and where it returns', () => {
  const openCheckInFromMood = async (setup: CheckInSetup = {}) => {
    const { Providers } = setUpCheckIn(setup)
    const Layout = () => (
      <Providers>
        <Stack />
      </Providers>
    )
    await renderRouter(
      { _layout: Layout, index: () => <Text>Home</Text>, mood: () => <Text>Mood</Text>, 'check-in': CheckInRoute, 'check-in-finished': CheckInFinishedRoute },
      { initialUrl: '/' },
    )
    await act(async () => router.push('/mood'))
    await act(async () => router.push('/check-in'))
    await screen.findByTestId('checkIn.footer.done')
  }
  const answerAndFinish = async () => {
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.4'))
    await fireEvent.press(screen.getByTestId('checkIn.footer.done'))
  }

  it.each([
    ['Done', async () => fireEvent.press(screen.getByTestId('checkIn.finished.done'))],
    // The system's Back (Android) pops the top screen, as this does.
    ['Back', async () => act(async () => router.back())],
  ])('%s returns to the screen the check-in was opened from, not to the check-in', async (_name, leave) => {
    await openCheckInFromMood()
    await answerAndFinish()
    await waitFor(() => expect(screen).toHavePathname('/check-in-finished'))
    await leave()
    await waitFor(() => expect(screen).toHavePathname('/mood'))
  })

  it('a later Done the same day goes straight back', async () => {
    await openCheckInFromMood({ records: [checkInRecord(today, { mood: 3, doneAt: 'done' })] })
    await answerAndFinish()
    await waitFor(() => expect(screen).toHavePathname('/mood'))
  })
})
