import { createI18n } from '@tothe100/core-i18n'
import { fireEvent, render as renderView, screen, waitFor } from '@testing-library/react-native'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createFakeAppLock } from './appLockTestHarness'
import { AppLockProvider, DeleteAccountScreen, DeleteHealthScreen, type NeedHelpServices } from './components'
import { phoneOnlyContext } from './deleteAccountFlow'
import { buildExportDocument, createExportMyData, type ExportMyData, type ExportMyDataDeps } from './exportFlow'
import { useAppLock } from './hooks'

// W8: the export line on step 1 of both deletes is a link to Export my data, not a step (other-screens 2 and 3; PD4).

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }
const i18n = createI18n({ language: 'en' })

const Providers = ({ children }: { children: ReactNode }) => (
  <SafeAreaProvider initialMetrics={safeAreaMetrics}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </SafeAreaProvider>
)

const render = (element: ReactElement) => renderView(element, { wrapper: Providers })

const identityConfirmed = async () => true

const fakeExportDeps = (overrides: Partial<ExportMyDataDeps> = {}) => {
  const shared: string[] = []
  const deps: ExportMyDataDeps = {
    confirmIdentity: async () => true,
    buildDocument: async () =>
      buildExportDocument({
        tables: {},
        serverSection: { serverIncluded: false, server: null, reason: 'noAccount' },
        appLock: false,
        appVersion: '1.0.0',
        now: new Date(2026, 11, 2),
      }),
    writeFile: async (name) => `file:///cache/export/${name}`,
    share: async (uri) => void shared.push(uri),
    removeFile: async () => undefined,
    now: () => new Date(2026, 11, 2),
    ...overrides,
  }
  return { deps, shared }
}

const healthScreen = (exportMyData: ExportMyData) => (
  <DeleteHealthScreen exportMyData={exportMyData} confirmIdentity={identityConfirmed} deleteHealthData={jest.fn()} isHealthOn onClose={jest.fn()} />
)

const accountScreen = (exportMyData: ExportMyData) => (
  <DeleteAccountScreen
    exportMyData={exportMyData}
    confirmIdentity={identityConfirmed}
    deleteAccountOnServer={jest.fn()}
    wipePhone={jest.fn()}
    loadContext={async () => phoneOnlyContext}
    onDeleted={jest.fn()}
    onClose={jest.fn()}
  />
)

describe.each([
  ['Delete my health information', 'me.deleteHealth', healthScreen],
  ['Delete my account', 'me.deleteAccount', accountScreen],
] as const)('%s, step 1: the export line', (_name, root, screenFor) => {
  it('is a link with the approved words, between "What stays" and the undo line', async () => {
    const { deps } = fakeExportDeps()
    await render(screenFor(createExportMyData(deps)))
    const line = await screen.findByTestId(`${root}.exportLine`)
    expect(line).toHaveTextContent('To keep a copy, export your data first.')
    expect(line.props.accessibilityRole).toBe('link')
    const order = screen.toJSON()
    const text = JSON.stringify(order)
    expect(text.indexOf(`${root}.keptList`)).toBeLessThan(text.indexOf(`${root}.exportLine`))
    expect(text.indexOf(`${root}.exportLine`)).toBeLessThan(text.indexOf(`${root}.undoLine`))
  })

  it('opens the share sheet with the export file and stays on step 1', async () => {
    const { deps, shared } = fakeExportDeps()
    await render(screenFor(createExportMyData(deps)))
    await fireEvent.press(await screen.findByTestId(`${root}.exportLine`))
    await waitFor(() => expect(shared).toEqual(['file:///cache/export/tothe100-export-2026-12-02.json']))
    expect(screen.getByTestId(`${root}.continue`)).toBeTruthy()
    expect(screen.queryByTestId(`${root}.exportLine.tryAgain`)).toBeNull()
  })

  it('shows the working line while the file is prepared', async () => {
    let finishBuilding: () => void = () => undefined
    const { deps } = fakeExportDeps()
    const slow = createExportMyData({
      ...deps,
      buildDocument: async () => {
        await new Promise<void>((resolve) => (finishBuilding = resolve))
        return deps.buildDocument()
      },
    })
    await render(screenFor(slow))
    await fireEvent.press(await screen.findByTestId(`${root}.exportLine`))
    expect(await screen.findByTestId(`${root}.exportLine.preparing`)).toBeTruthy()
    finishBuilding()
    await waitFor(() => expect(screen.queryByTestId(`${root}.exportLine.preparing`)).toBeNull())
  })

  it('a failed export offers Try again, with no red and nothing shared', async () => {
    const { deps, shared } = fakeExportDeps({ writeFile: async () => Promise.reject(new Error('disk full')) })
    await render(screenFor(createExportMyData(deps)))
    await fireEvent.press(await screen.findByTestId(`${root}.exportLine`))
    const tryAgain = await screen.findByTestId(`${root}.exportLine.tryAgain`)
    expect(tryAgain).toHaveTextContent('Try again')
    expect(shared).toEqual([])
  })
})

describe('Export asks for the phone authentication first when app lock is on (PD5, AL23)', () => {
  const needHelpServices: NeedHelpServices = {
    region: 'GB',
    platform: 'ios',
    now: () => new Date(2026, 11, 2, 12, 0),
    openUrl: jest.fn(async () => undefined),
    canMakeCalls: jest.fn(async () => true),
    share: jest.fn(async () => undefined),
  }

  // The route builds Export my data with `useAppLock().confirmIdentity`; this does the same inside the provider.
  const HealthRoute = ({ deps }: { deps: ExportMyDataDeps }) => {
    const { confirmIdentity } = useAppLock()
    const exportMyData = createExportMyData({ ...deps, confirmIdentity: () => confirmIdentity('To keep a copy, export your data first.') })
    return healthScreen(exportMyData)
  }

  it('cancelled: nothing is prepared or shared; the next tap asks again', async () => {
    const fake = createFakeAppLock({ isOn: true })
    const buildDocument = jest.fn(fakeExportDeps().deps.buildDocument)
    const { deps, shared } = fakeExportDeps({ buildDocument })
    await render(
      <AppLockProvider services={fake.services} needHelpServices={needHelpServices} generation={0}>
        <HealthRoute deps={deps} />
      </AppLockProvider>,
    )
    await waitFor(() => expect(screen.queryByTestId('lock.screen')).toBeNull())
    fake.outcomes.push('cancelled')
    await fireEvent.press(screen.getByTestId('me.deleteHealth.exportLine'))
    await waitFor(() => expect(fake.prompts).toEqual(['Unlock', 'To keep a copy, export your data first.']))
    expect(buildDocument).not.toHaveBeenCalled()
    expect(shared).toEqual([])
    await fireEvent.press(screen.getByTestId('me.deleteHealth.exportLine'))
    await waitFor(() => expect(shared).toHaveLength(1))
    expect(fake.prompts).toHaveLength(3)
  })
})
