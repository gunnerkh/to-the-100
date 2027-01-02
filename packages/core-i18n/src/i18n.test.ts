import { IntlMessageFormat } from 'intl-messageformat'
import { describe, expect, it } from 'vitest'
import { localeInfo, pseudoLanguage, supportedLanguages } from './consts'
import { appNames } from './consts/appName'
import { createI18n, resolveLanguage } from './createI18n'
import { flattenKeys } from './flattenKeys'
import { pseudoLocalizeMessage } from './pseudoLocalize'
import { translations } from './translations'

const valueAt = (tree: unknown, key: string): unknown =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], tree)

const englishKeys = flattenKeys(translations.en).sort()

describe('translation resources', () => {
  it('has at least the app name and the four tab titles', () => {
    expect(englishKeys).toEqual(
      expect.arrayContaining(['app.name', 'tabs.family', 'tabs.home', 'tabs.me', 'tabs.progress']),
    )
  })

  it.each(supportedLanguages)('%s has exactly the English keys', (language) => {
    expect(flattenKeys(translations[language]).sort()).toEqual(englishKeys)
  })

  // MF-14: the health-data consent screen has its own keys, with the AI consent screen's text for now.
  it.each(supportedLanguages)('%s: healthConsent.tickBoxError and agree match the aiConsent text', (language) => {
    const strings = translations[language]
    expect(valueAt(strings, 'healthConsent.tickBoxError')).toBe(valueAt(strings, 'aiConsent.tickBoxError'))
    expect(valueAt(strings, 'healthConsent.agree')).toBe(valueAt(strings, 'aiConsent.agree'))
  })

  it.each(supportedLanguages)('%s has no empty values', (language) => {
    for (const key of englishKeys) {
      const value = valueAt(translations[language], key)
      expect(typeof value === 'string' && value.trim().length > 0, `${language}:${key}`).toBe(true)
    }
  })

  it.each(supportedLanguages)('%s parses as a valid ICU message', (language) => {
    const i18n = createI18n({ language })
    for (const key of englishKeys) {
      const value = valueAt(translations[language], key) as string
      expect(() => new IntlMessageFormat(value, language), `${language}:${key}`).not.toThrow()
      if (!value.includes('{')) {
        expect(i18n.t(key), `${language}:${key}`).toBe(value)
      }
    }
  })

  it.each(supportedLanguages)('%s uses the same placeholders as English', (language) => {
    // The argument names from the parsed ICU message ({done}, {target, plural, …}), so a one-word plural or select
    // branch such as "one {it} other {them}" is text, not a placeholder. A placeholder used in several branches counts once.
    type AstNode = { type: number; value?: unknown; options?: Record<string, { value: AstNode[] }>; children?: AstNode[] }
    const argumentTypes = new Set([1, 2, 3, 4, 5, 6]) // argument, number, date, time, select, plural
    const collect = (nodes: AstNode[], names: Set<string>): Set<string> => {
      for (const node of nodes) {
        if (argumentTypes.has(node.type) && typeof node.value === 'string') names.add(node.value)
        for (const option of Object.values(node.options ?? {})) collect(option.value, names)
        if (node.children) collect(node.children, names)
      }
      return names
    }
    const placeholders = (message: string) =>
      [...collect(new IntlMessageFormat(message, 'en').getAst() as AstNode[], new Set())].sort()
    for (const key of englishKeys) {
      expect(placeholders(valueAt(translations[language], key) as string), `${language}:${key}`).toEqual(
        placeholders(valueAt(translations.en, key) as string),
      )
    }
  })

  // RF-05 (consent text 0.2): Dr. Fatima's signed English, word for word (review-sprint rulings 2.1, #224). Any change
  // to these lines goes back to her and is a new consent version (snap-confirm 15.5).
  it('en: the AI consent lines are the signed RF-05 English', () => {
    const signed: Record<string, string> = {
      'aiConsent.intro':
        'To read your meal photos and lab reports, and the text of what you say or type, we send them to an AI service.',
      'aiConsent.what.body':
        'only what you send, to pick out foods, drinks, activities or the numbers on a lab report. It never judges your mood and never receives a recording of your voice.',
      'aiConsent.kept.body':
        'the photo, file or text is deleted straight after reading. Neither we nor {AI_VENDOR_NAME} keep it, and it is never used to train AI. We save only what you check and confirm.',
      'aiConsent.statement':
        `By tapping “Agree and continue”, I agree that ${appNames.en} sends my meal photos, text I say or type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above.`,
      'aiConsent.statementCheckbox':
        `I agree that ${appNames.en} sends my meal photos, text I say or type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above.`,
      'aiConsent.more.sent.body':
        'the photo or file, or the text you say or type for reading, and the app language. Not your name, email, score or Apple Health or Health Connect data. A lab report photo shows whatever is printed on it.',
      'aiConsent.more.howLong.body':
        "the photo, file or text is deleted from our servers and by {AI_VENDOR_NAME} straight after reading, usually within a minute. Only the items you confirm are saved to your account. A lab report photo or file is used only to read its numbers, then deleted. The app doesn't keep a copy on your phone or in your account. We keep a count of AI logs (date, kind, your plan and whether it worked, never the content) for 35 days, for the daily limits and support questions.",
    }
    for (const [key, text] of Object.entries(signed)) expect(valueAt(translations.en, key), key).toBe(text)
    expect(valueAt(translations.en, 'aiConsent.title')).toBe('Photo and voice logging uses AI')
  })

  // RF-05: the app records no audio (#210) and keeps no lab report file (decision 67), so no AI consent or AI-off line
  // may say so in any language. EN "a recording of your voice" stays: it says the AI never receives one.
  const aiReadingKeys = englishKeys.filter((key) => key.startsWith('aiConsent.') || key.startsWith('me.privacy.ai'))
  const claimsRecordingOrKeptFile = {
    en: /voice recording|photo, recording|keep a lab report file|stored encrypted in your account/i,
    az: /səs yazı|faylını saxlamağı/i,
    ja: /録音|ファイルを残すことを選んだ/,
  }
  it.each(supportedLanguages)('%s: no AI consent line speaks of voice recordings or a kept lab report file', (language) => {
    expect(aiReadingKeys.length).toBeGreaterThan(10)
    for (const key of aiReadingKeys) {
      expect(valueAt(translations[language], key) as string, `${language}:${key}`).not.toMatch(claimsRecordingOrKeptFile[language])
    }
  })

  // The agreement line names the button word for word (G109), so people can find it.
  it.each(supportedLanguages)('%s: aiConsent.statement quotes the agree button exactly', (language) => {
    const strings = translations[language]
    const quoted = language === 'ja' ? `「${valueAt(strings, 'aiConsent.agree')}」` : `“${valueAt(strings, 'aiConsent.agree')}”`
    expect(valueAt(strings, 'aiConsent.statement') as string).toContain(quoted)
  })

  it.each(['en', 'az', 'ja'] as const)('RF-130: %s: the note after a country change names the "no" button word for word', (language) => {
    const { t } = createI18n({ language })
    expect(t('healthConsent.countryDeclineNote')).toMatch(new RegExp(`[“「]${t('onboarding.consent.notNow')}[”」]`))
  })

  it.each(['en', 'az', 'ja'] as const)('RF-156: %s: "This agreement has changed" goes on word for word as "You changed your country"', (language) => {
    const { t } = createI18n({ language })
    const afterFirstClause = (text: string) => text.slice(text.search(/[,、]/))
    expect(afterFirstClause(t('healthConsent.changed'))).toBe(afterFirstClause(t('healthConsent.countryChanged')))
  })

  // EN and JA: the checkbox label is the statement without its "By tapping …" opening, so the two can't drift apart.
  // (AZ ends the two differently, "razılıq verirəm" vs "razıyam", so it is checked by the native legal reader.)
  it.each(['en', 'ja'] as const)('%s: aiConsent.statementCheckbox is the statement without the button opening', (language) => {
    const strings = translations[language]
    expect((valueAt(strings, 'aiConsent.statement') as string).endsWith(valueAt(strings, 'aiConsent.statementCheckbox') as string)).toBe(true)
  })

  // RF-84: Dr. Fatima's signed English (14 Dec, #323) and the AZ/JA she approved (14 Dec, #331; batch 13 row R1),
  // word for word. Each names vapes. Any change goes back to her; native reviewers may still change AZ/JA (batch 13).
  it('pillar.smokeFree.why is the signed RF-84 text, with the vapes sentence, in every language', () => {
    const signed = {
      en: 'Not smoking is one of the habits most strongly linked to a longer, healthier life. Vapes count here too. After quitting, the points go up at 1, 5 and 15 years.',
      az: 'Tütün çəkməmək uzun və sağlam həyatla ən güclü əlaqəsi olan vərdişlərdən biridir. Burada elektron siqaret də nəzərə alınır. Tərk etdikdən 1, 5 və 15 il keçəndə xallar artır.',
      ja: 'たばこを吸わないことは、健康で長生きすることと最も強く関連している習慣のひとつです。電子たばこも、ここに含まれます。やめてから1年、5年、15年の節目に、点数が上がります。',
    }
    for (const language of supportedLanguages) {
      expect(valueAt(translations[language], 'pillar.smokeFree.why'), language).toBe(signed[language])
    }
  })

  // RF-112 (weekly review 8.2, Dr. Fatima 18 Dec, #405): `cravingPlan` is offered to vape-only and former users, so
  // the AZ uses G56 "Çəkmək istəyəndə" (batch 9 row 29), never "siqaret", which is wrong for vapers and leaves out
  // hookah (G11). Native reviewers may still change the wording; any change goes back to Dr. Fatima.
  it('az: focusIdea.smokeFree.cravingPlan is the G56 wording, with no "siqaret"', () => {
    const azCravingPlan = valueAt(translations.az, 'focusIdea.smokeFree.cravingPlan') as string
    expect(azCravingPlan).toBe('Çəkmək istəyəndə nə edəcəyinizi əvvəlcədən planlaşdırın')
    expect(azCravingPlan).not.toMatch(/siqaret/i)
  })

  // RF-23, iPhone simulator at 200%, 20 Dec: "Keçən həftədən 6 bal az" wrapped as ".. 6 bal / az", leaving "az" alone on
  // a line. The visible AZ count, "bal" and direction are joined by no-break spaces so they wrap as one piece. The
  // screen reader variants (home.score.a11y.trend*, progress.moved.*A11y) keep plain spaces.
  it.each([
    ['home.score.trendUp', '{count}\u00A0bal\u00A0çox'],
    ['home.score.trendDown', '{count}\u00A0bal\u00A0az'],
    ['progress.moved.higher', '{count}\u00A0bal\u00A0çox'],
    ['progress.moved.lower', '{count}\u00A0bal\u00A0az'],
  ])('az %s keeps the count, "bal" and the direction on one line', (key, joined) => {
    expect(valueAt(translations.az, key)).toContain(joined)
  })

  // Same 200% review, 20 Dec (Seima): a number and the short word after it (xal, gün, sm, kq, saat, dəq, ml, a trailing
  // "çox") wrap as one piece in visible AZ text. The other spaces stay plain so the line can still break there.
  it.each([
    ['weeklyReview.week.stepsDays', '7 gündən {count}\u00A0gün: {steps}\u00A0və ya daha\u00A0çox\u00A0addım'],
    ['scoreInfo.groupPoints', '{group} · {points}\u00A0xal'],
    ['scoreInfo.areaRow', 'Ən çox {weight}\u00A0xal · Elmi əsas: {level}'],
    ['onboarding.profile.heightValue', '{value}\u00A0sm'],
    ['onboarding.profile.weightValue', '{value}\u00A0kq'],
    ['home.sleepValue', '{hours}\u00A0saat {minutes}\u00A0dəq'],
    ['debugHealth.night.asleep', '{date}: {hours}\u00A0saat {minutes}\u00A0dəq yuxu'],
    ['debugHealth.night.inBed', '{date}: {hours}\u00A0saat {minutes}\u00A0dəq yataqda'],
    ['weeklyReview.value.days', '{count, plural, one {#\u00A0gün} other {#\u00A0gün}}'],
    ['weeklyReview.value.hours', '{count, plural, one {#\u00A0saat} other {#\u00A0saat}}'],
    ['weeklyReview.value.cigarettes', '{count, plural, one {#\u00A0siqaret} other {#\u00A0siqaret}}'],
    ['snap.drink.size', '{ml}\u00A0ml'],
    ['snap.drink.sizeEach', 'hər biri {ml}\u00A0ml'],
    // Seima's #446 review list (20 Dec): the area status lines, drinks, minutes and the area progress units.
    ['pillar.activity.steps.status', 'Gündə orta hesabla {steps}\u00A0addım'],
    ['pillar.activity.sitting.status', 'Gündə təxminən {hours}\u00A0saat'],
    ['pillar.activity.tv.status', 'Gündə təxminən {hours}\u00A0saat'],
    ['pillar.food.goodGroups.status', 'Gündə orta hesabla {avg} qrup, {days, plural, other {#\u00A0gün}} qeyd olunub'],
    ['pillar.food.limitFoods.status', 'Gündə orta hesabla {avg} növ, {days, plural, other {#\u00A0gün}} qeyd olunub'],
    ['pillar.mood.practice.status', 'Son 4 həftədə həftədə orta hesabla {days}\u00A0gün'],
    ['pillar.fitness.strength.status', 'Son 4 həftədə həftədə orta hesabla {avg}\u00A0gün'],
    ['pillar.familyFriends.socialDays.status', 'Son 4 həftədə həftədə orta hesabla {avg}\u00A0gün'],
    ['pillar.alcohol.dataRow', '{count, plural, other {#\u00A0içki}}'],
    // Seima's #448 review: the rest of the drinks and minutes lines ("aktiv" joins the number; "dəqiqə" may wrap).
    ['pillar.alcohol.pattern.status', '{drinks, plural, other {#\u00A0içki}}, {days, plural, other {#\u00A0gün}} cavablanıb'],
    ['checkIn.drinks.fromLogs', 'Qeydlərinizdən: təxminən {count, plural, other {#\u00A0içki}}'],
    ['pillar.activity.activeMinutes.status', 'Son 7 gündə {minutes, plural, other {#\u00A0aktiv dəqiqə}}'],
    ['snap.drink.line', '{size} · təxminən {count, plural, other {#\u00A0içki}}'],
    ['snap.edit.total', 'Təxminən {count, plural, other {#\u00A0içki}}'],
    ['snap.item.minutes', '{count, plural, other {#\u00A0dəqiqə}}'],
    ['weeklyReview.step.time', 'Təxminən {minutes, plural, one {#\u00A0dəqiqə} other {#\u00A0dəqiqə}}'],
    [
      'pillar.detail.progress',
      '{unit, select, days {{have}/{need}\u00A0gün} nights {{have}/{need}\u00A0gecə} taps {{have}/{need} əhval qeydi} weeks {{have}/{need}\u00A0həftə} other {{have}/{need}}}',
    ],
  ])('az %s keeps each number and its unit on one line', (key, value) => {
    expect(valueAt(translations.az, key)).toBe(value)
  })

  // The same rule in English (20 Dec): a number and its short unit (cm, kg, h, min, points, ml, day, hour, cigarette)
  // wrap as one piece in visible text. Between "{hours} h" and "{minutes} min" the space stays plain.
  it.each([
    ['onboarding.profile.heightValue', '{value}\u00A0cm'],
    ['onboarding.profile.weightValue', '{value}\u00A0kg'],
    ['home.sleepValue', '{hours}\u00A0h {minutes}\u00A0min'],
    ['debugHealth.night.asleep', '{date}: {hours}\u00A0h {minutes}\u00A0min asleep'],
    ['debugHealth.night.inBed', '{date}: {hours}\u00A0h {minutes}\u00A0min in bed'],
    ['scoreInfo.groupPoints', '{group} · {points}\u00A0points'],
    ['scoreInfo.areaRow', 'Up to {weight}\u00A0points · Research: {level}'],
    ['snap.drink.size', '{ml}\u00A0ml'],
    ['snap.drink.sizeEach', '{ml}\u00A0ml each'],
    ['weeklyReview.value.days', '{count, plural, one {#\u00A0day} other {#\u00A0days}}'],
    ['weeklyReview.value.hours', '{count, plural, one {#\u00A0hour} other {#\u00A0hours}}'],
    ['weeklyReview.value.cigarettes', '{count, plural, one {#\u00A0cigarette} other {#\u00A0cigarettes}}'],
  ])('en %s keeps each number and its unit on one line', (key, value) => {
    expect(valueAt(translations.en, key)).toBe(value)
  })

  it.each([
    ['onboarding.profile.heightValue', '{value}\u00A0cm'],
    ['onboarding.profile.weightValue', '{value}\u00A0kg'],
    // RF-23, simulator at 200% (20 Dec): 「野菜を食べた日：7 / 日」. Japanese can break between any two characters, so
    // a word joiner (U+2060), not a space, keeps the number with its counter (glossary, "No-break space after a number").
    ['weeklyReview.week.smokeFreeDays', '今週たばこを吸わなかった日：{count, plural, other {#\u2060日}}'],
    ['weeklyReview.week.vapeFreeDays', '今週電子たばこを吸わなかった日：{count, plural, other {#\u2060日}}'],
    ['weeklyReview.week.stepsDays', '7\u2060日中{count}\u2060日、{steps}\u2060歩以上'],
    ['weeklyReview.week.alcoholFreeDays', '今週お酒を飲まなかった日：{count, plural, other {#\u2060日}}'],
    ['weeklyReview.week.vegetableDays', '野菜を食べた日：{count, plural, other {#\u2060日}}'],
    ['weeklyReview.week.sleepNights', '7〜9時間眠れた夜：{count, plural, other {#\u2060晩}}'],
    ['weeklyReview.week.checkInDays', '今日のチェックをした日：{count, plural, other {#\u2060日}}'],
    [
      'quitPlan.freeDays',
      '{product, select, vape {これまでに電子たばこを吸わなかった日：{count, plural, other {#\u2060日}}} other {これまでにたばこを吸わなかった日：{count, plural, other {#\u2060日}}}}',
    ],
  ])('ja %s keeps the number and its unit on one line', (key, value) => {
    expect(valueAt(translations.ja, key)).toBe(value)
  })

  // The joiner is layout only: without it the shown text is the same words as before.
  it('ja weekly review lines show the number joined to its counter, with the wording unchanged', () => {
    const { t } = createI18n({ language: 'ja' })
    const shown = t('weeklyReview.week.vegetableDays', { count: 7 })
    expect(shown).toBe('野菜を食べた日：7\u2060日')
    expect(shown.replaceAll('\u2060', '')).toBe('野菜を食べた日：7日')
    expect(t('weeklyReview.week.sleepNights', { count: 5 }).replaceAll('\u2060', '')).toBe('7〜9時間眠れた夜：5晩')
    expect(t('weeklyReview.week.stepsDays', { count: 4, steps: '8,000' }).replaceAll('\u2060', '')).toBe('7日中4日、8,000歩以上')
  })

  it.each([
    'home.score.a11y.trendUp',
    'home.score.a11y.trendDown',
    'progress.moved.higherA11y',
    'progress.moved.lowerA11y',
    'scoreInfo.areaRowA11y',
  ])(
    'az %s (screen reader only) has no no-break space',
    (key) => {
      expect(valueAt(translations.az, key)).not.toContain('\u00A0')
    },
  )

  it.each(['progress.moved.higherA11y', 'progress.moved.lowerA11y', 'scoreInfo.areaRowA11y'])(
    'en %s (screen reader only) has no no-break space',
    (key) => {
      expect(valueAt(translations.en, key)).not.toContain('\u00A0')
    },
  )

  // RF-302: the score counts only these three oils (scoring spec 6.2), so no text may offer "healthy" or "plant" oils.
  it.each([
    ['en', ['olive', 'rapeseed', 'sesame']],
    ['az', ['zeytun', 'raps', 'küncüt']],
    ['ja', ['オリーブ油', 'なたね油', 'ごま油']],
  ] as const)('%s names the oils that the score counts', (language, oils) => {
    for (const key of ['checkIn.food.healthyOils', 'pillar.food.goodGroups.help']) {
      const text = String(valueAt(translations[language], key)).toLowerCase()
      for (const oil of oils) expect(text).toContain(oil)
      expect(text).not.toMatch(/healthy oil|plant oil|bitki yağı|植物油/)
    }
  })

  it('marks Azerbaijani and Japanese as needing native review', () => {
    expect(localeInfo.az.reviewStatus).toBe('needsNativeReview')
    expect(localeInfo.ja.reviewStatus).toBe('needsNativeReview')
  })
})

