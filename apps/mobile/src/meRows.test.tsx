import { render, screen } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { PrivacySection } from './components'

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))

const noop = jest.fn()
const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }
const renderRows = () =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <I18nextProvider i18n={createI18n({ language: 'en' })}>
        <PrivacySection gate={createMemoryAiConsentGate('granted')} onTurnOnAiReading={noop} onTurnOnHealthData={noop} onOpenCountry={noop} reloadKey={0} exportMyData={noop} onDeleteHealth={noop} onDeleteAccount={noop} />
      </I18nextProvider>
    </SafeAreaProvider>,
  )

// Me's card of rows (looks-2026-12-25, notes.md 32).
it.each([
  [1, 'beside'],
  [2, 'under'],
])('at %s times text, "On" stands %s its label', async (fontScale, place) => {
  mockFontScale = fontScale
  await renderRows()
  const state = await screen.findByTestId('me.privacy.healthData.on')
  const label = screen.getByText('Health information for your score')
  expect(state.parent === label.parent).toBe(place === 'beside')
})

it('a line between all rows, none above the first', async () => {
  await renderRows()
  await screen.findByTestId('me.privacy.healthData')
  const rows = screen.getByTestId('me.privacy.rows').children
  const hasLine = rows.map((row) => typeof row !== 'string' && JSON.stringify(row.props.style ?? null).includes('"borderTopWidth":1'))
  expect(hasLine).toEqual([false, ...rows.slice(1).map(() => true)])
  expect(rows.length).toBeGreaterThanOrEqual(6)
})
