import { describe, expect, it } from 'vitest'
import { supportedLanguages, untranslatedKeys } from '../consts'
import { translations } from '../translations'
import type { SupportedLanguage, TranslationTree } from '../types'
import { allowList } from './allowList'

// F7 part 1 strings (docs/qa/f7-test-plan.md, cases NF-01, NF-02, NH-01, W-01, W-02 for the keys in this part).
// The fixture is copied from Dr. Fatima's ruling (docs/compliance/health-numbers-ruling-2026-12-05.md, sections 8 and
// 11) and the notifications sign-off of 12 Dec 2026. A change to the English fails here and goes back to her.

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

const keysUnder = (language: SupportedLanguage, prefix: string): string[] =>
  [...messages[language].keys()].filter((key) => key.startsWith(prefix))

const f7Prefixes = ['healthNumbers.', 'lab.', 'pillar.healthNumbers.', 'settings.notifications.']

const needFieldSentences = {
  'healthNumbers.needField.top': 'Fill in the top number to continue.',
  'healthNumbers.needField.bottom': 'Fill in the bottom number to continue.',
  'healthNumbers.needField.value': 'Fill in the number to continue.',
  'healthNumbers.needField.type': 'Choose the test type to continue.',
  'healthNumbers.needField.unit': 'Choose the unit to continue.',
  'healthNumbers.needField.date': 'Choose the date to continue.',
}

// Ruling 8 (entry, checks, safety lines) and ruling 11.1 (design H strings) for the number pad entry.
const signedEntryStrings = {
  ...needFieldSentences,
  'healthNumbers.entry.bp.title': 'Blood pressure',
  'healthNumbers.entry.bp.top': 'Top number (systolic)',
  'healthNumbers.entry.bp.bottom': 'Bottom number (diastolic)',
  'healthNumbers.entry.sugar.title': 'Blood sugar',
  'healthNumbers.entry.sugar.which': 'Which test is it?',
  'healthNumbers.entry.sugar.hba1c': 'HbA1c',
  'healthNumbers.entry.sugar.fasting': 'Fasting blood sugar',
  'healthNumbers.entry.sugar.helper': "Only HbA1c or a fasting test counts here. Readings after eating aren't used.",
  'healthNumbers.entry.chol.title': 'Cholesterol',
  'healthNumbers.entry.chol.which': 'Which value is it?',
  'healthNumbers.entry.chol.ldl': 'LDL cholesterol',
  'healthNumbers.entry.chol.nonHdl': 'Non-HDL cholesterol',
  'healthNumbers.entry.chol.helper': "Use the LDL or non-HDL value from your report. Total and HDL cholesterol aren't used.",
  'healthNumbers.entry.unit': 'Unit',
  'healthNumbers.entry.date': 'Date measured',
  'healthNumbers.entry.save': 'Save reading',
  'healthNumbers.entry.saved': 'Reading saved.',
  'healthNumbers.check.blocked': "This doesn't look like a {number} reading. Check the number and the unit.",
  'healthNumbers.check.unit': "This looks like it's in {unit}.",
  'healthNumbers.check.unitButton': 'Change to {unit}',
  'healthNumbers.check.bpOrder': 'The top number should be larger than the bottom number. Check both.',
  'healthNumbers.check.futureDate': "The date can't be in the future.",
  'healthNumbers.check.confirmTitle': 'Please check this reading',
  'healthNumbers.check.confirmBody': 'You entered {value} {unit}. Is that right?',
  'healthNumbers.check.confirmYes': 'Yes, save it',
  'healthNumbers.check.confirmChange': 'Change it',
  'healthNumbers.safety.urgent': 'If you feel unwell now, call {emergencyNumber}.',
  'healthNumbers.safety.callButton': 'Call {emergencyNumber}',
  'healthNumbers.safety.remeasure': 'If you measured it just now, rest for 5 minutes and measure again.',
  'healthNumbers.safety.doctor': 'If you have questions about this reading, talk to your doctor.',
  'healthNumbers.step': '{step} of {count}',
  'healthNumbers.needAnswer': 'Choose an answer to save.',
  'healthNumbers.nextField': 'Next field',
  'healthNumbers.when.value': '{when} · Change',
  'healthNumbers.unitA11y.percent': 'percent',
  'healthNumbers.unitA11y.mmolPerMol': 'millimoles per mole',
  'healthNumbers.unitA11y.mmolPerL': 'millimoles per litre',
  'healthNumbers.unitA11y.mgPerDl': 'milligrams per decilitre',
  'healthNumbers.unitA11y.mmHg': 'millimetres of mercury',
  'healthNumbers.saveError': "Couldn't save that. Try again.",
  'healthNumbers.discard.title': 'Discard this reading?',
  'healthNumbers.discard.keep': 'Keep editing',
  'healthNumbers.discard.confirm': 'Discard',
}

