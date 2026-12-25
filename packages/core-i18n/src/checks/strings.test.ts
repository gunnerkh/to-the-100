import { describe, expect, it } from 'vitest'
import { supportedLanguages, untranslatedKeys } from '../consts'
import { translations } from '../translations'
import { flattenKeys } from '../flattenKeys'
import type { SupportedLanguage, TranslationTree } from '../types'
import { allowList, sameAsEnglishWords, todoPrefix } from './allowList'
import type { AllowListEntry, StringCheck } from './allowList'
import { findGluedSuffixes } from './azSuffixes'
import { bannedHealthTerms, findBannedHealthTerms } from './healthWords'
import { emptyBranches, messageArguments, visibleText } from './messageParts'
import { findNotificationProblems, topicTermsFor } from './notificationText'

// Pre-merge string checks (PR checklist E and F, "Automation"). They run in `pnpm test`, so they are part of the
// local checks before every merge. A failure lists "language key: problem"; fix the string, or, for a reviewed
// exception, add an entry with a reason to allowList.ts.

const otherLanguages = supportedLanguages.filter((language) => language !== 'en')

const messagesOf = (tree: TranslationTree, prefix = ''): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]): [string, string][] => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof value === 'string' ? [[path, value]] : messagesOf(value, path)
  })

const messages: Record<SupportedLanguage, Map<string, string>> = {
  en: new Map(messagesOf(translations.en)),
  az: new Map(messagesOf(translations.az)),
  ja: new Map(messagesOf(translations.ja)),
}

const englishKeys = flattenKeys(translations.en)

type Finding = { check: StringCheck; language: SupportedLanguage; key: string; match: string }

const ruleFor = ({ check, language, match }: Finding): string => {
  if (check === 'healthWord') return bannedHealthTerms[language].find((banned) => banned.term === match)?.source ?? ''
  if (check === 'sameAsEnglish') return 'RF-61: still the English; translate it, or list it in untranslated.ts until Seima does'
  return 'glossary: no ending on a placeholder or brand name'
}

const describeFinding = (finding: Finding): string =>
  `${finding.language} ${finding.key}: "${finding.match}" (${ruleFor(finding)})`

const healthWordFindings: Finding[] = supportedLanguages.flatMap((language) =>
  [...messages[language]].flatMap(([key, message]) =>
    findBannedHealthTerms(language, visibleText(message, language)).map((match) => ({
      check: 'healthWord' as const,
      language,
      key,
      match,
    })),
  ),
)

const azSuffixFindings: Finding[] = [...messages.az].flatMap(([key, message]) =>
  findGluedSuffixes(message).map((match) => ({ check: 'azSuffix' as const, language: 'az' as const, key, match })),
)

