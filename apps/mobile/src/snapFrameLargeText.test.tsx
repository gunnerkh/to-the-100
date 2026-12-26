import { createI18n } from '@tothe100/core-i18n'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo, ScrollView } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SignOutScreen } from './components'
import { AiConsentView } from './components/SnapScreen/AiConsentView'
import { HealthConsentUpdateView } from './components/SnapScreen/HealthConsentUpdateView'
import { HealthConsentView } from './components/SnapScreen/HealthConsentView'
import type { PauseReason } from './healthConsent'
import type { SignOutSync } from './signOutFlow'
import { onlyHereLines } from './signOutOnlyHere'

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

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }
const providersFor = (language: string) => {
  const i18n = createI18n({ language })
  return ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </SafeAreaProvider>
  )
}
const renderInApp = (element: ReactElement, language = 'az') => render(element, { wrapper: providersFor(language) })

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

// Dr. Fatima and Halimat, 23 Dec 2026 (RF-130): what scrolls, ✕ never, and nothing but the error line between box and button.
describe('the health agreement', () => {
  const doNothing = jest.fn()
  const show = async (fontScale: number, props: { reason?: PauseReason; failedAnswer?: 'yes' | 'no' } = {}) => {
    mockFontScale = fontScale
    const view = (more: typeof props) => (
      <HealthConsentView market="uk" needsAppUpdate={false} reason={null} isSaving={false} failedAnswer={null} onAgree={doNothing} onDecline={doNothing} onClose={doNothing} {...props} {...more} />
    )
    const { rerender } = await renderInApp(view({}))
    return (more: typeof props) => rerender(view(more))
  }
  const partIds = ['title', 'readMore', 'checkbox', 'agree', 'decline'].map((name) => `snap.healthConsent.${name}`)
  const scrolling = () => partIds.filter((testID) => inScroll(testID, 'snap.healthConsent'))
  const positions = (testIDs: string[]) => {
    const tree = JSON.stringify(screen.toJSON())
    return testIDs.map((testID) => tree.indexOf(`"testID":"${testID}"`))
  }
  const { scrollTo, scrollToEnd } = Object.getPrototypeOf(ScrollView.prototype) as { scrollTo: jest.Mock; scrollToEnd: jest.Mock }

  it.each([
    { fontScale: 1.5, isCountryChanged: false },
    { fontScale: 2, isCountryChanged: false },
    { fontScale: 1, isCountryChanged: true },
    { fontScale: 2, isCountryChanged: true },
  ])('at $fontScale text, country changed: $isCountryChanged: everything scrolls but ✕', async ({ fontScale, isCountryChanged }) => {
    await show(fontScale, isCountryChanged ? { reason: 'countryChanged' } : {})
    expect(scrolling()).toEqual(partIds)
    expect(screen.getAllByTestId('snap.healthConsent.close')).toHaveLength(1)
    expect(inScroll('snap.healthConsent.close', 'snap.healthConsent')).toBe(false)
  })

  it.each([1, 1.4])('at %s text, no change of country: the title, box and buttons are fixed', async (fontScale) => {
    await show(fontScale)
    expect(scrolling()).toEqual(['snap.healthConsent.readMore'])
    expect(inScroll('snap.healthConsent.close', 'snap.healthConsent')).toBe(false)
  })

  it('RF-156: the text changed: the reason comes first, and at normal text the box and buttons stay fixed', async () => {
    await show(1, { reason: 'textChanged' })
    expect(scrolling()).toEqual(['snap.healthConsent.readMore'])
    const found = positions(['title', 'changed', 'readMore'].map((name) => `snap.healthConsent.${name}`))
    expect(found).toEqual([...found].sort((a, b) => a - b))
    expect(found[0]).toBeGreaterThan(0)
    expect(screen.queryByTestId('snap.healthConsent.countryDeclineNote')).toBeNull()
  })

  it('after a change of country: the reason and the note come before the agreement', async () => {
    await show(1, { reason: 'countryChanged' })
    const found = positions(['title', 'countryChanged', 'countryDeclineNote', 'readMore', 'checkbox', 'agree', 'decline'].map((name) => `snap.healthConsent.${name}`))
    expect(found).toEqual([...found].sort((a, b) => a - b))
    expect(found[0]).toBeGreaterThan(0)
  })

  it.each([1, 2])('at %s text "Tick the box" is between the box and "Agree", and scrolled into view when it scrolls', async (fontScale) => {
    await show(fontScale)
    const scroll = screen.getByTestId('snap.healthConsent.scroll')
    scrollToEnd.mockClear()
    await act(async () => fireEvent(scroll, 'contentSizeChange', 360, 900))
    expect(scrollToEnd).not.toHaveBeenCalled()
    await press('snap.healthConsent.agree')
    const found = positions(['snap.healthConsent.checkbox', 'snap.healthConsent.tickBoxError', 'snap.healthConsent.agree'])
    expect(found).toEqual([...found].sort((a, b) => a - b))
    expect(found[0]).toBeGreaterThan(0)
    await act(async () => fireEvent(scroll, 'contentSizeChange', 360, 1000))
    expect(scrollToEnd).toHaveBeenCalledTimes(fontScale === 2 ? 1 : 0)
    expect(scrollTo).toBeDefined()
  })

  it.each([1.5, 2])('at %s text "Update the app" scrolls, but ✕, the only button without a store page, never does', async (fontScale) => {
    mockFontScale = fontScale
    await renderInApp(<HealthConsentUpdateView onClose={doNothing} />)
    expect(inScroll('snap.healthConsent.updateApp.title', 'snap.healthConsent.updateApp')).toBe(true)
    expect(inScroll('snap.healthConsent.updateApp.close', 'snap.healthConsent.updateApp')).toBe(false)
    expect(screen.getAllByTestId('snap.healthConsent.updateApp.close')).toHaveLength(1)
  })

  it.each(['yes', 'no'] as const)('a "%s" that could not be saved: the line is not between the box and "Agree", and is scrolled into view', async (failedAnswer) => {
    const update = await show(2)
    scrollToEnd.mockClear()
    await update({ failedAnswer })
    await act(async () => fireEvent(screen.getByTestId('snap.healthConsent.scroll'), 'contentSizeChange', 360, 1000))
    expect(scrollToEnd).toHaveBeenCalledTimes(1)
    const found = positions(['snap.healthConsent.checkbox', 'snap.healthConsent.agree', 'snap.healthConsent.saveError'])
    expect(found).toEqual([...found].sort((a, b) => a - b))
  })
})