// All readings, change and delete (2c): ruling 11.1, with three texts changed or added on 27 Dec 2026.
const signedReadingStrings = {
  'healthNumbers.list.fromLab': 'From a lab report',
  'healthNumbers.list.helper':
    "The latest reading of each number counts in your score if it's from the last 12 months and you answered that it's in the target range your doctor gave you. All your readings are kept here.",
  'healthNumbers.list.showOlder': 'Show older',
  'healthNumbers.list.loadError': "Couldn't load your readings. Try again.",
  'healthNumbers.a11y.bp': '{top} over {bottom}',
  'healthNumbers.edit.title': 'Change reading',
  'healthNumbers.edit.delete': 'Delete this reading',
  'healthNumbers.edit.discardTitle': 'Discard your changes?',
  'healthNumbers.edit.gone': 'This reading was deleted.',
  'healthNumbers.delete.title': 'Delete this reading?',
  'healthNumbers.delete.body': 'It will be deleted from all your phones. Your score may change.',
  'healthNumbers.delete.keep': 'Keep it',
  'healthNumbers.delete.confirm': 'Delete',
  'healthNumbers.deletedToast': 'Reading deleted.',
}

// Blood pressure from the health app (2b; health-numbers 11.1, Dr. Fatima, 27 Dec 2026).
const signedImportedStrings = {
  'healthNumbers.list.helperHealthApp': "For each number, only the latest reading you've answered for can count in your score. It counts if it's from the last 12 months and you answered that it's in the target range your doctor gave you. Readings you've answered for are kept here. If you haven't answered for a reading from another health app, a newer one replaces it.",
  'healthNumbers.list.fromHealthApp': 'From another health app',
  'healthNumbers.list.notAnswered': "Not answered yet, so it doesn't count in your score.",
  'healthNumbers.list.numbersElsewhere': "The numbers aren't on this phone. They're kept only on the phone that read them.",
  'healthNumbers.imported.notChecked': "The app doesn't check these numbers or warn you about them.",
  'healthNumbers.delete.bodyHealthApp': "This deletes the reading in this app, on all your phones. It isn't deleted from the health app it came from. It normally won't come back to this app. If it does, you can delete it again. Your score may change.",
}

const signedCalendarStrings = {
  'healthNumbers.when.otherDay': 'Another day',
  'healthNumbers.when.year': 'Year',
  'healthNumbers.when.month': 'Month',
  'healthNumbers.when.previousMonthA11y': 'Previous month',
  'healthNumbers.when.nextMonthA11y': 'Next month',
  'healthNumbers.when.chooseMonthA11y': '{month}. Choose month and year',
}

// Rulings of 5 and 12 Dec 2026, section 9.
const signedSugarStrings = {
  'healthNumbers.sugar.leaveOut': 'Leave blood sugar out of my score',
  'healthNumbers.sugar.leaveOutHelper': 'Your score is then worked out without it.',
  'healthNumbers.sugar.leftOut': 'Left out of your score',
  'healthNumbers.sugar.addBack': 'Count it again',
}

// Rulings of 31 Dec 2026 (PRD-002, RF-249; docs/product/decisions-log.md 103).
const signedActivityStrings = {
  'pillar.detail.notMeasured': 'Not measured',
  'pillar.activity.wheelchair.notMeasured': "The app can't measure Activity yet for people who use a wheelchair. It isn't counted as 0. Any 6 other areas are enough for a score.",
  'pillar.activity.wheelchair.line': "Activity isn't counted until this question is answered. Your answer tells the app if it can measure Activity for you.",
  'pillar.activity.wheelchair.change': 'Change answer',
  'pillar.activity.wheelchair.changeA11y': 'Change answer: Do you use a wheelchair?',
  'pillar.activity.whyGeneral': 'Moving more during the day is linked to a longer, healthier life.',
  'pillar.activity.addQuestion': 'Answer one question about using a wheelchair.',
  'home.areas.notMeasuredNowA11yLabel': '{area}, not measured',
  'scoreInfo.change.pausedActivityQuestion': "Not counted in your score right now: Activity. There's one question about it.",
  'scoreInfo.change.answerQuestion': 'Answer the question',
}

