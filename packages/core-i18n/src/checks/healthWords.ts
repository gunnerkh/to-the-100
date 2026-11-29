import type { SupportedLanguage } from '../types'

// Health and compliance words that must not appear in user-facing strings. Built from the glossary's
// "Do not use" column (G59-G63, G86 and others), glossary section 15, compliance 2.3 (wording rules) and the
// quit mode wording rule (docs/design/other-screens.md). A reviewed exception goes in allowList.ts with a reason.
//
// Glossary section 15 also lists words that only need a look ("low" in "Lower mood this week" is fine). Those are
// here only in the combinations the rules forbid, for example "high" or "low" next to a health number.

export type BannedTerm = {
  /** Shown in the failure message and used as the allow-list key. */
  term: string
  /** Where the rule comes from, for the reviewer. */
  source: string
  pattern: RegExp
}

const letterOrDigit = '[\\p{L}\\p{N}]'
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// A trailing `*` means "and any ending" (diagnos* = diagnose, diagnosis, diagnosed). Spaces match any whitespace.
const toSource = (term: string): string => escape(term.replace(/\*$/, '')).replace(/ /g, '\\s+')

/** Whole word, case-insensitive (the text is lower-cased before matching). For English. */
const word = (term: string, source: string): BannedTerm => ({
  term,
  source,
  pattern: new RegExp(
    `(?<!${letterOrDigit})${toSource(term)}${term.endsWith('*') ? '' : `(?!${letterOrDigit})`}`,
    'u',
  ),
})

/** A word stem: must start a word, any ending allowed. For Azerbaijani, which adds suffixes to every noun. */
const stem = (term: string, source: string): BannedTerm => ({
  term,
  source,
  pattern: new RegExp(`(?<!${letterOrDigit})${toSource(term)}`, 'u'),
})

/** Plain substring. For Japanese, which has no spaces between words. */
const substring = (term: string, source: string): BannedTerm => ({
  term,
  source,
  pattern: new RegExp(escape(term), 'u'),
})

const near = (term: string, source: string, pattern: string): BannedTerm => ({ term, source, pattern: new RegExp(pattern, 'u') })

const compliance = 'compliance 2.3'
const glossary15 = 'glossary 15'
const quitWording = 'quit mode wording (other-screens.md)'

const english: BannedTerm[] = [
  word('diagnos*', `${compliance}, ${glossary15}`),
  word('treat*', `${compliance} ("Treat nicotine addiction"), ${quitWording}`),
  word('cure*', `${glossary15}, ${quitWording}`),
  word('curing', `${glossary15}, ${quitWording}`),
  word('therap*', glossary15),
  word('disease*', `${glossary15}, PR checklist F`),
  word('illness*', 'PR checklist F (no disease names attached to the user)'),
  near(
    'prevent (a disease)',
    'task rule "prevent disease"',
    `(?<!${letterOrDigit})prevent\\p{L}*(?:\\s+\\p{L}+){0,3}\\s+(?:cancer|dementia|stroke|heart attacks?|death|illness)`,
  ),
  word('risk*', `${compliance} ("anxiety risk"), ${glossary15}`),
  word('mortality', `${compliance} (no lifespan predictions)`),
  word('abnormal*', `${compliance}, ${glossary15}, G60`),
  word('normal', `${compliance}, ${glossary15}, G60`),
  word('healthy range', 'G60'),
  word('reference range', 'G60'),
  word('predict*', `${compliance}, ${glossary15}, G63`),
  word('biological age', `${glossary15}, G63`),
  word('years added', glossary15),
  near('+X years', `${compliance}, G63`, `\\+\\s*\\d+\\s*years?(?!${letterOrDigit})`),
  word('lifespan', `${compliance}, G63`),
  word('life expectancy', `${compliance}, G63`),
  near('how long you will live', `${compliance}, G63`, `how\\s+long\\s+you(?:'ll|’ll|\\s+will)\\s+live`),
  word('clinically proven', `${compliance}, G62`),
  word('medical grade', `${compliance}, G62`),
  word('medical-grade', `${compliance}, G62`),
  word('addict*', `${compliance}, ${glossary15}, ${quitWording}`),
  word('hypertension', 'G59'),
  word('diabet*', 'G59'),
  word('depress*', `${compliance} ("You may be depressed")`),
  word('anxiety', `${compliance} ("anxiety risk")`),
  word('obes*', 'PR checklist F (no disease names attached to the user)'),
  word('cancer', 'PR checklist F (no disease names attached to the user)'),
  word('dementia', 'PR checklist F (no disease names attached to the user)'),
  near('need to see a doctor', `${compliance}, G61`, `(?:need|have|must)\\s+(?:to\\s+)?see\\s+a\\s+doctor`),
  near(
    'high/low health number',
    `${compliance} ("Your blood pressure is high"), ${glossary15}, G60`,
    `(?<!${letterOrDigit})(?:high|low|elevated)(?:er)?\\s+(?:\\p{L}+\\s+)?(?:blood\\s+pressure|blood\\s+sugar|cholesterol|glucose)` +
      `|(?:blood\\s+pressure|blood\\s+sugar|cholesterol|glucose)(?:\\s+\\p{L}+){0,3}\\s+(?:high|low|elevated)(?!${letterOrDigit})`,
  ),
]

