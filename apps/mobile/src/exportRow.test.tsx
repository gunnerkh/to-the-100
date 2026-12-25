import { createI18n } from '@tothe100/core-i18n'
import { act, fireEvent, render as renderView, screen, waitFor } from '@testing-library/react-native'
import { useEffect, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { PlaceholderScreen, PrivacySection } from './components'
import { spacing } from './consts'
import { createExportMyData, type ExportDocument, type ExportMyData, type ExportMyDataDeps } from './exportFlow'
import { requestExportRowFocus } from './exportRowFocus'
import { AppLockContext, useExportMyData, useExportRowFocus, type AppLockContextValue, type ExportRowFocus } from './hooks'

// The test renderer has no native views, so findNodeHandle answers null there and nothing would be focused: a fixed
// node lets the tests see each setAccessibilityFocus call.
jest.mock('react-native', () => Object.setPrototypeOf({ findNodeHandle: () => 42 }, jest.requireActual('react-native')))

// Me → Privacy and data → "Export my data" (PD4; other-screens "Export my data", Halimat, signed off by Dr. Fatima
// H1-H6): one row, the "not protected" notice always shown, "Preparing your file…" while the file is built, a calm
// failure line with "Try again", app lock first with its own reason line.

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }

const providersFor = (language: string) => {
  const i18n = createI18n({ language })
  return ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </SafeAreaProvider>
  )
}

const deferred = <T,>() => {
  let resolve: (value: T) => void = () => undefined
  let reject: (error: Error) => void = () => undefined
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

const document = {} as ExportDocument

type Fakes = {
  confirmIdentity: jest.Mock<Promise<boolean>>
  buildDocument: jest.Mock<Promise<ExportDocument>>
  writeFile: jest.Mock<Promise<string>>
  share: jest.Mock<Promise<void>>
  closeShare: jest.Mock<void>
  endAbandonedShare: jest.Mock<Promise<boolean>>
  folderClears: jest.Mock<number>
  removeFile: jest.Mock<Promise<void>>
}

const fakes = (overrides: Partial<Fakes> = {}): Fakes => ({
  confirmIdentity: jest.fn(async () => true),
  buildDocument: jest.fn(async () => document),
  writeFile: jest.fn(async (name: string) => `file:///cache/export/${name}`),
  share: jest.fn(async () => undefined),
  closeShare: jest.fn(),
  endAbandonedShare: jest.fn(async () => false),
  folderClears: jest.fn(() => 0),
  removeFile: jest.fn(async () => undefined),
  ...overrides,
})

const gate: ExportMyDataDeps['gate'] = { state: () => 'open', onChange: () => () => undefined, run: (work) => work(new AbortController().signal) }

const exportWith = (deps: Fakes): ExportMyData => createExportMyData({ ...deps, gate, now: () => new Date(2026, 11, 3, 9, 0) })

type SectionOptions = { language?: string; reloadKey?: number; focusExportRequest?: number; onScrollTo?: (y: number) => void }

const sectionFor = (exportMyData: ExportMyData, { reloadKey = 0, focusExportRequest = 0, onScrollTo }: SectionOptions = {}) => (
  <PrivacySection
    gate={createMemoryAiConsentGate('granted')}
    onTurnOnAiReading={jest.fn()}
    onTurnOnHealthData={jest.fn()}
    reloadKey={reloadKey}
    onOpenCountry={jest.fn()}
    onDeleteHealth={jest.fn()}
    onDeleteAccount={jest.fn()}
    exportMyData={exportMyData}
    focusExportRequest={focusExportRequest}
    onScrollTo={onScrollTo}
  />
)

const renderSection = async (exportMyData: ExportMyData, options: SectionOptions = {}) => {
  const view = await renderView(sectionFor(exportMyData, options), { wrapper: providersFor(options.language ?? 'en') })
  await screen.findByTestId('me.privacy.export')
  return view
}

const hasSpinner = () => JSON.stringify(screen.toJSON()).includes('"type":"ActivityIndicator"')

const helper = 'One file with the information the app keeps about you.'
const notice = 'When you share or save the file, the app no longer protects it. Anyone who has the file can read it.'
const failed = "Your file couldn't be prepared. Nothing was changed."

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false)
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('Export my data row, before a tap', () => {
  it('shows the title, helper 1 and the "not protected" notice, and nothing else', async () => {
    await renderSection(exportWith(fakes()))
    expect(screen.getByTestId('me.privacy.export')).toHaveTextContent(/Export my data/)
    expect(screen.getByTestId('me.privacy.export.helperLine')).toHaveTextContent(helper)
    expect(screen.getByTestId('me.privacy.export.notice')).toHaveTextContent(notice)
    for (const testId of ['me.privacy.export.preparingLine', 'me.privacy.export.failedLine', 'me.privacy.export.tryAgain']) {
      expect(screen.queryByTestId(testId)).toBeNull()
    }
  })

  it('is a button whose label carries the helper and the notice, heard before it is activated', async () => {
    await renderSection(exportWith(fakes()))
    expect(screen.getByRole('button', { name: /Export my data.*One file.*no longer protects it/ })).toBeTruthy()
  })

  it('sits before the two delete rows', async () => {
    await renderSection(exportWith(fakes()))
    const text = JSON.stringify(screen.toJSON())
    expect(text.indexOf('"me.privacy.export"')).toBeLessThan(text.indexOf('"me.privacy.deleteHealth"'))
    expect(text.indexOf('"me.privacy.deleteHealth"')).toBeLessThan(text.indexOf('"me.privacy.deleteAccount"'))
  })

  it.each([
    ['az', 'Məlumatlarınızı ixrac edin'],
    ['ja', 'データを書き出す'],
  ])('%s: the row and both helper lines are translated', async (language, title) => {
    const i18n = createI18n({ language })
    await renderSection(exportWith(fakes()), { language })
    expect(screen.getByTestId('me.privacy.export.helperLine')).toHaveTextContent(i18n.t('me.privacy.export.helper'))
    expect(screen.getByTestId('me.privacy.export.notice')).toHaveTextContent(i18n.t('me.privacy.export.notProtected'))
    expect(i18n.t('me.privacy.export.row')).toBe(title)
    expect(screen.getByText(title)).toBeTruthy()
  })
})

