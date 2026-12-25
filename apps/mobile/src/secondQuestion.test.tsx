import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, ScrollView, TextInput, type HostInstance, type ScrollViewInstance } from 'react-native'
import { FocusPickerScreen, WeeklyReviewScreen } from './components'
import { spacing, typography } from './consts'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'
import type { ScreenId } from './weeklyReview'

// RF-175 (Halimat, 24 Dec; weekly review 15): Continue doesn't pass a second question that hasn't been in view. Jest lays
// nothing out, so `phone` below stands in for one: these tests check the rule, not what a person sees.

// The test renderer has no native views, so here findNodeHandle gives the text of what gets focus.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (instance: { props: { children?: unknown } } | null) => instance?.props.children ?? null },
    jest.requireActual('react-native'),
  ),
)

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockFontScale }),
}))
let mockIsReducedMotion = false
jest.mock('./hooks/useReducedMotion', () => ({ useReducedMotion: () => mockIsReducedMotion }))

const followUpText = 'Mostly in person, or by phone or video?'
const social = {
  page: 'social' as ScreenId,
  first: 'weeklyReview.social.days',
  second: 'weeklyReview.social.followUp',
  text: followUpText,
  firstColumn: 'social_days',
  secondColumn: 'call_share',
  secondKey: 'callShare',
} as const
const sitting = {
  page: 'sitting' as ScreenId,
  first: 'weeklyReview.sitting.sitting',
  second: 'weeklyReview.sitting.tv.group',
  text: /TV/,
  firstColumn: 'sitting_hours',
  secondColumn: 'tv_hours',
  secondKey: 'tvHours',
} as const
const both = [social, sitting]

// The scroll view's edges on the screen, how far it is scrolled, and the second question inside its content.
const smallPhone = { top: 100, bottom: 500, scrolled: 0, questionTop: 600, questionHeight: 90, contentHeight: 3000 }
let phone = { ...smallPhone }
const questionOnScreen = () => phone.top - phone.scrolled + phone.questionTop
// As the first question of a page stands: with the page's own space above it.
const atTheTop = smallPhone.top + spacing.screenPadding
const lineHeight = typography.sectionTitle * 1.3

type Answer = (x: number, y: number, width: number, height: number) => void
type Measured = { props: { testID?: string; children?: unknown } }
type ScrollMock = { measureInWindow: jest.Mock; getInnerViewRef: () => unknown; scrollTo: ScrollViewInstance['scrollTo'] }
const scrollMock = Object.getPrototypeOf(ScrollView.prototype) as ScrollMock
let scrollTo: jest.SpyInstance
let setFocus: jest.SpyInstance

const isSecondQuestion = ({ props }: Measured) =>
  typeof props.children === 'string' && both.some(({ text }) => (typeof text === 'string' ? props.children === text : text.test(props.children as string)))

beforeEach(() => {
  mockFontScale = 1
  mockIsReducedMotion = false
  phone = { ...smallPhone }
  jest.spyOn(scrollMock, 'measureInWindow').mockImplementation(function measure(this: Measured, answer: Answer) {
    if (this.props.testID === 'weeklyReview.scroll') answer(0, phone.top, 375, phone.bottom - phone.top)
    if (isSecondQuestion(this)) answer(0, questionOnScreen(), 335, phone.questionHeight)
  })
  jest.spyOn(scrollMock, 'getInnerViewRef').mockReturnValue({ measureInWindow: (answer: Answer) => answer(0, phone.top - phone.scrolled, 375, phone.contentHeight) })
  scrollTo = jest.spyOn(scrollMock, 'scrollTo').mockImplementation((options) => {
    if (typeof options === 'object') phone.scrolled = options.y ?? 0
  })
  scrollTo.mockClear()
  setFocus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
})
afterEach(() => jest.restoreAllMocks())

const weekStart = '2026-11-23'
type Row = Record<string, number | string>

const onboarding = {
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: false },
  alcohol: 'noOrRarely' as const,
  profile: { birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}

