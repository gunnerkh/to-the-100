import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys, type SupportedLanguage, type TranslationKey } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, expandTernaries, readAppTestIds, templateSuffix, templateToRegExp } from './appTestIds'
import {
  extractSubflowFiles,
  extractTestIds,
  extractTextPatterns,
  flowMatchesText,
  isRunnableByDefault,
  listFlows,
  needsSeedLink,
  setsAndroidAppLocale,
  type FlowFile,
} from './flows'

// Home and Need help flows (docs/qa/e2e.md, "Home and Need help"). These run in `pnpm test`, without Maestro:
// every ID a flow selects must exist in the app's source, every text it asserts must be the app's real string,
// and no flow may ever tap a Call, Text, Chat, share or browser button on the Need help screen.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flowsDirectory = join(packageRoot, 'flows')
const mobileSource = join(packageRoot, '..', 'mobile', 'src')
const flows = listFlows(flowsDirectory)
const homeFlows = flows.filter((flow) => flow.tags.includes('home'))
const helpFlows = flows.filter((flow) => flow.tags.includes('needHelp'))
const flowNamed = (name: string): FlowFile => {
  const flow = flows.find((candidate) => candidate.name === name)
  if (!flow) throw new Error(`No flow ${name}`)
  return flow
}

const withSubflows = (path: string, text: string): string[] => [
  text,
  ...extractSubflowFiles(text).flatMap((file) => {
    const subflowPath = join(dirname(path), file)
    return withSubflows(subflowPath, readFileSync(subflowPath, 'utf8'))
  }),
]
const idsUsedBy = (flow: FlowFile): string[] => [...new Set(withSubflows(flow.path, flow.text).flatMap(extractTestIds))]

const appIds = readAppTestIds(mobileSource, new Set(flattenKeys(en)))

