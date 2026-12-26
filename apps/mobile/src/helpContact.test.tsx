import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { createI18n, flattenKeys, supportedLanguages, translations } from '@tothe100/core-i18n'
import { Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { useState, type ReactNode } from 'react'
import { AccessibilityInfo, AppState, Linking, type AppStateStatus } from 'react-native'
import { createMemoryAiConsentGate as mockCreateGate } from './aiConsentTestHarness'
import type { AccountRow } from './accountRow'
import MeRoute from './app/(tabs)/me'
import HelpAndContactRoute from './app/help-and-contact'
import NeedHelpRoute from './app/need-help'
import { initialAppLockSnapshot, type AppLockSnapshot } from './appLock'
import { setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { supportEmailPlaceholder } from './consts'
import { AppLockContext, type AppLockContextValue } from './hooks'
import { joinCharacters, keepHelpContactWhole } from './japaneseBreaks'

// Me → Help and contact (other-screens, 1f; its test cases there). The real routes and screens run here; only the mail app,
// the browser, the clipboard, the connection and the build's addresses are fakes.

// The test renderer has no native views, so here findNodeHandle answers with the view's test ID.
jest.mock('react-native', () =>
  Object.setPrototypeOf({ findNodeHandle: (view: { props?: { testID?: string } } | null) => view?.props?.testID ?? null }, jest.requireActual('react-native')),
)

const fullConfig = { email: 'help@example.com', privacy: 'https://example.com/{language}/privacy', terms: 'https://example.com/{language}/terms' }
let mockConfig: { email?: string; privacy?: string; terms?: string } = fullConfig
jest.mock('./consts/support', () => {
  const support = jest.requireActual('./consts/support')
  return Object.defineProperties(
    { ...support },
    {
      contactEmail: { enumerable: true, get: () => support.reachableEmailFrom(mockConfig.email) },
      privacyPolicyUrl: { enumerable: true, get: () => support.webPageFrom(mockConfig.privacy) },
      termsUrl: { enumerable: true, get: () => support.webPageFrom(mockConfig.terms) },
    },
  )
})
let mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 }
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockWindow }))
let mockIsConnected = true
jest.mock('expo-network', () => ({ useNetworkState: () => ({ isConnected: mockIsConnected, isInternetReachable: mockIsConnected }) }))
const mockCopy = jest.fn(async (_text: string) => undefined)
jest.mock('./clipboard', () => ({ copyToClipboard: (text: string) => mockCopy(text) }))
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.0.0' } } }))
jest.mock('./aiConsentServices', () => ({ appAiConsentGate: () => mockCreateGate('granted') }))
jest.mock('./exportServices', () => ({ createAppExportMyData: () => jest.fn() }))
jest.mock('./snapServices', () => ({ isAppAiReadingAvailable: () => false }))
jest.mock('./onboardingServices', () => ({ appAccountGate: () => undefined, canSignIn: () => false, isSignedIn: async () => false, openAppSync: async () => null }))
let mockAccountRow: AccountRow | null = null
jest.mock('./accountRow', () => ({ accountRowFor: () => mockAccountRow }))

const lockOff: AppLockSnapshot = { ...initialAppLockSnapshot, setting: 'off' }
const lockOpen: AppLockSnapshot = { ...initialAppLockSnapshot, setting: 'on' }
const appLockControls: Omit<AppLockContextValue, 'snapshot'> = {
  setEnabled: async () => 'saveError',
  confirmIdentity: async () => true,
  checkScreenLock: async () => undefined,
}

// The lock changes in its own state, as in the app.
let setSnapshot: (snapshot: AppLockSnapshot) => void = () => undefined
let firstSnapshot = lockOff
const Lock = ({ children }: { children: ReactNode }) => {
  const [snapshot, set] = useState(firstSnapshot)
  setSnapshot = set
  return <AppLockContext.Provider value={{ ...appLockControls, snapshot }}>{children}</AppLockContext.Provider>
}
const setLock = async (snapshot: AppLockSnapshot) => {
  await act(async () => setSnapshot(snapshot))
  await settle()
}

