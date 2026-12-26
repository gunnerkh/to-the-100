import { act, render, screen, waitFor } from '@testing-library/react-native'
import { I18nextProvider, useTranslation } from 'react-i18next'
import { AppState, Text } from 'react-native'
import { setUpCheckIn } from './checkInTestHarness'
import { ReminderSync } from './components'
import { useLanguageRefresh } from './hooks'
import type * as AppI18n from './i18n'
import { createLanguageSetting } from './languageChoice'
import { localeFor } from './locale'
import type * as NotificationServices from './notificationServices'
import { languageChoiceKey } from './sync'

// The app's own i18n and reminder adapter. Stand-ins: secure storage, the phone's language list and the notifications.
const mockSecureItems = new Map<string, string>()
const mockPhone = { locales: [{ languageTag: 'en-GB', regionCode: 'GB' }], isStorageBroken: false }

jest.mock('expo-secure-store', () => ({
  getItem: (key: string) => mockSecureItems.get(key) ?? null,
  getItemAsync: async (key: string) => mockSecureItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    if (mockPhone.isStorageBroken) throw new Error('keychain')
    mockSecureItems.set(key, value)
  },
  deleteItemAsync: async (key: string) => void mockSecureItems.delete(key),
}))
jest.mock('expo-localization', () => ({ getLocales: () => mockPhone.locales }))

// After the stand-ins exist: the module reads the language when it loads.
const { appLanguage, i18n } = jest.requireActual<typeof AppI18n>('./i18n')
const { createExpoNotifier } = jest.requireActual<typeof NotificationServices>('./notificationServices')

const texts = {
  en: { tab: 'Progress', reminder: i18n.getFixedT('en')('notifications.checkIn.body') },
  az: { tab: i18n.getFixedT('az')('tabs.progress'), reminder: i18n.getFixedT('az')('notifications.checkIn.body') },
  ja: { tab: i18n.getFixedT('ja')('tabs.progress'), reminder: i18n.getFixedT('ja')('notifications.checkIn.body') },
}

const day = new Date(2026, 10, 30)
const Sample = () => {
  const { t, i18n: current } = useTranslation()
  const locale = localeFor(current.language, 'GB')
  return (
    <>
      <Text testID="text">{t('tabs.progress')}</Text>
      <Text testID="date">{new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(day)}</Text>
      <Text testID="number">{new Intl.NumberFormat(current.language).format(1.5)}</Text>
    </>
  )
}

