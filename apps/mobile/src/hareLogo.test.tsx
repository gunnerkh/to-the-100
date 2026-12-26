import { render, screen } from '@testing-library/react-native'
import { appNames, createI18n, type SupportedLanguage } from '@tothe100/core-i18n'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { I18nextProvider } from 'react-i18next'
import { HareLogo, type HareLogoProps } from './components/Drawings'
import { HomeHeader } from './components/HomeScreen/HomeHeader'
import { colors, hareLogoLettersTransform, hareLogoPaths, hareLogoViewBox, type ColorScheme } from './consts'

// docs/design/brand/hale/README.md, "The はれ logo".

let mockScheme: ColorScheme = 'light'
let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockScheme }))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))

const hidden = { includeHiddenElements: true }
const showLogo = (props: Partial<HareLogoProps> = {}, language: SupportedLanguage = 'en') =>
  render(
    <I18nextProvider i18n={createI18n({ language })}>
      <HareLogo testID="logo" {...props} />
    </I18nextProvider>,
  )

beforeEach(() => {
  mockScheme = 'light'
  mockFontScale = 1
})

describe('the はれ logo', () => {
  it.each([
    { fontScale: 1, size: { width: 148, height: 52 } },
    { fontScale: 1.4, size: { width: 148, height: 52 } },
    { fontScale: 1.5, size: { width: 222, height: 78 } },
    { fontScale: 2, size: { width: 222, height: 78 } },
  ])('at $fontScale text: $size', async ({ fontScale, size }) => {
    mockFontScale = fontScale
    await showLogo()
    expect(screen.getByTestId('logo')).toHaveStyle(size)
  })

  it.each(['en', 'az', 'ja'] as const)('%s: one image with the name of the app', async (language) => {
    await showLogo({}, language)
    expect(screen.getByRole('image', { name: appNames[language] })).toBe(screen.getByTestId('logo'))
  })

  it.each(['light', 'dark'] as const)('%s: takes its colours from the theme', async (scheme) => {
    mockScheme = scheme
    await showLogo()
    const drawn = JSON.stringify(screen.toJSON()).toLowerCase()
    const { sun, scoreArc, text } = colors[scheme]
    // react-native-svg gives a colour to the phone as one number, 0xAARRGGBB.
    const numberOf = (color: string) => String(parseInt(`ff${color.slice(1)}`, 16))
    expect([sun, scoreArc, text].filter((color) => !drawn.includes(numberOf(color)))).toEqual([])
  })

  it("is Halimat's drawing", () => {
    const svg = readFileSync(join(__dirname, '../../../docs/design/brand/hale/final/hare-logo.svg'), 'utf8')
    const pathOf = (id: string) => new RegExp(`<path id="${id}" d="([^"]+)"`).exec(svg)?.[1]
    expect(hareLogoPaths).toEqual({ rays: pathOf('rays'), ha: pathOf('ha'), re: pathOf('re') })
    expect(svg).toContain(`viewBox="${hareLogoViewBox}"`)
    expect(svg).toContain(`transform="${hareLogoLettersTransform}"`)
  })
})

describe('on the date line of Home', () => {
  const showHeader = (date: string | null) =>
    render(
      <I18nextProvider i18n={createI18n({ language: 'en' })}>
        <HomeHeader greeting="morning" date={date} showOffline={false} />
      </I18nextProvider>,
    )

  it('is small, and screen readers skip it', async () => {
    await showHeader('Monday 30 November')
    expect(screen.queryByTestId('home.header.logo')).toBeNull()
    expect(screen.queryByRole('image')).toBeNull()
    expect(screen.getByTestId('home.header.logo', hidden)).toHaveStyle({ width: 80, height: 28 })
  })

  it('goes with the date', async () => {
    await showHeader(null)
    expect(screen.queryByTestId('home.header.logo', hidden)).toBeNull()
  })
})

// Texts say "Hale" or ハレ; はれ is only the drawing.
it('はれ is typed nowhere in the app: not in its code, its agreements or its permission texts', () => {
  const filesIn = (directory: string): string[] =>
    readdirSync(directory, { recursive: true, encoding: 'utf8' })
      .filter((name) => /\.(json|tsx?)$/.test(name) && !/\.test\.tsx?$/.test(name))
      .map((name) => join(directory, name))
  const files = [...filesIn(__dirname), ...filesIn(join(__dirname, '../locales'))]
  expect(files.length).toBeGreaterThan(300)
  const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  expect(files.filter((path) => withoutComments(readFileSync(path, 'utf8')).includes('はれ'))).toEqual([])
})
