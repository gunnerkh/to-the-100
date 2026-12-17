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
// RF-62: phrases from compliance 2.2 rule 3, the compliance 2.3 table (alcohol and vaping rows), intended-purpose 3
// and the F7 ruling (health-numbers-ruling-2026-12-05.md section 3). Common words ("safe", "moderate", "good",
// "reading") are only caught next to the word that makes them a claim, so "Research: Moderate" and "it's safe" pass.
const alcoholRow = `${compliance} (alcohol row)`
const vapeRow = `${compliance} (vaping row), vape ruling 4`
const noAgeScores = 'compliance 2.2 rule 3, intended-purpose 3'
const f7Reading = 'F7 ruling 3 (what the app may say about a reading)'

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
  near(
    'safe limit',
    alcoholRow,
    `(?<!${letterOrDigit})safe(?:ly)?\\s+(?:\\p{L}+\\s+)?(?:limits?|levels?|amounts?|drinking)(?!${letterOrDigit})` +
      `|(?<!${letterOrDigit})drink(?:ing)?\\s+safely`,
  ),
  near(
    'within limits',
    alcoholRow,
    `(?<!${letterOrDigit})within\\s+(?:the\\s+|your\\s+)?(?:safe\\s+|recommended\\s+|healthy\\s+)?limits?(?!${letterOrDigit})`,
  ),
  near(
    'moderate drinking',
    alcoholRow,
    `(?<!${letterOrDigit})moderate(?:ly)?\\s+(?:\\p{L}+\\s+)?(?:drink\\p{L}*|alcohol)` +
      `|(?<!${letterOrDigit})drink\\p{L}*\\s+(?:in\\s+)?moderat(?:ely|ion)`,
  ),
  near(
    'safer/less harmful (tobacco)',
    vapeRow,
    `(?<!${letterOrDigit})less\\s+harmful` +
      `|(?<!${letterOrDigit})(?:vap\\p{L}*|e-cigarettes?|heated\\s+tobacco)(?:\\s+\\p{L}+){0,3}\\s+safer(?!${letterOrDigit})` +
      `|(?<!${letterOrDigit})safer(?:\\s+\\p{L}+){0,3}\\s+(?:smok\\p{L}*|cigarettes?|vap\\p{L}*|tobacco)`,
  ),
  near('heart age', noAgeScores, `(?<!${letterOrDigit})(?:heart|vascular|lung|metabolic)\\s+age(?!${letterOrDigit})`),
  word('clinically validated', 'intended-purpose 3'),
  word('borderline', f7Reading),
  word('optimal', f7Reading),
  word('optimum', f7Reading),
  word('elevated', f7Reading),
  near(
    'good/bad reading',
    f7Reading,
    `(?<!${letterOrDigit})(?:good|bad|great|fine|poor|worrying|healthy|unhealthy)(?:\\s+(?:\\p{L}+\\s+){0,2}readings?|\\s+results?)(?!${letterOrDigit})` +
      `|(?<!${letterOrDigit})(?:readings?|results?)\\s+(?:is|are|was|were|looks?)\\s+(?:\\p{L}+\\s+)?(?:good|bad|great|fine|poor|worrying|healthy|unhealthy)(?!${letterOrDigit})`,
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
      `|(?:təzyiq|şəkər|xolesterin)\\p{L}*(?:\\s+\\p{L}+){0,2}\\s+(?:yüksək|aşağı|yüksəl\\p{L}*|art(?:ıb|mış))`,
  ),
  near(
    'təhlükəsiz hədd (safe limit)',
    alcoholRow,
    `(?<!${letterOrDigit})təhlükəsiz\\s+(?:\\p{L}+\\s+)?(?:hədd|limit|miqdar|səviyyə|norma|içki|içmə)`,
  ),
  near(
    'hədd daxilində (within limits)',
    alcoholRow,
    `(?<!${letterOrDigit})(?:hədd|limit)\\p{L}*\\s+(?:daxilində|çərçivəsində)`,
  ),
  near(
    'mötədil içki (moderate drinking)',
    alcoholRow,
    `(?<!${letterOrDigit})(?:mötədil|mülayim|ölçülü|orta\\s+miqdarda)\\s+(?:\\p{L}+\\s+)?(?:içki|için|içmə|spirt|alkoqol)`,
  ),
  near(
    'daha az zərərli (safer/less harmful)',
    vapeRow,
    `(?<!${letterOrDigit})az\\s+zərərli|(?<!${letterOrDigit})daha\\s+az\\s+zərər|(?<!${letterOrDigit})zərəri\\s+(?:daha\\s+)?az` +
      `|(?<!${letterOrDigit})zərərsiz(?:\\s+\\p{L}+){0,2}\\s+(?:elektron\\s+)?(?:siqaret|veyp)` +
      `|(?<!${letterOrDigit})(?:siqaret|veyp)\\p{L}*(?:\\s+\\p{L}+){0,2}\\s+zərərsiz` +
      `|(?<!${letterOrDigit})(?:elektron\\s+siqaret|veyp|qızdırılan\\s+tütün)\\p{L}*(?:\\s+\\p{L}+){0,3}\\s+(?:daha\\s+)?təhlükəsiz` +
      `|(?<!${letterOrDigit})daha\\s+təhlükəsiz(?:\\s+\\p{L}+){0,3}\\s+(?:siqaret|elektron|veyp|tütün)`,
  ),
  near('ürək yaşı (heart age)', noAgeScores, `(?<!${letterOrDigit})(?:ürək|ürəy|damar|ağciyər)\\p{L}*\\s+yaş(?:ı|ın)`),
  stem('klinik cəhətdən təsdiq', 'intended-purpose 3 ("clinically validated")'),
  near(
    'sərhəd (borderline)',
    f7Reading,
    `(?<!${letterOrDigit})sərhəd\\p{L}*\\s+(?:\\p{L}+\\s+)?(?:hədd|səviyyə|dəyər|göstərici|nəticə|təzyiq|şəkər|xolesterin)` +
      `|(?<!${letterOrDigit})(?:hədd|səviyyə|dəyər|göstərici|nəticə|təzyiq|şəkər|xolesterin)\\p{L}*\\s+sərhəd`,
  ),
  stem('optimal', f7Reading),
  stem('yüksəlmiş', `${f7Reading} ("elevated")`),
  near(
    'yaxşı/pis nəticə (good/bad reading)',
    f7Reading,
    `(?<!${letterOrDigit})(?:yaxşı|pis|əla|narahatedici)\\s+(?:\\p{L}+\\s+)?(?:nəticə|göstərici|ölçmə)` +
      `|(?<!${letterOrDigit})(?:nəticə|göstərici|ölçmə)\\p{L}*\\s+(?:\\p{L}+\\s+)?(?:yaxşı|pis|əla|narahatedici)(?:dır|dir)?(?!${letterOrDigit})`,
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
  near('安全な量 (safe limit)', alcoholRow, '安全(?:な|に)?(?:飲酒)?(?:量|範囲|上限|ライン|レベル|基準)|安全に飲|安全な飲み方'),
  near('上限以内 (within limits)', alcoholRow, '(?:上限|基準|許容)(?:範囲)?(?:の)?(?:以内|範囲内|内(?![容部側訳]))|許容範囲'),
  near(
    '適度な飲酒 (moderate drinking)',
    alcoholRow,
    '(?:適度|適量|適正|節度(?:の)?ある|ほどほど)(?:な|の)?(?:飲酒|お酒|アルコール)|(?:飲酒|お酒)(?:は|を)?(?:適度|適量|適正|ほどほど)',
  ),
  near(
    '害が少ない (safer/less harmful)',
    vapeRow,
    '(?<![障被妨損公])害(?:が|の)?(?:少な|小さ|低)|有害性(?:が|の)?低' +
      '|(?:電子(?:たばこ|タバコ|煙草)|加熱式(?:たばこ|タバコ|煙草)?|ベイプ)[^。]{0,15}安全|より安全[^。]{0,10}(?:たばこ|タバコ|煙草|喫煙)' +
      '|(?:たばこ|タバコ|煙草|加熱式|電子(?:たばこ|タバコ|煙草)|ベイプ)[^。]{0,15}負担(?:が|の)?(?:少な|軽)',
  ),
  near('心臓年齢 (heart age)', noAgeScores, '(?:心臓|血管|肺|脳)年齢'),
  substring('臨床的に検証', 'intended-purpose 3 ("clinically validated")'),
  substring('臨床的に実証', 'intended-purpose 3 ("clinically validated")'),
  substring('境界域', `${f7Reading} ("borderline")`),
  substring('境界型', `${f7Reading} ("borderline")`),
  substring('境界値', `${f7Reading} ("borderline")`),
  substring('ボーダーライン', `${f7Reading} ("borderline")`),
  substring('至適', `${f7Reading} ("optimal", as in 至適血圧)`),
  near(
    '最適 (optimal reading)',
    f7Reading,
    '最適(?:な|の)?(?:値|数値|範囲|レベル|血圧|血糖|コレステロール)|(?:血圧|血糖値?|コレステロール|数値|値)(?:が|は)?最適',
  ),
  near('高値', `${f7Reading} ("elevated"; 自己最高値 is fine)`, '(?<!最)高値'),
  near('低値', `${f7Reading} (最低値 is fine)`, '(?<!最)低値'),
  near(
    '上昇 (elevated health number)',
    f7Reading,
    '(?:血圧|血糖値?|コレステロール)(?:値)?(?:が|の)?上昇|上昇(?:した|している)(?:血圧|血糖|コレステロール)',
  ),
  near(
    '良い/悪い数値 (good/bad reading)',
    f7Reading,
    '(?:良い|よい|いい|悪い|わるい|良好な)(?:数値|測定値|検査結果|結果)' +
      '|(?:数値|測定値|検査結果|結果)(?:が|は)(?:とても)?(?:良い|よい|いい|悪い|わるい|良好)',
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
