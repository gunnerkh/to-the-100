import type { SupportedLanguage } from '../types'

// Lock-screen rules for reminder text (RF-43; notifications.md "Rules for these strings", stories NT4). Anyone who can
// see the phone can read a notification, so the text must not say what the app is about or anything about the person:
//   - no topic words: health, alcohol, drinks, smoking, vaping, weight, mood, sleep, the score, nor any area name;
//   - no numbers (any script's numerals and the JA kanji numerals 一 to 十, 百, 千), no "missed", no streaks, no
//     exclamation marks, no emoji;
//   - one full sentence ending in a full stop (JA 「。」), with no full stop before the end, at most EN 45, AZ 65, JA 30 characters.
// The topic words are the explicit list below plus the app's own area names in that language (`term.pillar.*`), so a
// translated area name is caught without a second word list to keep in step.

export type NotificationProblem =
  | { rule: 'topicWord'; match: string }
  | { rule: 'number'; match: string }
  | { rule: 'exclamation'; match: string }
  | { rule: 'emoji'; match: string }
  | { rule: 'tooLong'; match: string }
  | { rule: 'noFullStop'; match: string }
  | { rule: 'twoSentences'; match: string }

/** Characters, as the person sees them (code points, so a Japanese character counts once). */
export const lockScreenMaxLength: Record<SupportedLanguage, number> = { en: 45, az: 65, ja: 30 }

const fullStop: Record<SupportedLanguage, RegExp> = { en: /\.$/u, az: /\.$/u, ja: /。$/u }

// Any full stop, Latin or Japanese, in any language: one before the last character means a second sentence.
const anyFullStop = /[.。]/u

// Numerals in any script (\p{N} also covers the full-width ３), plus the Japanese kanji numerals, which Unicode
// counts as letters, not numbers.
const numberPattern = /[\p{N}一二三四五六七八九十百千]+/gu

/**
 * Topic words beyond the area names, from NT4. English words match whole words with any ending where marked `*`.
 * TODO(Seima): the AZ and JA lists (drinks, smoking, vaping, weight, score, missed, streak in your words); until then
 * AZ and JA are checked against their area names only.
 */
export const notificationTopicWords: Record<SupportedLanguage, readonly string[]> = {
  en: [
    'health*',
    'alcohol*',
    'drink*',
    'drunk',
    'beer*',
    'wine*',
    'smok*',
    'cigarette*',
    'tobacco',
    'vap*',
    'weigh*',
    'mood*',
    'sleep*',
    'score*',
    'missed',
    'miss',
    'streak*',
    'calorie*',
    'diet*',
  ],
  az: [],
  ja: [],
}

const letterOrDigit = '[\\p{L}\\p{N}]'
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const lower = (text: string, language: SupportedLanguage): string => text.toLocaleLowerCase(language)

// English: whole word (a trailing `*` allows any ending). Azerbaijani: the start of a word, any ending (suffixes).
// Japanese: anywhere (no spaces between words). Multi-word terms match with any whitespace between the words.
const topicPattern = (term: string, language: SupportedLanguage): RegExp => {
  const hasEnding = term.endsWith('*')
  const body = escape(lower(term.replace(/\*$/, ''), language)).replace(/ /g, '\\s+')
  if (language === 'ja') return new RegExp(body, 'u')
  const end = language === 'az' || hasEnding ? '' : `(?!${letterOrDigit})`
  return new RegExp(`(?<!${letterOrDigit})${body}${end}`, 'u')
}

/** Every topic word for a language: the explicit list plus the area names given (from `term.pillar.*`). */
export const topicTermsFor = (language: SupportedLanguage, areaNames: readonly string[]): string[] => [
  ...notificationTopicWords[language],
  ...areaNames,
]

/**
 * The problems in one notification string. `isLockScreenBody` adds the sentence and length rules, which apply to the
 * text shown on the lock screen (`notifications.*.body`), not to the Android channel name.
 */
export const findNotificationProblems = (
  language: SupportedLanguage,
  message: string,
  topicTerms: readonly string[],
  isLockScreenBody: boolean,
): NotificationProblem[] => {
  const text = lower(message, language)
  const problems: NotificationProblem[] = []
  for (const term of topicTerms) {
    if (topicPattern(term, language).test(text)) problems.push({ rule: 'topicWord', match: term })
  }
  for (const digit of message.match(numberPattern) ?? []) problems.push({ rule: 'number', match: digit })
  for (const mark of message.match(/[!！¡]/gu) ?? []) problems.push({ rule: 'exclamation', match: mark })
  for (const emoji of message.match(/\p{Extended_Pictographic}/gu) ?? []) problems.push({ rule: 'emoji', match: emoji })
  if (isLockScreenBody) {
    const length = [...message].length
    if (length > lockScreenMaxLength[language]) {
      problems.push({ rule: 'tooLong', match: `${length} > ${lockScreenMaxLength[language]}` })
    }
    const trimmed = message.trim()
    if (!fullStop[language].test(trimmed)) problems.push({ rule: 'noFullStop', match: trimmed.slice(-1) })
    const early = [...trimmed].slice(0, -1).join('').match(anyFullStop)
    if (early) problems.push({ rule: 'twoSentences', match: early[0] })
  }
  return problems
}
