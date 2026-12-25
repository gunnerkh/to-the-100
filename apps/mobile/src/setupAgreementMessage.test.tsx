import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { AccessibilityInfo, ScrollView, View } from 'react-native'
import { agreementMessageOffset } from './hooks'
import type { Span } from './measureSpan'
import { emptyAnswers, serializeAnswers } from './onboardingAnswers'
import { createFakeServices, createMemoryRepository, createRouteMap } from './onboardingTestHarness'

// RF-177 (24 Dec): in setup the button is fixed below 150% text, so on an iPhone SE a tap without a tick added "Tick the
// box" below the edge of the screen and seemed to do nothing. "Your choice wasn't saved" stands in the same place. The places are those of an iPhone SE in Azerbaijani,
// worked out from the styles; the real screen is Malik's check.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockFontScale }),
}))

const id = (name: string) => `onboarding.consent.${name}`
const parts = { box: id('healthDataCheckbox'), message: id('tickBoxError.place'), button: id('connectHealth') }
const saveErrorPlace = id('saveError.place')
type Places = { view: number; box: Span; message: Span; button: Span }

// 30 pt, in the middle of the box.
const squareTop = (box: Span) => (box.top + box.bottom) / 2 - 15

const phones = {
  '100%': { scale: 1, view: 452, box: { top: 331, bottom: 480 }, message: { top: 488, bottom: 568 }, button: { top: 540, bottom: 592 }, showsButton: false, showsButtonWithSquare: false },
  '135%': { scale: 1.35, view: 452, box: { top: 537, bottom: 699 }, message: { top: 707, bottom: 835 }, button: { top: 540, bottom: 592 }, showsButton: false, showsButtonWithSquare: false },
  // The button fits below a message about saving, but not below the square in the middle of the box as well.
  '200%': { scale: 2, view: 593, box: { top: 919, bottom: 1334 }, message: { top: 1342, bottom: 1612 }, button: { top: 1701, bottom: 1799 }, showsButton: true, showsButtonWithSquare: false },
  '200%, a taller phone': { scale: 2, view: 760, box: { top: 919, bottom: 1334 }, message: { top: 1342, bottom: 1612 }, button: { top: 1701, bottom: 1799 }, showsButton: true, showsButtonWithSquare: true },
  '200%, "Read more" open': { scale: 2, view: 593, box: { top: 919, bottom: 1334 }, message: { top: 1342, bottom: 1612 }, button: { top: 2900, bottom: 2998 }, showsButton: false, showsButtonWithSquare: false },
} satisfies Record<string, Places & { scale: number; showsButton: boolean; showsButtonWithSquare: boolean }>

type Answer = (...frame: number[]) => void
const { scrollTo } = Object.getPrototypeOf(ScrollView.prototype) as { scrollTo: jest.Mock }
const press = async (testID: string) => {
  await fireEvent.press(screen.getByTestId(testID))
}

// After a message "Connect" ignores taps for a second.
const waitASecond = async () => {
  await act(async () => void jest.advanceTimersByTime(1000))
}

type Measured = { props: { testID?: string; children?: { props?: { testID?: string } } } }
const viewTop = 74
// How far the page is scrolled: at first by 40, so the content starts above the screen's edge.
let scrolled = 40

const open = async (places: Places, scale: number) => {
  mockFontScale = scale
  scrolled = 40
  // The test stand-ins for `View` and `ScrollView` share this function.
  jest.spyOn(View.prototype as unknown as { measureInWindow: (answer: Answer) => void }, 'measureInWindow').mockImplementation(function (this: unknown, answer) {
    const { props } = this as Measured
    if (props.testID === id('scroll')) {
      answer(0, viewTop, 375, places.view)
      return
    }
    const name = (Object.keys(parts) as (keyof typeof parts)[]).find((part) => [props.testID, props.children?.props?.testID].includes(parts[part])) ?? (props.testID === saveErrorPlace ? 'message' : undefined)
    const span = name ? places[name] : { top: 0, bottom: 5000 }
    answer(0, viewTop - scrolled + span.top, 343, span.bottom - span.top)
  })
  const repository = createMemoryRepository({ currentStep: 'consent', answers: serializeAnswers(emptyAnswers), completedAt: null, updatedAt: 't0' })
  await renderRouter(createRouteMap(repository, createFakeServices({ region: 'AZ' }), 'az'), { initialUrl: '/onboarding' })
  await screen.findByTestId('onboarding.consent')
  await act(async () => fireEvent(screen.getByTestId(id('scroll')), 'layout', { nativeEvent: { layout: { x: 0, y: 74, width: 375, height: places.view } } }))
  scrollTo.mockClear()
  return repository
}
const layOutMessage = async (testID = parts.message) => {
  await act(async () => fireEvent(screen.getByTestId(testID), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 343, height: 80 } } }))
}