// Halimat and Dr. Fatima, 23 Dec 2026 (RF-169): one layout at every text size, and nothing but one error line between
// the agreement line and its button.
describe.each([false, true])('the AI reading agreement, tick box: %s', (usesCheckbox) => {
  const doNothing = jest.fn()
  const aiConsent = (name: string) => `snap.aiConsent.${name}`
  const agreementLine = usesCheckbox ? 'checkbox' : 'statement'
  const show = async (fontScale: number) => {
    mockFontScale = fontScale
    const view = (hasSaveError: boolean) => (
      <AiConsentView isChanged usesCheckbox={usesCheckbox} decline="notNow" isSaving={false} hasSaveError={hasSaveError} onAgree={doNothing} onDecline={doNothing} onClose={doNothing} />
    )
    const { rerender } = await renderInApp(view(false))
    return () => rerender(view(true))
  }
  // Every part of the page in the order of the tree, which is the order a screen reader follows.
  const partsInOrder = () =>
    [...JSON.stringify(screen.toJSON()).matchAll(/"testID":"snap\.aiConsent\.([^"]+)"/g)].map((match) => match[1])
  const pageParts = ['title', 'changed', 'intro', ...['who', 'what', 'kept', 'lab', 'choice'].map((name) => `paragraph.${name}`), 'readMore', agreementLine]
  const { scrollToEnd } = Object.getPrototypeOf(ScrollView.prototype) as { scrollToEnd: jest.Mock }
  const layOutAgain = () => act(async () => fireEvent(screen.getByTestId(aiConsent('scroll')), 'contentSizeChange', 360, 1000))

  it.each([1, 1.3, 2])('at %s text everything scrolls in one order, and only ✕ is fixed', async (fontScale) => {
    await show(fontScale)
    expect(partsInOrder()).toEqual(['close', 'scroll', ...pageParts, 'agree', 'decline'])
    expect([...pageParts, 'agree', 'decline'].filter((name) => !inScroll(aiConsent(name), 'snap.aiConsent'))).toEqual([])
    expect(inScroll(aiConsent('close'), 'snap.aiConsent')).toBe(false)
  })

  it.each([1, 2])('at %s text the save error is between the agreement line and "Agree", and scrolled into view', async (fontScale) => {
    const failToSave = await show(fontScale)
    scrollToEnd.mockClear()
    await layOutAgain()
    expect(scrollToEnd).not.toHaveBeenCalled()
    await failToSave()
    await layOutAgain()
    expect(partsInOrder().slice(-4)).toEqual([agreementLine, 'saveError', 'agree', 'decline'])
    expect(scrollToEnd).toHaveBeenCalledTimes(1)
  })

  it('"Read more" and the way back each open a new page, so at its top', async () => {
    await show(1)
    const agreement = screen.getByTestId(aiConsent('scroll'))
    await press(aiConsent('readMore'))
    expect(agreement).not.toBeOnTheScreen()
    const more = screen.getByTestId(aiConsent('more.scroll'))
    await press(aiConsent('more.back'))
    expect(more).not.toBeOnTheScreen()
    expect(screen.getByTestId(aiConsent('scroll'))).toBeOnTheScreen()
  })

  if (!usesCheckbox) return

  it.each([1, 2])('at %s text "Tick the box" is between the box and "Agree", and scrolled into view', async (fontScale) => {
    await show(fontScale)
    scrollToEnd.mockClear()
    await press(aiConsent('agree'))
    await layOutAgain()
    expect(partsInOrder().slice(-4)).toEqual(['checkbox', 'tickBoxError', 'agree', 'decline'])
    expect(scrollToEnd).toHaveBeenCalledTimes(1)
  })

  it('shows one line at a time: "Tick the box" instead of an earlier save error', async () => {
    const failToSave = await show(1)
    await failToSave()
    await press(aiConsent('agree'))
    expect(partsInOrder().slice(-4)).toEqual(['checkbox', 'tickBoxError', 'agree', 'decline'])
  })
})

