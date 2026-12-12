import { describe, expect, it } from 'vitest'
import { supportedLanguages } from '../consts'
import { translations } from '../createI18n'
import { flattenKeys } from '../flattenKeys'
import type { SupportedLanguage, TranslationTree } from '../types'
import { allowList, todoPrefix } from './allowList'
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

const ruleFor = ({ check, language, match }: Finding): string =>
  check === 'healthWord'
    ? (bannedHealthTerms[language].find((banned) => banned.term === match)?.source ?? '')
    : 'glossary: no ending on a placeholder or brand name'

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

describe('allow list', () => {
  const findings = [...healthWordFindings, ...azSuffixFindings]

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