const signedNotificationSettings = {
  'settings.notifications.showDetails': 'Show details in notifications',
  'settings.notifications.detailsHelper':
    'Your notifications stay neutral either way. Nothing about your health shows on your lock screen.',
}

describe('the six needField sentences (NF-01, NF-02)', () => {
  it('English has exactly the six signed sentences, byte for byte', () => {
    expect(Object.fromEntries(keysUnder('en', 'healthNumbers.needField').map((key) => [key, messages.en.get(key)]))).toEqual(
      needFieldSentences,
    )
  })

  it.each(supportedLanguages)('%s: no retired `healthNumbers.needField` leaf and no {field} placeholder', (language) => {
    expect(messages[language].has('healthNumbers.needField')).toBe(false)
    expect(keysUnder(language, 'healthNumbers.').filter((key) => messages[language].get(key)?.includes('{field}'))).toEqual([])
  })

  it.each(supportedLanguages)('%s: the same six keys, none with a placeholder', (language) => {
    const keys = keysUnder(language, 'healthNumbers.needField.')
    expect(keys.sort()).toEqual(Object.keys(needFieldSentences).sort())
    expect(keys.filter((key) => messages[language].get(key)?.includes('{'))).toEqual([])
  })
})

describe('signed English for the number pad entry (W-02, part 1 keys)', () => {
  it.each(Object.entries(signedEntryStrings))('%s', (key, english) => {
    expect(messages.en.get(key)).toBe(english)
  })
})

describe('signed English for all readings, change and delete (2c)', () => {
  it.each(Object.entries(signedReadingStrings))('%s', (key, english) => {
    expect(messages.en.get(key)).toBe(english)
  })
})

describe('signed English for blood pressure from the health app (2b)', () => {
  it.each(Object.entries(signedImportedStrings))('%s', (key, english) => {
    expect(messages.en.get(key)).toBe(english)
  })

  // Step E can't switch it on with a language that doesn't say how these readings are kept.
  it.each(supportedLanguages)('%s: every text is there', (language) => {
    expect(Object.keys(signedImportedStrings).filter((key) => !messages[language].get(key))).toEqual([])
  })
})

describe('signed English for the calendar (2d)', () => {
  it.each(Object.entries(signedCalendarStrings))('%s', (key, english) => {
    expect(messages.en.get(key)).toBe(english)
  })
})

describe('signed English for leaving blood sugar out of the score (2d)', () => {
  it.each(Object.entries(signedSugarStrings))('%s', (key, english) => {
    expect(messages.en.get(key)).toBe(english)
  })
})

describe('signed texts about Activity and the wheelchair question', () => {
  it.each(Object.entries(signedActivityStrings))('%s', (key, english) => {
    expect(messages.en.get(key)).toBe(english)
  })

  it('no text calls a wheelchair "əlil arabası": it labels the person', () => {
    expect([...messages.az].filter(([, text]) => /əlil araba/i.test(text))).toEqual([])
  })
})

describe('the neutral notification helper (NH-01)', () => {
  it.each(Object.entries(signedNotificationSettings))('%s is the signed English', (key, english) => {
    expect(messages.en.get(key)).toBe(english)
  })

  it.each(supportedLanguages)('%s: no `notifications.settings.*` key and no old helper text', (language) => {
    expect(keysUnder(language, 'notifications.settings.')).toEqual([])
    const oldHelper = 'Your reminders stay neutral either way. Nothing personal shows on your lock screen.'
    expect([...messages[language].values()].filter((message) => message === oldHelper)).toEqual([])
  })
})