afterEach(() => jest.restoreAllMocks())

describe('the button without a tick, on an iPhone SE in Azerbaijani (RF-177)', () => {
  it.each(Object.entries(phones))('at %s the square and the message come into view', async (_name, { scale, showsButtonWithSquare, ...places }) => {
    await open(places, scale)
    await press(parts.button)
    // Not before the message has its place.
    expect(scrollTo).not.toHaveBeenCalled()
    await layOutMessage()
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
    const [{ y, animated }] = scrollTo.mock.calls[0]
    expect(animated).toBe(true)
    expect(y).toBeLessThanOrEqual(squareTop(places.box))
    expect(y + places.view).toBeGreaterThanOrEqual(places.message.bottom)
    if (scale >= 1.5) expect(y + places.view >= places.button.bottom).toBe(showsButtonWithSquare)
  })

  it('the square and the message do not fit together: the message comes into view', async () => {
    const places = { ...phones['200%'], view: 500 }
    await open(places, 2)
    await press(parts.button)
    await layOutMessage()
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
    const [{ y }] = scrollTo.mock.calls[0]
    expect(y).toBeLessThanOrEqual(places.message.top)
    expect(y + places.view).toBeGreaterThanOrEqual(places.message.bottom)
  })

  it('a second tap brings them back after the person scrolled away', async () => {
    await open(phones['100%'], 1)
    await press(parts.button)
    await layOutMessage()
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
    await waitASecond()
    await press(parts.button)
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(2))
    expect(scrollTo.mock.calls[1]).toEqual(scrollTo.mock.calls[0])
  })

  it('ticked, unticked and tapped again: the new message is laid out and comes into view again (RF-179)', async () => {
    await open(phones['200%'], 2)
    await press(parts.button)
    await layOutMessage()
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
    const first = screen.getByTestId(parts.message)
    await press(parts.box)
    expect(screen.queryByTestId(parts.message, { includeHiddenElements: true })).toBeNull()
    await press(parts.box)
    await waitASecond()
    await press(parts.button)
    expect(screen.getByTestId(parts.message)).not.toBe(first)
    await layOutMessage()
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(2))
  })

  it('jumps with reduced motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
    await open(phones['100%'], 1)
    await press(parts.button)
    await layOutMessage()
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
    expect(scrollTo.mock.calls[0][0].animated).toBe(false)
  })

  it('a tap on the box never scrolls, and neither does a new layout', async () => {
    await open(phones['100%'], 1)
    await press(parts.box)
    await press(parts.box)
    await press(parts.button)
    await layOutMessage()
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
    await layOutMessage()
    await press(parts.box)
    expect(screen.queryByTestId(id('tickBoxError'))).toBeNull()
    await act(async () => undefined)
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })
})