const renderReview = async (page: ScreenId, week: Row = {}, mode: 'review' | 'edit' = 'review', pages: ScreenId[] = ['week', page, 'strength', 'focus']) => {
  const harness = await setUpWeeklyReview({
    onboarding,
    seed: async (db) => {
      await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('typicalDay', 'mostlySitting', 't')")
      const state = { plan: { weekStart, screens: pages }, reached: { weekStart, screen: page } }
      await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('review', ?, 't')", [JSON.stringify(state)])
      const columns = Object.keys(week)
      if (columns.length === 0) return
      await db.run(`INSERT INTO weekly_answers (id, week_start, updated_at, ${columns.join(', ')}) VALUES ('week', ?, 't'${', ?'.repeat(columns.length)})`, [
        weekStart,
        ...Object.values(week),
      ])
    },
  })
  const onClose = jest.fn()
  await render(
    <harness.Providers>
      <WeeklyReviewScreen mode={mode} onClose={onClose} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenPaywall={jest.fn()} onOpenScoreReason={jest.fn()} />
    </harness.Providers>,
  )
  await screen.findByTestId('weeklyReview.scroll')
  await settle()
  return { ...harness, onClose }
}

// Every write that was started is done after this.
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
const press = async (testID: string) => {
  await fireEvent.press(screen.getByTestId(testID))
  await settle()
}
const pressContinue = () => press('weeklyReview.continue')
const typeIn = async (testID: string, text: string) => {
  await fireEvent.press(screen.getByTestId(`${testID}.value`))
  await fireEvent.changeText(screen.getByTestId(`${testID}.input`), text)
}
const layout = { nativeEvent: { layout: { x: 0, y: 0, width: 375, height: 400 } } }
// The phone does this by itself when the question comes onto the page or changes.
const layOutQuestion = async (testID: string) => {
  await fireEvent(screen.getByTestId(testID), 'layout', layout)
  await settle()
}
const layOutPage = async (height = 400) => {
  await fireEvent(screen.getByTestId('weeklyReview.scroll'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 375, height } } })
  await settle()
}
const scrollBy = async (scrolled: number, event: 'scroll' | 'scrollEndDrag' | 'momentumScrollEnd' = 'scroll') => {
  phone.scrolled = scrolled
  const nativeEvent = { contentOffset: { x: 0, y: scrolled }, layoutMeasurement: { width: 375, height: 400 }, contentSize: { width: 375, height: phone.contentHeight } }
  await fireEvent(screen.getByTestId('weeklyReview.scroll'), event, { nativeEvent })
  await settle()
}
const isOnNextPage = () => screen.queryByTestId('weeklyReview.strength') !== null
const loadWeek = (harness: Awaited<ReturnType<typeof renderReview>>) => harness.repositories.weeklyAnswers.loadWeek(weekStart)

describe.each(both)('$page: the second question has not been in view', ({ page, first, second, text, firstColumn, secondColumn, secondKey }) => {
  it.each([1, 2])('at %s text: plus moves nothing, Continue brings the question to the top, the next one moves on without an answer', async (fontScale) => {
    mockFontScale = fontScale
    const harness = await renderReview(page)
    await press(`${first}.increase`)
    await layOutQuestion(second)
    expect(scrollTo).not.toHaveBeenCalled()
    setFocus.mockClear()
    await pressContinue()
    expect(isOnNextPage()).toBe(false)
    expect(questionOnScreen()).toBe(atTheTop)
    expect(setFocus.mock.calls).toEqual([[typeof text === 'string' ? text : expect.stringMatching(text)]])
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
    expect((await loadWeek(harness))?.[secondKey]).toBeNull()
  })

  it('near the end of the page: comes up as far as the page can scroll', async () => {
    phone.contentHeight = 800
    await renderReview(page, { [firstColumn]: 3 })
    await pressContinue()
    expect(phone.scrolled).toBe(400)
  })

  it('with an answer: one Continue is enough', async () => {
    await renderReview(page, { [firstColumn]: 3, [secondColumn]: 1 })
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
  })

  it('"Done" in "Change answers" stops once too', async () => {
    const harness = await renderReview(page, { [firstColumn]: 3, completed_at: '2026-11-29T05:00:00.000Z' }, 'edit', ['week', page, 'focus'])
    await press('weeklyReview.edit.done')
    expect(harness.onClose).not.toHaveBeenCalled()
    expect(questionOnScreen()).toBe(atTheTop)
    await press('weeklyReview.edit.done')
    expect(harness.onClose).toHaveBeenCalledWith('changesSaved')
  })

  it('Skip never stops', async () => {
    await renderReview(page, { [firstColumn]: 3 })
    await press('weeklyReview.skip')
    expect(isOnNextPage()).toBe(true)
  })

  it('a new visit can stop again', async () => {
    await renderReview(page, { [firstColumn]: 3 })
    await pressContinue()
    await pressContinue()
    await press('weeklyReview.back')
    phone.scrolled = 0
    await pressContinue()
    expect(isOnNextPage()).toBe(false)
    expect(questionOnScreen()).toBe(atTheTop)
  })

  it('reduced motion: goes there without gliding', async () => {
    mockIsReducedMotion = true
    await renderReview(page, { [firstColumn]: 3 })
    await pressContinue()
    expect(scrollTo).toHaveBeenLastCalledWith({ y: smallPhone.questionTop - spacing.screenPadding, animated: false })
  })
})

