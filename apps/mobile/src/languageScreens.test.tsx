import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { createI18n, type SupportedLanguage } from '@tothe100/core-i18n'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo, StyleSheet } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { LanguageButton, LanguageScreen } from './components'
import { createLanguageSetting } from './languageChoice'
import { languageChoiceKey, lengthUnitKey, weightUnitKey } from './sync'
import { createMemoryUnits } from './unitTestHarness'

// The language on onboarding screen 1 and in Me (docs/design/language-and-units.md; step 1, 1c).

let mockScreen = { fontScale: 1, width: 390, scheme: 'light' as 'light' | 'dark' }
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockScreen.width, height: 844, scale: 3, fontScale: mockScreen.fontScale }),
}))
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockScreen.scheme }))

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }

const setUp = ({ phone = 'en', stored }: { phone?: SupportedLanguage; stored?: SupportedLanguage } = {}) => {
  const items = new Map<string, string>(stored ? [[languageChoiceKey, stored]] : [])
  const storage = { isBroken: false }
  const i18n = createI18n({ language: stored ?? phone })
  const setting = createLanguageSetting({
    store: {
      getItem: async (key) => items.get(key) ?? null,
      setItem: async (key, value) => {
        if (storage.isBroken) throw new Error('keychain')
        items.set(key, value)
      },
    },
    readNow: (key) => items.get(key) ?? null,
    phoneLanguage: () => phone,
    onLanguage: (language) => void i18n.changeLanguage(language),
  })
  return { items, storage, i18n, setting, units: createMemoryUnits() }
}
type App = ReturnType<typeof setUp>

const show = ({ i18n, setting, units }: App, place: 'window' | 'me', onDone = jest.fn()) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <I18nextProvider i18n={i18n}>
        {place === 'window' ? <LanguageButton setting={setting} /> : <LanguageScreen setting={setting} units={units.setting} onDone={onDone} />}
      </I18nextProvider>
    </SafeAreaProvider>,
  )

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))
const languages = ['en', 'az', 'ja'] as const
const ticked = () => languages.filter((language) => screen.getByTestId(`language.answer.${language}`).props.accessibilityState.selected)

let announce: jest.SpyInstance
beforeEach(() => {
  mockScreen = { fontScale: 1, width: 390, scheme: 'light' }
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockClear().mockImplementation(() => undefined)
})
afterEach(() => jest.restoreAllMocks())

