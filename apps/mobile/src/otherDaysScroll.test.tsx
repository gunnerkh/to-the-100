import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, View, type ScrollViewInstance } from 'react-native'
import { OtherDaysQuestion } from './components/WeeklyReviewScreen/OtherDaysQuestion'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// Opening a day in "Fill in other days" (weekly-review 5.6; looks-2026-12-25, notes.md 25). Jest has no layout: the page
// here is 600 high with rows of 48, and an open day adds 700.
let mockIsReducedMotion = false
jest.mock('./hooks/useReducedMotion', () => ({ useReducedMotion: () => mockIsReducedMotion }))

type Answer = (x: number, y: number, width: number, height: number) => void
type Measured = { props: { testID?: string } }

const days = ['2026-11-28', '2026-11-27', '2026-11-26', '2026-11-25', '2026-11-24', '2026-11-23']
const page = { top: 100, height: 600, scrolled: 0 }
const firstRow = 120
const openHeight = 700
const isOpen = (index: number) => screen.getByTestId(`weeklyReview.otherDays.day${index}`).props.accessibilityState.expanded === true
const rowTop = (index: number) => days.slice(0, index).reduce((top, _, before) => top + 56 + (isOpen(before) ? openHeight : 0), firstRow)
const contentHeight = () => rowTop(days.length)

const scrollTo = jest.fn()
const scrollView = {
  measureInWindow: (answer: Answer) => answer(0, page.top, 375, page.height),
  getInnerViewRef: () => ({ measureInWindow: (answer: Answer) => answer(0, page.top - page.scrolled, 375, contentHeight()) }),
  scrollTo,
} as unknown as ScrollViewInstance
const scrollRef = { current: scrollView }

beforeEach(() => {
  mockIsReducedMotion = false
  page.scrolled = 0
  scrollTo.mockReset()
  scrollTo.mockImplementation(({ y }: { y: number }) => {
    page.scrolled = y
  })
  jest.spyOn(View.prototype as unknown as { measureInWindow: (answer: Answer) => void }, 'measureInWindow').mockImplementation(function measure(this: unknown, answer) {
    const index = Number(/group(\d)$/.exec((this as Measured).props.testID ?? '')?.[1])
    answer(0, page.top - page.scrolled + rowTop(index), 335, 48)
  })
})
afterEach(() => jest.restoreAllMocks())

const renderDays = async () => {
  const { Providers } = await setUpWeeklyReview({})
  await render(
    <Providers>
      <OtherDaysQuestion onAnswer={jest.fn()} days={days.map((day) => ({ day, asksFood: true }))} scrollRef={scrollRef} />
    </Providers>,
  )
  await screen.findByTestId('weeklyReview.otherDays.day0')
}
const tapDay = (index: number) => fireEvent.press(screen.getByTestId(`weeklyReview.otherDays.day${index}`))
const layOut = async (...indexes: number[]) => {
  for (const index of indexes) await fireEvent(screen.getByTestId(`weeklyReview.otherDays.group${index}`), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 335, height: 48 } } })
  await act(async () => undefined)
}

describe('"Fill in other days": opening a day', () => {
  it('brings its row to the top, once the day before has closed and the page has its new height', async () => {
    await renderDays()
    await tapDay(0)
    await layOut(0)
    expect(scrollTo).toHaveBeenLastCalledWith({ y: firstRow - 16, animated: true })
    scrollTo.mockClear()

    await tapDay(1)
    expect(scrollTo).not.toHaveBeenCalled()
    // The closed day is laid out too, and must not be the one that comes to the top.
    await layOut(0)
    expect(scrollTo).not.toHaveBeenCalled()
    await layOut(1)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    // 700 less than with the first day still open.
    expect(scrollTo).toHaveBeenCalledWith({ y: firstRow + 56 - 16, animated: true })
  })

  it('does not scroll again when the open day grows, or when it closes', async () => {
    await renderDays()
    await tapDay(0)
    await layOut(0)
    scrollTo.mockClear()
    await layOut(0)
    await tapDay(0)
    await layOut(0)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('has no animation with reduced motion, and leaves screen reader focus on the row', async () => {
    mockIsReducedMotion = true
    const setFocus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    await renderDays()
    await tapDay(0)
    await layOut(0)
    expect(scrollTo).toHaveBeenCalledWith({ y: firstRow - 16, animated: false })
    expect(setFocus).not.toHaveBeenCalled()
  })
})