describe.each(both)('$page: what counts as seen', ({ page, second, firstColumn }) => {
  it.each([
    { title: 'all of it in view', questionTop: 300, fontScale: 1, isSeen: true },
    { title: 'the last line just in view', questionTop: 310, fontScale: 1, isSeen: true },
    { title: 'the last line cut off', questionTop: 311, fontScale: 1, isSeen: false },
    { title: 'only the last line, at the upper edge', questionTop: lineHeight - 90, fontScale: 1, isSeen: true },
    { title: 'the last line cut off at the upper edge', questionTop: lineHeight - 91, fontScale: 1, isSeen: false },
    { title: 'at 200%, the last line cut off at the upper edge', questionTop: lineHeight * 2 - 91, fontScale: 2, isSeen: false },
  ])('$title: $isSeen', async ({ questionTop, fontScale, isSeen }) => {
    mockFontScale = fontScale
    phone.questionTop = questionTop
    await renderReview(page, { [firstColumn]: 3 })
    await layOutQuestion(second)
    await pressContinue()
    expect(isOnNextPage()).toBe(isSeen)
  })

  it('seen while scrolling, then scrolled away: one Continue is enough', async () => {
    await renderReview(page, { [firstColumn]: 3 })
    await scrollBy(300)
    await scrollBy(0)
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
  })

  it.each(['scrollEndDrag', 'momentumScrollEnd'] as const)('comes into view just as the scroll stops (%s): one Continue is enough', async (event) => {
    await renderReview(page, { [firstColumn]: 3 })
    await scrollBy(300, event)
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
  })

  it('seen after the page got more room', async () => {
    await renderReview(page, { [firstColumn]: 3 })
    phone.bottom = 800
    await layOutPage()
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
  })

  it('seen after what stands above it got smaller', async () => {
    await renderReview(page, { [firstColumn]: 3 })
    phone.questionTop = 200
    await fireEvent(screen.getByTestId('weeklyReview.scroll'), 'contentSizeChange', 375, 1000)
    await settle()
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
  })
})

describe('one stop per visit', () => {
  it('social days: the follow-up after a typed number is the stop, also when another number is typed after it', async () => {
    await renderReview('social')
    await typeIn(social.first, '5')
    await pressContinue()
    await layOutQuestion(social.second)
    expect(questionOnScreen()).toBe(atTheTop)
    await press(`${social.first}.clear`)
    await typeIn(social.first, '4')
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
  })

  it('at 200%, TV alone is the stop: at the top, with screen reader focus', async () => {
    mockFontScale = 2
    phone.questionTop = spacing.screenPadding
    phone.scrolled = 150
    await renderReview('sitting')
    setFocus.mockClear()
    await pressContinue()
    await layOutQuestion(sitting.second)
    expect(screen.queryByTestId(sitting.first)).toBeNull()
    expect(phone.scrolled).toBe(0)
    expect(setFocus).toHaveBeenCalledTimes(1)
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
  })

  it('at 200%, TV answered but sitting not: TV comes alone with its answer, and the next Continue moves on', async () => {
    mockFontScale = 2
    const harness = await renderReview('sitting', { tv_hours: 2 })
    expect(screen.queryByTestId('weeklyReview.sitting.tv.value')).toBeNull()
    await pressContinue()
    expect(screen.queryByTestId(`${sitting.first}.value`)).toBeNull()
    expect(screen.getByTestId('weeklyReview.sitting.tv.value').props.accessibilityValue).toEqual({ text: '2\u00A0hours' })
    await layOutQuestion(sitting.second)
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
    expect(await loadWeek(harness)).toMatchObject({ sittingHours: null, tvHours: 2 })
  })

  it('at 200%, TV seen under sitting, then sitting cleared: TV does not come again', async () => {
    mockFontScale = 2
    phone.questionTop = 200
    await renderReview('sitting', { sitting_hours: 3 })
    await layOutQuestion(sitting.second)
    await press(`${sitting.first}.clear`)
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
  })
})

