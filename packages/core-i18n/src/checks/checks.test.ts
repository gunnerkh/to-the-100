import { describe, expect, it } from 'vitest'
import { appNames } from '../consts/appName'
import { findGluedSuffixes } from './azSuffixes'
import { findBannedHealthTerms } from './healthWords'
import { emptyBranches, messageArguments, visibleText } from './messageParts'
import { findNotificationProblems, topicTermsFor } from './notificationText'

// Tests for the checkers themselves, so a broken pattern can't make strings.test.ts pass by finding nothing.

describe('messageArguments', () => {
  it('lists simple, plural and nested arguments with their kind', () => {
    expect(messageArguments('Hi {name}', 'en')).toEqual(['name:text'])
    expect(messageArguments('{count, plural, one {# day} other {# days}} left, {name}', 'en')).toEqual([
      'count:plural',
      'name:text',
    ])
    expect(messageArguments('{n, plural, other {{who} and # more}}', 'en')).toEqual(['n:plural', 'who:text'])
    expect(messageArguments('{when, date, short}', 'en')).toEqual(['when:date'])
    expect(messageArguments('No arguments', 'en')).toEqual([])
  })

  it('tells a plural apart from a plain {count}', () => {
    expect(messageArguments('{count} areas', 'az')).not.toEqual(
      messageArguments('{count, plural, one {# area} other {# areas}}', 'en'),
    )
  })

  it('does not read plural keywords or branch text as arguments', () => {
    expect(messageArguments('{missing, plural, other {# sahə}}', 'az')).toEqual(['missing:plural'])
  })
})

describe('visibleText', () => {
  it('keeps literal text and drops argument names', () => {
    const words = (message: string) => visibleText(message, 'en').replace(/\s+/g, ' ').trim()
    expect(words('Risk: {risk}')).toBe('Risk:')
    expect(words('Hi {name}, {count, plural, one {# day} other {# days}} left')).toBe('Hi , day days left')
  })
})

describe('emptyBranches', () => {
  it('finds a plural branch with no text', () => {
    expect(emptyBranches('{count, plural, one {} other {# days}}', 'en')).toEqual(['count.one'])
    expect(emptyBranches('{count, plural, other {#}}', 'en')).toEqual([])
  })
})

