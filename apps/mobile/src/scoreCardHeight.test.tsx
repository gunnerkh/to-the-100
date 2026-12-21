import { render, screen, within } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { StyleSheet } from 'react-native'
import { ScoreCard } from './components/HomeScreen/ScoreCard'
import type { HomeLayout, ScoreCardView, ScoreStatus } from './homeState'
import { glyph } from './iconTestHarness'

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))

// RF-113 follow-up (Hirao's #464 review, Halimat signs off the visual): Home's score card keeps its height when its
// status line appears. While the line waits, the card is laid out with an invisible copy of the line that most likely
// comes next, and after the baseline week with invisible room for "See why", at the same text size as the real ones.

const Wrap = ({ children }: { children: ReactNode }) => <I18nextProvider i18n={createI18n({ language: 'en' })}>{children}</I18nextProvider>

const card = (status: ScoreStatus): ScoreCardView => ({ kind: 'number', score: 66, measured: 7, total: 11, status })
const fall: ScoreStatus = { kind: 'trend', change: -2, seeWhy: true, areasChanged: false }

const renderCard = async (view: ScoreCardView, layout: HomeLayout = 'default') => {
  await render(
    <Wrap>
      <ScoreCard card={view} layout={layout} failed={false} onOpen={jest.fn()} />
    </Wrap>,
  )
}

const hidden = { includeHiddenElements: true }
const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID, hidden).props.style)

type HostNode = { props: Record<string, unknown>; children: (HostNode | string)[] }

// Every element under `node` that a press, a keyboard or a D-pad could reach (a Pressable's view is accessible and
// takes clicks).
const pressableOrFocusable = (node: HostNode): HostNode[] =>
  node.children.flatMap((child) => (typeof child === 'string' ? [] : [child, ...pressableOrFocusable(child)]))
    .filter((child) => child.props.accessible === true || child.props.focusable === true || child.props.onClick !== undefined)

// What the real line and link look like on the card, to compare the invisible copies with.
const realLine = async () => {
  await renderCard(card(fall))
  const { color: _color, ...seeWhyLabel } = StyleSheet.flatten(within(screen.getByTestId('home.score.seeWhy')).getByText('See why').props.style)
  const { opacity: _opacity, ...seeWhyBox } = styleOf('home.score.seeWhy')
  const line = { text: styleOf('home.score.status'), seeWhy: seeWhyLabel, seeWhyBox }
  return line
}

beforeEach(() => {
  mockFontScale = 1
})