// RF-61 (Seima S-11): an AZ or JA value that is still the English. Compared without case and extra spaces, so a copy
// with only a capital or a space changed is caught too. Not a finding: a value with no letters once placeholders are
// taken out ("{from}-{to}"), one made only of that language's words in `sameAsEnglishWords` ("{ml} ml", "App Store"), and a key on
// `untranslatedKeys` (an English placeholder the release gate already blocks; f7Strings.test.ts keeps that list honest).
const normalised = (message: string): string => message.toLowerCase().replace(/\s+/g, ' ').trim()

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// A whole word: no letter or digit right before or after it ("cm" in "{value} cm", not in "cmd").
const wholeWord = (word: string, flags = 'gu'): RegExp => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(word)}(?![\\p{L}\\p{N}])`, flags)

const withoutSharedTerms = (text: string, language: 'az' | 'ja'): string =>
  sameAsEnglishWords[language].reduce((rest, term) => rest.replace(wholeWord(term), ' '), text)

const hasLetters = (text: string): boolean => /\p{L}/u.test(text)

const sameAsEnglishCandidates = otherLanguages.flatMap((language) =>
  [...messages[language]].filter(([key, message]) => {
    const english = messages.en.get(key)
    return english !== undefined && normalised(english) === normalised(message) && hasLetters(visibleText(message, language))
  }).map(([key, message]) => ({ language, key, message })),
)

const sameAsEnglishFindings: Finding[] = sameAsEnglishCandidates
  .filter(({ language, key, message }) =>
    !untranslatedKeys[language].includes(key) &&
    hasLetters(withoutSharedTerms(visibleText(message, language), language)),
  )
  .map(({ language, key, message }) => ({ check: 'sameAsEnglish' as const, language, key, match: message }))

const isAllowed = (finding: Finding, entry: AllowListEntry): boolean =>
  entry.check === finding.check &&
  entry.language === finding.language &&
  entry.key === finding.key &&
  entry.match === finding.match

const notAllowed = (findings: Finding[]): string[] =>
  findings.filter((finding) => !allowList.some((entry) => isAllowed(finding, entry))).map(describeFinding)

describe('missing translations', () => {
  it.each(otherLanguages)('%s has every English key', (language) => {
    const keys = new Set(messages[language].keys())
    expect(englishKeys.filter((key) => !keys.has(key))).toEqual([])
  })

  it.each(otherLanguages)('%s has no stale keys that English no longer has', (language) => {
    const keys = new Set(englishKeys)
    expect([...messages[language].keys()].filter((key) => !keys.has(key))).toEqual([])
  })

  it.each(supportedLanguages)('%s has no empty strings', (language) => {
    const empty = [...messages[language]].filter(([, message]) => message.trim().length === 0).map(([key]) => key)
    expect(empty).toEqual([])
  })

  it.each(supportedLanguages)('%s has no empty plural or select branches', (language) => {
    const empty = [...messages[language]].flatMap(([key, message]) =>
      emptyBranches(message, language).map((branch) => `${key}: ${branch}`),
    )
    expect(empty).toEqual([])
  })

  // Same names and the same kind: a {count} that is a plural in English must be a plural in every language.
  it.each(otherLanguages)('%s uses the same placeholders as English', (language) => {
    const mismatches = englishKeys.flatMap((key) => {
      const english = messageArguments(messages.en.get(key) ?? '', 'en')
      const translated = messageArguments(messages[language].get(key) ?? '', language)
      return english.join() === translated.join() ? [] : [`${key}: en [${english.join(', ')}], ${language} [${translated.join(', ')}]`]
    })
    expect(mismatches).toEqual([])
  })
})

describe('banned health words', () => {
  it.each(supportedLanguages)('has a list for %s', (language) => {
    expect(bannedHealthTerms[language].length).toBeGreaterThan(10)
  })

  it('appear in no user-facing string, apart from reviewed exceptions', () => {
    expect(notAllowed(healthWordFindings)).toEqual([])
  })
})

// RF-43 (notifications.md "Rules for these strings", NT4): every `notifications.*` string is lock-screen safe. No
// allow-list: a reminder that breaks these rules does not ship.
describe('notification text on the lock screen', () => {
  const areaNamesOf = (language: SupportedLanguage): string[] =>
    [...messages[language]].filter(([key]) => key.startsWith('term.pillar.')).map(([, name]) => name)

  it.each(supportedLanguages)('%s: the app has area names to check against', (language) => {
    expect(areaNamesOf(language).length).toBeGreaterThanOrEqual(10)
  })

  it.each(supportedLanguages)('%s: there are reminder texts to check', (language) => {
    expect([...messages[language].keys()].filter((key) => key.startsWith('notifications.') && key.endsWith('.body')).length).toBeGreaterThanOrEqual(2)
  })

  // F7Q1 option a (Hirao, PR #299): in-app settings text lives under `settings.notifications.*`, so the check above can
  // keep covering every `notifications.*` key. Anything else under `notifications.` fails here (F7 test plan NH-02).
  it.each(supportedLanguages)('%s: `notifications.*` holds only reminder bodies and channel names', (language) => {
    const lockScreenKey = /^notifications\.([a-zA-Z0-9]+\.body|channel\.[a-zA-Z0-9]+)$/
    const others = [...messages[language].keys()].filter((key) => key.startsWith('notifications.') && !lockScreenKey.test(key))
    expect(others).toEqual([])
  })

  it.each(supportedLanguages)('%s: no topic word, number, "!" or emoji; bodies are one short sentence', (language) => {
    const terms = topicTermsFor(language, areaNamesOf(language))
    const problems = [...messages[language]]
      .filter(([key]) => key.startsWith('notifications.'))
      .flatMap(([key, message]) =>
        findNotificationProblems(language, visibleText(message, language), terms, key.endsWith('.body')).map(
          (problem) => `${language} ${key}: ${problem.rule} "${problem.match}"`,
        ),
      )
    expect(problems).toEqual([])
  })
})

describe('Azerbaijani endings on placeholders and brand names', () => {
  it('are never glued on, apart from reviewed exceptions', () => {
    expect(notAllowed(azSuffixFindings)).toEqual([])
  })
})

describe('Azerbaijani and Japanese values that are still English (RF-61)', () => {
  it('are none, apart from words that read the same everywhere and reviewed exceptions', () => {
    expect(notAllowed(sameAsEnglishFindings)).toEqual([])
  })

  it('every word listed for a language is still used by such a value in that language (remove it when not)', () => {
    const unused = (['az', 'ja'] as const).flatMap((language) =>
      sameAsEnglishWords[language]
        .filter((term) => !sameAsEnglishCandidates.some((candidate) => candidate.language === language && wholeWord(term, 'u').test(visibleText(candidate.message, language))))
        .map((term) => `${language} ${term}`),
    )
    expect(unused).toEqual([])
  })
})

// RF-10 (T-RS7): on review day two reminders can come, so the notifications primer promises no number in any language
// (Dr. Fatima's line, signed 12 Dec; AZ/JA checked by her in #296). The app test in apps/mobile/src/onboarding.test.tsx
// renders the English; this covers all three. The old AZ ("Gündə ən çoxu 1 ...") and JA ("1日1回まで") fail here.
describe('the onboarding notifications primer (RF-10)', () => {
  const countPromise: Record<SupportedLanguage, RegExp> = {
    en: /\p{N}|\b(at most|up to|no more than|once|twice|one|two|per day|a day|daily|limit)\b/iu,
    az: /\p{N}|ən çox|maksimum|(?<!\p{L})(bir|iki|dəfə|gündə|hər gün|gündəlik)(?!\p{L})/iu,
    ja: /\p{N}|[一二三両]|回|まで|最大|以内|毎日|1日|一日/u,
  }

  it.each(supportedLanguages)('%s: makes no promise about how many reminders come', (language) => {
    const primer = messages[language].get('onboarding.rhythm.notificationsPrimer')
    expect(primer).toBeTruthy()
    expect(visibleText(primer ?? '', language).match(countPromise[language])?.[0] ?? null).toBeNull()
  })
})

describe('allow list', () => {
  const findings = [...healthWordFindings, ...azSuffixFindings, ...sameAsEnglishFindings]

  it('gives every entry a reason', () => {
    const withoutReason = allowList.filter((entry) => entry.reason.trim().length < 20)
    expect(withoutReason).toEqual([])
  })

  it('names only keys that exist', () => {
    expect(allowList.filter((entry) => !messages[entry.language].has(entry.key))).toEqual([])
  })

  it('has no entries that no longer match (remove them when a string is fixed)', () => {
    const stale = allowList.filter((entry) => !findings.some((finding) => isAllowed(finding, entry)))
    expect(stale).toEqual([])
  })

  it('has no duplicate entries', () => {
    const ids = allowList.map((entry) => `${entry.check} ${entry.language} ${entry.key} ${entry.match}`)
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([])
  })

  it('marks strings still to fix with the TODO prefix at the start of the reason', () => {
    const misplaced = allowList.filter((entry) => entry.reason.includes(todoPrefix) && !entry.reason.startsWith(todoPrefix))
    expect(misplaced).toEqual([])
  })
})