describe('a choice that could not be saved, on an iPhone SE in Azerbaijani (RF-177)', () => {
  it.each(
    Object.entries(phones).flatMap(([name, phone]) => (['yes', 'no'] as const).map((answer) => [name, answer, phone] as const)),
  )('at %s a "%s": the message comes into view when it appears', async (_name, answer, { scale, showsButton, ...places }) => {
    const repository = await open(places, scale)
    let failToSave: () => void = () => undefined
    repository.recordHealthDecision = () => new Promise((_resolve, reject) => (failToSave = () => reject(new Error('disk'))))
    if (answer === 'yes') await press(parts.box)
    await press(answer === 'yes' ? parts.button : id('notNow'))
    await act(async () => undefined)
    expect(screen.queryByTestId(saveErrorPlace)).toBeNull()
    await act(async () => failToSave())
    await layOutMessage(saveErrorPlace)
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
    const [{ y }] = scrollTo.mock.calls[0]
    expect(y).toBeLessThanOrEqual(places.message.top)
    expect(y + places.view).toBeGreaterThanOrEqual(places.message.bottom)
    if (scale >= 1.5) expect(y + places.view >= places.button.bottom).toBe(showsButton)

    // It fails again: shown again, wherever the person scrolled to meanwhile.
    await waitASecond()
    await press(answer === 'yes' ? parts.button : id('notNow'))
    await act(async () => failToSave())
    await layOutMessage(saveErrorPlace)
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(2))
  })

  it('then unticked and tapped again: goes to "Tick the box", not to the old message', async () => {
    const repository = await open(phones['100%'], 1)
    repository.recordHealthDecision = async () => Promise.reject(new Error('disk'))
    await press(parts.box)
    await press(parts.button)
    await screen.findByTestId(saveErrorPlace)
    await layOutMessage(saveErrorPlace)
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
    await press(parts.box)
    await waitASecond()
    await press(parts.button)
    await act(async () => undefined)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    await layOutMessage()
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(2))
    expect(screen.queryByTestId(saveErrorPlace)).toBeNull()
  })
})

// Simulator run 3 (24 Dec): the second failure moved the page by 118 pt, and "Connect" landed where "Continue without
// agreeing" had been.
describe('what is in view already stays still, at 200% (RF-179)', () => {
  const places = phones['200%']
  const { box, message, view } = places
  const settle = async () => act(async () => void jest.advanceTimersByTime(100))

  it.each([
    ['just fits at the top', message.top, 0],
    ['just fits at the bottom', message.bottom - view, 0],
    ['is cut at the top', message.top + 1, 1],
    ['is cut at the bottom', message.bottom - view - 1, 1],
  ])('a second failure while the message %s', async (_name, scrolledTo, scrolls) => {
    const repository = await open(places, 2)
    repository.recordHealthDecision = async () => Promise.reject(new Error('disk'))
    await press(parts.box)
    await press(parts.button)
    await layOutMessage(saveErrorPlace)
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
    scrollTo.mockClear()
    scrolled = scrolledTo
    await waitASecond()
    await press(parts.button)
    await layOutMessage(saveErrorPlace)
    await settle()
    expect(scrollTo).toHaveBeenCalledTimes(scrolls)
  })

  it.each([
    ['the square and the message are in view', squareTop(box), 0],
    ['only the message is in view', squareTop(box) + 1, 1],
  ])('"Tick the box" while %s', async (_name, scrolledTo, scrolls) => {
    await open(places, 2)
    scrolled = scrolledTo
    await press(parts.button)
    await layOutMessage()
    await settle()
    expect(scrollTo).toHaveBeenCalledTimes(scrolls)
  })
})

