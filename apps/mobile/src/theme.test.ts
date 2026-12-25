import { colors, type ColorScheme } from './consts/theme'

type Token = keyof (typeof colors)['light']
type Pair = readonly [front: Token, back: Token]

// WCAG 2: relative luminance and contrast.
const channel = (value: number): number => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
const luminance = (hex: string): number => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => channel(parseInt(hex.slice(start, start + 2), 16) / 255))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}
const contrast = (front: string, back: string): number => {
  const [low = 0, high = 0] = [luminance(front), luminance(back)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

const pairs = (fronts: readonly Token[], backs: readonly Token[]): Pair[] => fronts.flatMap((front) => backs.map((back) => [front, back] as const))

const textPairs: readonly Pair[] = [
  ...pairs(['text'], ['background', 'card', 'surface', 'selectedBackground', 'levelNeutral', 'levelGood', 'levelGreat', 'highlight']),
  // `surface`: busy buttons. `selectedBackground`: the second line of a chosen answer.
  ...pairs(['secondaryText'], ['background', 'card', 'surface', 'selectedBackground']),
  // Links and outlined buttons.
  ...pairs(['accent'], ['background', 'card']),
  ['onAccent', 'accent'],
  ['onSun', 'sun'],
]

const edgePairs: readonly Pair[] = [
  // Answers, fields and tick boxes stand on the page and on cards, with the card's fill; busy buttons are filled with `surface`.
  ...pairs(['border'], ['background', 'card', 'surface']),
  // Edges, ticks and icons.
  ...pairs(['accent'], ['background', 'card', 'surface', 'selectedBackground']),
  ['scoreArc', 'ringTrack'],
  // An area's icon.
  ['text', 'areaCircle'],
]

const cases = (['light', 'dark'] as const).flatMap((scheme) => [
  ...textPairs.map(([front, back]) => [scheme, front, back, 4.5] as const),
  ...edgePairs.map(([front, back]) => [scheme, front, back, 3] as const),
])

describe('contrast (design README 5)', () => {
  it('calculates as WCAG does', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21)
    expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2)
  })

  it.each(cases)('%s: %s on %s is at least %s', (scheme: ColorScheme, front, back, least) => {
    expect(contrast(colors[scheme][front], colors[scheme][back])).toBeGreaterThanOrEqual(least)
  })
})
