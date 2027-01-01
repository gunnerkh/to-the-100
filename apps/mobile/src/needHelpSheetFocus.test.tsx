import { act, render, screen, waitFor } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { useRef, type ComponentRef, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo, TextInput } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AutoHelpSheet, type NeedHelpServices } from './components'

// The test renderer has no native views, so findNodeHandle would answer null and nothing would be focused. Here it
// answers the testID of the element itself, so each test can see which element got screen-reader focus.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (instance: { props?: { testID?: string } } | null) => instance?.props?.testID ?? null },
    jest.requireActual('react-native'),
  ),
)

// RF-35 and need-help.md 4.3 / 4.3.1: the automatic sheet is read from its line above the title, and closing it puts
// screen-reader focus back on the text the person was writing (checklist C6).

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }

const services: NeedHelpServices = {
  region: 'GB',
  platform: 'ios',
  now: () => new Date(Date.UTC(2026, 10, 30, 3, 0)),
  openUrl: jest.fn(async () => undefined),
  canMakeCalls: jest.fn(async () => true),
  // Already in memory: focus is not held for the read (need-help.md 3.1).
  savedCountryNow: () => 'GB',
  readSavedCountry: jest.fn(async () => 'GB'),
  saveCountry: jest.fn(async () => undefined),
  share: jest.fn(async () => undefined),
  copyText: jest.fn(async () => undefined),
}

const Providers = ({ children }: { children: ReactNode }) => (
  <SafeAreaProvider initialMetrics={safeAreaMetrics}>
    <I18nextProvider i18n={createI18n({ language: 'en' })}>{children}</I18nextProvider>
  </SafeAreaProvider>
)

const Sheet = ({ isOpen }: { isOpen: boolean }) => {
  const fieldRef = useRef<ComponentRef<typeof TextInput> | null>(null)
  return (
    <AutoHelpSheet services={services} isOpen={isOpen} onBackToLog={jest.fn()} kind="answer" returnFocusRef={fieldRef}>
      <TextInput ref={fieldRef} testID="answer.field" />
    </AutoHelpSheet>
  )
}

describe('the automatic Need help sheet and screen-reader focus', () => {
  let focus: jest.SpyInstance

  beforeEach(() => {
    focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  })

  afterEach(() => focus.mockRestore())

  it('opens with focus on the line above the title, so that line is read first', async () => {
    await render(<Sheet isOpen />, { wrapper: Providers })
    expect(screen.getByTestId('needHelp.auto.line')).toBeTruthy()
    expect(focus).toHaveBeenCalledWith('needHelp.auto.lineGroup')
    expect(focus).not.toHaveBeenCalledWith('answer.field')
  })

  it('closing it puts focus back on the text field, one frame after the field is shown again (RF-88)', async () => {
    const view = await render(<Sheet isOpen />, { wrapper: Providers })
    focus.mockClear()
    // Holds the frame so the test can see focus is not set in the same commit that un-hides the field.
    const frames: FrameRequestCallback[] = []
    const frame = jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback))
    await act(async () => {
      void view.rerender(<Sheet isOpen={false} />)
    })
    expect(screen.queryByTestId('needHelp.auto.line')).toBeNull()
    expect(focus).not.toHaveBeenCalledWith('answer.field')
    frame.mockRestore()
    await act(() => frames.forEach((callback) => callback(0)))
    await waitFor(() => expect(focus).toHaveBeenCalledWith('answer.field'))
  })

  it('never takes focus while it stays closed', async () => {
    await render(<Sheet isOpen={false} />, { wrapper: Providers })
    expect(focus).not.toHaveBeenCalled()
  })
})
