import { act, render, screen, within } from '@testing-library/react-native'
import { az, createI18n, en, ja } from '@tothe100/core-i18n'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo } from 'react-native'
import { HealthNumbersToastHost, healthNumbersToast, NotSavedToastHost } from './components'
import { notSavedToastDurationMs, notSavedToastReadDelayMs, toastDurationMs } from './consts'
import { notSavedToast } from './notSavedToast'

// The toast after a page closed on a refused save (RF-250, design README 7.1).

let read: jest.SpyInstance
let readAtOnce: jest.SpyInstance
beforeEach(() => {
  jest.useFakeTimers()
  read = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => undefined)
  readAtOnce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
  // React Native's own mocks keep their calls.
  read.mockClear()
  readAtOnce.mockClear()
})
afterEach(async () => {
  await act(async () => {
    notSavedToast.dismiss()
    healthNumbersToast.dismiss()
    healthNumbersToast.setBottom(null)
  })
  jest.useRealTimers()
  jest.restoreAllMocks()
})

const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms))
const show = (reason: Parameters<typeof notSavedToast.show>[0]) => act(async () => notSavedToast.show(reason))
const renderHost = async (language: 'en' | 'az' | 'ja' = 'en') => {
  await render(
    <I18nextProvider i18n={createI18n({ language })}>
      <HealthNumbersToastHost />
      <NotSavedToastHost />
    </I18nextProvider>,
  )
}
const texts = { en, az, ja }

it.each((['en', 'az', 'ja'] as const).flatMap((language) => (['healthOff', 'agreementNeeded', 'updateFirst'] as const).map((reason) => [language, reason] as const)))(
  '%s, %s: its own text, which can wrap',
  async (language, reason) => {
    await renderHost(language)
    expect(screen.queryByTestId('notSaved.toast')).toBeNull()
    await show(reason)
    const text = within(screen.getByTestId('notSaved.toast')).getByText(texts[language].common.notSaved[reason])
    expect(text.props.numberOfLines).toBeUndefined()
  },
)

it('stays 10 seconds, not 4', async () => {
  await renderHost()
  await show('healthOff')
  await wait(toastDurationMs)
  await wait(notSavedToastDurationMs - toastDurationMs - 1)
  expect(screen.getByTestId('notSaved.toast')).toBeOnTheScreen()
  await wait(1)
  expect(screen.queryByTestId('notSaved.toast')).toBeNull()
})

it('is read once, after the next page has the focus, and never by a live region too', async () => {
  await renderHost()
  await show('healthOff')
  expect(screen.getByTestId('notSaved.toast').props.accessibilityLiveRegion).toBe('none')
  await wait(notSavedToastReadDelayMs - 1)
  expect(read).not.toHaveBeenCalled()
  await wait(notSavedToastDurationMs)
  expect(read.mock.calls).toEqual([[en.common.notSaved.healthOff, { queue: true }]])
  expect(readAtOnce).not.toHaveBeenCalled()
})

it('the same reason again is read again, with its full time', async () => {
  await renderHost()
  await show('healthOff')
  await wait(9000)
  await show('healthOff')
  await wait(9000)
  expect(screen.getByTestId('notSaved.toast')).toBeOnTheScreen()
  expect(read).toHaveBeenCalledTimes(2)
})

it('the newer of this one and "Reading saved." shows, never both', async () => {
  await renderHost()
  await act(async () => healthNumbersToast.show('healthNumbers.entry.saved'))
  await show('healthOff')
  expect([screen.queryByTestId('home.toast.healthNumbers'), screen.queryByTestId('notSaved.toast') !== null]).toEqual([null, true])
  await act(async () => healthNumbersToast.show('healthNumbers.entry.saved'))
  expect([screen.queryByTestId('home.toast.healthNumbers') !== null, screen.queryByTestId('notSaved.toast')]).toEqual([true, null])
})

it.each(['while it shows', 'between the two'])('another account: the screens are mounted anew, and nothing of the old one shows (%s)', async (when) => {
  await renderHost()
  if (when === 'while it shows') await show('healthOff')
  await screen.unmount()
  if (when === 'between the two') await show('healthOff')
  await renderHost()
  expect(screen.queryByTestId('notSaved.toast')).toBeNull()
  await wait(notSavedToastDurationMs)
  expect(read).not.toHaveBeenCalled()
})

it.each(['while it shows', 'between the two'])('"Reading saved." goes with the old account too (%s)', async (when) => {
  const say = () => act(async () => healthNumbersToast.show('healthNumbers.entry.saved'))
  await renderHost()
  if (when === 'while it shows') await say()
  await screen.unmount()
  if (when === 'between the two') await say()
  await renderHost()
  expect(screen.queryByTestId('home.toast.healthNumbers')).toBeNull()
})

it('stands above a button at the bottom, as "Reading saved." does', async () => {
  await renderHost()
  await act(async () => healthNumbersToast.setBottom(120))
  await show('healthOff')
  expect(screen.getByTestId('notSaved.toast')).toHaveStyle({ bottom: 120 })
})