describe("Home's score card keeps its height while the status line waits", () => {
  it.each([1, 1.3, 2, 3.1])('after the baseline week (text size %p): room for a trend line and "See why", as the real ones', async (fontScale) => {
    mockFontScale = fontScale
    const real = await realLine()
    await renderCard(card({ kind: 'pending', afterBaseline: true, scoringUpdated: false }), fontScale >= 1.5 ? 'large' : 'default')

    // The grey bar shows; the copy under it is a whole trend line with its arrow, the same text style, never cut.
    expect(screen.getByTestId('home.score.status.pending')).toBeTruthy()
    const sample = screen.getByTestId('home.score.status.sample', hidden)
    expect(sample).toHaveTextContent('2 lower than last week')
    expect(styleOf('home.score.status.sample')).toEqual(real.text)
    expect(sample.props.numberOfLines).toBeUndefined()
    expect(screen.getByTestId('home.score.trendIcon.sample', hidden)).toHaveTextContent(glyph('arrow-down'))

    // The bar is drawn over the copy and is one status line tall: the copy alone sets the slot's height.
    const bar = styleOf('home.score.status.skeleton')
    expect(bar).toMatchObject({ position: 'absolute', height: real.text.lineHeight * Math.min(fontScale, 2) })
    expect(styleOf('home.score.status.pending')?.height).toBeUndefined()

    // Room for "See why": the same link, never shown, read or tapped.
    const room = screen.getByTestId('home.score.seeWhy.room', hidden)
    expect(StyleSheet.flatten(room.props.style)).toMatchObject({ opacity: 0 })
    expect(room.props.pointerEvents).toBe('none')
    expect(room.props.accessibilityElementsHidden).toBe(true)
    expect(room.props.importantForAccessibility).toBe('no-hide-descendants')
    // Same box (48 pt tall, same padding) and same label style as the real link; only the colour is left out.
    expect(StyleSheet.flatten(within(room).getByText('See why', hidden).props.style)).toEqual(real.seeWhy)
    expect(styleOf('home.score.seeWhy.room.link')).toEqual(real.seeWhyBox)
    // Nothing in it can be pressed or focused (Android keyboard or D-pad): a plain box and text, no Pressable.
    expect(within(room).queryAllByRole('link', hidden)).toHaveLength(0)
    expect(pressableOrFocusable(room)).toEqual([])

    // The copies are hidden from screen readers; the real "See why" is not there yet.
    expect(screen.queryByText('2 lower than last week')).toBeNull()
    expect(screen.queryByText('See why')).toBeNull()
    expect(screen.queryByTestId('home.score.seeWhy')).toBeNull()
  })

  // Row 6 (Halimat, #472): "Scoring updated" is longer than a trend line (two lines in Japanese and Azerbaijani) and its
  // link is "See what changed", so a pending card that already knows row 6 keeps room for those instead.
  it.each([1, 1.3, 2, 3.1])('"Scoring updated" next (text size %p): room for that line, no arrow, and "See what changed", as the real ones', async (fontScale) => {
    mockFontScale = fontScale
    const layout = fontScale >= 1.5 ? 'large' : 'default'
    await renderCard(card({ kind: 'updated' }), layout)
    const realText = styleOf('home.score.status')
    const { color: _color, ...realLabel } = StyleSheet.flatten(within(screen.getByTestId('home.score.seeWhatChanged')).getByText('See what changed').props.style)
    const { opacity: _opacity, ...realBox } = styleOf('home.score.seeWhatChanged')

    await renderCard(card({ kind: 'pending', afterBaseline: true, scoringUpdated: true }), layout)
    const sample = screen.getByTestId('home.score.status.sample', hidden)
    expect(sample).toHaveTextContent('Scoring updated')
    expect(styleOf('home.score.status.sample')).toEqual(realText)
    expect(sample.props.numberOfLines).toBeUndefined()
    expect(screen.queryByTestId('home.score.trendIcon.sample', hidden)).toBeNull()

    const room = screen.getByTestId('home.score.seeWhatChanged.room', hidden)
    expect(StyleSheet.flatten(room.props.style)).toMatchObject({ opacity: 0 })
    expect(room.props.pointerEvents).toBe('none')
    expect(room.props.importantForAccessibility).toBe('no-hide-descendants')
    expect(StyleSheet.flatten(within(room).getByText('See what changed', hidden).props.style)).toEqual(realLabel)
    expect(styleOf('home.score.seeWhatChanged.room.link')).toEqual(realBox)
    expect(pressableOrFocusable(room)).toEqual([])
    // Not the trend's room: no "See why" copy, and nothing real yet.
    expect(screen.queryByTestId('home.score.seeWhy.room', hidden)).toBeNull()
    expect(screen.queryByTestId('home.score.seeWhatChanged')).toBeNull()
    expect(screen.queryByText('Scoring updated')).toBeNull()
  })

  it('once the trend line appears, the copies go: one status line and one "See why"', async () => {
    await renderCard(card(fall))
    expect(screen.getByTestId('home.score.status')).toHaveTextContent('2 lower than last week')
    expect(screen.getByTestId('home.score.seeWhy')).toBeTruthy()
    expect(screen.queryByTestId('home.score.status.pending', hidden)).toBeNull()
    expect(screen.queryByTestId('home.score.status.sample', hidden)).toBeNull()
    expect(screen.queryByTestId('home.score.seeWhy.room', hidden)).toBeNull()
  })

  it('while the baseline start is read: a baseline day line, and no room for "See why", which a baseline day never has', async () => {
    await renderCard(card({ kind: 'pending', afterBaseline: false, scoringUpdated: false }))
    expect(screen.getByTestId('home.score.status.sample', hidden)).toHaveTextContent('Building your baseline · day 1 of 7')
    expect(screen.queryByTestId('home.score.trendIcon.sample', hidden)).toBeNull()
    expect(screen.queryByTestId('home.score.seeWhy.room', hidden)).toBeNull()
  })

})