let appStateListeners = new Set<(state: AppStateStatus) => void>()
let focus: jest.SpyInstance
let announce: jest.SpyInstance
let openUrl: jest.SpyInstance
beforeEach(() => {
  firstSnapshot = lockOff
  mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 }
  mockConfig = fullConfig
  mockIsConnected = true
  mockAccountRow = null
  mockCopy.mockReset().mockResolvedValue(undefined)
  appStateListeners = new Set()
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const changed = listener as (state: AppStateStatus) => void
    appStateListeners.add(changed)
    return { remove: () => void appStateListeners.delete(changed) }
  })
  focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockClear().mockImplementation(() => undefined)
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear().mockImplementation(() => undefined)
  openUrl = jest.spyOn(Linking, 'openURL').mockClear().mockResolvedValue(undefined)
})
afterEach(() => jest.restoreAllMocks())

// renderRouter turns fake timers on.
const settle = async () => {
  for (let round = 0; round < 5; round += 1) await act(async () => void (await jest.advanceTimersByTimeAsync(50)))
}
const press = async (testID: string) => {
  await fireEvent.press(screen.getByTestId(testID))
  await settle()
}
const appState = async (state: AppStateStatus) => {
  await act(async () => appStateListeners.forEach((listener) => listener(state)))
  await settle()
}
const comeBack = async () => {
  await appState('background')
  await appState('active')
}
const lastFocus = () => focus.mock.calls.at(-1)?.[0] as string | undefined

const openApp = async ({ at = '/help-and-contact', ...setup }: CheckInSetup & { at?: string } = {}) => {
  const app = setUpCheckIn(setup)
  const Layout = () => (
    <app.Providers>
      <Lock>
        <Stack screenOptions={{ headerShown: false }} />
      </Lock>
    </app.Providers>
  )
  await renderRouter({ _layout: Layout, me: MeRoute, 'help-and-contact': HelpAndContactRoute, 'need-help': NeedHelpRoute }, { initialUrl: at })
  await settle()
}
const own = (part: string) => `me.helpContact.${part}`
const asDrawn = { normalizer: (text: string) => text }
const { t: en } = createI18n({ language: 'en' })
const noEmailApp = en('settings.help.noEmailApp')
const addressCopied = en('settings.help.addressCopied')

describe('Email us (test cases 1 and 2)', () => {
  it.each(supportedLanguages)('%s: the mail link is the address and nothing else', async (language) => {
    await openApp({ language })
    await press(own('emailUs'))
    expect(openUrl.mock.calls).toEqual([['mailto:help@example.com']])
    expect(screen.queryByTestId(own('noEmailApp'))).toBeNull()
  })

  it('no mail app: the line under the address is announced and focus stays; it goes when a mail app opens', async () => {
    await openApp()
    openUrl.mockRejectedValueOnce(new Error('no app'))
    focus.mockClear()
    await press(own('emailUs'))
    expect(screen.getByTestId(own('noEmailApp'))).toHaveTextContent(noEmailApp)
    expect(announce.mock.calls).toEqual([[noEmailApp]])
    await comeBack()
    expect(focus).not.toHaveBeenCalled()
    await press(own('emailUs'))
    expect(screen.queryByTestId(own('noEmailApp'))).toBeNull()
  })

  it('the line goes when the person leaves the screen, and an answer that comes later says nothing', async () => {
    await openApp()
    openUrl.mockRejectedValueOnce(new Error('no app'))
    await press(own('emailUs'))
    await press(own('needHelp'))
    await press('needHelp.back')
    expect(screen.queryByTestId(own('noEmailApp'))).toBeNull()

    announce.mockClear()
    let fail = (_error: Error): void => undefined
    openUrl.mockImplementationOnce(() => new Promise((_resolve, reject) => (fail = reject)))
    await press(own('emailUs'))
    await press(own('needHelp'))
    fail(new Error('no app'))
    await settle()
    expect(announce).not.toHaveBeenCalled()
  })

  it('"Copy address" copies the whole address and says so', async () => {
    await openApp()
    await press(own('copyAddress'))
    expect(mockCopy.mock.calls).toEqual([['help@example.com']])
    expect(screen.getByTestId(own('addressCopied'))).toHaveTextContent(addressCopied)
    expect(announce.mock.calls).toEqual([[addressCopied]])
  })

  it('a copy that fails claims nothing, also after one that worked', async () => {
    await openApp()
    mockCopy.mockRejectedValueOnce(new Error('no clipboard'))
    await press(own('copyAddress'))
    expect(screen.queryByTestId(own('addressCopied'))).toBeNull()
    expect(announce).not.toHaveBeenCalled()
    await press(own('copyAddress'))
    mockCopy.mockRejectedValueOnce(new Error('no clipboard'))
    await press(own('copyAddress'))
    expect(screen.queryByTestId(own('addressCopied'))).toBeNull()
  })
})