describe('Export my data row, a tap', () => {
  it('app lock cancelled: nothing is prepared and the row is as before, with no message', async () => {
    const deps = fakes({ confirmIdentity: jest.fn(async () => false) })
    await renderSection(exportWith(deps))
    await fireEvent.press(screen.getByTestId('me.privacy.export'))
    await waitFor(() => expect(deps.confirmIdentity).toHaveBeenCalledTimes(1))
    expect(deps.buildDocument).not.toHaveBeenCalled()
    expect(deps.share).not.toHaveBeenCalled()
    expect(screen.getByTestId('me.privacy.export.helperLine')).toHaveTextContent(helper)
    expect(screen.queryByTestId('me.privacy.export.failedLine')).toBeNull()
    expect(screen.queryByTestId('me.privacy.export.preparingLine')).toBeNull()
  })

  it('while preparing: "Preparing your file…" replaces helper 1, the notice stays, the row is busy and a second tap does nothing', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
    const build = deferred<ExportDocument>()
    const deps = fakes({ buildDocument: jest.fn(() => build.promise) })
    await renderSection(exportWith(deps))
    await fireEvent.press(screen.getByTestId('me.privacy.export'))
    expect(await screen.findByTestId('me.privacy.export.preparingLine')).toHaveTextContent('Preparing your file…')
    expect(screen.queryByTestId('me.privacy.export.helperLine')).toBeNull()
    expect(screen.getByTestId('me.privacy.export.notice')).toHaveTextContent(notice)
    const row = screen.getByTestId('me.privacy.export')
    expect(row.props.accessibilityState).toEqual(expect.objectContaining({ busy: true, disabled: true }))
    expect(announce).toHaveBeenCalledWith('Preparing your file…')
    expect(announce).toHaveBeenCalledTimes(1)
    await fireEvent.press(row)
    expect(deps.buildDocument).toHaveBeenCalledTimes(1)
    expect(deps.confirmIdentity).toHaveBeenCalledTimes(1)
    // An activity indicator before the line (motion allowed).
    expect(hasSpinner()).toBe(true)
    await act(async () => build.resolve(document))
    await waitFor(() => expect(deps.share).toHaveBeenCalledWith('file:///cache/export/tothe100-export-2026-12-03.json'))
  })

  it('reduced motion: a still icon instead of the spinner', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
    const build = deferred<ExportDocument>()
    await renderSection(exportWith(fakes({ buildDocument: jest.fn(() => build.promise) })))
    await act(async () => undefined)
    await fireEvent.press(screen.getByTestId('me.privacy.export'))
    await screen.findByTestId('me.privacy.export.preparingLine')
    expect(hasSpinner()).toBe(false)
    await act(async () => build.resolve(document))
  })

  it('the share sheet opens and closes: helper 1 is back, no toast, the file is removed', async () => {
    const sheet = deferred<void>()
    const deps = fakes({ share: jest.fn(() => sheet.promise) })
    await renderSection(exportWith(deps))
    await fireEvent.press(screen.getByTestId('me.privacy.export'))
    await waitFor(() => expect(deps.share).toHaveBeenCalledTimes(1))
    // Helper 1 comes back as soon as the sheet opens.
    expect(screen.getByTestId('me.privacy.export.helperLine')).toHaveTextContent(helper)
    await act(async () => sheet.resolve())
    await waitFor(() => expect(deps.removeFile).toHaveBeenCalledTimes(1))
    expect(screen.getByTestId('me.privacy.export.helperLine')).toHaveTextContent(helper)
    expect(screen.queryByTestId('me.privacy.export.failedLine')).toBeNull()
    expect(screen.queryByTestId('me.privacy.export.tryAgain')).toBeNull()
  })
})