describe('a number typed just now', () => {
  it('both hours typed: the TV question has its answer', async () => {
    const harness = await renderReview('sitting')
    await typeIn(sitting.first, '6')
    await typeIn('weeklyReview.sitting.tv', '2')
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
    expect(await loadWeek(harness)).toMatchObject({ sittingHours: 6, tvHours: 2 })
  })

  it('TV typed first, then sitting: the TV question has its answer', async () => {
    await renderReview('sitting')
    await typeIn('weeklyReview.sitting.tv', '2')
    await typeIn(sitting.first, '6')
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
  })

  it('3 becomes 5, with the follow-up on the page but never in view: Continue shows it', async () => {
    const harness = await renderReview('social', { social_days: 3 })
    await typeIn(social.first, '5')
    await pressContinue()
    expect(isOnNextPage()).toBe(false)
    expect(questionOnScreen()).toBe(atTheTop)
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 5, callShare: null })
  })

  it('3 becomes 0: there is no follow-up to stop for', async () => {
    await renderReview('social', { social_days: 3 })
    await typeIn(social.first, '0')
    await pressContinue()
    expect(isOnNextPage()).toBe(true)
  })

  it('could not be saved: a later plus brings the follow-up without moving the page', async () => {
    const harness = await renderReview('social')
    await typeIn(social.first, '5')
    jest.spyOn(harness.repositories.weeklyAnswers, 'saveAnswers').mockRejectedValueOnce(new Error('disk full'))
    await pressContinue()
    await press(`${social.first}.increase`)
    await layOutQuestion(social.second)
    expect(scrollTo).not.toHaveBeenCalled()
  })
})

