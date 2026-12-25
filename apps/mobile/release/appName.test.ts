import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { appIconName, appNames, supportedLanguages, type SupportedLanguage } from '@tothe100/core-i18n'
import type { ConfigContext, ExpoConfig } from 'expo/config'

// The app's name has one place: packages/core-i18n/src/consts/appName.ts (glossary G01). The texts in core-i18n have
// their own test there. The files below can't read it, so after a new name they are changed by hand, and this test says
// where.

const appRoot = join(__dirname, '..')
const repoRoot = join(appRoot, '..', '..')
const read = (...path: string[]): string => readFileSync(join(repoRoot, ...path), 'utf8')

const formerName = 'To-the-100'
const anyName = new RegExp([formerName, ...Object.values(appNames), appIconName].map((name) => `(?<![A-Za-z])${name}(?![A-Za-z])`).join('|'))

const filesUnder = (folder: string, pattern: RegExp): string[] =>
  readdirSync(join(repoRoot, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && pattern.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name).slice(repoRoot.length + 1))

const config = (): ExpoConfig => jest.requireActual<{ default: (context: ConfigContext) => ExpoConfig }>('../app.config').default({ config: {} } as ConfigContext)

it('the name under the icon', () => {
  expect(config().name).toBe(appIconName)
})

it.each(supportedLanguages)('%s: every permission question has the name of that language', (language: SupportedLanguage) => {
  const texts = Object.values((JSON.parse(read('apps/mobile/locales', `${language}.json`)) as { ios: Record<string, string> }).ios)
  expect(texts.length).toBeGreaterThanOrEqual(4)
  for (const text of texts) {
    expect(text).toContain(appNames[language])
    expect(text.replaceAll(appNames[language], '')).not.toMatch(anyName)
  }
})

it('no app code writes the name itself', () => {
  const files = filesUnder('apps/mobile/src', /\.tsx?$/).filter((path) => !/\.test\.tsx?$/.test(path))
  expect(files.length).toBeGreaterThan(100)
  expect(files.filter((path) => anyName.test(read(path)))).toEqual([])
})

it('the sign-in email has the name, in the subject and the text', () => {
  const subjects = [...read('apps/backend/supabase/config.toml').matchAll(/^subject = "(.*)"$/gm)].map((match) => match[1])
  expect(subjects).toEqual(Array(2).fill(`Your ${appNames.en} sign-in code`))
  expect(read('apps/backend/supabase/templates/sign-in-code.html')).toContain(`>Your ${appNames.en} sign-in code</h2>`)
})

it('the Maestro flows look for the name the app shows', () => {
  expect(read('apps/e2e/flows/lock-cold-start.yaml')).toContain(`text: '${appNames.en} is locked'`)
  expect(filesUnder('apps/e2e/flows', /\.yaml$/).filter((path) => read(path).includes(formerName))).toEqual([])
})