describe('Export my data row, failed', () => {
  it('the file can\'t be built: the failure line and "Try again", the notice stays, no "error"', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
    const deps = fakes({ buildDocument: jest.fn(async () => Promise.reject(new Error('disk full'))) })
    await renderSection(exportWith(deps))
    await fireEvent.press(screen.getByTestId('me.privacy.export'))
    expect(await screen.findByTestId('me.privacy.export.failedLine')).toHaveTextContent(failed)
    expect(screen.queryByTestId('me.privacy.export.helperLine')).toBeNull()
    expect(screen.getByTestId('me.privacy.export.notice')).toHaveTextContent(notice)
    expect(screen.getByTestId('me.privacy.export.tryAgain')).toHaveTextContent('Try again')
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/\berror\b/i)
    expect(deps.share).not.toHaveBeenCalled()
    // The row's label now starts with the failure line, so focus on the row reads it first.
    expect(screen.getByRole('button', { name: /^Your file couldn't be prepared.*Export my data.*no longer protects it/s })).toBeTruthy()
    expect(announce).toHaveBeenCalledWith(failed)
  })

  it('a failure focuses the row; its label is the failure line, then the row, then the notice', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    await renderSection(exportWith(fakes({ buildDocument: jest.fn(async () => Promise.reject(new Error('x'))) })))
    const row = screen.getByTestId('me.privacy.export')
    // Before: the default label (the row's texts in reading order).
    expect(row.props.accessibilityLabel).toBeUndefined()
    // Other parts of the section may move focus while they load; count from the tap.
    focus.mockClear()
    await fireEvent.press(row)
    await screen.findByTestId('me.privacy.export.failedLine')
    expect(focus).toHaveBeenCalledTimes(1)
    const label: string = screen.getByTestId('me.privacy.export').props.accessibilityLabel
    expect(label).toBe([failed, 'Export my data', notice].join('\n'))
    expect(label.indexOf(failed)).toBeLessThan(label.indexOf('Export my data'))
    expect(label.indexOf('Export my data')).toBeLessThan(label.indexOf(notice))
  })

  it('"Try again" that works: the default label is back', async () => {
    let fails = true
    const deps = fakes({
      buildDocument: jest.fn(async () => {
        if (fails) throw new Error('x')
        return document
      }),
    })
    await renderSection(exportWith(deps))
    await fireEvent.press(screen.getByTestId('me.privacy.export'))
    await screen.findByTestId('me.privacy.export.tryAgain')
    fails = false
    await fireEvent.press(screen.getByTestId('me.privacy.export.tryAgain'))
    await waitFor(() => expect(deps.share).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByTestId('me.privacy.export').props.accessibilityLabel).toBeUndefined())
  })

  it('the share sheet can\'t open: the same failure line, and the file is still removed', async () => {
    const deps = fakes({ share: jest.fn(async () => Promise.reject(new Error('no activity'))) })
    await renderSection(exportWith(deps))
    await fireEvent.press(screen.getByTestId('me.privacy.export'))
    expect(await screen.findByTestId('me.privacy.export.failedLine')).toHaveTextContent(failed)
    expect(deps.removeFile).toHaveBeenCalledTimes(1)
  })

  it('"Try again" runs it all from app lock again, and success brings helper 1 back', async () => {
    let fails = true
    const deps = fakes({
      buildDocument: jest.fn(async () => {
        if (fails) throw new Error('disk full')
        return document
      }),
    })
    await renderSection(exportWith(deps))
    await fireEvent.press(screen.getByTestId('me.privacy.export'))
    await screen.findByTestId('me.privacy.export.tryAgain')
    fails = false
    await fireEvent.press(screen.getByTestId('me.privacy.export.tryAgain'))
    await waitFor(() => expect(deps.share).toHaveBeenCalledTimes(1))
    expect(deps.confirmIdentity).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(screen.queryByTestId('me.privacy.export.failedLine')).toBeNull())
    expect(screen.getByTestId('me.privacy.export.helperLine')).toHaveTextContent(helper)
    expect(screen.queryByTestId('me.privacy.export.tryAgain')).toBeNull()
  })

  it('"Try again" cancelled at app lock: nothing is prepared, back to helper 1 with no message', async () => {
    const confirmIdentity = jest.fn(async () => true)
    const deps = fakes({ confirmIdentity, buildDocument: jest.fn(async () => Promise.reject(new Error('x'))) })
    await renderSection(exportWith(deps))
    await fireEvent.press(screen.getByTestId('me.privacy.export'))
    await screen.findByTestId('me.privacy.export.failedLine')
    confirmIdentity.mockResolvedValueOnce(false)
    await fireEvent.press(screen.getByTestId('me.privacy.export.tryAgain'))
    await waitFor(() => expect(confirmIdentity).toHaveBeenCalledTimes(2))
    // Cancelled means nothing happens (the flow tells `idle`), as for a first tap.
    await waitFor(() => expect(screen.getByTestId('me.privacy.export.helperLine')).toHaveTextContent(helper))
    expect(screen.queryByTestId('me.privacy.export.preparingLine')).toBeNull()
    expect(deps.buildDocument).toHaveBeenCalledTimes(1)
  })

  it('leaving Me and coming back: helper 1 again', async () => {
    const exportMyData = exportWith(fakes({ buildDocument: jest.fn(async () => Promise.reject(new Error('x'))) }))
    const view = await renderSection(exportMyData)
    await fireEvent.press(screen.getByTestId('me.privacy.export'))
    await screen.findByTestId('me.privacy.export.failedLine')
    await view.rerender(sectionFor(exportMyData, { reloadKey: 1 }))
    await waitFor(() => expect(screen.queryByTestId('me.privacy.export.failedLine')).toBeNull())
    expect(screen.getByTestId('me.privacy.export.helperLine')).toHaveTextContent(helper)
    expect(screen.queryByTestId('me.privacy.export.tryAgain')).toBeNull()
  })
})

