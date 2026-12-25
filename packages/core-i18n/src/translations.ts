import { withAppName } from './consts/appName'
import { az as azTexts } from './consts/az'
import { en as enTexts } from './consts/en'
import { ja as jaTexts } from './consts/ja'
import type { SupportedLanguage, TranslationResource, TranslationTree } from './types'

const nameTree = (tree: TranslationTree, language: SupportedLanguage): TranslationTree =>
  Object.fromEntries(
    Object.entries(tree).map(([key, value]) => [key, typeof value === 'string' ? withAppName(value, language) : nameTree(value, language)]),
  )

const named = (texts: TranslationResource, language: SupportedLanguage): TranslationResource => nameTree(texts, language) as TranslationResource

/** The texts as people read them. The files in `consts` say `{app}` and `{appIcon}`; only the checks read those. */
export const en = named(enTexts, 'en')
export const az = named(azTexts, 'az')
export const ja = named(jaTexts, 'ja')

export const translations: Record<SupportedLanguage, TranslationTree> = { en, az, ja }
