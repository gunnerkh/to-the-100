// Azerbaijani rule (glossary, "Rules that apply to every term", placeholders and brand names): no grammar ending
// goes straight onto a {placeholder}, a plural `#` or a brand name, because vowel harmony depends on a value the
// code can't know ("3-dən" but "6-dan"). Write "{count}/{total}", put a noun after it that takes the ending
// ("Health Connect tətbiqini", "Plus tarifi"), or use a colon.

import { appIconName, appNames } from '../consts/appName'

/** Brand and product names that are never inflected (glossary G01, G70, G86 and the placeholder rule). */
export const brandNames: readonly string[] = [
  appNames.az,
  appIconName,
  'Apple Health',
  'Health Connect',
  'Google Play',
  'Play Store',
  'App Store',
  'Face ID',
  'Google',
  'Apple',
  'Plus',
  'iPhone',
  'Android',
  'iOS',
]

const letterOrDigit = '[\\p{L}\\p{N}]'
// An ending glued on: a letter right after, or after a hyphen or an apostrophe ("-dən", "'a", "’nin").
const glued = "(?:[-'’]?\\p{L}+)"
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const afterPlaceholder = new RegExp(`(\\{\\s*\\w+\\s*\\}|#)${glued}`, 'gu')
// Any closing brace of a plural or select, for example "{count, plural, other {# gün}}dən".
const afterComplexArgument = new RegExp(`\\}\\}${glued}`, 'gu')
const afterBrand = new RegExp(
  `(?<!${letterOrDigit})(${[...brandNames].sort((a, b) => b.length - a.length).map(escape).join('|')})${glued}`,
  'gu',
)

/** Each place where an ending is glued on, as the text found, for example "{count}-dən" or "Health Connect-i". */
export const findGluedSuffixes = (message: string): string[] => [
  ...[...message.matchAll(afterPlaceholder)].map((match) => match[0]),
  ...[...message.matchAll(afterComplexArgument)].map((match) => match[0]),
  ...[...message.matchAll(afterBrand)].map((match) => match[0]),
]
