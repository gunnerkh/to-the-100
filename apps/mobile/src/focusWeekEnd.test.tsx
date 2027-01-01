import { router } from 'expo-router'
import { act, screen } from 'expo-router/testing-library'
import { eventually, newId, press, setNow, settle } from './deleteHealthTestHarness'
import {
  addPhone,
  at,
  dayKey,
  expectMarkable,
  expectNoFocus,
  goBack,
  lunchWalk,
  openDetail,
  openHomeOn,
  openOn,
  pickIdea,
  pickIdeaNamed,
  saveReview,
  setUpOn,
  syncBoth,
  walk,
} from './focusWeekTestHarness'
import { createAccountServer } from './healthEraseTakeOverTestHarness'
import type { ReviewDay } from './onboardingAnswers'
import { reviewDayEntryFor, usableHistory } from './reviewDays'

// RF-294: the focus week ends on the first review day on or after its start, but the focus shows for up to 10 days. While
// it shows as this week's focus, the person must be able to mark it. No focus row is made by hand
// (focusWeekTestHarness.tsx).

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

// Each test walks through setup and restarts the app.
jest.setTimeout(60_000)

describe('RF-294: a focus that shows can be marked', () => {
  describe('1. setup finished with a focus just before or on the review day', () => {
    it.each([
      ['Saturday', 12],
      ['Sunday', 13],
    ])('finished on %s: "Done today" is there on Monday and counts', async (_name, date) => {
      await setUpOn(date, { takesFocus: true })
      await openHomeOn(14)
      await expectMarkable(walk, '0 of 5 days', '1 of 5 days')
    })

    it('finished on Saturday, changed to the steps focus that day: Monday\'s 9,000 steps count too', async () => {
      await setUpOn(12, { takesFocus: true })
      await openDetail()
      await press('focus.detail.changeFocus')
      await pickIdea(0)
      await goBack()
      await openHomeOn(13)
      // Saturday and Sunday count by themselves, so the steps are read.
      expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('2 of 5 days')
      await openHomeOn(14)
      expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('3 of 5 days')
    })
  })

  it('2. the first focus picked on the review day, and that review skipped: "Done today" is there the next day', async () => {
    await setUpOn(14, { takesFocus: false })
    await openHomeOn(20)
    await press('home.focus.choose')
    await pickIdea(0)
    await openHomeOn(21)
    await expectMarkable(walk, '0 of 5 days', '1 of 5 days')
  })

  it.each([
    ['Monday', 28],
    ['Tuesday', 29],
    ['Wednesday', 30],
  ])('3. two reviews skipped, then "Choose a focus" on %s: the new focus can be marked that day', async (_name, date) => {
    await setUpOn(14, { takesFocus: true })
    await openHomeOn(date)
    // The old focus started again once (RF-295) and is over, so there is nothing to change.
    await press('home.focus.choose')
    await pickIdeaNamed(lunchWalk)
    await expectMarkable(lunchWalk, '0 of 5 days · starts today', '1 of 5 days')
    // Its own week, not the one that is over.
    await openDetail()
    expect(screen.getByTestId('focus.detail.until')).toHaveTextContent('Until Sunday 3 January')
  })

  it('4. a Monday start with two reviews skipped: marked through each Sunday, and then the line to pick a new one', async () => {
    await setUpOn(14, { takesFocus: true })
    await expectMarkable(walk, '0 of 5 days · starts today', '1 of 5 days')
    await openHomeOn(20)
    await expectMarkable(walk, '1 of 5 days', '2 of 5 days')
    await openHomeOn(27)
    await expectMarkable(walk, '0 of 5 days', '1 of 5 days')
    await openHomeOn(28)
    await expectNoFocus()
    // The area page offers a new focus in place of the old one.
    await act(async () => router.push('/area/activity'))
    await eventually(() => screen.getByTestId('area.detail.header'))
    await settle()
    expect(screen.queryByTestId('area.detail.nextStep.isFocus')).toBeNull()
  })

  it('5. changed on the review day, and that review skipped: the new focus can be marked the next day', async () => {
    await setUpOn(14, { takesFocus: true })
    await openHomeOn(20)
    await openDetail()
    await press('focus.detail.changeFocus')
    await pickIdea(1)
    await goBack()
    await openHomeOn(21)
    // It ended with its week, and starts again at 0 (RF-295).
    await expectMarkable(lunchWalk, '0 of 5 days · starts today', '1 of 5 days')
  })

  it('6. two phones: B shows the day A marked, and after the next review on A only the new focus', async () => {
    const server = createAccountServer()
    const phoneA = await addPhone(server, 'activity.walkAfterDinner')
    const phoneB = await addPhone(server, null)
    await openOn(phoneA, 13)
    await openHomeOn(14)
    await expectMarkable(walk, '0 of 5 days', '1 of 5 days')
    await screen.unmount()
    await syncBoth(phoneA, phoneB)
    await openOn(phoneB, 14)
    expect(screen.getByTestId('home.focus.action')).toHaveTextContent(walk, { exact: false })
    expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('1 of 5 days')
    await screen.unmount()

    await openOn(phoneA, 20)
    const newIdea = await saveReview()
    expect(newIdea).not.toContain(walk)
    await screen.unmount()
    await syncBoth(phoneA, phoneB)
    await openOn(phoneB, 21)
    expect(screen.getByTestId('home.focus.action')).toHaveTextContent(newIdea, { exact: false })
    expect(screen.queryByText(walk, { exact: false })).toBeNull()
    expect(screen.getByTestId('home.focus.progress')).toHaveTextContent(/^0 of \d days · starts today$/)
  })

  // These pass today and must stay so.
  describe('controls', () => {
    it('a Monday start with Sunday reviews: marked on Monday, Wednesday and the review day', async () => {
      await setUpOn(14, { takesFocus: true })
      await expectMarkable(walk, '0 of 5 days · starts today', '1 of 5 days')
      await openHomeOn(16)
      await expectMarkable(walk, '1 of 5 days', '2 of 5 days')
      await openHomeOn(20)
      await expectMarkable(walk, '2 of 5 days', '3 of 5 days')
      await openDetail()
      expect(screen.getByTestId('focus.detail.until')).toHaveTextContent('Until Sunday 20 December')
    })

    // Chosen on Tuesday 15 December. Saturday: the next review is on the 19th. Monday: on the 21st.
    it.each<[string, ReviewDay, number]>([
      ['Until Saturday 19 December', 'sat', 19],
      ['Until Monday 21 December', 'mon', 21],
    ])('a changed review day: marked up to the new one (%s)', async (until, day, reviewDate) => {
      const phone = await setUpOn(14, { takesFocus: true })
      setNow(at(15))
      // As Me → Notifications saves it.
      const history = usableHistory(await phone.sync.reviewDays.load(), dayKey(15), 'sun')
      await phone.sync.reviewDays.change(reviewDayEntryFor(history, dayKey(15), day), { updatedAt: at(15).toISOString(), newId })
      await openHomeOn(reviewDate)
      await expectMarkable(walk, '0 of 5 days', '1 of 5 days')
      await openDetail()
      expect(screen.getByTestId('focus.detail.until')).toHaveTextContent(until)
    })
  })
})
