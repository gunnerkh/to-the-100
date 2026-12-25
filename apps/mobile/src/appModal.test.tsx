import { act, render, screen } from '@testing-library/react-native'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Text } from 'react-native'
import * as accessibilityFocus from './accessibilityFocus'
import { AppModal } from './components/AppModal'

afterEach(() => jest.restoreAllMocks())

const sources = (readdirSync(__dirname, { recursive: true }) as string[])
  .filter((file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
  .map((file) => ({ file, code: readFileSync(join(__dirname, file), 'utf8').replace(/\/\*[^]*?\*\//g, '') }))
// Every component that is a window: AppModal, and what is built straight on it.
const windows = ['AppModal', ...sources.filter(({ code }) => code.includes('<AppModal')).map(({ file }) => file.replace(/^.*\/|\.tsx$/g, ''))]

describe('AppModal', () => {
  it('keeps the screen reader inside, and leaves nothing while closed', async () => {
    const view = await render(<AppModal visible onRequestClose={jest.fn()}><Text>Sheet</Text></AppModal>)
    expect(screen.getByText('Sheet').parent).toHaveProp('accessibilityViewIsModal', true)
    await view.rerender(<AppModal visible={false} onRequestClose={jest.fn()}><Text>Sheet</Text></AppModal>)
    expect(screen.toJSON()).toBeNull()
  })

  it('gives the focus back to the control that opened it, once iOS has closed it', async () => {
    const focusNow = jest.spyOn(accessibilityFocus, 'focusNow').mockImplementation(() => undefined)
    const opener = { current: null }
    await render(<AppModal visible onRequestClose={jest.fn()} returnFocusRef={opener}><Text>Sheet</Text></AppModal>)
    expect(focusNow).not.toHaveBeenCalled()
    await act(async () => screen.getByText('Sheet').parent?.parent?.props.onDismiss())
    expect(focusNow).toHaveBeenCalledWith(opener)
  })

  it("is the only user of React Native's Modal, with the Android cover", () => {
    const users = sources.filter(({ code }) => /<Modal\b/.test(code)).map(({ file }) => file)
    expect(users.sort()).toEqual(['components/AppModal/AppModal.tsx', 'components/WindowCover/WindowCover.tsx'])
  })

  it('no window is mounted only while it is open', () => {
    expect(windows).toEqual(expect.arrayContaining(['StopPlanSheet', 'ChangeFocusSheet', 'WhenSheet', 'ConfirmSheet', 'ConfirmDialog']))
    const names = windows.join('|')
    // `x ? <Sheet`, `x && <Sheet`, or `visible` switched on for good.
    const onlyWhileOpen = new RegExp(`(\\?|&&)\\s*\\(?\\s*<(${names})\\b|<(${names})\\s([^>]*\\s)?visible(\\s|/?>|=\\{true\\})`)
    expect(sources.filter(({ code }) => onlyWhileOpen.test(code)).map(({ file }) => file)).toEqual([])
  })
})