// The card's layout, element by element: type, test ID (a ".room" copy counts as the real thing, and the state's own ID
// is left out) and style, with what
// never changes a size left out (opacity, colours). The ring is a fixed size, so only its box counts, not what is drawn
// in it. Text is left out except the status line copy, which wraps like the line it stands for.
type LayoutNode = { type: string; testID?: string; style: Record<string, unknown>; text?: string; children: LayoutNode[] }
type TreeNode = { type: string; props: Record<string, unknown>; children: (TreeNode | string)[] | null }

const sizeStyle = (style: unknown): Record<string, unknown> => {
  const { opacity: _opacity, color: _color, backgroundColor: _background, borderColor: _border, ...rest } = (StyleSheet.flatten(style as object) ?? {}) as Record<string, unknown>
  return rest
}

const layoutOf = (node: TreeNode): LayoutNode => {
  const testID = typeof node.props.testID === 'string' ? node.props.testID.replace(/\.room$/, '').replace(/\.room\./, '.').replace(/^home\.score\.state\..*/, 'home.score.state') : undefined
  const children = (node.children ?? []).filter((child): child is TreeNode => typeof child !== 'string')
  const isRing = testID === 'home.score.ring'
  return {
    type: node.type,
    testID,
    style: sizeStyle(node.props.style),
    text: testID === 'home.score.status.sample' ? (node.children ?? []).filter((child) => typeof child === 'string').join('') : undefined,
    children: isRing ? [] : children.map(layoutOf),
  }
}

const cardLayout = async (view: ScoreCardView, layout: HomeLayout) => {
  await renderCard(view, layout)
  return layoutOf(screen.getByTestId('home.score', hidden) as unknown as TreeNode)
}

// RF-119 (Halimat's ruling on the 21 Dec iPhone check, AZ at 200%): the very first load, before any score is stored, is
// laid out exactly like the waiting card after the baseline week, so the card only shrinks from it, never grows.
describe("Home's loading score card (the very first time) has the waiting card's layout (RF-119)", () => {
  it.each([1, 1.3, 2, 3.1])('text size %p: the same elements and sizes as a waiting card with "See why" room', async (fontScale) => {
    mockFontScale = fontScale
    const layout = fontScale >= 1.5 ? 'large' : 'default'
    const waiting = await cardLayout(card({ kind: 'pending', afterBaseline: true, scoringUpdated: false }), layout)
    const loading = await cardLayout({ kind: 'loading' }, layout)
    expect(loading).toEqual(waiting)
  })

  it('keeps room for the number, "out of 100", a trend line, the areas line and "See why", none of it shown or read', async () => {
    await renderCard({ kind: 'loading' })
    expect(screen.getByTestId('home.score.state.loading').props.accessibilityLabel).toBe('Loading your score')
    expect(screen.getByTestId('home.score.status.sample', hidden)).toHaveTextContent('2 lower than last week')
    expect(screen.getByTestId('home.score.status.skeleton')).toBeTruthy()
    for (const room of ['home.score.number.room', 'home.score.ring.outOf100.room', 'home.score.areas.room', 'home.score.seeWhy.room']) {
      const node = screen.getByTestId(room, hidden)
      expect(StyleSheet.flatten(node.props.style)).toMatchObject({ opacity: 0 })
      expect(node.props.accessibilityElementsHidden).toBe(true)
    }
    // Never a 0, never a number or a line a screen reader could read.
    expect(screen.queryByText('0')).toBeNull()
    expect(screen.queryByText('100')).toBeNull()
    expect(screen.queryByText('out of 100')).toBeNull()
    expect(screen.queryByText('2 lower than last week')).toBeNull()
    expect(screen.queryByText('See why')).toBeNull()
  })
})