// Me as the delete screens' export link finds it: its scroll view, Privacy and data, and Me's focus hook.
type MeHarnessProps = { exportMyData: ExportMyData; onControls: (focus: ExportRowFocus) => void }

const MeHarness = ({ exportMyData, onControls }: MeHarnessProps) => {
  const focus = useExportRowFocus()
  onControls(focus)
  return (
    <PlaceholderScreen titleKey="tabs.me" testID="tabs.me" scrollRef={focus.scrollRef}>
      {sectionFor(exportMyData, { focusExportRequest: focus.focusExportRequest, onScrollTo: focus.scrollTo })}
    </PlaceholderScreen>
  )
}

const renderMe = async (exportMyData: ExportMyData) => {
  let controls: ExportRowFocus | null = null
  const keep = (focus: ExportRowFocus) => {
    controls = focus
  }
  await renderView(<MeHarness exportMyData={exportMyData} onControls={keep} />, { wrapper: providersFor('en') })
  await screen.findByTestId('me.privacy.export')
  const current = (): ExportRowFocus => {
    if (!controls) throw new Error('No controls')
    return controls
  }
  const scrollView = current().scrollRef.current
  if (!scrollView) throw new Error('No scroll view')
  // Jest's ScrollView mock shares one scrollTo mock between renders: start each test at zero calls.
  const scrollTo = jest.spyOn(scrollView, 'scrollTo').mockImplementation(() => undefined)
  scrollTo.mockClear()
  return { current, scrollTo }
}

