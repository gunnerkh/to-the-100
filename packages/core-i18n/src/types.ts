import type { en } from './consts/en'

export type SupportedLanguage = 'en' | 'az' | 'ja'

export type ReviewStatus = 'source' | 'needsNativeReview' | 'reviewed'

export type LocaleInfo = {
  nativeName: string
  reviewStatus: ReviewStatus
}

type Widen<T> = { [Key in keyof T]: T[Key] extends string ? string : Widen<T[Key]> }

// Same shape as English with any string values, so a missing or extra key in az or ja fails typecheck.
export type TranslationResource = Widen<typeof en>

export type TranslationTree = { [key: string]: string | TranslationTree }

type Join<Prefix extends string, Key extends string> = Prefix extends '' ? Key : `${Prefix}.${Key}`

type KeyPaths<T, Prefix extends string = ''> = {
  [Key in keyof T & string]: T[Key] extends string ? Join<Prefix, Key> : KeyPaths<T[Key], Join<Prefix, Key>>
}[keyof T & string]

export type TranslationKey = KeyPaths<TranslationResource>