describe('Home and Need help flows', () => {
  it('cover the Home states and the Need help layouts', () => {
    expect(homeFlows.map((flow) => flow.name)).toEqual([
      'health-off-promise.yaml',
      'home-areas-to-add-alcohol.yaml',
      'home-areas-to-add.yaml',
      'home-building.yaml',
      'home-check-in-done.yaml',
      'home-consent-off.yaml',
      'home-large-text.yaml',
      'home-logo.yaml',
      'home-score-number.yaml',
      'home-trend-down.yaml',
      'home-trend-old-config.yaml',
      'home-trend-up.yaml',
      'home-trend-waiting.yaml',
      'home-why-moved-areas.yaml',
    ])
    expect(helpFlows.map((flow) => flow.name)).toEqual([
      'needhelp-azerbaijan.yaml',
      'needhelp-change-country.yaml',
      'needhelp-entry-points.yaml',
      'needhelp-large-text.yaml',
      'needhelp-not-covered.yaml',
    ])
  })

  // health-off-promise.yaml is not `pending`: it fails on A4 (an app bug) until the fix lands, and must stay red.
  it('all run by default; only the number, trend and health-off flows need the seed link (development build, --dev-server)', () => {
    const pending = [...homeFlows, ...helpFlows].filter((flow) => !isRunnableByDefault(flow)).map((flow) => flow.name)
    expect(pending).toEqual([])
    expect([...homeFlows, ...helpFlows].filter(needsSeedLink).map((flow) => flow.name)).toEqual([
      'health-off-promise.yaml',
      'home-score-number.yaml',
      'home-trend-down.yaml',
      'home-trend-old-config.yaml',
      'home-trend-up.yaml',
      'home-trend-waiting.yaml',
      'home-why-moved-areas.yaml',
    ])
  })

  // Every flow that opens a development-only link (tothe100://debug/...) says so with the `seed` tag, and the seed
  // link uses a scenario the app has (apps/mobile/src/debugSeed.ts). (The Snap or say link is checked in
  // snapFlows.test.ts.) No flow may ask for a scenario the app doesn't have, pending or not.
  it('open the seed link only from flows tagged seed, with a known scenario', () => {
    const seedLinks = /openLink:\s*tothe100:\/\/debug\/seed-home\?scenario=([A-Za-z0-9]+)/g
    const debugLinks = /openLink:\s*tothe100:\/\/debug\//
    const mobileSeed = readFileSync(join(mobileSource, 'debugSeed.ts'), 'utf8')
    const inApp = (scenario: string) => new RegExp(`^  ${scenario}: \\{$`, 'm').test(mobileSeed)
    const used = new Set<string>()
    for (const flow of flows) {
      const text = withSubflows(flow.path, flow.text).join('\n')
      expect(debugLinks.test(text), flow.name).toBe(needsSeedLink(flow))
      for (const match of text.matchAll(seedLinks)) {
        const scenario = match[1] ?? ''
        used.add(scenario)
        expect(inApp(scenario), `${flow.name}: unknown seed scenario ${scenario}`).toBe(true)
      }
    }
    expect([...used].sort()).toEqual([
      'healthWeights',
      'reviewDay',
      'reviewDayAreaAdded',
      'reviewDayTrendDown',
      'sixAreas',
      'trendDown',
      'trendDownAreas',
      'trendOldConfig',
      'trendUp',
      'trendWaiting',
    ])
  })

  // iOS reads a button with a label as one element and hides what is inside it, so these IDs can never be found
  // there (docs/qa/e2e.md, "How the Home and Need help flows use these IDs"). A flow may only check they are absent
  // (a second check on Android); what they show is asserted through the button's label.
  it('never wait for or assert IDs that sit inside a labelled button', () => {
    const insideButtons = ['home.score.number', 'home.score.status', 'home.score.areas']
    for (const flow of flows) {
      const text = withSubflows(flow.path, flow.text).join('\n')
      const lines = text.split('\n')
      // The command or condition right above `id:` (one or two lines up) must be a "not visible" one.
      const positive = lines.flatMap((line, index) => {
        const testId = /^\s*id:\s*(\S+)\s*$/.exec(line)?.[1]
        if (!testId) return []
        const above = lines.slice(Math.max(0, index - 2), index).join('\n')
        return /\b(assertNotVisible|notVisible):/.test(above) ? [] : [testId]
      })
      expect(positive.filter((testId) => insideButtons.includes(testId))).toEqual([])
    }
  })

  it('have a 200% text flow for Home and for Need help, in Azerbaijani', () => {
    for (const group of [homeFlows, helpFlows]) {
      const largeText = group.filter((flow) => flow.tags.includes('largeText'))
      expect(largeText.map((flow) => flow.env.LANGUAGE)).toEqual(['az'])
    }
  })

  it.each([...homeFlows, ...helpFlows].map((flow) => [flow.name, flow] as const))(
    '%s selects only test IDs the app sets (apps/mobile/src)',
    (_name, flow) => {
      expect(idsUsedBy(flow).filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
    },
  )

  // Region decides the crisis list, so on Android the runner must set the app locale for these flows.
  it.each(helpFlows.map((flow) => [flow.name, flow] as const))('%s gets the app locale on Android', (_name, flow) => {
    expect(setsAndroidAppLocale(flow)).toBe(true)
  })

  // A test must never call an emergency number or a helpline, send a text, or open the share sheet or browser.
  it.each(helpFlows.map((flow) => [flow.name, flow] as const))('%s never taps a call, text, chat, share or link button', (_name, flow) => {
    const taps = [...withSubflows(flow.path, flow.text).join('\n').matchAll(/tapOn:\s*\n\s+id:\s*(\S+)/g)].map((match) => match[1] ?? '')
    const forbidden = taps.filter((testId) =>
      /^needHelp\.(emergency\.(call|second)|line\.\d+\.(call|text|chat)|trust\.message|directory)$/.test(testId),
    )
    expect(forbidden).toEqual([])
  })
})

type Part = { key: TranslationKey; values?: Record<string, string | number> }
// `then`: more sentences joined with spaces, for labels built from several strings (the score card).
type Expected = Part & { language: SupportedLanguage; then?: Part[] }

const render = ({ language, key, values, then = [] }: Expected): string => {
  const { t } = createI18n({ language })
  return [{ key, values }, ...then].map((part) => t(part.key, { ...part.values })).join(' ')
}

const english = (key: TranslationKey): string => createI18n({ language: 'en' }).t(key)

// The strings each flow asserts, rendered by core-i18n with sample values. A copy change fails here first.
const expectedTexts: Record<string, Expected[]> = {
  'home-areas-to-add-alcohol.yaml': (
    [
      ['days', '2', null],
      ['usual', null, 'common.notSure'],
      ['usual', null, 'alcoholQuestions.answer.three'],
      ['most', null, 'alcoholQuestions.answer.none'],
    ] as const
  ).flatMap(([question, number, answer]): Expected[] => {
    const label = english(`alcoholQuestions.${question}.title`)
    return [
      { language: 'en', key: 'profile.rowEmptyA11y', values: { label } },
      { language: 'en', key: 'home.areas.levelA11yLabel', values: { area: label, level: answer ? english(answer) : number } },
    ]
  }),
  'home-areas-to-add.yaml': [
    ...[1, 3].map((count) => ({ language: 'en' as const, key: 'home.score.a11y.buildingHome' as const, values: { count, total: 11 } })),
    ...[1, 2, 3].map((count) => ({ language: 'en' as const, key: 'scoreInfo.measuredCount' as const, values: { count } })),
    ...[7, 5].map((count) => ({ language: 'en' as const, key: 'home.areasToAdd.title' as const, values: { count } })),
    { language: 'en', key: 'pillar.detail.addNow' },
    { language: 'en', key: 'profile.needValue' },
    { language: 'en', key: 'valueCheck.title' },
    { language: 'en', key: 'valueCheck.body', values: { value: '215 cm' } },
    ...(['gettingStarted', 'good', 'great'] as const).flatMap((level) =>
      (['body', 'alcohol'] as const).map((area) => ({
        language: 'en' as const,
        key: 'home.areas.levelA11yLabel' as const,
        values: { area: english(`term.pillar.${area}`), level: english(`term.level.${level}`) },
      })),
    ),
  ],
  'home-building.yaml': [
    { language: 'en', key: 'home.score.a11y.buildingHome', values: { count: 2, total: 11 } },
    { language: 'en', key: 'scoreInfo.measuredCount', values: { count: 2 } },
    { language: 'en', key: 'home.areasToAdd.title', values: { count: 6 } },
    { language: 'en', key: 'home.score.loadingA11yLabel' },
    { language: 'en', key: 'home.checkInRowA11yLabel', values: { value: '3 questions' } },
  ],
  // Read for the logo on Welcome.
  'home-logo.yaml': [
    { language: 'en', key: 'app.name' },
    { language: 'ja', key: 'app.name' },
  ],
  'home-consent-off.yaml': [{ language: 'en', key: 'home.score.a11y.off' }],
  // The promise in Me's dialog, then Home keeping it.
  'health-off-promise.yaml': [
    // Gate G1: the dialog says the saved data can be deleted in Me; the flow matches {healthApp} with `.*`.
    { language: 'en', key: 'me.privacy.healthOff.bodyWithDeleteNoBuddies', values: { healthApp: 'Apple Health' } },
    { language: 'en', key: 'home.score.a11y.off' },
  ],
  'home-check-in-done.yaml': [
    { language: 'en', key: 'home.doneMessage' },
    { language: 'en', key: 'home.checkInDoneA11yLabel' },
  ],
  // The card's label is three sentences joined by spaces (scoreText.ts): number, status, areas.
  'home-score-number.yaml': [
    {
      language: 'en',
      key: 'home.score.a11y.number',
      values: { score: 57 },
      then: [{ key: 'home.score.a11y.waiting.sun' }, { key: 'home.score.a11y.areas', values: { count: 6, total: 11 } }],
    },
    {
      language: 'en',
      key: 'home.score.a11y.number',
      values: { score: 100 },
      then: [{ key: 'home.score.a11y.baseline', values: { day: 3, total: 7 } }, { key: 'home.score.a11y.areas', values: { count: 6, total: 11 } }],
    },
  ],
  // The trend states (rows 4b and 7), from the trend seeds.
  'home-trend-up.yaml': [
    {
      language: 'en',
      key: 'home.score.a11y.number',
      values: { score: 61 },
      then: [{ key: 'home.score.a11y.trendUp', values: { count: 3 } }, { key: 'home.score.a11y.areas', values: { count: 6, total: 11 } }],
    },
  ],
  'home-trend-down.yaml': [
    {
      language: 'en',
      key: 'home.score.a11y.number',
      values: { score: 61 },
      then: [{ key: 'home.score.a11y.trendDown', values: { count: 2 } }, { key: 'home.score.a11y.areas', values: { count: 6, total: 11 } }],
    },
    { language: 'en', key: 'home.score.seeWhy' },
  ],
  // Why your score moved part 4 (trendDownAreas): two area lines, read from their labels.
  'home-why-moved-areas.yaml': [
    {
      language: 'en',
      key: 'home.score.a11y.number',
      values: { score: 91 },
      then: [{ key: 'home.score.a11y.trendDown', values: { count: 6 } }, { key: 'home.score.a11y.areas', values: { count: 6, total: 11 } }],
    },
    { language: 'en', key: 'home.score.seeWhy' },
    { language: 'en', key: 'home.score.trendDown', values: { count: 6 } },
    { language: 'en', key: 'progress.moved.biggestTitle' },
    { language: 'en', key: 'progress.moved.lowerA11y', values: { area: 'Family and friends', count: 4 } },
    { language: 'en', key: 'progress.moved.lowerA11y', values: { area: 'Food', count: 3 } },
  ],
  'home-trend-waiting.yaml': (['sat', 'sun', 'mon'] as const).map((day) => ({
    language: 'en' as const,
    key: 'home.score.a11y.number' as const,
    values: { score: 61 },
    then: [{ key: `home.score.a11y.waiting.${day}` as const }, { key: 'home.score.a11y.areas' as const, values: { count: 6, total: 11 } }],
  })),
  'home-trend-old-config.yaml': [
    {
      language: 'en',
      key: 'home.score.a11y.number',
      values: { score: 61 },
      then: [{ key: 'home.score.a11y.trendSame' }, { key: 'home.score.a11y.areas', values: { count: 6, total: 11 } }],
    },
  ],
  'home-large-text.yaml': [
    { language: 'az', key: 'home.score.a11y.off' },
    { language: 'az', key: 'home.score.a11y.buildingHome', values: { count: 2, total: 11 } },
    { language: 'az', key: 'home.score.a11y.buildingHomeNone' },
    { language: 'az', key: 'home.score.a11y.building', values: { count: 5, total: 11, missing: 1 } },
  ],
  'needhelp-entry-points.yaml': [
    { language: 'en', key: 'help.link' },
    { language: 'en', key: 'help.title' },
    { language: 'en', key: 'help.emergency.button', values: { number: '9 9 9' } },
    { language: 'en', key: 'help.footer' },
  ],
  'needhelp-azerbaijan.yaml': [
    { language: 'az', key: 'help.title' },
    { language: 'az', key: 'help.emergency.text', values: { number: '112' } },
    { language: 'az', key: 'help.emergency.button', values: { number: '1 1 2' } },
    { language: 'az', key: 'help.trust.heading' },
    { language: 'az', key: 'help.trust.button' },
    { language: 'az', key: 'help.fallback.directory' },
    { language: 'az', key: 'help.fallback.directoryNote' },
    { language: 'az', key: 'help.footer' },
    { language: 'az', key: 'help.country.change' },
    { language: 'az', key: 'help.lines.heading' },
  ],
  'needhelp-not-covered.yaml': [
    { language: 'en', key: 'help.fallback.text' },
    { language: 'en', key: 'help.fallback.usually112', values: { number: '112' } },
    { language: 'en', key: 'help.emergency.button', values: { number: '1 1 2' } },
    { language: 'en', key: 'help.fallback.directory' },
    { language: 'en', key: 'help.fallback.directoryNote' },
    { language: 'en', key: 'help.trust.button' },
    { language: 'en', key: 'help.country.change' },
    { language: 'en', key: 'help.lines.heading' },
  ],
  'needhelp-change-country.yaml': [
    { language: 'en', key: 'help.country.title' },
    { language: 'en', key: 'help.country.name.az' },
    { language: 'en', key: 'help.country.name.jp' },
    { language: 'en', key: 'help.emergency.button', values: { number: '1 1 2' } },
    { language: 'en', key: 'help.card.callA11yLabel', values: { name: 'よりそいホットライン' } },
    // T14: the country list's first and last options. The region's name comes from Intl on the phone (Germany on
    // en_DE), or no brackets when Hermes has no Intl.DisplayNames; the flow accepts both.
    { language: 'en', key: 'help.country.useRegion', values: { country: 'Germany' } },
    { language: 'en', key: 'help.country.useRegionUnknown' },
    { language: 'en', key: 'help.country.other' },
  ],
  'needhelp-large-text.yaml': [
    { language: 'az', key: 'help.emergency.button', values: { number: '1 1 2' } },
    // T14 at 200%: the two long Azerbaijani strings of the "Another country" layout (region Azerbaijan).
    { language: 'az', key: 'help.country.otherShowing' },
    { language: 'az', key: 'help.country.useRegion', values: { country: createI18n({ language: 'az' }).t('help.country.name.az') } },
  ],
}

// Subflows that assert strings, checked the same way (the flows above only see their own text).
const expectedSubflowTexts: Record<string, Expected[]> = {
  'assert-need-help-another-country.yaml': [
    { language: 'en', key: 'help.country.otherShowing' },
    { language: 'en', key: 'help.country.change' },
    { language: 'en', key: 'help.country.useRegion', values: { country: 'Germany' } },
    { language: 'en', key: 'help.country.useRegionUnknown' },
    { language: 'en', key: 'help.emergency.button', values: { number: '1 1 2' } },
  ],
  'assert-emergency-japan.yaml': [
    { language: 'en', key: 'help.emergency.button', values: { number: '1 1 9' } },
    { language: 'en', key: 'help.emergency.police', values: { number: '1 1 0' } },
    { language: 'en', key: 'help.emergency.policeLabel', values: { number: '1 1 0' } },
  ],
}

/** The label and number a flow hands to assert-emergency-number.yaml, read as texts it expects on screen. */
const withEmergencyTexts = (text: string): string => text.replace(/^( +)(?:CALL_TEXT|NUMBER_TEXT):/gm, '$1text:')

// The Need help screen has two honest states: a Call button, or the number on a device that can't call (the iOS
// simulator). A flow that names only one fails on the other, so every number goes through the one shared check.
describe('The emergency number in the flows', () => {
  const shared = readFileSync(join(flowsDirectory, 'subflows', 'assert-emergency-number.yaml'), 'utf8')

  it('is checked in both states, and as a Call button on Android', () => {
    expect(shared).toMatch(/platform: Android\n {4}commands:\n {6}- assertVisible:\n {10}id: needHelp\.emergency\.call\n/)
    expect(shared).toMatch(/id: needHelp\.emergency\.call\n {10}text: \$\{CALL_TEXT\}/)
    expect(shared).toMatch(/id: needHelp\.emergency\.number\n {10}text: \$\{NUMBER_TEXT\}/)
    // The number must be visible as the screen stands, and is never called.
    expect(shared).not.toMatch(/^ *- (?:scroll|swipe|tapOn|doubleTapOn|longPressOn)/m)
  })

  it.each(helpFlows.map((flow) => [flow.name, flow] as const))('%s uses the shared check, and never the Call button alone', (_name, flow) => {
    const texts = withSubflows(flow.path, flow.text)
    expect(texts).toContain(shared)
    const alone = texts.filter((text) => text !== shared).filter((text) => /id: needHelp\.emergency\.(call|second)\s*$/m.test(text))
    expect(alone).toEqual([])
  })
})

describe('Texts in the Home and Need help flows', () => {
  // A row of the Areas to add list is one button: "<area>. <line>".
  it('home-areas-to-add.yaml reads the rows of Body and Alcohol as the list names them', () => {
    const { text } = flowNamed('home-areas-to-add.yaml')
    const rows = [
      `${english('term.pillar.body')}. ${english('pillar.body.addWithHeight')}`,
      `${english('term.pillar.alcohol')}. ${english('pillar.alcohol.addQuestion')}`,
    ]
    expect(rows.filter((row) => !flowMatchesText(text, row))).toEqual([])
  })

  it('are listed for every Home and Need help flow', () => {
    expect(Object.keys(expectedTexts).sort()).toEqual([...homeFlows, ...helpFlows].map((flow) => flow.name).sort())
  })

  it.each(Object.entries(expectedTexts))('%s asserts the strings from core-i18n', (name, expected) => {
    const flow = flowNamed(name)
    const missing = expected
      .map(render)
      .filter((text) => !flowMatchesText(withEmergencyTexts(flow.text), text))
    expect(missing).toEqual([])
  })

  it.each(Object.entries(expectedSubflowTexts))('subflows/%s asserts the strings from core-i18n', (name, expected) => {
    const text = readFileSync(join(flowsDirectory, 'subflows', name), 'utf8')
    expect(expected.map(render).filter((rendered) => !flowMatchesText(withEmergencyTexts(text), rendered))).toEqual([])
  })

  it('check the Azerbaijani layout has no "Talk to someone" heading, by asserting its text is not visible', () => {
    const flow = flowNamed('needhelp-azerbaijan.yaml')
    const heading = createI18n({ language: 'az' }).t('help.lines.heading')
    expect(flow.text).toMatch(new RegExp(`assertNotVisible:\\s*\\n\\s+text: '${heading}'`))
  })
})

describe('Flow helpers', () => {
  it('read text patterns in single, double and no quotes, and skip env values', () => {
    const text = ["    text: 'Call \\d+'", '    text: "Need help\\\\?"', '    text: Choose a country', '    text: ${HOME_LABEL}'].join('\n')
    expect(extractTextPatterns(text)).toEqual(['Call \\d+', 'Need help\\?', 'Choose a country'])
    expect(flowMatchesText(text, 'Call 112')).toBe(true)
    expect(flowMatchesText(text, 'Call 112 now')).toBe(false)
  })

  it('turn testID templates into patterns, only when they start with an ID', () => {
    expect(templateToRegExp('needHelp.line.${index}')?.test('needHelp.line.0')).toBe(true)
    expect(templateToRegExp('needHelp.line.${index}')?.test('needHelp.line.0.call')).toBe(false)
    expect(templateToRegExp('${testID}.clear')).toBeNull()
    expect(templateToRegExp('help.country.name.${country}')).toBeNull()
    expect(templateSuffix('${testID}.call')).toBe('.call')
    // A placeholder that finishes the last segment.
    expect(templateToRegExp('weeklyReview.focus.idea${index}')?.test('weeklyReview.focus.idea0')).toBe(true)
    expect(templateToRegExp('weeklyReview.focus.idea${index}')?.test('weeklyReview.focus.idea0.x')).toBe(false)
    expect(templateToRegExp('weeklyReview.focus.idea${index}')?.test('weeklyReview.focus.keep')).toBe(false)
  })

  it('read a placeholder that picks one of two quoted words as both words', () => {
    expect(expandTernaries("${testID}.${direction === 1 ? 'increase' : 'decrease'}")).toEqual(['${testID}.increase', '${testID}.decrease'])
    expect(expandTernaries('needHelp.line.${index}')).toEqual(['needHelp.line.${index}'])
    for (const testId of ['weeklyReview.social.days.increase', 'weeklyReview.sitting.tv.decrease', 'weeklyReview.focus.idea2', 'weeklyReview.otherDays.day5']) {
      expect(appHasTestId(appIds, testId), testId).toBe(true)
    }
    for (const testId of ['weeklyReview.social.days.sideways', 'weeklyReview.focus.idea']) {
      expect(appHasTestId(appIds, testId), testId).toBe(false)
    }
  })

  it('find the IDs the app really sets, and not translation keys', () => {
    // snap.edit.back counts because it is set with backTestID="snap.edit.back".
    for (const testId of ['tabs.me.needHelp', 'needHelp.line.0.call', 'checkIn.mood.answer.4', 'home.score.state.building', 'snap.edit.back']) {
      expect(appHasTestId(appIds, testId), testId).toBe(true)
    }
    for (const testId of ['home.score.building', 'help.trust.heading', 'needHelp.screen.back', 'home.score.nothing']) {
      expect(appHasTestId(appIds, testId), testId).toBe(false)
    }
  })
})

// A Home link that the Home route sends to a real screen never shows the "not built yet" stub. The ID check above
// can't see a flow waiting for `home.notBuilt.target.<link>` after its screen is built (both IDs stay in the app), so
// a stale stub step only failed on a device (F15 test plan F9: `scoreConsent`, decision 55, #112). This reads the
// links the Home route handles itself and fails when any flow still expects the stub for one of them.
describe('Home links that are built never expect the "not built yet" stub', () => {
  const homeRoute = readFileSync(join(mobileSource, 'app', '(tabs)', 'index.tsx'), 'utf8')
  const routedLinks = new Set([...homeRoute.matchAll(/link\.to === '([A-Za-z]+)'/g)].map((match) => match[1]))

  it('reads the links the Home route handles', () => {
    expect(routedLinks.has('checkIn')).toBe(true)
    expect(routedLinks.has('scoreConsent')).toBe(true)
    // RF-30: a route to the stub goes through notBuiltHref (apps/mobile/src/notBuiltTarget.ts). Home has none now.
    expect(readFileSync(join(mobileSource, 'notBuiltTarget.ts'), 'utf8')).toContain("pathname: '/not-built'")
  })

  it.each(flows.map((flow) => [flow.name, flow] as const))('%s expects the stub only for links that still open it', (_name, flow) => {
    const stubTargets = idsUsedBy(flow)
      .map((testId) => /^home\.notBuilt\.target\.([A-Za-z]+)$/.exec(testId)?.[1])
      .filter((target): target is string => target !== undefined)
    expect(stubTargets.filter((target) => routedLinks.has(target))).toEqual([])
  })
})

// T14, the saved Need help country (need-help.md section 8 T14 (a)-(e), 3.1; founder decision 63: "Another country"
// is saved as ZZ). needhelp-change-country.yaml must keep every step of (a)-(c) in this order; (d) and (e) can't be
// driven from Maestro and are held by the mobile unit tests named below, so removing one of those fails here too.
describe('T14: the saved Need help country', () => {
  const flow = flowNamed('needhelp-change-country.yaml')

  // One word per step that matters, in the order the flow runs them (top-level lines only; subflows by name).
  const t14Steps = (text: string): string[] => {
    const lines = text.split('\n')
    return lines.flatMap((line, index) => {
      if (/subflows\/start-keep-state\.yaml/.test(line)) return ['start']
      if (/subflows\/home-keep-state\.yaml/.test(line)) return ['restart']
      if (/subflows\/open-need-help-from-me\.yaml/.test(line)) return ['openFromMe']
      if (/subflows\/open-need-help-from-mood-card\.yaml/.test(line)) return ['openFromMoodCard']
      if (/subflows\/assert-need-help-japan\.yaml/.test(line)) return ['isJapan']
      if (/subflows\/assert-need-help-another-country\.yaml/.test(line)) return ['isAnotherCountry']
      const tapped = /^\s+id:\s*needHelp\.country\.(option\.\w+|otherShowing\.useRegion)\s*$/.exec(line)?.[1]
      if (tapped && /^\s*- tapOn:\s*$/.test(lines[index - 1] ?? '')) return [`pick:${tapped.replace('option.', '')}`]
      return []
    })
  }

  it('(a) Japan, (b) Another country, (c) Use my phone\'s region: reopened from Me and the Mood card, and after a restart', () => {
    expect(t14Steps(flow.text)).toEqual([
      'start',
      'openFromMe',
      // Clean start, in case an earlier run stopped half-way (the saved country outlives a flow).
      'pick:phoneRegion',
      'pick:az',
      'pick:jp',
      // (a)
      'openFromMe',
      'isJapan',
      'openFromMoodCard',
      'isJapan',
      'restart',
      'openFromMe',
      'isJapan',
      // (b)
      'pick:other',
      'isAnotherCountry',
      'openFromMe',
      'isAnotherCountry',
      'openFromMoodCard',
      'isAnotherCountry',
      'restart',
      'openFromMe',
      'isAnotherCountry',
      // (c), which also leaves nothing saved for the next flow.
      'pick:otherShowing.useRegion',
      'openFromMe',
    ])
  })

  // `childOf` is not used: on Android the links are not children of the block's plain view in Maestro's tree (the
  // 2c4e0e3 run failed on it). The links are placed by IDs instead: "Change country" under the directory button,
  // "Use my phone's region" (an ID that exists only inside the block) under it, both before any scroll.
  it('(b) the "Another country" check: the otherShowing line, both links in the links block, one "Change country"', () => {
    const text = readFileSync(join(flowsDirectory, 'subflows', 'assert-need-help-another-country.yaml'), 'utf8')
    expect(text).toMatch(/assertVisible:\s*\n\s+id: needHelp\.country\.otherShowing\s*\n\s+text:/)
    expect(text).not.toMatch(/childOf:/)
    expect(text).toMatch(/assertVisible:\s*\n\s+id: needHelp\.country\.change\s*\n\s+text: [^\n]+\n\s+below:\s*\n\s+id: needHelp\.directory\s+above:\s*\n\s+id: needHelp\.country\.otherShowing\.useRegion\s*\n/)
    expect(text).toMatch(
      /assertVisible:\s*\n\s+id: needHelp\.country\.otherShowing\.useRegion\s*\n\s+text: [^\n]+\n\s+below:\s*\n\s+id: needHelp\.country\.change\s*\n/,
    )
    // The links block sits under the directory button, and is checked before any scroll (visible without scrolling).
    expect(text).toMatch(/id: needHelp\.country\.otherShowing\.links\s*\n\s+below:\s*\n\s+id: needHelp\.directory/)
    expect(text.indexOf('scrollUntilVisible')).toBeGreaterThan(text.indexOf('id: needHelp.country.otherShowing.useRegion'))
    // No second "Change country" under the footer.
    expect(text).toMatch(/assertNotVisible:\s*\n\s+id: needHelp\.country\.change\s*\n\s+below:\s*\n\s+id: needHelp\.footer/)
  })

  it('(c) after "Use my phone\'s region" the line and the links block are gone, now and on the next open', () => {
    const afterUseRegion = flow.text.slice(flow.text.lastIndexOf('id: needHelp.country.otherShowing.useRegion'))
    expect(afterUseRegion.match(/assertNotVisible:\s*\n\s+id: needHelp\.country\.otherShowing\.links/g)).toHaveLength(2)
    expect(afterUseRegion).toMatch(/notVisible:\s*\n\s+id: needHelp\.country\.otherShowing\s*\n/)
    expect(afterUseRegion).toMatch(/assertNotVisible:\s*\n\s+id: needHelp\.country\.otherShowing\s*\n/)
  })

  it('200% text, Azerbaijani: the long "Another country" strings are on screen and screenshotted, then cleared', () => {
    const largeText = flowNamed('needhelp-large-text.yaml')
    expect(largeText.text).toMatch(/takeScreenshot: needhelp-large-text-04-other-line-/)
    expect(largeText.text).toMatch(/takeScreenshot: needhelp-large-text-05-other-links-/)
    expect(t14Steps(largeText.text).filter((step) => step.startsWith('pick:'))).toEqual(['pick:other', 'pick:otherShowing.useRegion'])
  })

  // (d) and (e) need a broken or slow store, which only a unit test can give. These are the tests that hold them.
  it('(d) and (e) are covered by the mobile unit tests in apps/mobile/src/needHelp.test.tsx', () => {
    const unitTests = readFileSync(join(mobileSource, 'needHelp.test.tsx'), 'utf8')
    const held = [
      // (d) unreadable saved value: region covered, region unknown, a value that isn't a country code.
      'a store that cannot be read falls back to the phone region',
      'a failed read with an unknown region shows the 3.1 fallback, never a blank screen',
      'memory: a failed synchronous read stays unknown and the async read fills it; an invalid value is null',
      // (e) cold start: the saved country on the first frame, a late read never switches the open screen, the
      // Call button works during it and calls the number shown, the next open shows the saved country.
      'first frame: a saved country in memory shows at once, without the async read',
      'a late saved value does not change this open; the next open shows it',
      'a pick made before the saved country arrives is not overwritten by it',
    ]
    expect(held.filter((title) => !unitTests.includes(`it('${title}'`))).toEqual([])
  })
})