// The section starts at y 300 in Me's content, its card 37 below that, and the row 420 into the card.
const layOut = async () => {
  await fireEvent(screen.getByTestId('me.privacy'), 'layout', { nativeEvent: { layout: { x: 0, y: 300, width: 320, height: 900 } } })
  await fireEvent(screen.getByTestId('me.privacy.rows'), 'layout', { nativeEvent: { layout: { x: 0, y: 37, width: 320, height: 860 } } })
  const rowContainer = screen.getByTestId('me.privacy.export').parent
  if (!rowContainer) throw new Error('No row container')
  await fireEvent(rowContainer, 'layout', { nativeEvent: { layout: { x: 0, y: 420, width: 320, height: 160 } } })
}

describe("arriving from a delete screen's export link", () => {
  it('Me back in view with a request: scrolls to the row and focuses it, and starts nothing', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    const deps = fakes()
    const { current, scrollTo } = await renderMe(exportWith(deps))
    await layOut()
    expect(scrollTo).not.toHaveBeenCalled()
    // Other parts of Me may move focus while they load; count from Me coming back into view.
    focus.mockClear()
    requestExportRowFocus()
    await act(async () => current().onScreenFocus())
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith({ y: 757 - spacing.section, animated: true })
    expect(focus).toHaveBeenCalledTimes(1)
    expect(deps.confirmIdentity).not.toHaveBeenCalled()
    expect(deps.buildDocument).not.toHaveBeenCalled()
  })

  it('Me back in view without a request: no scroll, no focus', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    const { current, scrollTo } = await renderMe(exportWith(fakes()))
    await layOut()
    focus.mockClear()
    await act(async () => current().onScreenFocus())
    expect(scrollTo).not.toHaveBeenCalled()
    expect(focus).not.toHaveBeenCalled()
  })

  it('a request while Me is still loading is applied after layout, once', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    const { current, scrollTo } = await renderMe(exportWith(fakes()))
    focus.mockClear()
    requestExportRowFocus()
    await act(async () => current().onScreenFocus())
    expect(scrollTo).not.toHaveBeenCalled()
    expect(focus).not.toHaveBeenCalled()
    await layOut()
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith({ y: 757 - spacing.section, animated: true })
    expect(focus).toHaveBeenCalledTimes(1)
    // A later layout (a text size change) doesn't scroll again.
    await layOut()
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  it('reduced motion: the scroll jumps', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
    jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    const { current, scrollTo } = await renderMe(exportWith(fakes()))
    await act(async () => undefined)
    await layOut()
    requestExportRowFocus()
    await act(async () => current().onScreenFocus())
    expect(scrollTo).toHaveBeenCalledWith({ y: 757 - spacing.section, animated: false })
  })
})

describe('useExportMyData', () => {
  // Starts one export on mount.
  const Probe = ({ create }: { create: (confirm: () => Promise<boolean>) => ExportMyData }) => {
    const exportMyData = useExportMyData(create)
    useEffect(() => {
      void exportMyData(() => undefined)
    }, [exportMyData])
    return null
  }

  it('asks app lock with "Confirm it\'s you to export your data." as the reason', async () => {
    const confirmIdentity = jest.fn(async () => false)
    const appLock = { confirmIdentity } as unknown as AppLockContextValue
    const create = (confirm: () => Promise<boolean>) => createExportMyData({ ...fakes(), gate, confirmIdentity: confirm, now: () => new Date() })
    await renderView(
      <AppLockContext.Provider value={appLock}>
        <Probe create={create} />
      </AppLockContext.Provider>,
      { wrapper: providersFor('en') },
    )
    await waitFor(() => expect(confirmIdentity).toHaveBeenCalledWith("Confirm it's you to export your data."))
  })
})