describe('"Connect" ignores taps for a second after a message (RF-179)', () => {
  const notNow = id('notNow')
  const openFailing = async (scale: number) => {
    const repository = await open(phones[scale === 1 ? '100%' : '200%'], scale)
    const save = jest.fn(async (_decision: { granted: boolean }) => Promise.reject(new Error('disk')))
    repository.recordHealthDecision = save
    return { answers: () => save.mock.calls.map(([{ granted }]) => granted) }
  }
  const pass = async (ms: number) => act(async () => void jest.advanceTimersByTime(ms))

  it.each([1, 2])('at %s text a "no" that failed, then a quick tap on "Connect" with the box ticked: no "yes"', async (scale) => {
    const { answers } = await openFailing(scale)
    await press(parts.box)
    await press(notNow)
    expect(screen.getByTestId(saveErrorPlace)).toBeOnTheScreen()
    await press(parts.button)
    await pass(900)
    await press(parts.button)
    expect(answers()).toEqual([false])
    // Nothing shows that it waits, and the box stays ticked.
    expect(screen.getByTestId(parts.button)).toBeEnabled()
    expect(screen.getByTestId(parts.box)).toBeChecked()
    expect(screen.getByTestId(saveErrorPlace)).toBeOnTheScreen()
    await pass(100)
    await press(parts.button)
    expect(answers()).toEqual([false, true])
  })

  it('a second starts again with each message, also "Tick the box"', async () => {
    const { answers } = await openFailing(1)
    await press(parts.button)
    await press(parts.box)
    await press(parts.button)
    expect(answers()).toEqual([])
    await pass(1000)
    await press(parts.button)
    await press(parts.button)
    expect(answers()).toEqual([true])
    await pass(1000)
    await press(parts.button)
    expect(answers()).toEqual([true, true])
  })

  it('"Continue without agreeing" works at once after either message', async () => {
    const { answers } = await openFailing(1)
    await press(parts.button)
    expect(screen.getByTestId(parts.message)).toBeOnTheScreen()
    await press(notNow)
    expect(answers()).toEqual([false])
    await press(notNow)
    expect(answers()).toEqual([false, false])
  })
})

describe('"Connect" while a "no" is being saved (RF-179)', () => {
  const notNow = id('notNow')
  // Each save waits for the test: `finish` ends the oldest one.
  const openSlow = async () => {
    const repository = await open(phones['200%'], 2)
    const store = repository.recordHealthDecision
    const answers: boolean[] = []
    const waiting: ((works: boolean) => void)[] = []
    repository.recordHealthDecision = async (decision) => {
      answers.push(decision.granted)
      const works = await new Promise<boolean>((resolve) => waiting.push(resolve))
      if (!works) throw new Error('disk')
      return store(decision)
    }
    return { answers, finish: async (works: boolean) => act(async () => waiting.shift()?.(works)) }
  }

  it('with the box ticked: only the "no" is stored', async () => {
    const { answers, finish } = await openSlow()
    await press(parts.box)
    await press(notNow)
    await press(parts.button)
    expect(answers).toEqual([false])
    await finish(true)
    expect(answers).toEqual([false])
    expect(await screen.findByTestId('onboarding.consent.state.noConsent')).toBeOnTheScreen()
  })

  it('the "no" fails: its message shows, and "Connect" works again after the pause', async () => {
    const { answers, finish } = await openSlow()
    await press(parts.box)
    await press(notNow)
    await press(parts.button)
    await finish(false)
    expect(screen.getByTestId(saveErrorPlace)).toBeOnTheScreen()
    await waitASecond()
    // Saves run one after another, so an earlier tap would have come through here.
    expect(answers).toEqual([false])
    await press(parts.button)
    expect(answers).toEqual([false, true])
  })

  it('two quick "no" taps: "Connect" waits for both', async () => {
    const { answers, finish } = await openSlow()
    await press(parts.box)
    await press(notNow)
    await press(notNow)
    await finish(false)
    await waitASecond()
    await press(parts.button)
    expect(answers).toEqual([false, false])
    await finish(false)
    await waitASecond()
    expect(answers).toEqual([false, false])
    await press(parts.button)
    expect(answers).toEqual([false, false, true])
  })

  it('without a tick "Tick the box" still shows', async () => {
    const { answers } = await openSlow()
    await press(notNow)
    await press(parts.button)
    expect(screen.getByTestId(parts.message)).toBeOnTheScreen()
    expect(answers).toEqual([false])
  })
})

describe('agreementMessageOffset', () => {
  const content = { top: 0, bottom: 900 }

  it('stays at the top when everything fits', () => {
    expect(agreementMessageOffset({ viewHeight: 700, content, first: { top: 300, bottom: 350 }, message: { top: 358, bottom: 430 }, button: null })).toBe(0)
  })

  it('shows the square first when even the message is too tall', () => {
    expect(agreementMessageOffset({ viewHeight: 200, content, first: { top: 300, bottom: 350 }, message: { top: 358, bottom: 700 }, button: null })).toBe(292)
  })
})