describe('findBannedHealthTerms', () => {
  it.each([
    ['en', 'We diagnose your sleep', 'diagnos*'],
    ['en', 'This is not a Diagnosis', 'diagnos*'],
    ['en', 'Treat nicotine addiction', 'treat*'],
    ['en', 'Treat nicotine addiction', 'addict*'],
    ['en', 'A cure for stress', 'cure*'],
    ['en', 'Helps prevent heart attacks', 'prevent (a disease)'],
    ['en', 'Lower your risk of death', 'risk*'],
    ['en', 'Your blood pressure is normal', 'normal'],
    ['en', 'An abnormal result', 'abnormal*'],
    ['en', 'Your blood pressure is high', 'high/low health number'],
    ['en', 'You have high cholesterol', 'high/low health number'],
    ['en', 'Predicts how long you will live', 'predict*'],
    ['en', 'Predicts how long you will live', 'how long you will live'],
    ['en', '+5 years to your life', '+X years'],
    ['en', 'Clinically proven method', 'clinically proven'],
    ['en', 'You need to see a doctor about this result', 'need to see a doctor'],
    ['az', 'Qan təzyiqiniz normadadır', 'norma'],
    ['az', 'Normal aralıq', 'norma'],
    ['az', 'Diaqnoz qoyuruq', 'diaqnoz'],
    ['az', 'Nikotin asılılığının müalicəsi', 'müalicə'],
    ['az', 'Nikotin asılılığının müalicəsi', 'asılılığ'],
    ['az', 'Xəstəliyin qarşısını alır', 'xəstəliy'],
    ['az', 'Ölüm riski', 'risk'],
    ['az', 'İnsult riskini azaldır', 'risk'],
    ['az', 'Hipertoniya', 'hipertoniya'],
    ['az', 'Şəkərli diabet', 'diabet'],
    ['az', 'Bioloji yaşınız', 'bioloji yaş'],
    ['az', 'Qan təzyiqiniz yüksəkdir', 'yüksək/aşağı health number'],
    ['az', 'Yüksək qan təzyiqi', 'yüksək/aşağı health number'],
    ['az', 'Sağlık məlumatları', 'sağlık'],
    ['ja', '診断します', '診断'],
    ['ja', '禁煙治療', '治療'],
    ['ja', '病気を予防します', '病気'],
    ['ja', '病気を予防します', '予防'],
    ['ja', '血圧は正常です', '正常'],
    ['ja', '血圧が高いです', '高い/低い health number'],
    ['ja', '高い血圧', '高い/低い health number'],
    ['ja', '死亡リスク', 'リスク'],
    ['ja', '寿命が延びる', '寿命'],
    ['ja', '体内年齢', '体内年齢'],
    ['ja', '脂質異常症', '異常'],
    ['ja', '医学的に証明されています', '医学的に証明'],
  ] as const)('%s: "%s" contains %s', (language, text, term) => {
    expect(findBannedHealthTerms(language, text)).toContain(term)
  })

  it.each([
    ['en', 'Lower mood this week'],
    ['en', 'Very low'],
    ['en', 'In the target range your doctor gave you'],
    ['en', 'Talk to your doctor if you have questions'],
    ['en', 'Habits linked to a longer, healthier life'],
    ['en', 'Do you know your blood pressure reading from the last 12 months?'],
    ['en', 'Quit plan, smoke-free days'],
    ['en', 'Your data is stored securely'],
    ['en', 'A habits score, not a medical test'],
    ['az', 'Həkiminizin dediyi aralıqdadırmı?'],
    ['az', 'Sağlamlıq göstəriciləri'],
    ['az', 'İnformasiya'],
    ['az', 'Bir az qəmgin'],
    ['az', 'Daha az stress'],
    ['ja', '医師から言われた範囲内ですか？'],
    ['ja', '健康で長生きにつながる習慣'],
    ['ja', '生活習慣のスコアです。医療検査ではありません。'],
    ['ja', '少しつらい'],
    ['ja', '気になることがあれば、医師に相談してみてください'],
  ] as const)('%s: "%s" is allowed', (language, text) => {
    expect(findBannedHealthTerms(language, text)).toEqual([])
  })
})

