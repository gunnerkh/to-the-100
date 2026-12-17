import { act, render, screen } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { NeedHelpScreen, type NeedHelpServices } from './components'
import { createSavedCountryMemory, withSavedCountryReadTiming } from './needHelp'
import { needHelpCountryKey } from './sync'

// The test renderer has no native views, so findNodeHandle answers null there and nothing would be focused: a fixed
// node lets the tests see each setAccessibilityFocus call.
jest.mock('react-native', () => Object.setPrototypeOf({ findNodeHandle: () => 42 }, jest.requireActual('react-native')))

// need-help.md 3.1 "Read once, never switch under a thumb" and T14 (e): the screen and its Call button are drawn at
// once; only screen-reader focus waits for the saved country's read, for at most 300 ms; the country never switches.

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }

const fakeServices = (change: Partial<NeedHelpServices> = {}): NeedHelpServices => ({
  region: 'GB',
  platform: 'ios',
  now: () => new Date(Date.UTC(2026, 10, 30, 3, 0)),
  openUrl: jest.fn(async () => undefined),
  canMakeCalls: jest.fn(async () => true),
  savedCountryNow: () => undefined,
  readSavedCountry: jest.fn(async () => null),
  saveCountry: jest.fn(async () => undefined),
  share: jest.fn(async () => undefined),
  copyText: jest.fn(async () => undefined),
  ...change,
})

const renderHelp = async (change: Partial<NeedHelpServices> = {}) => {
  const services = fakeServices(change)
  await render(
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={createI18n({ language: 'en' })}>
        <NeedHelpScreen services={services} onClose={jest.fn()} showUnverified />
      </I18nextProvider>
    </SafeAreaProvider>,
  )
  return services
}

// Every text and test ID on screen, in order: what a person sees, without the screen-reader flags.
const visibleContent = (): string[] => {
  const items: string[] = []
  const walk = (node: unknown): void => {
    if (node === null || node === undefined) return
    if (typeof node === 'string') {
      items.push(node)
      return
    }
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    const element = node as { props: { testID?: string }; children: unknown[] | null }
    if (element.props.testID) items.push(`#${element.props.testID}`)
    walk(element.children)
  }
  walk(screen.toJSON())
  return items
}

// On screen, whether or not a screen reader may read it yet.
const drawn = { includeHiddenElements: true }

const isHiddenFromScreenReader = (): boolean => {
  const props = screen.getByTestId('needHelp.screen', drawn).props as { accessibilityElementsHidden?: boolean; importantForAccessibility?: string }
  return props.accessibilityElementsHidden === true && props.importantForAccessibility === 'no-hide-descendants'
}

// A read that settles only when the test says so.
const pendingRead = () => {
  let settle: (value: string | null) => void = () => undefined
  const read = jest.fn(
    () =>
      new Promise<string | null>((resolve) => {
        settle = resolve
      }),
  )
  return { read, settle: (value: string | null) => settle(value) }
}

