import { az, createI18n, en, ja } from '@tothe100/core-i18n'
import { fireEvent, render as renderView, screen } from '@testing-library/react-native'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { DeleteAccountScreen, DeleteHealthScreen } from './components'
import { phoneOnlyContext } from './deleteAccountFlow'
import { splitAtLinkWords } from './exportLink'
import { requestExportRowFocus, takeExportRowFocusRequest } from './exportRowFocus'

// W8: the export line on step 1 of both deletes is a link to Export my data, not a step (other-screens 2 and 3).
// Dr. Fatima H6: it never starts the export; it closes the delete screen like Cancel and lands on the Export row, so
// the person reads its "not protected" notice first. Only `me.privacy.export.linkWords` are drawn as the link (other-screens
// "Export my data"); if the words aren't in the line exactly once, the whole line is. The tap target and the screen
// reader's link are the whole line (Hirao, #157: 48 pt, one link).

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }

const providersFor = (language: string) => {
  const i18n = createI18n({ language })
  return ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </SafeAreaProvider>
  )
}

const render = (element: ReactElement, language = 'en') => renderView(element, { wrapper: providersFor(language) })

const identityConfirmed = async () => true

type Parts = { onOpenExport: () => void; onClose: () => void; deleteData: jest.Mock }

const healthScreen = ({ onOpenExport, onClose, deleteData }: Parts) => (
  <DeleteHealthScreen onOpenExport={onOpenExport} confirmIdentity={identityConfirmed} deleteHealthData={deleteData} clearPhotoFiles={() => true} clearExportFolder={async () => true} mayEraseWait={async () => false} isHealthOn isSignedIn={false} onClose={onClose} />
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

describe('splitAtLinkWords', () => {
  it('splits a line around words found exactly once', () => {
    expect(splitAtLinkWords('To keep a copy, export your data first.', 'export your data')).toEqual({
      before: 'To keep a copy, ',
      linkWords: 'export your data',
      after: ' first.',
    })
  })

  it.each([
    ['missing', 'To keep a copy, save it first.', 'export your data'],
    ['twice', 'export your data, then export your data', 'export your data'],
    ['overlapping', 'aaa', 'aa'],
    ['not word for word (case)', 'To keep a copy, Export your data first.', 'export your data'],
    ['empty words', 'To keep a copy, export your data first.', ''],
  ])('is null when the words are %s', (_case, line, words) => {
    expect(splitAtLinkWords(line, words)).toBeNull()
  })

  it('handles words at the very start or end of the line', () => {
    expect(splitAtLinkWords('データを書き出して', 'データを書き出して')).toEqual({ before: '', linkWords: 'データを書き出して', after: '' })
  })

  // Rule from other-screens "Export my data" (Sulaman with Seima): in every language, `linkWords` is in both
  // `exportLine` values exactly once, word for word.
  it.each([
    ['en', en],
    ['az', az],
    ['ja', ja],
  ] as const)('%s: the link words are in every export line exactly once', (_language, strings) => {
    const { linkWords } = strings.me.privacy.export
    expect(splitAtLinkWords(strings.me.privacy.deleteHealth.exportLine, linkWords)).not.toBeNull()
    expect(splitAtLinkWords(strings.me.privacy.deleteAccount.exportLine, linkWords)).not.toBeNull()
    expect(splitAtLinkWords(strings.account.signOut.onlyHere.export, linkWords)).not.toBeNull()
  })
})

describe.each([
  ['Delete my health information', 'me.deleteHealth', healthScreen],
  ['Delete my account', 'me.deleteAccount', accountScreen],
] as const)('%s, step 1: the export line', (_name, root, screenFor) => {
  it('shows the whole line, between "What stays" and the undo line, in every build', async () => {
    await render(screenFor({ onOpenExport: jest.fn(), onClose: jest.fn(), deleteData: jest.fn() }))
    const line = await screen.findByTestId(`${root}.exportLine`)
    expect(line).toHaveTextContent('To keep a copy, export your data first.')
    const text = JSON.stringify(screen.toJSON())
    expect(text.indexOf(`${root}.keptList`)).toBeLessThan(text.indexOf(`${root}.exportLine`))
    expect(text.indexOf(`${root}.exportLine`)).toBeLessThan(text.indexOf(`${root}.undoLine`))
  })

  it.each([
    ['en', 'export your data'],
    ['az', 'məlumatlarınızı ixrac edin'],
    ['ja', 'データを書き出して'],
  ])('%s: the whole line is one 48 pt link read as the full sentence; only the link words are drawn as the link', async (language, words) => {
    const i18n = createI18n({ language })
    const sentence = i18n.t(root === 'me.deleteHealth' ? 'me.privacy.deleteHealth.exportLine' : 'me.privacy.deleteAccount.exportLine')
    await render(screenFor({ onOpenExport: jest.fn(), onClose: jest.fn(), deleteData: jest.fn() }), language)
    const link = await screen.findByTestId(`${root}.exportLine`)
    expect(link.props.accessibilityRole).toBe('link')
    expect(link.props.accessibilityLabel).toBe(sentence)
    expect(link).toHaveStyle({ minHeight: 48 })
    // A screen reader hears one link, the full sentence: nothing inside the line is a link of its own.
    expect(screen.getByRole('link', { name: sentence })).toBe(link)
    expect(screen.getAllByRole('link').filter((element) => element !== link && /export|ixrac|書き出/.test(String(element.props.accessibilityLabel ?? '')))).toHaveLength(0)
    expect(screen.getByTestId(`${root}.exportLink`).props.accessibilityRole).toBeUndefined()
    // Underlined and in the accent colour: the link words only.
    const drawnWords = screen.getByTestId(`${root}.exportLink`)
    expect(drawnWords).toHaveTextContent(words, { exact: true })
    expect(drawnWords).toHaveStyle({ textDecorationLine: 'underline' })
  })

  it('leaves for Privacy and data without exporting or deleting anything (H6)', async () => {
    const onOpenExport = jest.fn()
    const onClose = jest.fn()
    const deleteData = jest.fn()
    await render(screenFor({ onOpenExport, onClose, deleteData }))
    await fireEvent.press(await screen.findByTestId(`${root}.exportLine`))
    expect(onOpenExport).toHaveBeenCalledTimes(1)
    expect(deleteData).not.toHaveBeenCalled()
    // No export UI on this screen: no working line, no share sheet, no app lock prompt.
    expect(screen.queryByTestId('me.privacy.export.preparingLine')).toBeNull()
  })
})

describe('the link words not in the line exactly once: the whole line is the link', () => {
  it('never a broken half-link', async () => {
    const i18n = createI18n({ language: 'en' })
    i18n.addResource('en', 'translation', 'me.privacy.export.linkWords', 'not in the line')
    const onOpenExport = jest.fn()
    await renderView(healthScreen({ onOpenExport, onClose: jest.fn(), deleteData: jest.fn() }), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <SafeAreaProvider initialMetrics={safeAreaMetrics}>
          <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
        </SafeAreaProvider>
      ),
    })
    const link = await screen.findByTestId('me.deleteHealth.exportLine')
    expect(link.props.accessibilityRole).toBe('link')
    const drawn = screen.getByTestId('me.deleteHealth.exportLink')
    expect(drawn).toHaveTextContent('To keep a copy, export your data first.', { exact: true })
    expect(drawn).toHaveStyle({ textDecorationLine: 'underline' })
    await fireEvent.press(link)
    expect(onOpenExport).toHaveBeenCalledTimes(1)
  })
})

describe('the request to focus the Export row', () => {
  it('is taken once', () => {
    expect(takeExportRowFocusRequest()).toBe(false)
    requestExportRowFocus()
    expect(takeExportRowFocusRequest()).toBe(true)
    expect(takeExportRowFocusRequest()).toBe(false)
  })
})