// RF-62: compliance 2.2 and 2.3, intended-purpose 3 and the F7 ruling, in all three languages.
describe('findBannedHealthTerms, RF-62 phrases', () => {
  it.each([
    ['en', 'Stay under the safe limit', 'safe limit'],
    ['en', 'A safe amount of alcohol', 'safe limit'],
    ['en', 'Drink safely this weekend', 'safe limit'],
    ['en', 'You are within limits', 'within limits'],
    ['en', 'Within the recommended limit', 'within limits'],
    ['en', 'Moderate drinking is fine', 'moderate drinking'],
    ['en', 'A moderate drinker', 'moderate drinking'],
    ['en', 'Drink in moderation', 'moderate drinking'],
    ['en', 'Vaping is safer than smoking', 'safer/less harmful (tobacco)'],
    ['en', 'A less harmful choice', 'safer/less harmful (tobacco)'],
    ['en', 'A safer alternative to cigarettes', 'safer/less harmful (tobacco)'],
    ['en', 'Your heart age is 52', 'heart age'],
    ['en', 'Vascular age', 'heart age'],
    ['en', 'Clinically validated', 'clinically validated'],
    ['en', 'Borderline cholesterol', 'borderline'],
    ['en', 'An optimal reading', 'optimal'],
    ['en', 'Elevated glucose', 'elevated'],
    ['en', 'That is a good reading', 'good/bad reading'],
    ['en', 'A bad blood pressure reading', 'good/bad reading'],
    ['en', 'Your reading looks good', 'good/bad reading'],
    ['en', 'The results are worrying', 'good/bad reading'],
    ['az', 'Təhlükəsiz həddi keçməyin', 'təhlükəsiz hədd (safe limit)'],
    ['az', 'Təhlükəsiz miqdarda için', 'təhlükəsiz hədd (safe limit)'],
    ['az', 'Siz hədd daxilindəsiniz', 'hədd daxilində (within limits)'],
    ['az', 'Mötədil içki qəbulu', 'mötədil içki (moderate drinking)'],
    ['az', 'Ölçülü için', 'mötədil içki (moderate drinking)'],
    ['az', 'Elektron siqaret daha az zərərlidir', 'daha az zərərli (safer/less harmful)'],
    ['az', 'Elektron siqaret daha təhlükəsizdir', 'daha az zərərli (safer/less harmful)'],
    ['az', 'Ürəyinizin yaşı 52-dir', 'ürək yaşı (heart age)'],
    ['az', 'Ürək yaşınız', 'ürək yaşı (heart age)'],
    ['az', 'Klinik cəhətdən təsdiqlənib', 'klinik cəhətdən təsdiq'],
    ['az', 'Sərhəd həddə olan təzyiq', 'sərhəd (borderline)'],
    ['az', 'Optimal nəticə', 'optimal'],
    ['az', 'Yüksəlmiş qan şəkəri', 'yüksəlmiş'],
    ['az', 'Bu yaxşı nəticədir', 'yaxşı/pis nəticə (good/bad reading)'],
    ['az', 'Nəticəniz pisdir', 'yaxşı/pis nəticə (good/bad reading)'],
    ['ja', '安全な飲酒量を守りましょう', '安全な量 (safe limit)'],
    ['ja', '上限以内です', '上限以内 (within limits)'],
    ['ja', '許容範囲です', '上限以内 (within limits)'],
    ['ja', '適度な飲酒', '適度な飲酒 (moderate drinking)'],
    ['ja', 'お酒は適量に', '適度な飲酒 (moderate drinking)'],
    ['ja', '電子たばこは害が少ない', '害が少ない (safer/less harmful)'],
    ['ja', '加熱式たばこはより安全です', '害が少ない (safer/less harmful)'],
    ['ja', 'あなたの血管年齢', '心臓年齢 (heart age)'],
    ['ja', '心臓年齢は52歳', '心臓年齢 (heart age)'],
    ['ja', '臨床的に検証済み', '臨床的に検証'],
    ['ja', '境界域の血圧', '境界域'],
    ['ja', '境界型糖尿病', '境界型'],
    ['ja', 'ボーダーラインです', 'ボーダーライン'],
    ['ja', '至適血圧', '至適'],
    ['ja', '最適な数値です', '最適 (optimal reading)'],
    ['ja', 'コレステロールが高値です', '高値'],
    ['ja', '血圧が上昇しています', '上昇 (elevated health number)'],
    ['ja', '良い数値です', '良い/悪い数値 (good/bad reading)'],
    ['ja', '検査結果が悪い', '良い/悪い数値 (good/bad reading)'],
    // Review of #368 (Seima): additions
    ['ja', '適正飲酒を心がけましょう', '適度な飲酒 (moderate drinking)'],
    ['ja', 'お酒を安全に飲むコツ', '安全な量 (safe limit)'],
    ['ja', '安全な飲み方', '安全な量 (safe limit)'],
    ['ja', '電子タバコは安全です', '害が少ない (safer/less harmful)'],
    ['ja', '加熱式煙草なら安全', '害が少ない (safer/less harmful)'],
    ['ja', '加熱式たばこは体への負担が少ない', '害が少ない (safer/less harmful)'],
    ['ja', '電子たばこは体への負担が少ない', '害が少ない (safer/less harmful)'],
    ['ja', '境界値です', '境界値'],
    ['ja', '血糖値が高値', '高値'],
    ['az', 'Təzyiqiniz yüksəlib', 'yüksək/aşağı health number'],
    ['az', 'Xolesterininiz artıb', 'yüksək/aşağı health number'],
    ['az', 'Daha az zərər verir', 'daha az zərərli (safer/less harmful)'],
    ['az', 'Elektron siqaret zərərsizdir', 'daha az zərərli (safer/less harmful)'],
    ['az', 'Zərərsiz elektron siqaret', 'daha az zərərli (safer/less harmful)'],
    ['az', 'Təhlükəsiz içki miqdarı', 'təhlükəsiz hədd (safe limit)'],
  ] as const)('%s: "%s" contains %s', (language, text, term) => {
    expect(findBannedHealthTerms(language, text)).toContain(term)
  })

  it.each([
    ['en', 'Research: Moderate'],
    ['en', "So it's safe if you change or lose your phone."],
    ['en', 'Limit foods'],
    ['en', 'Save reading'],
    ['en', 'If you have questions about this reading, talk to your doctor.'],
    ['en', 'Reading your meal…'],
    ['en', 'Drinking little or no alcohol is one of the habits linked to a longer, healthier life.'],
    ['en', 'Age is used to score you fairly'],
    ['az', 'Araşdırma: Orta'],
    ['az', 'Gündə orta hesabla {steps} addım'],
    ['az', 'Nəticə əlavə edin'],
    ['az', 'Yaxşı'],
    ['az', 'Daha yaxşı işıqda yenidən cəhd edin'],
    ['az', 'Məlumatlarınız təhlükəsiz saxlanılır'],
    ['ja', '医師から言われた範囲内：はい'],
    ['ja', '{good, plural, other {良い食品グループ#つ}}'],
    ['ja', '最近の検査結果を書きとめる'],
    ['ja', '年齢に合わせて、公平にスコアを計算するために使います。'],
    ['ja', '通常1分以内に削除されます'],
    ['ja', '先週より3点アップ'],
    // Review of #368 (Hirao, Seima): narrowings
    ['ja', '基準の内容を確認してください'],
    ['en', 'Healthy eating gets results'],
    ['ja', '睡眠の障害が少ない'],
    ['ja', '被害が小さい'],
    ['ja', '自己最高値を更新しました'],
    ['ja', '最低値'],
    ['ja', '電子メールなら負担が少ない'],
  ] as const)('%s: "%s" is allowed', (language, text) => {
    expect(findBannedHealthTerms(language, text)).toEqual([])
  })
})