// With the field's own scroll (RF-176): Continue closes the number pad, so the page gets taller after the scroll.
describe('together with the number pad', () => {
  const stopAfterTyping = async () => {
    phone.bottom = 300
    await renderReview('social', { social_days: 3 })
    await typeIn(social.first, '5')
    await pressContinue()
    scrollTo.mockClear()
    phone.bottom = 500
  }

  it('the question stands at the top again after the pad has closed', async () => {
    await stopAfterTyping()
    phone.questionTop = 630
    await layOutPage()
    expect(questionOnScreen()).toBe(atTheTop)
  })

  it('nothing moves once the person has touched the page', async () => {
    await stopAfterTyping()
    await fireEvent(screen.getByTestId('weeklyReview.social'), 'touchStart', { nativeEvent: {} })
    await layOutPage()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('nothing moves once an answer was given', async () => {
    await stopAfterTyping()
    await press('weeklyReview.social.answer.half')
    await layOutPage()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('a field opened after the stop has only its own scroll, also after it has closed', async () => {
    await stopAfterTyping()
    const field = { measureInWindow: (answer: Answer) => answer(0, 200, 300, 60) } as unknown as HostInstance
    const focused = jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue(field)
    await layOutPage()
    focused.mockReturnValue(undefined)
    await layOutPage()
    expect(scrollTo).not.toHaveBeenCalled()
  })
})

it('the next page has a scroll view of its own, so it starts at its top', async () => {
  await renderReview('social', { social_days: 3 })
  const before = screen.getByTestId('weeklyReview.scroll')
  await press('weeklyReview.skip')
  expect(before).not.toBeOnTheScreen()
  expect(screen.getByTestId('weeklyReview.scroll')).toBeOnTheScreen()
})

describe('a long list of answers', () => {
  const hint = () => screen.queryByTestId('weeklyReview.who5.moreBelow')
  const openLongList = () => renderReview('who5.0', {}, 'review', ['week', 'who5.0', 'who5.1', 'focus'])
  const overflow = async () => {
    await layOutPage()
    await fireEvent(screen.getByTestId('weeklyReview.scroll'), 'contentSizeChange', 375, 3000)
  }

  it('"More answers below" shows again on the next page after the last one was scrolled', async () => {
    await openLongList()
    await overflow()
    expect(hint()).toBeOnTheScreen()
    await scrollBy(2600)
    expect(hint()).toBeNull()
    await press('weeklyReview.skip')
    await overflow()
    expect(hint()).toBeOnTheScreen()
  })

  it('the end reached just as the scroll stops: the hint goes', async () => {
    await openLongList()
    await overflow()
    await scrollBy(2600, 'scrollEndDrag')
    expect(hint()).toBeNull()
  })

  it('no hint when everything fits, whichever height the phone gives first', async () => {
    await openLongList()
    await layOutPage(300)
    await press('weeklyReview.skip')
    await fireEvent(screen.getByTestId('weeklyReview.scroll'), 'contentSizeChange', 375, 450)
    await layOutPage(500)
    expect(hint()).toBeNull()
    await layOutPage(300)
    expect(hint()).toBeOnTheScreen()
  })

  it('on and then Back: opens at the top, the answer is still selected and the hint shows again', async () => {
    await openLongList()
    await overflow()
    await scrollBy(2600)
    const firstVisit = screen.getByTestId('weeklyReview.scroll')
    await fireEvent.press(screen.getByTestId('weeklyReview.who5.answer.3'))
    expect(await screen.findByTestId('weeklyReview.who5.statement2')).toBeOnTheScreen()
    await press('weeklyReview.back')
    expect(screen.getByTestId('weeklyReview.who5.statement1')).toBeOnTheScreen()
    // A scroll view of its own starts at its top.
    expect(firstVisit).not.toBeOnTheScreen()
    expect(screen.getByTestId('weeklyReview.who5.answer.3')).toBeSelected()
    await overflow()
    expect(hint()).toBeOnTheScreen()
  })
})

describe('the focus step: ideas and areas each open at their top', () => {
  const scrollDown = () => {
    phone.scrolled = 300
    scrollTo.mockClear()
  }
  const isAtTheTop = () => {
    expect(scrollTo.mock.calls).toEqual([[{ y: 0, animated: false }]])
    expect(phone.scrolled).toBe(0)
  }

  const openPicker = async () => {
    const harness = await setUpWeeklyReview({ onboarding })
    await render(
      <harness.Providers>
        <FocusPickerScreen onClose={jest.fn()} />
      </harness.Providers>,
    )
    await screen.findByTestId('weeklyReview.focus.otherArea')
    await settle()
  }

  it.each([
    { name: 'the review', open: () => renderReview('focus', {}, 'review', ['week', 'focus']) },
    { name: '"Choose a focus"', open: openPicker },
  ])('$name: in both directions, and what is ticked stays', async ({ open }) => {
    await open()
    await press('weeklyReview.focus.idea0')
    scrollDown()
    await press('weeklyReview.focus.otherArea')
    expect(screen.getByTestId('weeklyReview.areaPicker')).toBeOnTheScreen()
    isAtTheTop()

    scrollDown()
    await press('weeklyReview.back')
    expect(screen.getByTestId('weeklyReview.focus')).toBeOnTheScreen()
    isAtTheTop()
    expect(screen.getByTestId('weeklyReview.focus.idea0')).toBeSelected()

    await press('weeklyReview.focus.otherArea')
    scrollDown()
    await press('weeklyReview.areaPicker.area.familyFriends')
    expect(screen.getByText('Ideas for Family and friends')).toBeOnTheScreen()
    isAtTheTop()
  })
})