describe('Privacy policy and Terms of use (test case 3)', () => {
  it.each(supportedLanguages)("%s: each opens its page in the app's language, with nothing added", async (language) => {
    await openApp({ language })
    await press(own('privacyPolicy'))
    await press(own('terms'))
    expect(openUrl.mock.calls).toEqual([[`https://example.com/${language}/privacy`], [`https://example.com/${language}/terms`]])
  })

  it('a browser that does not open changes nothing', async () => {
    await openApp()
    openUrl.mockRejectedValue(new Error('no browser'))
    const before = JSON.stringify(screen.toJSON())
    await press(own('terms'))
    expect(JSON.stringify(screen.toJSON())).toBe(before)
    expect(announce).not.toHaveBeenCalled()
  })

  it('no internet: both say so and open nothing; Email us and Need help? work; the line goes when it is back', async () => {
    mockIsConnected = false
    await openApp()
    for (const row of ['privacyPolicy', 'terms']) {
      expect(within(screen.getByTestId(own(row))).getByText('Needs internet')).toBeOnTheScreen()
      expect(screen.getByTestId(own(row)).props.accessibilityHint).toBe('Needs internet')
      await press(own(row))
    }
    expect(openUrl).not.toHaveBeenCalled()
    await press(own('emailUs'))
    expect(openUrl).toHaveBeenCalledTimes(1)
    await press(own('needHelp'))
    expect(screen).toHavePathname('/need-help')
    mockIsConnected = true
    await press('needHelp.back')
    await press(own('copyAddress'))
    expect(screen.queryByText('Needs internet')).toBeNull()
    expect(screen.getByTestId(own('terms')).props.accessibilityHint).toBeUndefined()
  })
})

describe('a build without real addresses (test case 4)', () => {
  it.each([undefined, supportEmailPlaceholder])('support address %j: no text about email and no email card', async (email) => {
    mockConfig = { ...fullConfig, email }
    await openApp()
    for (const part of ['beforeEmail', 'emailUs', 'copyAddress']) expect(screen.queryByTestId(own(part))).toBeNull()
    for (const part of ['needHelp', 'privacyPolicy', 'terms', 'appVersion']) expect(screen.getByTestId(own(part))).toBeOnTheScreen()
    expect(JSON.stringify(screen.toJSON())).not.toContain('.invalid')
  })

  it('a page without an address: only its row is hidden', async () => {
    mockConfig = { ...fullConfig, terms: '' }
    await openApp()
    expect(screen.queryByTestId(own('terms'))).toBeNull()
    expect(screen.getByTestId(own('privacyPolicy'))).toBeOnTheScreen()
  })

  it('nothing at all: Need help? and the version stay', async () => {
    mockConfig = {}
    await openApp()
    expect(screen.getByTestId(own('needHelp'))).toBeOnTheScreen()
    expect(screen.getByTestId(own('appVersion'))).toHaveTextContent('App version: 1.0.0')
    expect(screen.queryAllByRole('link')).toEqual([])
  })
})