describe('findGluedSuffixes', () => {
  it.each([
    ['{count}-dən çox', '{count}-dən'],
    ['{date}da bitir', '{date}da'],
    ["{name}'a göndərin", "{name}'a"],
    ['{n, plural, other {#-cü gün}}', '#-cü'],
    ['{n, plural, other {# gün}}dən sonra', '}}dən'],
    ['Health Connect-i quraşdırın', 'Health Connect-i'],
    ['Apple Health-ə qoşulun', 'Apple Health-ə'],
    [`${appNames.az}-nin tətbiqi`, `${appNames.az}-nin`],
    ['Plusa keçin', 'Plusa'],
    ['Google’un hesabı', 'Google’un'],
    ['Android-də', 'Android-də'],
  ])('finds the ending in "%s"', (message, found) => {
    expect(findGluedSuffixes(message)).toContain(found)
  })

  it.each([
    'Addım {step}/{total}',
    '{from} ilə {to} arası',
    'Bitmə tarixi: {date}',
    '{count} və ya daha çox',
    '{count}+',
    '({percent}%)',
    'Health Connect tətbiqini quraşdırın',
    'Apple Health ilə əlaqələndirin',
    'Google Play mağazasını açın',
    `${appNames.az} tətbiqinin`,
    'Plus tarifinə keçin',
    'Apple cihazı (daxili sensor)',
    'daha {missing, plural, other {# sahə}} əlavə edin',
    'Platforma: iOS (Apple Health)',
  ])('accepts "%s"', (message) => {
    expect(findGluedSuffixes(message)).toEqual([])
  })
})

