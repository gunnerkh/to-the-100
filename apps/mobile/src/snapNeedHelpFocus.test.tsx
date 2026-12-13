import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { setUpCheckIn } from './checkInTestHarness'
import { MealLogProvider, SnapScreen } from './components'
import { createFakeAiExtractClient, type FakeScenario } from './fakeAiExtractClient'
import type { SnapServices } from './hooks'
import type { MealLogStore } from './mealLogStore'
import { fakeNeedHelpServices } from './needHelpTestHarness'

// The test renderer has no native views, so findNodeHandle would answer null and nothing would be focused. Here it
// answers the testID of the element itself, so each test can see which element got screen-reader focus.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (instance: { props?: { testID?: string } } | null) => instance?.props?.testID ?? null },
    jest.requireActual('react-native'),
  ),
)

jest.mock('expo-network', () => ({
  useNetworkState: () => ({ isConnected: true, isInternetReachable: true }),
}))

// React Native's Jest setup reports a font scale of 2; these tests use the default text size.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

// RF-88 (T-SP2) and need-help.md 4.3.1: closing the automatic Need help sheet over Snap or say puts screen-reader focus
// back where the person was, not at the top of the screen.

const mealLogStore: MealLogStore = {
  loadDays: async () => [],
  addLog: async () => {
    throw new Error('Nothing is saved in these tests')
  },
}

const renderSnap = async (scenario: FakeScenario, startWith: 'choose' | 'voice') => {
  const { Providers } = setUpCheckIn({})
  let ids = 0
  const services: SnapServices = {
    isAvailable: true,
    client: createFakeAiExtractClient({ delayMs: 0, scenario, now: () => new Date(2026, 10, 30, 15, 0) }),
    capture: { takePhoto: jest.fn(), choosePhoto: jest.fn(), openSettings: jest.fn(async () => undefined) },
    consent: createMemoryAiConsentGate(),
    timeZone: 'Asia/Baku',
    newId: () => `item-${(ids += 1)}`,
  }
  await render(
    <Providers>
      <MealLogProvider openStore={async () => mealLogStore}>
        <SnapScreen
          services={services}
          needHelpServices={fakeNeedHelpServices()}
          startWith={startWith}
          onClose={jest.fn()}
          onChooseFoods={jest.fn()}
          onSeePlus={jest.fn()}
          onSaved={jest.fn()}
        />
      </MealLogProvider>
    </Providers>,
  )
}

const sayIt = async (text: string) => {
  await fireEvent.changeText(await screen.findByTestId('snap.voice.field'), text)
  await fireEvent.press(screen.getByTestId('snap.voice.continue'))
}

describe('Snap or say: focus after the automatic Need help sheet closes', () => {
  let focus: jest.SpyInstance

  beforeEach(() => {
    focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  })

  afterEach(() => focus.mockRestore())

  it('voice: "Back to my log" puts focus back on the voice field', async () => {
    await renderSnap('auto', 'voice')
    await sayIt('Two beers with friends. I want to kill myself')
    expect(await screen.findByTestId('needHelp.auto.line')).toBeTruthy()
    focus.mockClear()
    await act(async () => {
      await fireEvent.press(screen.getByTestId('needHelp.auto.back'))
    })
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
    await waitFor(() => expect(focus).toHaveBeenCalledWith('snap.voice.field'))
  })

  it('"Type it": ✕ on the sheet puts focus back on "Add an item", where the typed item came from', async () => {
    await renderSnap('couldNotRead', 'voice')
    await sayIt('lentil soup')
    await fireEvent.press(await screen.findByTestId('snap.failed.typeIt'))
    await fireEvent.changeText(screen.getByTestId('snap.add.field'), 'soup, I want to hurt myself')
    await fireEvent.press(screen.getByTestId('snap.add.add'))
    expect(await screen.findByTestId('needHelp.auto.line')).toBeTruthy()
    focus.mockClear()
    await act(async () => {
      await fireEvent.press(screen.getByTestId('needHelp.close'))
    })
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
    await waitFor(() => expect(focus).toHaveBeenCalledWith('snap.confirm.add'))
  })
})
