import { describe, expect, it } from 'vitest'
import { supportedLanguages } from '../consts'
import { translations } from '../translations'
import type { SupportedLanguage, TranslationTree } from '../types'
import { visibleText } from './messageParts'

// Focus detail word scan (docs/design/focus-detail.md section 1 rule 1, section 9 "Never used here", test case 37;
// RF-37, M-08). No "missed", "only", "left", "streak", "goal", praise words or "!" in any `focusDetail.*` string, in
// every language. The screen's colours (no red or amber) are checked in the app, not here.
//
// Term rules: English and Azerbaijani match whole words, a trailing `*` allows any ending (AZ suffixes). Japanese
// matches anywhere (no spaces between words). Placeholders such as {progress} are not text and are never scanned.
//
// Left out on purpose:
//   - AZ "hədəf" and JA 「目標」: the glossary word for "this week's focus" (G41), used in `headerA11y` and the toasts.
//     "Goal" is banned in English only.
//   - JA 「だけ」: Dr. Fatima's signed alcohol safety line (rulings 5.5) says "even for just one day" (1日だけでも).
//     It is not "only 2 days to go"; that phrasing is caught by 「残り」 and 「しか」.
// The AZ and JA lists are Malik's from glossary 15 (tone words) and G76; Seima to extend them with her own words.

const focusDetailBannedWords: Record<SupportedLanguage, readonly string[]> = {
  en: [
    'missed',
    'miss',
    'only',
    'left',
    'streak*',
    'goal*',
    'fail*',
    'great job',
    'good job',
    'well done',
    'nice work',
    'keep it up',
    'amazing',
    'awesome',
    'excellent',
    'fantastic',
    'brilliant',
    'proud',
    'bravo',
    'congrat*',
  ],
  az: [
    // missed
    'buraxdı*',
    'qaçırdı*',
    'buraxıl*',
    'buraxmış*',
    'qaçırmış*',
    'bacarmadı*',
    'uğursuz*',
    // streak
    'ardıcıl*',
    'seriya*',
    'fasiləsiz',
    'dalbadal',
    'ard-arda',
    // only, left ("cəmi 2 gün qaldı")
    'yalnız',
    'cəmi',
    'qaldı*',
    'qalıb',
    'sadəcə',
    'qalır',
    'qalan*',
    // praise
    'əla',
    'afərin',
    'əhsən',
    'təbrik*',
    'super*',
    'möhtəşəm*',
    'mükəmməl*',
    'əladır',
    'çox yaxşı',
    'fəxr*',
  ],
  ja: [
    // missed, failed
    '逃し',
    '逃した',
    'できなかった',
    '未達成',
    '失敗',
    'サボ',
    // streak
    '連続',
    'ストリーク',
    '途切れ',
    '連日',
    // only, left ("あと2日しかない", "残り2日")
    '残り',
    'しか',
    'のみ',
    // goal (katakana; 目標 is the focus, G41)
    'ゴール',
    // praise
    '頑張',
    'がんば',
    'すごい',
    'すごく',
    '凄',
    '見事',
    '完璧',
    '最高',
    'よくや',
    'この調子',
    'すばらしい',
    '素晴らしい',
    'よくでき',
    'えらい',
    '偉い',
    'おめでとう',
    'さすが',
  ],
}

/** Exclamation marks in any script: Latin, full-width and the small and inverted forms. */
const exclamation = /[!！¡﹗]/u

const letterOrDigit = '[\\p{L}\\p{N}]'
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const termPattern = (term: string, language: SupportedLanguage): RegExp => {
  const anyEnding = term.endsWith('*')
  const body = escape(term.replace(/\*$/, '').toLocaleLowerCase(language)).replace(/ /g, '\\s+')
  if (language === 'ja') return new RegExp(body, 'u')
  return new RegExp(`(?<!${letterOrDigit})${body}${anyEnding ? '' : `(?!${letterOrDigit})`}`, 'u')
}

/** The banned words and exclamation marks in one message, as the person reads it. */
const findFocusDetailWords = (language: SupportedLanguage, message: string): string[] => {
  const text = visibleText(message, language).toLocaleLowerCase(language)
  const found = focusDetailBannedWords[language].filter((term) => termPattern(term, language).test(text))
  return exclamation.test(text) ? [...found, '!'] : found
}

const messagesOf = (tree: TranslationTree, prefix = ''): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]): [string, string][] => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof value === 'string' ? [[path, value]] : messagesOf(value, path)
  })

const focusDetailMessages = (language: SupportedLanguage): [string, string][] =>
  messagesOf(translations[language]).filter(([key]) => key.startsWith('focusDetail.'))

describe('focusDetail.* word scan (focus detail case 37)', () => {
  it('scans every focusDetail string in each language (no empty scan)', () => {
    const englishKeys = focusDetailMessages('en').map(([key]) => key)
    expect(englishKeys.length).toBeGreaterThanOrEqual(20)
    expect(englishKeys).toContain('focusDetail.doneToday')
    for (const language of supportedLanguages) {
      expect(focusDetailMessages(language).map(([key]) => key).sort(), language).toEqual([...englishKeys].sort())
    }
  })

  it.each(supportedLanguages)('%s: no banned word or "!" in any focusDetail string', (language) => {
    const findings = focusDetailMessages(language).flatMap(([key, message]) =>
      findFocusDetailWords(language, message).map((match) => `${language} ${key}: "${match}"`),
    )
    expect(findings).toEqual([])
  })

  // The scan itself: each rule catches the phrasing it exists for, and leaves the screen's real words alone.
  it.each<[SupportedLanguage, string, string[]]>([
    ['en', 'You missed 2 days', ['missed']],
    ['en', 'Only 2 days to go', ['only']],
    ['en', '3 days left', ['left']],
    ['en', 'Keep your streak going', ['streak*']],
    ['en', "This week's goals", ['goal*']],
    ['en', 'Great job. {progress}', ['great job']],
    ['en', 'Well   done', ['well done']],
    ['en', 'Counted!', ['!']],
    ['en', 'Counted for today from your steps', []],
    ['en', 'Days counted: {left}', []],
    ['en', 'Commissioned, leftover, lonely', []],
    ['az', 'Dünən buraxdınız', ['buraxdı*']],
    ['az', 'Cəmi 2 gün qaldı', ['cəmi', 'qaldı*']],
    ['az', 'Əla! Sayıldı.', ['əla', '!']],
    ['az', 'Afərin', ['afərin']],
    ['az', 'Əlavə gün sayıldı', []],
    ['az', 'Həftənin hədəfi, {area}.', []],
    ['ja', 'あと2日しかありません', ['しか']],
    ['ja', '残り2日', ['残り']],
    ['ja', '連続5日', ['連続']],
    ['ja', '頑張りました', ['頑張']],
    ['ja', 'すごい！', ['すごい', '!']],
    ['ja', '今週の目標、{area}。', []],
    ['ja', '1日だけでも、医師に相談してください。', []],
  ])('%s "%s" → %j', (language, message, expected) => {
    expect(findFocusDetailWords(language, message)).toEqual(expected)
  })
})
