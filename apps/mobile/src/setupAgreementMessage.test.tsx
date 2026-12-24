import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { AccessibilityInfo, ScrollView, View } from 'react-native'
import { agreementMessageOffset, type Span } from './hooks'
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
type Places = { view: number; reach: number; box: Span; message: Span; button: Span }

const phones = {
  '100%': { scale: 1, view: 452, reach: 47, box: { top: 331, bottom: 480 }, message: { top: 488, bottom: 568 }, button: { top: 540, bottom: 592 }, showsButton: false },
  '135%': { scale: 1.35, view: 452, reach: 49, box: { top: 537, bottom: 699 }, message: { top: 707, bottom: 835 }, button: { top: 540, bottom: 592 }, showsButton: false },
  '200%': { scale: 2, view: 593, reach: 64, box: { top: 919, bottom: 1334 }, message: { top: 1342, bottom: 1612 }, button: { top: 1701, bottom: 1799 }, showsButton: true },
  '200%, "Read more" open': { scale: 2, view: 593, reach: 64, box: { top: 919, bottom: 1334 }, message: { top: 1342, bottom: 1612 }, button: { top: 2900, bottom: 2998 }, showsButton: false },
} satisfies Record<string, Places & { scale: number; showsButton: boolean }>

const { scrollTo } = Object.getPrototypeOf(ScrollView.prototype) as { scrollTo: jest.Mock }
const press = async (testID: string) => {
  await fireEvent.press(screen.getByTestId(testID))
}

type Measured = { props: { testID?: string; children?: { props?: { testID?: string } } } }
// The page is already scrolled by 40, so the content starts above the screen's edge.
const contentTop = 74 - 40

const open = async (places: Places, scale: number) => {
  mockFontScale = scale
  jest.spyOn(View.prototype as unknown as { measureInWindow: (answer: (...frame: number[]) => void) => void }, 'measureInWindow').mockImplementation(function (this: unknown, answer) {
    const { props } = this as Measured
    const name = (Object.keys(parts) as (keyof typeof parts)[]).find((part) => [props.testID, props.children?.props?.testID].includes(parts[part])) ?? (props.testID === saveErrorPlace ? 'message' : undefined)
    const span = name ? places[name] : { top: 0, bottom: 5000 }
    answer(0, contentTop + span.top, 343, span.bottom - span.top)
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
  it.each(Object.entries(phones))('at %s the square and the message come into view', async (_name, { scale, showsButton, ...places }) => {
    await open(places, scale)
    await press(parts.button)
    // Not before the message has its place.
    expect(scrollTo).not.toHaveBeenCalled()
    await layOutMessage()
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
    const [{ y, animated }] = scrollTo.mock.calls[0]
    expect(animated).toBe(true)
    expect(y).toBeLessThanOrEqual(places.box.bottom - places.reach)
    expect(y + places.view).toBeGreaterThanOrEqual(places.message.bottom)
    if (scale >= 1.5) expect(y + places.view >= places.button.bottom).toBe(showsButton)
  })

  it('a second tap brings them back after the person scrolled away', async () => {
    await open(phones['100%'], 1)
    await press(parts.button)
    await layOutMessage()
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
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
    await press(parts.button)
    await act(async () => undefined)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    await layOutMessage()
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(2))
    expect(screen.queryByTestId(saveErrorPlace)).toBeNull()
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