describe.each(['window', 'me'] as const)('the three answers (%s)', (place) => {
  const open = async (app: App) => {
    await show(app, place)
    if (place === 'window') await press('onboarding.welcome.language')
  }

  it('are in their own languages, each with its own voice, and the one in use is ticked', async () => {
    await open(setUp({ phone: 'ja' }))
    const names = { en: 'English', az: 'Azərbaycanca', ja: '日本語' }
    languages.forEach((language) => {
      const answer = screen.getByTestId(`language.answer.${language}`)
      expect(within(answer).getByText(names[language])).toBeOnTheScreen()
      expect(answer.props.accessibilityLanguage).toBe(language)
      expect(answer.props.accessibilityRole).toBe('radio')
    })
    expect(ticked()).toEqual(['ja'])
  })

  it('a tap saves, changes the app at once, and the title is read in the new language', async () => {
    const app = setUp()
    await open(app)
    await press('language.answer.az')
    await waitFor(() => expect(app.i18n.language).toBe('az'))
    expect(app.items.get(languageChoiceKey)).toBe('az')
    const title = app.i18n.getFixedT('az')(place === 'window' ? 'onboarding.welcome.title' : 'settings.language.title')
    expect(announce.mock.calls).toEqual([[title, { queue: true }]])
  })

  it('a tap on the ticked one is stored too, without reading anything', async () => {
    const app = setUp()
    await open(app)
    await press('language.answer.en')
    await waitFor(() => expect(app.items.get(languageChoiceKey)).toBe('en'))
    expect(announce).not.toHaveBeenCalled()
  })

  it('that can not be saved: the old language stays, on the screen and ticked, and the line says so; the next tap works', async () => {
    const app = setUp()
    const errorID = place === 'window' ? 'language.window.saveError' : 'me.language.saveError'
    await open(app)
    app.storage.isBroken = true
    await press('language.answer.az')
    expect(await screen.findByTestId(errorID)).toHaveTextContent(/That wasn't saved\. Try again\.$/)
    expect(app.i18n.language).toBe('en')
    expect(ticked()).toEqual(['en'])
    expect(announce).not.toHaveBeenCalled()

    app.storage.isBroken = false
    await press('language.answer.az')
    await waitFor(() => expect(app.i18n.language).toBe('az'))
    expect(screen.queryByTestId(errorID)).toBeNull()
  })
})

describe('the button on onboarding screen 1', () => {
  it('says the language in words, and its window closes after a choice', async () => {
    const app = setUp()
    await show(app, 'window')
    const button = () => screen.getByTestId('onboarding.welcome.language')
    expect(button().props.accessibilityLabel).toBe('Language: English')
    expect(screen.queryByTestId('language.window')).toBeNull()
    await press('onboarding.welcome.language')
    await press('language.answer.ja')
    await waitFor(() => expect(screen.queryByTestId('language.window')).toBeNull())
    expect(button()).toHaveTextContent(/日本語/)
    expect(button().props.accessibilityLabel).toBe('言語：日本語')
  })

  it('Close stores nothing, so the app still follows the phone', async () => {
    const app = setUp()
    await show(app, 'window')
    await press('onboarding.welcome.language')
    await press('language.window.close')
    expect(screen.queryByTestId('language.window')).toBeNull()
    expect(app.setting.choice()).toBeNull()
    expect(app.items.size).toBe(0)
  })

  it.each([
    ['works', false],
    ['fails', true],
  ])('closed during a slow save that then %s: a window opened since stays open and says nothing', async (_name, isBroken) => {
    const app = setUp()
    let endSave: () => void = () => undefined
    const { choose } = app.setting
    app.setting.choose = async (language) => {
      await new Promise<void>((resolve) => (endSave = resolve))
      await choose(language)
    }
    await show(app, 'window')
    await press('onboarding.welcome.language')
    await press('language.answer.az')
    await press('language.window.close')
    await press('onboarding.welcome.language')
    app.storage.isBroken = isBroken
    await act(async () => endSave())

    expect(screen.getByTestId('language.window.close')).toBeOnTheScreen()
    expect(screen.queryByTestId('language.window.saveError')).toBeNull()
    expect(app.i18n.language).toBe(isBroken ? 'en' : 'az')
    // A change is still read.
    expect(announce).toHaveBeenCalledTimes(isBroken ? 0 : 1)
  })

  it('opens without an old message', async () => {
    const app = setUp()
    app.storage.isBroken = true
    await show(app, 'window')
    await press('onboarding.welcome.language')
    await press('language.answer.az')
    await screen.findByTestId('language.window.saveError')
    await press('language.window.close')
    await press('onboarding.welcome.language')
    expect(screen.queryByTestId('language.window.saveError')).toBeNull()
  })
})

describe('Me → Language', () => {
  it('has the title of both choices; Back leaves once', async () => {
    const onDone = jest.fn()
    await show(setUp(), 'me', onDone)
    expect(screen.getByTestId('me.language.title')).toHaveTextContent('Language and units')
    await press('me.language.back')
    await press('me.language.back')
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('only the last of two quick taps counts', async () => {
    const app = setUp()
    await show(app, 'me')
    await act(async () => {
      void fireEvent.press(screen.getByTestId('language.answer.az'))
      void fireEvent.press(screen.getByTestId('language.answer.ja'))
    })
    await waitFor(() => expect(app.i18n.language).toBe('ja'))
    expect(ticked()).toEqual(['ja'])
    expect(announce).toHaveBeenCalledTimes(1)
  })
})

describe.each(languages)('195%% text in %s', (language) => {
  it.each([
    [390, 'light'],
    [360, 'light'],
    [360, 'dark'],
  ] as const)('%s wide, %s: no text is cut, and Close is last', async (width, scheme) => {
    mockScreen = { fontScale: 1.95, width, scheme }
    const app = setUp({ stored: language })
    const window = await show(app, 'window')
    await press('onboarding.welcome.language')
    const texts = [...screen.getAllByText(/./), ...within(screen.getByTestId('onboarding.welcome.language', { includeHiddenElements: true })).getAllByText(/./, { includeHiddenElements: true })]
    texts.forEach((text) => {
      expect(text.props.numberOfLines).toBeUndefined()
      expect(StyleSheet.flatten(text.props.style).height).toBeUndefined()
    })
    expect(screen.getAllByRole('button').at(-1)?.props.testID).toBe('language.window.close')
    await window.unmount()
    await show(app, 'me')
    screen.getAllByText(/./).forEach((text) => expect(text.props.numberOfLines).toBeUndefined())
  })
})

// language-and-units.md 5: the units under the language, each tap saved at once.
describe('the units in Me', () => {
  const unitIDs = ['weight.kg', 'weight.lb', 'length.cm', 'length.ftIn'] as const
  const tickedUnits = () => unitIDs.filter((id) => screen.getByTestId(`me.language.${id}`).props.accessibilityState.selected)

  it('start with the units of the phone region, and a tap saves the unit and ticks it', async () => {
    const app = setUp()
    await show(app, 'me')
    expect(tickedUnits()).toEqual(['weight.kg', 'length.cm'])
    await press('me.language.weight.lb')
    await waitFor(() => expect(tickedUnits()).toEqual(['weight.lb', 'length.cm']))
    await press('me.language.length.ftIn')
    await waitFor(() => expect(tickedUnits()).toEqual(['weight.lb', 'length.ftIn']))
    expect(Object.fromEntries(app.units.items)).toEqual({ [weightUnitKey]: 'lb', [lengthUnitKey]: 'ftIn' })
    expect(announce).not.toHaveBeenCalled()
  })

  it('that can not be saved: the old unit stays, and the line says so', async () => {
    const app = setUp()
    await show(app, 'me')
    app.units.storage.isBroken = true
    await press('me.language.weight.lb')
    expect(await screen.findByTestId('me.language.weight.saveError')).toHaveTextContent(/That wasn't saved\. Try again\.$/)
    expect(screen.queryByTestId('me.language.length.saveError')).toBeNull()
    expect(tickedUnits()).toEqual(['weight.kg', 'length.cm'])
  })

  it('are read in words', async () => {
    await show(setUp(), 'me')
    expect(unitIDs.map((id) => screen.getByTestId(`me.language.${id}`).props.accessibilityLabel)).toEqual(['kilograms', 'pounds', 'centimetres', 'feet and inches'])
  })
})