describe('other SnapFrame screens at 200% text', () => {
  // RF-210: the list of what is deleted comes before the buttons, so the first step scrolls as a whole at every size.
  it.each([
    [1, 'en', false],
    [1, 'az', false],
    [1, 'ja', false],
    [1.95, 'en', true],
    [1.95, 'az', true],
    [1.95, 'ja', true],
  ] as const)('Sign out at %s in %s: the buttons come after the whole list; the next step scrolls whole: %s', async (fontScale, language, isWhole) => {
    mockFontScale = fontScale
    await renderInApp(
      <SignOutScreen variant="signOut" openSync={async () => unsynced} onClose={jest.fn()} onWiped={jest.fn()} readOnlyHere={async () => onlyHereLines} onOpenExport={jest.fn()} />,
      language,
    )
    const names = ['title', 'phoneOnly', 'phoneOnly.review', 'phoneOnly.score', 'phoneOnly.sleep', 'phoneOnly.logs', 'phoneOnly.setup', 'phoneOnly.exportLine', 'confirm', 'cancel']
    for (const name of names) expect(inScroll(`me.signOut.${name}`, 'me.signOut')).toBe(true)
    const tree = JSON.stringify(screen.toJSON())
    const places = names.map((name) => tree.indexOf(`"testID":"me.signOut.${name}"`))
    expect(places).toEqual([...places].sort((a, b) => a - b))
    // Nothing in the list is shortened.
    expect(tree.slice(places[1], places[8])).not.toContain('numberOfLines')

    await act(async () => fireEvent.press(screen.getByTestId('me.signOut.confirm')))
    await screen.findByTestId('me.signOut.unsyncedCancel')
    expect(inScroll('me.signOut.unsyncedCancel', 'me.signOut')).toBe(isWhole)
  })
})