describe('the row in Me (test cases 5 and 7)', () => {
  it.each([null, 'signIn', 'signOut'] as const)('account row %s: Help and contact is there, above it', async (row) => {
    mockAccountRow = row
    await openApp({ at: '/me' })
    const tree = JSON.stringify(screen.toJSON())
    expect(screen.getByTestId('tabs.me.helpAndContact')).toBeOnTheScreen()
    if (row) expect(tree.indexOf('"tabs.me.helpAndContact"')).toBeLessThan(tree.indexOf(`"tabs.me.${row}"`))
    expect([screen.queryByTestId('tabs.me.signIn'), screen.queryByTestId('tabs.me.signOut')].filter(Boolean)).toHaveLength(row ? 1 : 0)
  })

  it('with the health agreement off, so no score: the row and the whole screen', async () => {
    await openApp({ at: '/me', consent: false })
    await press('tabs.me.helpAndContact')
    for (const part of ['beforeEmail', 'needHelp', 'emailUs', 'copyAddress', 'privacyPolicy', 'terms', 'appVersion']) expect(screen.getByTestId(own(part))).toBeOnTheScreen()
  })

  it('opens the screen with focus on the title; Back goes to Me with focus on the row', async () => {
    await openApp({ at: '/me' })
    await press('tabs.me.helpAndContact')
    expect(screen).toHavePathname('/help-and-contact')
    expect(lastFocus()).toBe(own('title'))
    await press(own('back'))
    expect(screen).toHavePathname('/me')
    expect(lastFocus()).toBe('tabs.me.helpAndContact')
  })

  it('from a link, Back goes to Me', async () => {
    await openApp()
    await press(own('back'))
    expect(screen).toHavePathname('/me')
  })
})

describe('with a screen reader (test case 7)', () => {
  it('order, names and roles', async () => {
    await openApp()
    const order = ['title', 'beforeEmail', 'needHelp', 'emailUs', 'copyAddress', 'privacyPolicy', 'terms', 'appVersion'].map(own)
    const tree = JSON.stringify(screen.toJSON())
    const places = order.map((testID) => tree.indexOf(`"testID":"${testID}"`))
    expect(places).not.toContain(-1)
    expect(places).toEqual([...places].sort((a, b) => a - b))
    expect(screen.getByTestId(own('title')).props.accessibilityRole).toBe('header')
    // The test renderer counts the open hand's glyph as text.
    for (const [part, role, name] of [
      ['needHelp', 'button', /Need help\?/],
      ['emailUs', 'button', 'Email us, help@example.com'],
      ['copyAddress', 'button', 'Copy address'],
      ['privacyPolicy', 'link', 'Privacy policy'],
      ['terms', 'link', 'Terms of use'],
    ] as const) {
      expect(screen.getByRole(role, { name })).toBe(screen.getByTestId(own(part)))
    }
    expect(screen.getByTestId(own('appVersion')).props.accessibilityRole).toBeUndefined()
  })

  it.each(['emailUs', 'privacyPolicy', 'terms'])('back from what %s opened: focus is on it, once', async (part) => {
    await openApp()
    await press(own(part))
    focus.mockClear()
    await comeBack()
    await comeBack()
    expect(focus.mock.calls).toEqual([[own(part)]])
  })

  it('back from Need help?: focus is on its row', async () => {
    await openApp()
    await press(own('needHelp'))
    await press('needHelp.back')
    expect(screen).toHavePathname('/help-and-contact')
    expect(lastFocus()).toBe(own('needHelp'))
  })
})

