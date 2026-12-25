import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ConfigContext, ExpoConfig } from 'expo/config'

// The icon and the launch screen (docs/design/looks-2026-12-25/tokens.md, "Launch and icon").

const appRoot = join(__dirname, '..')
const brandFolder = join(appRoot, '..', '..', 'docs/design/brand/hale/final/png')

const config = (): ExpoConfig => jest.requireActual<{ default: (context: ConfigContext) => ExpoConfig }>('../app.config').default({ config: {} } as ConfigContext)

type Launch = { image: string; imageWidth: number; dark: { image: string } }
type LaunchOptions = { backgroundColor: string; dark: { backgroundColor: string }; ios: Launch; android: Launch }

const launchOptions = (): LaunchOptions => {
  const plugin = config().plugins?.find((entry) => Array.isArray(entry) && entry[0] === 'expo-splash-screen')
  return (plugin as [string, LaunchOptions])[1]
}

const expectCopyOf = (path: string | undefined, original: string) => {
  const picture = readFileSync(join(appRoot, path ?? ''))
  expect(picture.equals(readFileSync(join(brandFolder, original)))).toBe(true)
}

it('the icon is the final brand icon, light, dark and tinted, on both systems', () => {
  const { icon, ios, android } = config()
  expectCopyOf(icon, 'ios-light-1024.png')
  const iosIcon = ios?.icon as { light: string; dark: string; tinted: string }
  expectCopyOf(iosIcon.light, 'ios-light-1024.png')
  expectCopyOf(iosIcon.dark, 'ios-dark-1024.png')
  expectCopyOf(iosIcon.tinted, 'ios-tinted-1024.png')
  expectCopyOf(android?.adaptiveIcon?.foregroundImage, 'android-foreground-1024.png')
  expectCopyOf(android?.adaptiveIcon?.monochromeImage, 'android-monochrome-1024.png')
  expect(android?.adaptiveIcon?.backgroundColor).toBe('#DCEBF7')
})

it('the launch screen has the icon art in light and dark, on Android in the shape that is never cut', () => {
  const { backgroundColor, dark, ios, android } = launchOptions()
  expect([backgroundColor, dark.backgroundColor]).toEqual(['#DCEBF7', '#1B2340'])
  expectCopyOf(ios.image, 'launch-ios-light-1024.png')
  expectCopyOf(ios.dark.image, 'ios-dark-1024.png')
  expectCopyOf(android.image, 'android-foreground-1024.png')
  expectCopyOf(android.dark.image, 'launch-android-dark-1024.png')
  // Android shows a circle of 192 dp; the ring's outer edge is 232 px from the middle of a 1024 px picture.
  expect((232 / 1024) * android.imageWidth).toBeLessThan(192 / 2)
})
