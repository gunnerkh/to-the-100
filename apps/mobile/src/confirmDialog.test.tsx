import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { AppText, ConfirmDialog } from './components'
import { glyph } from './iconTestHarness'

// RF-171: a dialog at large text (design README 5).

const hidden = { includeHiddenElements: true }
const more = () => screen.queryByTestId('dialog.more', hidden)
const arrow = () => screen.queryByTestId('dialog.more.arrow', hidden)

const renderDialog = () =>
  render(
    <ConfirmDialog visible onCancel={jest.fn()} testID="dialog">
      <AppText variant="question">Title</AppText>
      <AppText>Body</AppText>
    </ConfirmDialog>,
  )

const layout = (testID: string, height: number) =>
  fireEvent(screen.getByTestId(testID), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 300, height } } })

// `room` is the height of the whole inside of the dialog, `window` the part of it that scrolls.
const layOut = async ({ content, room, window }: { content: number; room: number; window: number }) => {
  await fireEvent(screen.getByTestId('dialog.scroll'), 'contentSizeChange', 300, content)
  await layout('dialog.inside', room)
  await layout('dialog.scroll', window)
}

const scrollTo = (y: number) => fireEvent.scroll(screen.getByTestId('dialog.scroll'), { nativeEvent: { contentOffset: { x: 0, y } } })

describe('the title', () => {
  it('grows to 160% at most, and the body to 200%', async () => {
    await renderDialog()
    expect(screen.getByText('Title')).toHaveProp('maxFontSizeMultiplier', 1.6)
    expect(screen.getByText('Body')).toHaveProp('maxFontSizeMultiplier', 2)
  })

  it('keeps a lower limit of its own', async () => {
    await render(
      <ConfirmDialog visible onCancel={jest.fn()} testID="dialog">
        <AppText variant="title" maxScale={1.5}>Title</AppText>
      </ConfirmDialog>,
    )
    expect(screen.getByText('Title')).toHaveProp('maxFontSizeMultiplier', 1.5)
  })

  it('outside a dialog still grows to 200%', async () => {
    await render(<AppText variant="question">Title</AppText>)
    expect(screen.getByText('Title')).toHaveProp('maxFontSizeMultiplier', 2)
  })
})

describe('the sign that there is more below', () => {
  it('is not there when everything fits', async () => {
    await renderDialog()
    expect(more()).toBeNull()
    await layOut({ content: 400, room: 400, window: 400 })
    expect(more()).toBeNull()
  })

  it('is a 32 pt strip with a 24 pt arrow that nobody can tap and a screen reader skips', async () => {
    await renderDialog()
    await layOut({ content: 700, room: 500, window: 500 })
    expect(StyleSheet.flatten(more()?.props.style)).toMatchObject({ height: 32, borderTopWidth: 1 })
    expect(more()).toHaveProp('pointerEvents', 'none')
    expect(more()).toHaveProp('accessibilityElementsHidden', true)
    expect(more()).toHaveProp('importantForAccessibility', 'no-hide-descendants')
    expect(arrow()).toHaveTextContent(glyph('arrow-down'))
    expect(StyleSheet.flatten(arrow()?.props.style)).toMatchObject({ fontSize: 24 })
  })

  // Without these the dialog would cut its buttons off instead of scrolling. Jest has no layout, so the styles are checked.
  it('stands below the part that scrolls, and everything around it can shrink', async () => {
    await renderDialog()
    await layOut({ content: 700, room: 500, window: 500 })
    for (const testID of ['dialog', 'dialog.inside', 'dialog.scroll']) {
      expect(StyleSheet.flatten(screen.getByTestId(testID).props.style)).toMatchObject({ flexShrink: 1 })
    }
    expect(within(screen.getByTestId('dialog.scroll')).queryByTestId('dialog.more', hidden)).toBeNull()
  })

  it('loses its arrow at the end of the scroll, keeps the strip, and gets the arrow back on the way up', async () => {
    await renderDialog()
    await layOut({ content: 700, room: 500, window: 468 })
    await scrollTo(100)
    expect(arrow()).not.toBeNull()
    // Half a point short of the end counts as the end: phones round.
    await scrollTo(231.5)
    expect(arrow()).toBeNull()
    expect(more()).not.toBeNull()
    await scrollTo(100)
    expect(arrow()).not.toBeNull()
  })

  it('does not go and come back because the strip itself takes room', async () => {
    await renderDialog()
    // 20 pt too tall: less than the strip.
    await layOut({ content: 520, room: 500, window: 500 })
    expect(more()).not.toBeNull()
    await layout('dialog.scroll', 468)
    expect(more()).not.toBeNull()
  })

  it('goes when the content gets short enough to fit without it', async () => {
    await renderDialog()
    await layOut({ content: 700, room: 500, window: 468 })
    await layOut({ content: 480, room: 500, window: 468 })
    expect(more()).toBeNull()
  })

  it('comes when a message makes the content too tall', async () => {
    await renderDialog()
    await layOut({ content: 480, room: 480, window: 480 })
    await layOut({ content: 560, room: 500, window: 500 })
    expect(arrow()).not.toBeNull()
  })

  it('starts again at the top when the dialog opens again', async () => {
    const dialog = (visible: boolean) => (
      <ConfirmDialog visible={visible} onCancel={jest.fn()} testID="dialog">
        <AppText>Body</AppText>
      </ConfirmDialog>
    )
    const view = await render(dialog(true))
    await layOut({ content: 700, room: 500, window: 468 })
    await scrollTo(232)
    expect(arrow()).toBeNull()
    await view.rerender(dialog(false))
    await view.rerender(dialog(true))
    await layOut({ content: 700, room: 500, window: 468 })
    expect(arrow()).not.toBeNull()
  })
})