describe('Need help: screen-reader focus waits for the saved country, up to 300 ms (3.1, T14 (e))', () => {
  let focus: jest.SpyInstance

  beforeEach(() => {
    jest.useFakeTimers()
    focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  })

  afterEach(() => {
    jest.useRealTimers()
    focus.mockRestore()
  })

  it('saved country already in memory: focus goes to the title at once and nothing is read', async () => {
    const services = await renderHelp({ savedCountryNow: () => 'JP' })
    expect(focus).toHaveBeenCalledWith(42)
    expect(isHiddenFromScreenReader()).toBe(false)
    expect(services.readSavedCountry).not.toHaveBeenCalled()
    expect(screen.getByText('よりそいホットライン')).toBeTruthy()
  })

  it('read finishes early: focus moves when it finishes, before 300 ms; the screen and Call button never change', async () => {
    const { read, settle } = pendingRead()
    const services = await renderHelp({ readSavedCountry: read })
    const drawnFirst = visibleContent()

    // Drawn at once with the phone region (step 2), Call button included; only focus waits.
    expect(screen.getByTestId('needHelp.emergency.call', drawn)).toBeTruthy()
    expect(screen.getByText('Samaritans', drawn)).toBeTruthy()
    expect(isHiddenFromScreenReader()).toBe(true)
    expect(focus).not.toHaveBeenCalled()

    await act(async () => {
      jest.advanceTimersByTime(100)
      settle('JP')
    })
    expect(focus).toHaveBeenCalledTimes(1)
    expect(focus).toHaveBeenCalledWith(42)
    expect(isHiddenFromScreenReader()).toBe(false)

    // The late value is for the next open: this one still shows the region it drew first.
    expect(visibleContent()).toEqual(drawnFirst)
    expect(screen.queryByText('よりそいホットライン', drawn)).toBeNull()
    await act(async () => {
      jest.advanceTimersByTime(300)
    })
    expect(focus).toHaveBeenCalledTimes(1)
    expect(services.readSavedCountry).toHaveBeenCalledTimes(1)
  })

  it('read never finishes: focus moves at 300 ms; the screen and Call button never change', async () => {
    const { read } = pendingRead()
    await renderHelp({ readSavedCountry: read })
    const drawnFirst = visibleContent()
    expect(screen.getByTestId('needHelp.emergency.call', drawn)).toBeTruthy()

    await act(async () => {
      jest.advanceTimersByTime(299)
    })
    expect(focus).not.toHaveBeenCalled()
    expect(isHiddenFromScreenReader()).toBe(true)

    await act(async () => {
      jest.advanceTimersByTime(1)
    })
    expect(focus).toHaveBeenCalledTimes(1)
    expect(focus).toHaveBeenCalledWith(42)
    expect(isHiddenFromScreenReader()).toBe(false)
    expect(visibleContent()).toEqual(drawnFirst)
    expect(screen.getByTestId('needHelp.emergency.call')).toBeTruthy()
  })

  it('read fails: focus moves when it fails, and the phone region stays', async () => {
    await renderHelp({ readSavedCountry: jest.fn(async () => Promise.reject(new Error('keychain'))) })
    await act(async () => undefined)
    expect(focus).toHaveBeenCalledWith(42)
    expect(isHiddenFromScreenReader()).toBe(false)
    expect(screen.getByText('Samaritans')).toBeTruthy()
  })
})

// Hirao's measurement step (PR #174): the start-up read's duration, in development builds only, never the value.
describe('saved country read timing (development builds only)', () => {
  const ticking = (...times: number[]) => {
    const queue = [...times]
    return () => queue.shift() ?? 0
  }

  it('development: logs only the duration, never the value', () => {
    const log = jest.fn()
    const readNow = jest.fn(() => 'JP')
    const timed = withSavedCountryReadTiming(readNow, { isDev: true, log, clock: ticking(10, 12.34) })
    expect(timed(needHelpCountryKey)).toBe('JP')
    expect(readNow).toHaveBeenCalledWith(needHelpCountryKey)
    expect(log).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith('[needHelp] saved country read: 2.3 ms')
    expect(log.mock.calls[0][0]).not.toMatch(/JP/)
  })

  it('development: a failed read logs its duration and still throws, so memory stays unknown', () => {
    const log = jest.fn()
    const timed = withSavedCountryReadTiming(
      () => {
        throw new Error('keychain JP')
      },
      { isDev: true, log, clock: ticking(0, 5) },
    )
    const memory = createSavedCountryMemory({ getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined }, timed)
    expect(memory.now()).toBeUndefined()
    expect(log).toHaveBeenCalledWith('[needHelp] saved country read failed: 5.0 ms')
  })

  it('release: the read is used as is, with no timing and no log', () => {
    const log = jest.fn()
    const clock = jest.fn(() => 0)
    const readNow = (key: string) => (key ? 'AZ' : null)
    const timed = withSavedCountryReadTiming(readNow, { isDev: false, log, clock })
    expect(timed).toBe(readNow)
    expect(timed(needHelpCountryKey)).toBe('AZ')
    expect(log).not.toHaveBeenCalled()
    expect(clock).not.toHaveBeenCalled()
  })
})