describe('with app lock on', () => {
  it.each(['emailUs', 'privacyPolicy'])('back from what %s opened, locked: no focus until it is unlocked, then on the row, once', async (part) => {
    firstSnapshot = lockOpen
    await openApp()
    await press(own(part))
    focus.mockClear()
    await setLock({ ...lockOpen, isCovered: true })
    await appState('background')
    await setLock({ ...lockOpen, isLocked: true })
    await appState('active')
    expect(focus).not.toHaveBeenCalled()
    await setLock(lockOpen)
    expect(focus.mock.calls).toEqual([[own(part)]])
    await setLock({ ...lockOpen, isLocked: true })
    await setLock(lockOpen)
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('back within the minute: covered, not locked. No focus under the cover', async () => {
    firstSnapshot = lockOpen
    await openApp()
    await press(own('terms'))
    focus.mockClear()
    await setLock({ ...lockOpen, isCovered: true })
    await comeBack()
    expect(focus).not.toHaveBeenCalled()
    await setLock(lockOpen)
    expect(focus.mock.calls).toEqual([[own('terms')]])
  })

  it('unlocked before the app is active again (Face ID): focus waits for the app', async () => {
    firstSnapshot = lockOpen
    await openApp()
    await press(own('terms'))
    focus.mockClear()
    await setLock({ ...lockOpen, isLocked: true })
    await appState('inactive')
    await setLock(lockOpen)
    expect(focus).not.toHaveBeenCalled()
    await appState('active')
    expect(focus.mock.calls).toEqual([[own('terms')]])
  })

  it('opened from a link while locked: focus goes to the title after unlocking', async () => {
    firstSnapshot = { ...lockOpen, isLocked: true }
    await openApp()
    expect(focus).not.toHaveBeenCalled()
    await setLock(lockOpen)
    expect(focus.mock.calls).toEqual([[own('title')]])
  })
})

describe('words that stay in one piece at large text (test case 6)', () => {
  it.each([
    ['ja', 'tabs.me.helpAndContact', ['ヘルプと', 'お問い合わせ']],
    ['ja', own('emailUs'), ['メールで', '連絡する']],
    ['ja', own('privacyPolicy'), ['プライバシー', 'ポリシー']],
    ['ja', own('appVersion'), ['アプリの', 'バージョン：1.0.0']],
    ['az', own('emailUs'), ['e-poçtla']],
  ] as const)('%s, %s: a line breaks only between %j', async (language, testID, words) => {
    await openApp({ language, at: testID.startsWith('tabs') ? '/me' : '/help-and-contact' })
    const row = screen.getByTestId(testID)
    const drawn = language === 'ja' ? words.map(joinCharacters).join('') : `Bizə ${joinCharacters('e-poçtla')} yazın`
    if (testID === own('appVersion')) expect(row.props.children).toBe(drawn)
    else expect(within(row).getByText(drawn, asDrawn)).toBeOnTheScreen()
    // Read out without the joiners.
    expect(row.props.accessibilityLabel).toContain(words.join(''))
  })

  it.each([
    [390, 1, true],
    [390, 2, true],
    [360, 1, true],
    // Too narrow for お問い合わせ in one piece.
    [360, 2, false],
  ])('the Japanese title at %i wide, %i times text: kept in two words %s, and read out plain', async (width, fontScale, isKept) => {
    mockWindow = { ...mockWindow, width, fontScale }
    await openApp({ language: 'ja' })
    const title = screen.getByTestId(own('title'))
    expect(title.props.children).toBe(isKept ? `${joinCharacters('ヘルプと')}${joinCharacters('お問い合わせ')}` : 'ヘルプとお問い合わせ')
    expect(title.props.accessibilityLabel).toBe('ヘルプとお問い合わせ')
  })

  it('nothing on the screen is cut to a number of lines', async () => {
    mockConfig = { ...fullConfig, email: `${'a-long-name'.repeat(6)}@example.com` }
    await openApp({ language: 'ja' })
    expect(within(screen.getByTestId(own('emailUs'))).getByText(mockConfig.email ?? '')).toBeOnTheScreen()
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/"numberOfLines":[1-9]|ellipsizeMode/)
  })

  it('the text is the same without the joiners, and other texts are left alone', () => {
    for (const language of supportedLanguages) {
      const { t } = createI18n({ language })
      for (const key of flattenKeys(translations.en).filter((name): name is 'settings.help.appVersion' => name.startsWith('settings.help.'))) {
        const text = t(key, { version: '1.0.0' })
        expect(keepHelpContactWhole(text).replaceAll('\u2060', '')).toBe(text)
      }
    }
    expect(keepHelpContactWhole('Privacy policy')).toBe('Privacy policy')
  })
})

it.each(supportedLanguages)('%s: the text names the Need help screen as its row does', (language) => {
  const { t } = createI18n({ language })
  expect(t('settings.help.beforeEmail')).toContain(t('help.link'))
})