describe('createI18n', () => {
  it('returns translated tab titles', () => {
    expect(createI18n({ language: 'az' }).t('tabs.home')).toBe('Ana səhifə')
    expect(createI18n({ language: 'ja' }).t('tabs.progress')).toBe('あゆみ')
  })

  it('falls back to English for an unknown language', () => {
    expect(createI18n({ language: 'fr' }).t('tabs.me')).toBe('Me')
  })

  it('formats ICU plurals per language', () => {
    const resources = {
      en: { days: '{count, plural, one {# day} other {# days}}' },
      ja: { days: '{count, plural, other {#日}}' },
    }
    const english = createI18n({ language: 'en', resources })
    expect(english.t('days', { count: 1 })).toBe('1 day')
    expect(english.t('days', { count: 3 })).toBe('3 days')
    expect(createI18n({ language: 'ja', resources }).t('days', { count: 3 })).toBe('3日')
  })
})

describe('resolveLanguage', () => {
  it('picks the first supported device language', () => {
    expect(resolveLanguage(['de-DE', 'az-Latn-AZ', 'en-GB'])).toBe('az')
    expect(resolveLanguage(['ja_JP'])).toBe('ja')
  })

  it('defaults to English', () => {
    expect(resolveLanguage([])).toBe('en')
    expect(resolveLanguage(['ru-RU'])).toBe('en')
  })
})

describe('pseudo-locale', () => {
  it('is at least 40% longer than English for every key', () => {
    for (const key of englishKeys) {
      const source = valueAt(translations.en, key) as string
      expect(pseudoLocalizeMessage(source).length).toBeGreaterThanOrEqual(Math.ceil(source.length * 1.4))
    }
  })

  it('accents text and brackets it', () => {
    expect(pseudoLocalizeMessage('Home')).toMatch(/^\[Ĥöɱé~+\]$/)
  })

  it('keeps placeholders and plural syntax working', () => {
    const message = pseudoLocalizeMessage('Hi {name}, {count, plural, one {# day} other {# days}} left')
    expect(message).toContain('{name}')
    const i18n = createI18n({ language: 'en', resources: { en: { greeting: message } } })
    expect(i18n.t('greeting', { name: 'Ada', count: 2 })).toMatch(/^\[Ĥí Ada, 2 ďáýš ļéƒţ~+\]$/)
  })

  it('is available as en-XA when requested', () => {
    const i18n = createI18n({ language: pseudoLanguage, includePseudoLocale: true })
    expect(i18n.t('tabs.progress')).toMatch(/^\[Þŕöğŕéšš~+\]$/)
  })
})
