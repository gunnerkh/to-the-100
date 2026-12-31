import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { defaultHealthNumberSettings } from '@tothe100/platform-storage'
import type { ReactElement } from 'react'
import { AccessibilityInfo, DeviceEventEmitter, Keyboard, ScrollView, TextInput, type HostInstance, type ScrollViewInstance } from 'react-native'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { CheckInSheet, HealthNumberEntryScreen } from './components'
import { DeletionFrame } from './components/DeletionParts'
import { FieldScrollView } from './components/FieldScrollView'
import { AppText, OnboardingFrame } from './components/OnboardingParts'
import { SnapFrame } from './components/SnapScreen/SnapFrame'
import { ReviewFrame } from './components/WeeklyReviewScreen/ReviewFrame'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// RF-176 (Halimat, 24 Dec; design README 5): the field being typed in comes into view by itself. Jest lays nothing out, so
// `phone` below stands in for one: these tests check the rule and that each screen uses it, not what a person sees.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockFontScale }),
}))

// The scroll view's edges on the screen, how far it is scrolled, and the field inside its content.
let phone = { top: 100, bottom: 500, scrolled: 0, fieldTop: 0, fieldHeight: 60 }
const fieldOnScreen = () => {
  const top = phone.top - phone.scrolled + phone.fieldTop
  return { top, bottom: top + phone.fieldHeight }
}
type Answer = (x: number, y: number, width: number, height: number) => void
type ScrollMock = { measureInWindow: (answer: Answer) => void; getInnerViewRef: () => unknown; scrollTo: ScrollViewInstance['scrollTo'] }
const scrollMock = Object.getPrototypeOf(ScrollView.prototype) as ScrollMock
const theField = { measureInWindow: (answer: Answer) => answer(0, fieldOnScreen().top, 300, phone.fieldHeight) } as unknown as HostInstance
let scrollTo: jest.SpyInstance
let focusedInput: jest.SpyInstance

beforeEach(() => {
  mockFontScale = 1
  phone = { top: 100, bottom: 500, scrolled: 0, fieldTop: 0, fieldHeight: 60 }
  jest.spyOn(scrollMock, 'measureInWindow').mockImplementation((answer) => answer(0, phone.top, 375, phone.bottom - phone.top))
  jest.spyOn(scrollMock, 'getInnerViewRef').mockReturnValue({ measureInWindow: (answer: Answer) => answer(0, phone.top - phone.scrolled, 375, 3000) })
  scrollTo = jest.spyOn(scrollMock, 'scrollTo').mockImplementation((options) => {
    if (typeof options === 'object') phone.scrolled = options.y ?? 0
  })
  scrollTo.mockClear()
  focusedInput = jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue(theField)
})
afterEach(() => jest.restoreAllMocks())

const settle = () => act(async () => undefined)
const focusField = async (testID = 'field') => {
  await fireEvent(screen.getByTestId(testID), 'focus')
  await settle()
}
// iPhone: the screen makes room, then the keyboard is there. Android: the other way round.
const layOut = async () => {
  await fireEvent(screen.getByTestId('scroll'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 375, height: phone.bottom - phone.top } } })
  await settle()
}
const keyboardIsOpen = async () => {
  await act(async () => void DeviceEventEmitter.emit('keyboardDidShow', { duration: 0, easing: 'keyboard', endCoordinates: { screenX: 0, screenY: 300, width: 375, height: 367 } }))
}
// A finger on a field, `y` below the field's own top.
const touch = async (y: number, target: HostInstance = theField) => {
  await fireEvent(screen.getByTestId('field'), 'touchStart', { target, nativeEvent: { locationY: y } })
}
const tapField = async (y: number) => {
  await touch(y)
  await focusField()
}
const keyboardTakesRoom = async (bottom: number) => {
  phone.bottom = bottom
  await layOut()
  await keyboardIsOpen()
}
const contentChanges = async () => {
  await fireEvent(screen.getByTestId('scroll'), 'contentSizeChange', 375, 3000)
  await settle()
}
const isWhole = () => fieldOnScreen().top >= phone.top && fieldOnScreen().bottom <= phone.bottom

