import { createI18n } from '@tothe100/core-i18n'
import { fireEvent, render as renderView, screen } from '@testing-library/react-native'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { DeleteAccountScreen, DeleteHealthScreen } from './components'
import { phoneOnlyContext } from './deleteAccountFlow'

// W8: the export line on step 1 of both deletes is a link to Export my data, not a step (other-screens 2 and 3).
// Dr. Fatima H6: it never starts the export; it closes the delete screen like Cancel, so the person reaches the Export
// row and its "not protected" notice first. R1: the route passes null outside development builds, hiding the line.

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }
const i18n = createI18n({ language: 'en' })

const Providers = ({ children }: { children: ReactNode }) => (
  <SafeAreaProvider initialMetrics={safeAreaMetrics}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </SafeAreaProvider>
)

const render = (element: ReactElement) => renderView(element, { wrapper: Providers })

const identityConfirmed = async () => true

type Parts = { onOpenExport: (() => void) | null; onClose: () => void; deleteData: jest.Mock }

const healthScreen = ({ onOpenExport, onClose, deleteData }: Parts) => (
  <DeleteHealthScreen onOpenExport={onOpenExport} confirmIdentity={identityConfirmed} deleteHealthData={deleteData} isHealthOn onClose={onClose} />
)

const accountScreen = ({ onOpenExport, onClose, deleteData }: Parts) => (
  <DeleteAccountScreen
    onOpenExport={onOpenExport}
    confirmIdentity={identityConfirmed}
    deleteAccountOnServer={deleteData}
    wipePhone={jest.fn()}
    loadContext={async () => phoneOnlyContext}
    onDeleted={jest.fn()}
    onClose={onClose}
  />
)

describe.each([
  ['Delete my health information', 'me.deleteHealth', healthScreen],
  ['Delete my account', 'me.deleteAccount', accountScreen],
] as const)('%s, step 1: the export line', (_name, root, screenFor) => {
  it('is a link with the approved words, between "What stays" and the undo line', async () => {
    await render(screenFor({ onOpenExport: jest.fn(), onClose: jest.fn(), deleteData: jest.fn() }))
    const line = await screen.findByTestId(`${root}.exportLine`)
    expect(line).toHaveTextContent('To keep a copy, export your data first.')
    expect(line.props.accessibilityRole).toBe('link')
    const text = JSON.stringify(screen.toJSON())
    expect(text.indexOf(`${root}.keptList`)).toBeLessThan(text.indexOf(`${root}.exportLine`))
    expect(text.indexOf(`${root}.exportLine`)).toBeLessThan(text.indexOf(`${root}.undoLine`))
  })

  it('leaves for Privacy and data without exporting or deleting anything (H6)', async () => {
    const onOpenExport = jest.fn()
    const onClose = jest.fn()
    const deleteData = jest.fn()
    await render(screenFor({ onOpenExport, onClose, deleteData }))
    await fireEvent.press(await screen.findByTestId(`${root}.exportLine`))
    expect(onOpenExport).toHaveBeenCalledTimes(1)
    expect(deleteData).not.toHaveBeenCalled()
    // No export UI on this screen any more: no working line, no share sheet, no app lock prompt.
    expect(screen.queryByTestId(`${root}.exportLine.preparing`)).toBeNull()
  })

  it('is hidden when the build may not show it yet (R1); the rest of step 1 is unchanged', async () => {
    await render(screenFor({ onOpenExport: null, onClose: jest.fn(), deleteData: jest.fn() }))
    await screen.findByTestId(`${root}.undoLine`)
    expect(screen.queryByTestId(`${root}.exportLine`)).toBeNull()
    expect(screen.getByTestId(`${root}.continue`)).toBeTruthy()
  })
})