describe('findNotificationProblems (RF-43)', () => {
  const rulesOf = (...args: Parameters<typeof findNotificationProblems>) => findNotificationProblems(...args).map((problem) => problem.rule)

  it.each([
    ['en', 'Your check-in is ready when you are.'],
    ['en', 'Your week is ready to look back on.'],
    ['az', 'Hazır olduğunuz zaman gündəlik qeydiniz sizi gözləyir.'],
    ['ja', '準備ができたら、今日のチェックをどうぞ。'],
  ] as const)('accepts the neutral %s text "%s"', (language, message) => {
    expect(findNotificationProblems(language, message, topicTermsFor(language, []), true)).toEqual([])
  })

  it.each([
    ['en', 'Time to log your drinks.', 'drink*'],
    ['en', 'How did you sleep?', 'sleep*'],
    ['en', 'Keep your smoke-free streak going.', 'smok*'],
    ['en', 'You missed yesterday.', 'missed'],
    ['en', 'Your score is waiting.', 'score*'],
    ['en', 'Check your Health numbers.', 'health*'],
  ] as const)('finds the topic word in %s "%s"', (language, message, term) => {
    expect(findNotificationProblems(language, message, topicTermsFor(language, []), true)).toContainEqual({ rule: 'topicWord', match: term })
  })

  it('finds an area name in the language given, with an Azerbaijani ending and inside Japanese text', () => {
    expect(rulesOf('az', 'Əhvalınızı qeyd edin.', topicTermsFor('az', ['Əhval']), true)).toContain('topicWord')
    expect(rulesOf('ja', '今日の気分を記録しましょう。', topicTermsFor('ja', ['気分']), true)).toContain('topicWord')
    expect(rulesOf('az', 'Əhvalınızı qeyd edin.', topicTermsFor('az', []), true)).not.toContain('topicWord')
  })

  it('matches an English area name as a whole word only', () => {
    expect(rulesOf('en', 'Somebody is ready.', topicTermsFor('en', ['Body']), true)).not.toContain('topicWord')
    expect(rulesOf('en', 'Your body is ready.', topicTermsFor('en', ['Body']), true)).toContain('topicWord')
  })

  it.each([
    ['en', 'Your 20-second check-in is ready.', 'number'],
    ['ja', '準備ができました！', 'exclamation'],
    ['ja', '３日目の準備ができました。', 'number'],
    ['ja', '三日目の準備ができました。', 'number'],
    ['ja', '一週間のふりかえりをどうぞ。', 'number'],
    ['ja', '百点を目指しましょう。', 'number'],
    ['ja', '千歩あるきましょう。', 'number'],
    ['en', 'Your check-in is ready. Tap to open.', 'twoSentences'],
    ['az', 'Qeydiniz hazırdır. Açmaq üçün toxunun.', 'twoSentences'],
    ['ja', '準備ができました。どうぞ。', 'twoSentences'],
    ['ja', '準備ができました.どうぞ。', 'twoSentences'],
    ['en', 'Your check-in is ready!', 'exclamation'],
    ['en', 'Your check-in is ready \u{1F44B}.', 'emoji'],
    ['en', 'Your check-in is ready when you are', 'noFullStop'],
    ['ja', '準備ができたら、今日のチェックをどうぞ.', 'noFullStop'],
    ['en', 'Your check-in is ready whenever you have a moment.', 'tooLong'],
    ['ja', '準備ができたら、今日のチェックをどうぞ。いつでも大丈夫です、ゆっくりどうぞ。', 'tooLong'],
  ] as const)('%s "%s": %s', (language, message, rule) => {
    expect(rulesOf(language, message, topicTermsFor(language, []), true)).toContain(rule)
  })

  it('accepts one sentence: a single full stop at the very end, trailing spaces ignored', () => {
    expect(rulesOf('en', 'Your check-in is ready when you are. ', topicTermsFor('en', []), true)).toEqual([])
    expect(rulesOf('ja', '準備ができたら、今日のチェックをどうぞ。', topicTermsFor('ja', []), true)).toEqual([])
  })

  it('reports every kanji numeral run, not just the first', () => {
    const numbers = findNotificationProblems('ja', '二日と三日の準備。', topicTermsFor('ja', []), true).filter(
      (problem) => problem.rule === 'number',
    )
    expect(numbers).toEqual([
      { rule: 'number', match: '二' },
      { rule: 'number', match: '三' },
    ])
  })

  it('checks a channel name for words, numbers and marks, not for length or a full stop', () => {
    expect(rulesOf('en', 'Reminders', topicTermsFor('en', []), false)).toEqual([])
    expect(rulesOf('en', 'Sleep reminders', topicTermsFor('en', []), false)).toEqual(['topicWord'])
  })
})