const openPlain = async () => {
  await render(
    <FieldScrollView testID="scroll">
      <TextInput testID="field" />
    </FieldScrollView>,
  )
  await settle()
  scrollTo.mockClear()
}

describe('the rule', () => {
  it('on focus: a field below the edge comes up just far enough, a little above the edge', async () => {
    phone.fieldTop = 600
    await openPlain()
    await focusField()
    expect(fieldOnScreen().bottom).toBe(phone.bottom - 8)
  })

  it('a field in view: nothing moves, not on focus and not when the keyboard opens', async () => {
    phone.fieldTop = 100
    await openPlain()
    await focusField()
    phone.bottom = 300
    await layOut()
    await keyboardIsOpen()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('iPhone: in view at first, hidden by the keyboard: comes up when the keyboard has opened', async () => {
    phone.fieldTop = 300
    await openPlain()
    await focusField()
    expect(scrollTo).not.toHaveBeenCalled()
    phone.bottom = 250
    await keyboardIsOpen()
    expect(isWhole()).toBe(true)
  })

  it('Android: the room gets smaller only after the keyboard has opened', async () => {
    phone.fieldTop = 300
    await openPlain()
    await focusField()
    await keyboardIsOpen()
    expect(scrollTo).not.toHaveBeenCalled()
    phone.bottom = 250
    await layOut()
    expect(isWhole()).toBe(true)
  })

  it.each([1, 2])('a field above the edge comes down with its label, at text size %s', async (fontScale) => {
    mockFontScale = fontScale
    Object.assign(phone, { fieldTop: 600, scrolled: 640 })
    await openPlain()
    await focusField()
    expect(isWhole()).toBe(true)
    // One line of body text and the space under it.
    expect(fieldOnScreen().top - phone.top).toBeGreaterThanOrEqual(23 * fontScale + 8)
  })

  it('with little room the whole field goes before its label', async () => {
    Object.assign(phone, { fieldTop: 600, scrolled: 640, bottom: 170 })
    await openPlain()
    await focusField()
    expect(isWhole()).toBe(true)
  })

  it('a field taller than the room shows its end', async () => {
    Object.assign(phone, { fieldTop: 100, fieldHeight: 700 })
    await openPlain()
    await focusField()
    expect(fieldOnScreen().bottom).toBe(phone.bottom)
  })

  it('typing at the end: the screen follows as the field grows, also when it is taller than the room', async () => {
    phone.fieldTop = 300
    await openPlain()
    await focusField()
    for (let line = 0; line < 20; line += 1) {
      phone.fieldHeight += 24
      await contentChanges()
      expect(fieldOnScreen().bottom).toBeLessThanOrEqual(phone.bottom)
    }
    expect(phone.fieldHeight).toBeGreaterThan(phone.bottom - phone.top)
  })

  it('correcting the middle of a long text: the screen does not jump to the end', async () => {
    Object.assign(phone, { fieldTop: 100, fieldHeight: 700 })
    await openPlain()
    await focusField()
    scrollTo.mockClear()
    phone.scrolled = 100
    phone.fieldHeight += 24
    await contentChanges()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('Android Back closes the keyboard and the field keeps the focus: more room moves nothing', async () => {
    // Taller than the room above the keyboard, but not than the whole room.
    Object.assign(phone, { fieldTop: 300, fieldHeight: 380 })
    await openPlain()
    await layOut()
    await tapField(300)
    await keyboardTakesRoom(250)
    scrollTo.mockClear()
    phone.bottom = 500
    await layOut()
    expect(isWhole()).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  describe('a field taller than the room', () => {
    const lineHeight = 23
    const openTall = async () => {
      Object.assign(phone, { fieldTop: 50, fieldHeight: 700 })
      await openPlain()
      await layOut()
    }

    it('the tapped line is still visible once the keyboard is open: nothing moves', async () => {
      await openTall()
      await tapField(60)
      await keyboardTakesRoom(250)
      expect(scrollTo).not.toHaveBeenCalled()
    })

    it.each([1, 2])('the keyboard covers the tapped line: just far enough, with one line below it, at text size %s', async (fontScale) => {
      mockFontScale = fontScale
      await openTall()
      await tapField(300)
      expect(scrollTo).not.toHaveBeenCalled()
      await keyboardTakesRoom(250)
      const tapped = fieldOnScreen().top + 300
      expect(tapped).toBeGreaterThan(phone.top)
      expect(phone.bottom - tapped).toBeCloseTo(lineHeight * fontScale + 8)
    })

    it('the last line was tapped: the end shows', async () => {
      await openTall()
      phone.scrolled = 350
      await tapField(690)
      await keyboardTakesRoom(250)
      expect(fieldOnScreen().bottom).toBeGreaterThan(phone.top)
      expect(fieldOnScreen().bottom).toBeLessThanOrEqual(phone.bottom)
    })

    it('opened without a tap, or with a tap on something else such as "Next field": the end shows', async () => {
      await openTall()
      await focusField()
      await keyboardTakesRoom(250)
      expect(fieldOnScreen().bottom).toBe(phone.bottom)
      phone.scrolled = 0
      await touch(20, {} as HostInstance)
      await focusField()
      expect(fieldOnScreen().bottom).toBe(phone.bottom)
    })

    it('another line tapped while the field is open: that line counts when the room gets smaller', async () => {
      await openTall()
      await tapField(20)
      await touch(300)
      await keyboardTakesRoom(250)
      expect(phone.bottom - (fieldOnScreen().top + 300)).toBeCloseTo(lineHeight + 8)
    })

    it('a finger that scrolls is not a tap', async () => {
      await openTall()
      await tapField(60)
      await keyboardTakesRoom(250)
      await touch(140)
      await fireEvent(screen.getByTestId('scroll'), 'scrollBeginDrag')
      phone.scrolled = 400
      await keyboardTakesRoom(230)
      const tapped = fieldOnScreen().top + 60
      expect(tapped).toBeGreaterThan(phone.top)
      expect(tapped - phone.top).toBeCloseTo(lineHeight)
    })

    it('one touch that opens the field and then scrolls: the place it opened at counts', async () => {
      await openTall()
      await tapField(60)
      await fireEvent(screen.getByTestId('scroll'), 'scrollBeginDrag')
      phone.scrolled = 400
      await keyboardTakesRoom(250)
      expect(fieldOnScreen().top + 60 - phone.top).toBeCloseTo(lineHeight)
    })

    it('after a tap in the middle, typing at the end follows the end again', async () => {
      await openTall()
      await tapField(300)
      await keyboardTakesRoom(250)
      // Scrolled by hand to the end.
      await fireEvent(screen.getByTestId('scroll'), 'scrollBeginDrag')
      phone.scrolled += fieldOnScreen().bottom - phone.bottom
      for (let line = 0; line < 3; line += 1) {
        phone.fieldHeight += 24
        await contentChanges()
        expect(fieldOnScreen().bottom).toBe(phone.bottom)
      }
      // The old tap no longer counts: the keyboard changes, for example to emoji.
      await keyboardTakesRoom(230)
      expect(fieldOnScreen().bottom).toBe(phone.bottom)
    })
  })

  it('something else on the page grows: nothing moves', async () => {
    phone.fieldTop = 300
    await openPlain()
    await focusField()
    phone.fieldTop = 420
    await contentChanges()
    // Scrolled by hand until only the lower half of the field shows.
    phone.scrolled = 450
    await contentChanges()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('after a scroll by hand the page stays there, until the keyboard opens again', async () => {
    phone.fieldTop = 300
    await openPlain()
    await focusField()
    await fireEvent(screen.getByTestId('scroll'), 'scrollBeginDrag')
    phone.scrolled = 900
    await layOut()
    expect(scrollTo).not.toHaveBeenCalled()
    await keyboardIsOpen()
    expect(isWhole()).toBe(true)
    // Android makes the room smaller after that.
    phone.bottom = 170
    expect(isWhole()).toBe(false)
    await layOut()
    expect(isWhole()).toBe(true)
  })

  it('the keyboard opens for a field somewhere else: nothing moves', async () => {
    phone.fieldTop = 300
    await openPlain()
    await focusField()
    focusedInput.mockReturnValue({} as HostInstance)
    phone.bottom = 250
    await keyboardIsOpen()
    await layOut()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it.each([false, true])('reduced motion %s: glides or jumps', async (isReduced) => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(isReduced)
    phone.fieldTop = 600
    await openPlain()
    await focusField()
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ animated: !isReduced }))
  })
})

const noop = () => undefined
const field = <TextInput testID="field" />
const healthNumberServices = {
  loadPreferences: async () => ({ settings: defaultHealthNumberSettings, lastTypes: {} }),
  saveReading: async () => undefined,
  changeReading: async () => true,
  answerImported: async () => true,
  deleteReading: async () => undefined,
  rememberUnit: async () => undefined,
  leaveOutBloodSugar: async () => undefined,
  openDialler: async () => undefined,
}
const frames: [name: string, testID: string, element: ReactElement][] = [
  ['setup and sign-in', 'field', <OnboardingFrame key="setup" testID="frame" footer={<AppText>Footer</AppText>}>{field}</OnboardingFrame>],
  ['Snap or say', 'field', <SnapFrame key="snap" title="Add" onBack={noop} testID="snap.add">{field}</SnapFrame>],
  ['the delete flows', 'field', <DeletionFrame key="delete" dialog={null} onBack={noop} backTestID="me.deleteAccount.back" testID="me.deleteAccount">{field}</DeletionFrame>],
  [
    'the weekly review',
    'field',
    <ReviewFrame key="review" showProgress={false} progress={0} progressLabel="" stepLine={null} isLarge={false} onBack={noop} onClose={noop} footer={null} saveError={false} testID="weeklyReview.weight">
      {field}
    </ReviewFrame>,
  ],
  ['adding a health number', 'healthNumbers.add.top', <HealthNumberEntryScreen key="number" number="bloodPressure" services={healthNumberServices} onClose={noop} onHome={noop} />],
]

const comesIntoView = async (testID: string) => {
  Object.assign(phone, { fieldTop: 300, scrolled: 0 })
  scrollTo.mockClear()
  await focusField(testID)
  expect(scrollTo).not.toHaveBeenCalled()
  phone.bottom = 250
  await keyboardIsOpen()
  expect(isWhole()).toBe(true)
  expect(scrollTo).toHaveBeenCalledTimes(1)
}

describe('every screen with typing', () => {
  it.each(frames)('%s: the field comes into view above the keyboard', async (_name, testID, element) => {
    const { Providers } = setUpCheckIn()
    await render(<Providers>{element}</Providers>)
    await screen.findByTestId(testID)
    await comesIntoView(testID)
  })

  it('the weekly question in the check-in: the number comes into view above the keyboard', async () => {
    const harness = await setUpWeeklyReview({
      onboarding: {
        tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
        alcohol: 'noOrRarely',
        profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
        baseline: { ...emptyBaseline, closePeople: '3-5' },
      },
      seed: async (db) => {
        await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('typicalDay', 'mostlySitting', 't')")
      },
      now: new Date(2026, 10, 30, 15, 0),
      records: [checkInRecord('2026-11-30', { mood: 4 })],
    })
    await render(
      <harness.Providers>
        <CheckInSheet onClose={noop} onFinished={noop} onNeedHelp={noop} />
      </harness.Providers>,
    )
    await fireEvent.press(await screen.findByTestId('checkIn.catchUp.days.value'))
    await comesIntoView('checkIn.catchUp.days.input')
  })

  it('adding a health number: the scroll of the app leaves the number pad open', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss')
    const blur = jest.spyOn(TextInput.State, 'blurTextInput')
    const { Providers } = setUpCheckIn()
    await render(<Providers>{frames[4]?.[2]}</Providers>)
    await screen.findByTestId('healthNumbers.add.top')
    await comesIntoView('healthNumbers.add.top')
    expect(dismiss).not.toHaveBeenCalled()
    expect(blur).not.toHaveBeenCalled()
  })
})