const azerbaijani: BannedTerm[] = [
  stem('diaqnoz', `${compliance}, ${glossary15}`),
  stem('müalicə', `${compliance}, ${glossary15}, ${quitWording}`),
  stem('sağal', `${glossary15} (sağalma), ${quitWording}`),
  stem('terapiya', glossary15),
  stem('xəstəlik', `${glossary15}, PR checklist F`),
  stem('xəstəliy', `${glossary15}, PR checklist F`),
  stem('qeyri-normal', `${glossary15}, G60`),
  stem('anormal', `${glossary15}, G60`),
  stem('norma', `${glossary15}, G60 ("norma", "normada", also "normal")`),
  stem('proqnoz', `${glossary15}, G63`),
  stem('risk', `${compliance}, ${glossary15}`),
  stem('asılılı', `${glossary15}, ${quitWording}`),
  stem('asılılığ', `${glossary15}, ${quitWording}`),
  stem('bioloji yaş', `${glossary15}, G63`),
  stem('ömrünüzü uzad', 'G63'),
  stem('klinik cəhətdən sübut', 'G62'),
  stem('hipertoniya', `${glossary15}, G59`),
  stem('diabet', `${glossary15}, G59`),
  stem('depressiya', `${compliance} ("You may be depressed")`),
  stem('piylənmə', 'PR checklist F (no disease names attached to the user)'),
  stem('xərçəng', 'PR checklist F (no disease names attached to the user)'),
  stem('mütləq həkim', 'G61'),
  near(
    'yüksək/aşağı health number',
    `${compliance}, ${glossary15}, G60`,
    `(?<!${letterOrDigit})(?:yüksək|aşağı)(?:\\s+\\p{L}+){0,2}\\s+(?:qan\\s+təzyiq|qan\\s+şəkər|xolesterin)` +
      `|(?:təzyiq|şəkər|xolesterin)\\p{L}*(?:\\s+\\p{L}+){0,2}\\s+(?:yüksək|aşağı)`,
  ),
  // Turkish forms that machine translation slips in (glossary 15 and "Calques to avoid").
  stem('sağlık', `${glossary15} (Turkish slip, use sağlamlıq)`),
  stem('mutlu', `${glossary15} (Turkish slip, use şad)`),
  stem('düşük', `${glossary15} (Turkish slip, use aşağı/az)`),
  stem('uygulama', 'glossary rules (Turkish slip, use tətbiq)'),
]

const japanese: BannedTerm[] = [
  substring('診断', `${compliance}, ${glossary15}`),
  substring('治療', `${compliance}, ${glossary15}, ${quitWording}`),
  substring('完治', `${glossary15}, ${quitWording}`),
  substring('治る', `${glossary15} (cure), ${quitWording}`),
  substring('治す', `${glossary15} (cure), ${quitWording}`),
  substring('予防', 'task rule "prevent disease"'),
  substring('病気', `${glossary15}, PR checklist F`),
  substring('疾患', 'PR checklist F (no disease names attached to the user)'),
  substring('疾病', 'PR checklist F (no disease names attached to the user)'),
  substring('異常', `${compliance}, ${glossary15}, G59 (脂質異常症), G60`),
  substring('正常', `${compliance}, ${glossary15}, G60`),
  substring('基準値', 'G60'),
  substring('基準範囲', 'G60'),
  substring('予測', `${glossary15}, G63`),
  substring('リスク', `${compliance}, ${glossary15}`),
  substring('依存症', `${glossary15}, ${quitWording}`),
  substring('ニコチン依存', `${compliance} ("Treat nicotine addiction")`),
  substring('体内年齢', `${glossary15}, G63`),
  substring('寿命', `${glossary15}, G63`),
  substring('死亡', `${compliance} (no lifespan predictions)`),
  substring('高血圧', `${glossary15}, G59`),
  substring('低血圧', 'G59'),
  substring('糖尿病', `${glossary15}, G59`),
  substring('うつ病', `${compliance} ("You may be depressed")`),
  substring('肥満', 'PR checklist F (no disease names attached to the user)'),
  substring('認知症', 'PR checklist F (no disease names attached to the user)'),
  substring('医学的に証明', `${glossary15}, G62`),
  substring('臨床的に証明', 'G62'),
  substring('医療グレード', 'G62'),
  substring('受診が必要', 'G61'),
  substring('必ず受診', 'G61'),
  near(
    '高い/低い health number',
    `${compliance}, ${glossary15}, G60`,
    '(?:血圧|血糖値?|コレステロール)(?:値)?(?:が|は|の)?(?:とても|少し|やや)?(?:高い|低い|高め|低め)' +
      '|(?:高い|低い|高め|低め)(?:の)?(?:血圧|血糖|コレステロール)',
  ),
]

export const bannedHealthTerms: Record<SupportedLanguage, readonly BannedTerm[]> = {
  en: english,
  az: azerbaijani,
  ja: japanese,
}

/** The banned terms found in `text`, matched on the language's own lower-case form ("İ" is "i" in Azerbaijani). */
export const findBannedHealthTerms = (language: SupportedLanguage, text: string): string[] => {
  const normalised = text.toLocaleLowerCase(language).normalize('NFC')
  return bannedHealthTerms[language].filter(({ pattern }) => pattern.test(normalised)).map(({ term }) => term)
}
