import { router } from 'expo-router'
import { act, screen } from 'expo-router/testing-library'
import { createFocusRepository } from '@tothe100/platform-storage'
import { eventually, press, settle } from './deleteHealthTestHarness'
import {
  addPhone,
  expectMarkable,
  expectNoFocus,
  goBack,
  lunchWalk,
  openDetail,
  openHomeOn,
  openOn,
  openReviewFocus,
  pickIdea,
  pickIdeaNamed,
  setUpOn,
  syncBoth,
  walk,
} from './focusWeekTestHarness'
import { createAccountServer } from './healthEraseTakeOverTestHarness'

// RF-295, through the real screens: after one skipped review the focus starts again by itself, once. Setup is on Monday 14
// December with a focus; reviews are on Sunday the 20th and the 27th. The rule itself: carriedFocus.test.ts.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

// Each test walks through setup and restarts the app.
jest.setTimeout(60_000)

const savedFocus = async ({ db }: Awaited<ReturnType<typeof setUpOn>>) =>
  (await createFocusRepository(db).listFocus('2026-12-01', '2027-01-31')).map(({ weekStart, action, countsFrom }) => [weekStart, action, countsFrom])

it('the review skipped: on Monday it starts again at 0, can be marked, runs to the next Sunday, and nothing is stored', async () => {
  const phone = await setUpOn(14, { takesFocus: true })
  await expectMarkable(walk, '0 of 5 days · starts today', '1 of 5 days')
  const before = await savedFocus(phone)
  await openHomeOn(21)
  await expectMarkable(walk, '0 of 5 days · starts today', '1 of 5 days')
  await openDetail()
  expect(screen.getByTestId('focus.detail.until')).toHaveTextContent('Until Sunday 27 December')
  await goBack()
  await openHomeOn(27)
  await expectMarkable(walk, '1 of 5 days', '2 of 5 days')
  expect(await savedFocus(phone)).toEqual(before)
  // The area page names the same focus.
  await act(async () => router.push('/area/activity'))
  expect(await eventually(() => screen.getByTestId('area.detail.nextStep.isFocus'))).toBeOnTheScreen()
  await goBack()
  await openHomeOn(28)
  await expectNoFocus()
})

it('on Monday morning there is "Done today", but no "Done yesterday" for Sunday', async () => {
  await setUpOn(14, { takesFocus: true })
  await openHomeOn(20, 9)
  await openDetail()
  // Within a week there is.
  expect(screen.getByTestId('focus.detail.doneYesterday')).toBeOnTheScreen()
  await goBack()
  await openHomeOn(21, 9)
  await openDetail()
  expect(screen.getByTestId('focus.detail.doneToday')).toBeOnTheScreen()
  expect(screen.queryByTestId('focus.detail.doneYesterday')).toBeNull()
})

it('the steps focus starts again too, and the day counts by itself', async () => {
  await setUpOn(14, { takesFocus: false })
  await openHomeOn(15)
  await press('home.focus.choose')
  await pickIdea(1)
  await openHomeOn(21)
  // 9,000 steps a day.
  expect(screen.getByTestId('home.focus.action')).toHaveTextContent('7,000', { exact: false })
  expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('1 of 5 days')
})

it('"Change focus" on Wednesday: the new one counts from that day, to Sunday, and starts again once itself', async () => {
  const phone = await setUpOn(14, { takesFocus: true })
  await openHomeOn(21)
  await expectMarkable(walk, '0 of 5 days · starts today', '1 of 5 days')
  await openHomeOn(23)
  await openDetail()
  await press('focus.detail.changeFocus')
  await pickIdeaNamed(lunchWalk)
  await goBack()
  await expectMarkable(lunchWalk, '0 of 5 days · starts today', '1 of 5 days')
  expect(await savedFocus(phone)).toEqual([
    ['2026-12-14', 'activity.walkAfterDinner', null],
    ['2026-12-21', 'activity.walkAfterLunch', '2026-12-23'],
  ])
  await openHomeOn(28)
  await expectMarkable(lunchWalk, '0 of 5 days · starts today', '1 of 5 days')
})

it('the next review shows the focus that started again with its days, and "Keep" carries it on', async () => {
  const phone = await setUpOn(14, { takesFocus: true })
  await openHomeOn(21)
  await expectMarkable(walk, '0 of 5 days · starts today', '1 of 5 days')
  await openHomeOn(27)
  await act(async () => router.push('/weekly-review'))
  expect(await eventually(() => screen.getByTestId('weeklyReview.week.focusDays'))).toHaveTextContent('1 of 5 days')
  await openReviewFocus()
  expect(screen.getByTestId('weeklyReview.focus.keep')).toHaveTextContent(walk, { exact: false })
  await press('weeklyReview.focus.keep')
  await press('weeklyReview.focus.save')
  await settle()
  expect(await savedFocus(phone)).toEqual([
    ['2026-12-14', 'activity.walkAfterDinner', null],
    ['2026-12-28', 'activity.walkAfterDinner', null],
  ])
  await openHomeOn(28)
  await expectMarkable(walk, '0 of 5 days · starts today', '1 of 5 days')
})

it('two phones: both start it again, a day marked on A counts on B, and a change on B replaces it on A', async () => {
  const server = createAccountServer()
  const phoneA = await addPhone(server, 'activity.walkAfterDinner')
  const phoneB = await addPhone(server, null)
  await openOn(phoneA, 14)
  await screen.unmount()
  await syncBoth(phoneA, phoneB)

  // Saved on Monday the 14th; the review on the 20th is skipped on both.
  await openOn(phoneA, 21)
  await expectMarkable(walk, '0 of 5 days · starts today', '1 of 5 days')
  await screen.unmount()
  await syncBoth(phoneA, phoneB)
  await openOn(phoneB, 21)
  expect(screen.getByTestId('home.focus.action')).toHaveTextContent(walk, { exact: false })
  expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('1 of 5 days')

  await openHomeOn(22)
  await openDetail()
  await press('focus.detail.changeFocus')
  await pickIdea(0)
  const newIdea = String(screen.getByTestId('focus.detail.action').props.children)
  expect(newIdea).not.toBe(walk)
  await screen.unmount()
  await syncBoth(phoneB, phoneA)
  await openOn(phoneA, 22)
  expect(screen.getByTestId('home.focus.action')).toHaveTextContent(newIdea, { exact: false })
  expect(screen.getByTestId('home.focus.progress')).toHaveTextContent(/^0 of \d days? · starts today$/)
  expect(screen.queryByText(walk, { exact: false })).toBeNull()
})