describe('F7 wording (W-01)', () => {
  const isF7Key = (key: string) => f7Prefixes.some((prefix) => key.startsWith(prefix))

  it.each(supportedLanguages)('%s: no "!" in any F7 string', (language) => {
    expect([...messages[language]].filter(([key, message]) => isF7Key(key) && message.includes('!')).map(([key]) => key)).toEqual([])
  })

  it('no allow-list entry for an F7 key (the health-word check runs on them in strings.test.ts)', () => {
    expect(allowList.filter((entry) => isF7Key(entry.key))).toEqual([])
  })

  it('Azerbaijani: no "norma" or "hədəf" in the health number strings', () => {
    const found = [...messages.az].filter(
      ([key, message]) => (key.startsWith('healthNumbers.') || key.startsWith('pillar.healthNumbers.')) && /norma|hədəf/i.test(message),
    )
    expect(found.map(([key]) => key)).toEqual([])
  })

  it('Japanese: no 「目標」 in the target lines', () => {
    const targetKeys = ['pillar.healthNumbers.targetRange', 'pillar.healthNumbers.targetLine']
    expect(targetKeys.filter((key) => messages.ja.get(key)?.includes('目標'))).toEqual([])
  })
})

// LN-01: the lab photo promise (ruling 8 and 11.5 note 5; design 8.5 slot D; founder decision 67). The check screen is
// build part 3 and `lab.notKept` is not in en.ts yet (16 Dec 2026). Until it lands, a wrong English fails here and the
// missing key is a todo; when part 3 adds it, turn the todo into a real `it` that requires the key.
describe('the lab photo line (LN-01)', () => {
  const signedNotKept = 'The photo is deleted once the numbers are read.'

  it('lab.notKept, where present, is the signed English byte for byte', () => {
    const english = messages.en.get('lab.notKept')
    if (english !== undefined) expect(english).toBe(signedNotKept)
    expect([...messages.en].filter(([key, message]) => key !== 'lab.notKept' && message === signedNotKept)).toEqual([])
  })

  it.todo('lab.notKept exists in en, az and ja (part 3 adds the key)')

  it.each(supportedLanguages)('%s: no retired `healthNumbers.scan.deleted` key and no "Photo deleted after reading." under healthNumbers', (language) => {
    expect(messages[language].has('healthNumbers.scan.deleted')).toBe(false)
    const retired = messages[language].get('snap.photoDeleted')
    expect(retired).toBeDefined()
    expect(keysUnder(language, 'healthNumbers.').filter((key) => messages[language].get(key) === retired)).toEqual([])
  })

  // Keys are typed (TranslationKey), so with no `lab.keep` key no screen can call t('lab.keep') and pass typecheck.
  it.each(supportedLanguages)('%s: no `lab.keep` key (decision 67: keeping a copy is Coming soon)', (language) => {
    expect([...messages[language].keys()].filter((key) => key === 'lab.keep' || key.startsWith('lab.keep.'))).toEqual([])
  })
})

// Hirao's review of #320: an English placeholder in AZ or JA must be on `untranslatedKeys`, so the release gate
// (apps/mobile/release/untranslatedGate.ts) can refuse a preview or production build until Seima's translation lands.
describe('English placeholders in Azerbaijani and Japanese (release gate)', () => {
  // Values that are meant to read the same in every language.
  const identicalByDesign = ['healthNumbers.entry.sugar.hba1c', 'settings.notifications.summarySeparator']
  const translatedLanguages = ['az', 'ja'] as const

  it.each(translatedLanguages)('%s: every F7 value equal to the English is on untranslatedKeys', (language) => {
    const sameAsEnglish = [...messages[language]]
      .filter(([key, message]) => f7Prefixes.some((prefix) => key.startsWith(prefix)) && messages.en.get(key) === message)
      .map(([key]) => key)
      .filter((key) => !identicalByDesign.includes(key))
    expect(sameAsEnglish.filter((key) => !untranslatedKeys[language].includes(key))).toEqual([])
  })

  it.each(translatedLanguages)('%s: every key on untranslatedKeys exists and is still the English (else take it off)', (language) => {
    const stale = untranslatedKeys[language].filter((key) => !messages[language].has(key) || messages[language].get(key) !== messages.en.get(key))
    expect(stale).toEqual([])
  })

  it.each(translatedLanguages)('%s: no key twice, and no identical-by-design value on the list', (language) => {
    expect(new Set(untranslatedKeys[language]).size).toBe(untranslatedKeys[language].length)
    expect(untranslatedKeys[language].filter((key) => identicalByDesign.includes(key))).toEqual([])
  })
})
