import { render, screen } from '@testing-library/react-native'
import { Keyboard, Platform, Text } from 'react-native'
import { WindowCover } from './components/WindowCover'

// RF-133: on iOS a `Modal` doesn't open while a check-in or a dialog is open, so the cover has to be a view on the window.

afterEach(() => jest.restoreAllMocks())

const cover = (visible: boolean, onRequestClose = jest.fn()) => (
  <WindowCover visible={visible} onRequestClose={onRequestClose} testID="cover">
    <Text>Locked</Text>
  </WindowCover>
)

const hostTypes = () => {
  const types: string[] = []
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (node === null || typeof node !== 'object' || !('type' in node)) return
    types.push(String(node.type))
    if ('children' in node) walk(node.children)
  }
  walk(screen.toJSON())
  return types
}

describe('WindowCover', () => {
  it('iOS: a view on the window, not a Modal, that keeps the screen reader inside', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    await render(cover(true))
    expect(hostTypes()[0]).toBe('RNSFullWindowOverlay')
    expect(hostTypes()).not.toContain('Modal')
    expect(screen.getByTestId('cover')).toHaveProp('accessibilityViewIsModal', true)
    expect(screen.getByText('Locked')).toBeOnTheScreen()
  })

  it('iOS: nothing is left on the window when it is not visible', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    const view = await render(cover(true))
    await view.rerender(cover(false))
    expect(screen.toJSON()).toBeNull()
  })

  it('Android: a Modal, so Back is answered there', async () => {
    jest.replaceProperty(Platform, 'OS', 'android')
    const onRequestClose = jest.fn()
    await render(cover(true, onRequestClose))
    expect(hostTypes()).not.toContain('RNSFullWindowOverlay')
    screen.getByTestId('cover').props.onRequestClose()
    expect(onRequestClose).toHaveBeenCalledTimes(1)
  })

  it('closes the keyboard when it comes, not when it goes', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => undefined)
    const view = await render(cover(false))
    expect(dismiss).not.toHaveBeenCalled()
    await view.rerender(cover(true))
    expect(dismiss).toHaveBeenCalledTimes(1)
    await view.rerender(cover(false))
    expect(dismiss).toHaveBeenCalledTimes(1)
  })
})