const shown = () => ['text', 'date', 'number'].map((id) => screen.getByTestId(id).props.children)
const dateIn = (locale: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(day)

const startAgain = (): typeof AppI18n => {
  const started: (typeof AppI18n)[] = []
  jest.isolateModules(() => {
    started.push(jest.requireActual<typeof AppI18n>('./i18n'))
  })
  const [app] = started
  if (!app) throw new Error('The module did not load')
  return app
}

describe('changing the language (onboarding T7, NT4)', () => {
  // First, while no choice was made yet.
  it("without a choice: a change in the phone's settings is followed when the person is back, and nothing is stored", async () => {
    const appState = jest.spyOn(AppState, 'addEventListener')
    const Followed = () => {
      useLanguageRefresh(appLanguage)
      return <Sample />
    }
    await render(
      <I18nextProvider i18n={i18n}>
        <Followed />
      </I18nextProvider>,
    )
    expect(shown()[0]).toBe(texts.en.tab)
    mockPhone.locales = [{ languageTag: 'ja-JP', regionCode: 'JP' }]
    await act(async () => appState.mock.calls.forEach(([, listener]) => listener('active')))
    expect(shown()[0]).toBe(texts.ja.tab)
    expect(mockSecureItems.has(languageChoiceKey)).toBe(false)
  })

  it('a choice that could not be read at the start is read again at once, without leaving the app', async () => {
    const onLanguage = jest.fn()
    const setting = createLanguageSetting({
      store: { getItem: async () => 'az', setItem: async () => undefined },
      readNow: () => {
        throw new Error('keychain')
      },
      phoneLanguage: () => 'en',
      onLanguage,
    })
    expect(setting.language()).toBe('en')
    const Followed = () => {
      useLanguageRefresh(setting)
      return null
    }
    await render(<Followed />)
    await waitFor(() => expect(onLanguage).toHaveBeenCalledWith('az'))
    expect(setting.choice()).toBe('az')
  })

  it('changes texts, dates and numbers on the open screen at once', async () => {
    await appLanguage.choose('en')
    await render(
      <I18nextProvider i18n={i18n}>
        <Sample />
      </I18nextProvider>,
    )
    expect(shown()).toEqual([texts.en.tab, '30 November', '1.5'])
    await act(() => appLanguage.choose('az'))
    expect(shown()).toEqual([texts.az.tab, dateIn('az-GB'), '1,5'])
    await act(() => appLanguage.choose('ja'))
    expect(shown()).toEqual([texts.ja.tab, '11月30日', '1.5'])
  })

  it('a choice that can not be saved leaves the screen in the old language', async () => {
    await appLanguage.choose('en')
    await render(
      <I18nextProvider i18n={i18n}>
        <Sample />
      </I18nextProvider>,
    )
    mockPhone.isStorageBroken = true
    await act(() => expect(appLanguage.choose('az')).rejects.toThrow('keychain'))
    mockPhone.isStorageBroken = false
    expect(shown()).toEqual([texts.en.tab, '30 November', '1.5'])
  })

  it('a start after that has the choice at once, whatever the phone speaks', async () => {
    await appLanguage.choose('az')
    mockPhone.locales = [{ languageTag: 'ja-JP', regionCode: 'JP' }]
    expect(startAgain().i18n.language).toBe('az')
    mockSecureItems.delete(languageChoiceKey)
    expect(startAgain().i18n.language).toBe('ja')
  })

  it('writes reminders that already wait again, in the new language, at the same times', async () => {
    await appLanguage.choose('en')
    const waiting = new Map<string, { body: string; date: Date }>()
    const api = {
      scheduleNotificationAsync: async ({ identifier, content, trigger }: { identifier: string; content: { body: string }; trigger: { date: Date } }) =>
        void waiting.set(identifier, { body: content.body, date: trigger.date }),
      cancelScheduledNotificationAsync: async (id: string) => void waiting.delete(id),
    } as unknown as NotificationServices.ExpoNotificationsApi
    const notifier = createExpoNotifier({ api, isAndroid: false, translate: (key) => i18n.t(key) })
    const { Providers } = setUpCheckIn({ onboarding: { rhythm: { checkInTime: '20:00', reviewDay: 'sun', appLock: false } } })
    await render(
      <Providers>
        <I18nextProvider i18n={i18n}>
          <ReminderSync notifier={notifier} timeZone={() => 'Asia/Baku'} />
        </I18nextProvider>
      </Providers>,
    )
    const checkIns = () => [...waiting].filter(([id]) => id.startsWith('checkIn:'))
    const times = () => [...waiting].map(([id, { date }]) => [id, date.getTime()])
    await waitFor(() => expect(checkIns().length).toBeGreaterThan(1))
    await act(async () => undefined)
    const before = times()
    expect(new Set(checkIns().map(([, { body }]) => body))).toEqual(new Set([texts.en.reminder]))

    await act(() => appLanguage.choose('az'))
    await waitFor(() => expect(new Set(checkIns().map(([, { body }]) => body))).toEqual(new Set([texts.az.reminder])))
    expect(times()).toEqual(before)

    await act(() => appLanguage.choose('ja'))
    await waitFor(() => expect(new Set(checkIns().map(([, { body }]) => body))).toEqual(new Set([texts.ja.reminder])))
    expect(texts.az.reminder).not.toBe(texts.en.reminder)
  })
})
