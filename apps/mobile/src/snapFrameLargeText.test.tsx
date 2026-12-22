import { createI18n } from '@tothe100/core-i18n'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo, ScrollView } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SignOutScreen } from './components'
import { AiConsentView } from './components/SnapScreen/AiConsentView'
import type { SignOutSync } from './signOutFlow'

// The test renderer has no native views, so here findNodeHandle answers whether there is a view to give focus to.
jest.mock('react-native', () =>
  Object.setPrototypeOf({ findNodeHandle: (instance: unknown) => (instance ? 1 : null) }, jest.requireActual('react-native')),
)

// Other-screens 3, "Large text" (Halimat, 22 Dec): from 150% nothing on the mismatch screen is sticky.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))

const i18n = createI18n({ language: 'az' })
const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }
const Providers = ({ children }: { children: ReactNode }) => (
  <SafeAreaProvider initialMetrics={metrics}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </SafeAreaProvider>
)
const renderInApp = (element: ReactElement) => render(element, { wrapper: Providers })

const sync = (signOut: () => Promise<unknown>) => ({ signOut, wipe: async () => undefined }) as unknown as SignOutSync
const unsynced = sync(async () => ({ pending: 2, stuck: 1, healthErasePending: false, heldOnPhone: false }))
const offline = sync(async () => Promise.reject(new Error('offline')))

const press = async (testID: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(testID))
  })
}

const renderSignOut = (variant: 'signOut' | 'accountMismatch', openSync = unsynced) =>
  renderInApp(<SignOutScreen variant={variant} openSync={async () => openSync} onClose={jest.fn()} onWiped={jest.fn()} onSignInEarlier={jest.fn()} onNeedHelp={jest.fn()} />)

const toConfirm = ['me.accountMismatch.deleteData']
const toEnd = [...toConfirm, 'me.accountMismatch.deleteConfirm']
const steps = [
  { step: 'first', taps: [], openSync: unsynced, texts: ['body'], buttons: ['signInEarlier', 'deleteData'] },
  { step: 'confirm delete', taps: toConfirm, openSync: unsynced, texts: ['body'], buttons: ['deleteConfirm', 'deleteCancel'] },
  { step: 'unsynced', taps: toEnd, openSync: unsynced, texts: ['body', 'stuckLine'], buttons: ['unsyncedSignIn', 'anyway', 'unsyncedCancel'] },
  { step: 'failed', taps: toEnd, openSync: offline, texts: ['failed'], buttons: ['failedRetry', 'failedCancel'] },
]

const id = (name: string) => `me.accountMismatch.${name}`
const inScroll = (testID: string, frame = 'me.accountMismatch') => within(screen.getByTestId(`${frame}.scroll`)).queryByTestId(testID) !== null
// The order of the tree is the order a screen reader follows.
const order = (names: readonly string[]) => {
  const tree = JSON.stringify(screen.toJSON())
  return [...names].sort((a, b) => tree.indexOf(`"testID":"${id(a)}"`) - tree.indexOf(`"testID":"${id(b)}"`))
}

let focus: jest.SpyInstance

beforeEach(() => {
  mockFontScale = 1
  focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  focus.mockClear()
})

afterEach(() => jest.restoreAllMocks())

describe.each(steps)('the mismatch screen, $step', ({ taps, openSync, texts, buttons }) => {
  const parts = ['title', 'needHelp', ...texts, ...buttons]
  const show = async (fontScale: number) => {
    mockFontScale = fontScale
    await renderSignOut('accountMismatch', openSync)
    for (const tap of taps) await press(tap)
  }

  it.each([1.5, 2])('at %s text the title, Need help?, the text and the buttons scroll together', async (fontScale) => {
    await show(fontScale)
    expect(parts.filter((name) => !inScroll(id(name)))).toEqual([])
  })

  it.each([1, 1.4])('at %s text the title and the buttons stay fixed', async (fontScale) => {
    await show(fontScale)
    expect(parts.filter((name) => inScroll(id(name)))).toEqual(['needHelp', ...texts])
  })

  it('the screen reader order and the focus on the title are the same at both sizes', async () => {
    await show(1)
    expect(order([...parts].reverse())).toEqual(parts)
    const focused = focus.mock.calls.length
    expect(focused).toBeGreaterThan(taps.length)
    await screen.unmount()
    focus.mockClear()
    await show(2)
    expect(order([...parts].reverse())).toEqual(parts)
    expect(focus).toHaveBeenCalledTimes(focused)
  })
})

describe('a new step of the mismatch screen', () => {
  // Jest's ScrollView mock keeps one shared `scrollTo` on its base class.
  const { scrollTo } = Object.getPrototypeOf(ScrollView.prototype) as { scrollTo: jest.Mock }

  it.each([
    { fontScale: 2, title: 'starts at the top when everything scrolls', calls: [[{ y: 0, animated: false }]] },
    { fontScale: 1, title: 'is not moved when the buttons are fixed', calls: [] },
  ])('$title', async ({ fontScale, calls }) => {
    mockFontScale = fontScale
    await renderSignOut('accountMismatch')
    scrollTo.mockClear()
    await press(id('deleteData'))
    expect(scrollTo.mock.calls).toEqual(calls)
  })
})

describe('other SnapFrame screens at 200% text', () => {
  it('the AI reading consent keeps its agreement line and buttons fixed', async () => {
    mockFontScale = 2
    const doNothing = jest.fn()
    await renderInApp(
      <AiConsentView isChanged={false} usesCheckbox={false} decline="notNow" isSaving={false} hasSaveError={false} onAgree={doNothing} onDecline={doNothing} onClose={doNothing} />,
    )
    const scroll = within(screen.getByTestId('snap.aiConsent.scroll'))
    expect(screen.getByTestId('snap.aiConsent.agree')).toBeOnTheScreen()
    expect(scroll.queryByTestId('snap.aiConsent.agree')).toBeNull()
    expect(scroll.queryByTestId('snap.aiConsent.title')).toBeNull()
  })

  it('Sign out keeps its fixed title and buttons', async () => {
    mockFontScale = 2
    await renderSignOut('signOut')
    expect(inScroll('me.signOut.body', 'me.signOut')).toBe(true)
    expect(inScroll('me.signOut.title', 'me.signOut')).toBe(false)
    expect(inScroll('me.signOut.confirm', 'me.signOut')).toBe(false)
  })
})
