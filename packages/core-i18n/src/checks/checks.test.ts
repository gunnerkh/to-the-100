import { describe, expect, it } from 'vitest'
import { findGluedSuffixes } from './azSuffixes'
import { findBannedHealthTerms } from './healthWords'
import { emptyBranches, messageArguments, visibleText } from './messageParts'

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

describe('findGluedSuffixes', () => {
  it.each([
    ['{count}-dən çox', '{count}-dən'],
    ['{date}da bitir', '{date}da'],
    ["{name}'a göndərin", "{name}'a"],
    ['{n, plural, other {#-cü gün}}', '#-cü'],
    ['{n, plural, other {# gün}}dən sonra', '}}dən'],
    ['Health Connect-i quraşdırın', 'Health Connect-i'],
    ['Apple Health-ə qoşulun', 'Apple Health-ə'],
    ['To-the-100-ün tətbiqi', 'To-the-100-ün'],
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
    'To-the-100 tətbiqinin',
    'Plus tarifinə keçin',
    'Apple cihazı (daxili sensor)',
    'daha {missing, plural, other {# sahə}} əlavə edin',
    'Platforma: iOS (Apple Health)',
  ])('accepts "%s"', (message) => {
    expect(findGluedSuffixes(message)).toEqual([])
  })
})
