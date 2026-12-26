import { describe, expect, it } from 'vitest'
import { az } from '../consts/az'
import { appIconName, appNames, withAppName } from '../consts/appName'
import { en } from '../consts/en'
import { ja } from '../consts/ja'
import { supportedLanguages } from '../consts/locales'
import { flattenKeys } from '../flattenKeys'
import { translations } from '../translations'
import type { SupportedLanguage, TranslationTree } from '../types'
import { findFixedAppNames } from './fixedAppNames'

// The name is one value per language (appName.ts), so a new name is one change (glossary G01).

const texts: Record<SupportedLanguage, TranslationTree> = { en, az, ja }

const textAt = (tree: TranslationTree, key: string): string =>
  key.split('.').reduce<string | TranslationTree>((node, part) => (typeof node === 'string' ? node : (node[part] ?? '')), tree) as string

describe('the app name in the texts', () => {
  it.each(supportedLanguages)('%s: no text holds the name itself; write {app} or {appIcon}', (language) => {
    const fixed = flattenKeys(texts[language]).filter((key) => findFixedAppNames(textAt(texts[language], key)).length > 0)
    expect(fixed).toEqual([])
  })

  it.each(supportedLanguages)('%s: no name is left to fill in where people read it', (language) => {
    const open = flattenKeys(translations[language]).filter((key) => /\{\s*app(Icon)?\s*\}/.test(textAt(translations[language], key)))
    expect(open).toEqual([])
    expect(textAt(translations[language], 'app.name')).toBe(appNames[language])
  })

  // はれ is only the logo's drawing (docs/design/brand/hale/README.md, "Rules").
  it.each(supportedLanguages)('%s: no text holds はれ', (language) => {
    expect(flattenKeys(translations[language]).filter((key) => textAt(translations[language], key).includes('はれ'))).toEqual([])
  })

  it.each(supportedLanguages)('%s: the score has no name in its label (glossary G02)', (language) => {
    const score = flattenKeys(texts[language]).filter((key) => key.startsWith('home.score.'))
    expect(score.length).toBeGreaterThan(10)
    expect(score.filter((key) => /\{app/.test(textAt(texts[language], key)))).toEqual([])
  })

  it.each(supportedLanguages)('%s: a path in the phone settings uses the name under the icon', (language) => {
    const paths = flattenKeys(texts[language]).filter((key) => textAt(texts[language], key).includes(' → '))
    expect(paths.length).toBeGreaterThanOrEqual(2)
    expect(paths.filter((key) => textAt(texts[language], key).includes('{app}'))).toEqual([])
  })
})

describe('findFixedAppNames', () => {
  it.each([
    ['Welcome to To-the-100', 'To-the-100'],
    [`${appNames.en} is locked`, appNames.en],
    [`Open ${appIconName}.`, appIconName],
    [`${appNames.ja}は、記録します`, appNames.ja],
  ])('finds it in "%s"', (text, name) => {
    expect(findFixedAppNames(text)).toContain(name)
  })

  it.each(['{app} is locked', 'Settings → {appIcon}', 'Inhale slowly', 'Your score'])('finds nothing in "%s"', (text) => {
    expect(findFixedAppNames(text)).toEqual([])
  })
})

it('withAppName fills each placeholder and leaves the others', () => {
  expect(withAppName('{app}, {appIcon}, {name}', 'ja')).toBe(`${appNames.ja}, ${appIconName}, {name}`)
})
