import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { extractSubflowFiles, extractTestIds, flowMatchesText, isRunnableByDefault, listFlows, needsSeedLink, type FlowFile } from './flows'

// Weekly review flows (docs/qa/e2e.md, "Weekly review flows"). These run in `pnpm test`, without Maestro: every ID
// a flow selects exists in the app, every text it asserts is the real core-i18n string, and the flows that need a
// review day reach it through the `reviewDay` seed scenario the app has (apps/mobile/src/debugSeed.ts).
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flowsDirectory = join(packageRoot, 'flows')
const mobileSource = join(packageRoot, '..', 'mobile', 'src')
const flows = listFlows(flowsDirectory)
const reviewFlows = flows.filter((flow) => flow.tags.includes('weeklyReview'))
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
const fullText = (flow: FlowFile): string => withSubflows(flow.path, flow.text).join('\n')
const idsUsedBy = (flow: FlowFile): string[] => [...new Set(withSubflows(flow.path, flow.text).flatMap(extractTestIds))]

const appIds = readAppTestIds(mobileSource, new Set(flattenKeys(en)))
// The `reviewDay` scenario itself, not `reviewDayTrendDown` or `reviewDayAreaAdded`.
const usesReviewDaySeed = (flow: FlowFile) => /seed-home\?scenario=reviewDay$/m.test(fullText(flow))
const usesReviewTrendSeed = (flow: FlowFile) => /seed-home\?scenario=reviewDay(TrendDown|AreaAdded)$/m.test(fullText(flow))
const mobileSeed = readFileSync(join(mobileSource, 'debugSeed.ts'), 'utf8')

describe('Weekly review flows', () => {
  it('cover the Home card, the questions, other days, the focus picker, Starts tomorrow and step 1\'s trend', () => {
    expect(reviewFlows.map((flow) => flow.name)).toEqual([
      'weeklyreview-focus-picker.yaml',
      'weeklyreview-home-card.yaml',
      'weeklyreview-other-days.yaml',
      'weeklyreview-questions.yaml',
      'weeklyreview-starts-tomorrow.yaml',
      'weeklyreview-trend-area-added.yaml',
      'weeklyreview-trend.yaml',
    ])
  })

  // A fresh install is on onboarding day 1, and the review starts on day 3 on a review day: only a seed reaches it.
  // The `reviewDay` scenario moves the development build's clock to the next Sunday and onboarding 6 days back; the
  // step 1 trend flows use `reviewDayTrendDown` and `reviewDayAreaAdded` (the same clock, onboarding 10 days back and a
  // score row a week back: the first review has no trend).
  it('all run by default with the seed link; every flow but the focus picker uses the reviewDay scenario or a review trend one', () => {
    expect(mobileSeed).toMatch(/^ {2}reviewDayTrendDown: \{$/m)
    expect(mobileSeed).toMatch(/^ {2}reviewDayAreaAdded: \{$/m)
    expect(mobileSeed).toMatch(/^ {2}reviewDay: \{$/m)
    expect(reviewFlows.filter((flow) => !isRunnableByDefault(flow)).map((flow) => flow.name)).toEqual([])
    expect(reviewFlows.filter(usesReviewDaySeed).map((flow) => flow.name)).toEqual([
      'weeklyreview-home-card.yaml',
      'weeklyreview-other-days.yaml',
      'weeklyreview-questions.yaml',
      'weeklyreview-starts-tomorrow.yaml',
    ])
    expect(reviewFlows.filter(usesReviewTrendSeed).map((flow) => flow.name)).toEqual(['weeklyreview-trend-area-added.yaml', 'weeklyreview-trend.yaml'])
    for (const flow of reviewFlows) expect(needsSeedLink(flow), flow.name).toBe(true)
  })

  // The seed's review day is Sunday; the toast after "Save my week" names it.
  it('expect the review day the seed sets', () => {
    expect(mobileSeed).toMatch(/reviewDay: \{ day: 'sun', onboardingDaysAgo: 6 \}/)
    expect(flowNamed('weeklyreview-starts-tomorrow.yaml').text).toContain('See you next (Saturday|Sunday|Monday)')
  })

  it.each(reviewFlows.map((flow) => [flow.name, flow] as const))('%s selects only test IDs the app sets (apps/mobile/src)', (_name, flow) => {
    expect(idsUsedBy(flow).filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
  })

  // The review never says "goal", "missed" or praise words (weekly review 1, test case 30); flows that check for
  // their absence must not be looking for the wrong thing either.
  it('use no review string with "goal", "missed" or "Well done" in it', () => {
    const reviewStrings = flattenKeys(en)
      .filter((key) => key.startsWith('weeklyReview.') || key.startsWith('home.review.') || key.startsWith('home.focus.'))
      .map((key) => createI18n({ language: 'en' }).t(key as never, { count: 1, area: 'Sleep', done: 0, target: 5, minutes: 1, current: 1, total: 4, value: '1', date: 'x', progress: 'x', label: 'x', position: 1, steps: '8,000', missing: 1 }))
    expect(reviewStrings.filter((text) => /\b(goal|missed|well done)\b/i.test(text))).toEqual([])
  })
})

type T = (key: string, values?: Record<string, unknown>) => string

const expectedTexts: Record<string, (t: T) => string[]> = {
  'weeklyreview-home-card.yaml': (t) => [
    t('home.review.a11yLabel'),
    t('home.review.finish'),
    t('weeklyReview.step.time', { minutes: 1 }),
    t('weeklyReview.week.title'),
    `${t('home.score.a11y.number', { score: 72 })} ${t('weeklyReview.week.firstWeek')}`,
    t('home.score.a11y.building', { count: 4, total: 11, missing: 2 }),
    t('weeklyReview.closeA11yLabel'),
    t('common.continue'),
  ],
  'weeklyreview-questions.yaml': (t) => [
    t('weeklyReview.step.questions', { current: 1, total: 5 }),
    t('weeklyReview.step.questions', { current: 2, total: 5 }),
    t('weeklyReview.typicalDay.helper'),
    t('weeklyReview.q.conversationDays'),
    t('weeklyReview.q.inPersonOrPhone'),
    t('weeklyReview.q.strengthDays'),
    t('weeklyReview.q.sittingHours'),
    t('weeklyReview.q.screenHours'),
    t('weeklyReview.value.hours', { count: 6.5 }),
    t('weeklyReview.step.last'),
    t('weeklyReview.focus.save'),
    t('home.review.finish'),
  ],
  'weeklyreview-other-days.yaml': (t) => [
    t('weeklyReview.step.questions', { current: 5, total: 5 }),
    t('weeklyReview.q.missedDays'),
    t('weeklyReview.otherDays.helper'),
    t('weeklyReview.otherDays.rowAddA11yLabel', { date: 'Sunday 6 December' }),
    t('weeklyReview.otherDays.rowAddA11yLabel', { date: 'Sunday, December 6' }),
    t('weeklyReview.otherDays.foodQuestion'),
    t('checkIn.food.vegetables'),
    t('weeklyReview.otherDays.drinksTitle'),
    t('home.review.finish'),
  ],
  'weeklyreview-focus-picker.yaml': (t) => [
    t('home.focus.pick'),
    t('home.focus.choose'),
    t('weeklyReview.focus.title'),
    t('weeklyReview.focus.ideasFor', { area: t('term.pillar.sleep') }),
    t('weeklyReview.focus.saveFocus'),
    t('weeklyReview.areaPicker.title'),
    t('weeklyReview.areaPicker.helper'),
    t('weeklyReview.answerA11yLabel', { label: t('focusIdea.sleep.sameBedtime'), position: 1, count: 3 }),
    t('home.focus.a11yLabel', {
      area: t('term.pillar.sleep'),
      progress: `${t('focusIdea.sleep.sameBedtime')}. ${t('home.focus.startsToday', { done: 0, target: 5 })}`,
    }),
  ],
  // Step 1's trend (#447): Home's label, step 1's row label and status line, See why, and where it goes.
  'weeklyreview-trend.yaml': (t) => [
    `${t('home.score.a11y.number', { score: 89 })} ${t('home.score.a11y.trendDown', { count: 2 })} ${t('home.score.a11y.areas', { count: 6, total: 11 })}`,
    `${t('home.score.a11y.number', { score: 89 })} ${t('home.score.a11y.trendDown', { count: 2 })}`,
    t('home.score.trendDown', { count: 2 }),
    t('home.score.seeWhy'),
  ],
  'weeklyreview-trend-area-added.yaml': (t) => [
    `${t('home.score.a11y.number', { score: 89 })} ${t('home.score.a11y.trendDown', { count: 2 })} ${t('home.score.a11y.areas', { count: 7, total: 11 })}`,
    `${t('home.score.a11y.number', { score: 89 })} ${t('home.score.a11y.trendDown', { count: 2 })}`,
    t('home.score.trendDown', { count: 2 }),
    t('home.score.seeWhy'),
    t('scoreInfo.whatChanged'),
  ],
  'weeklyreview-starts-tomorrow.yaml': (t) => [
    t('weeklyReview.step.last'),
    t('weeklyReview.focus.title'),
    t('weeklyReview.focus.save'),
    t('weeklyReview.focus.ideasFor', { area: t('term.pillar.familyFriends') }),
    t('weeklyReview.focus.savedToast.sat'),
    t('weeklyReview.focus.savedToast.sun'),
    t('weeklyReview.focus.savedToast.mon'),
    t('home.focus.a11yLabel', {
      area: t('term.pillar.familyFriends'),
      progress: `${t('focusIdea.familyFriends.callSomeone')}. ${t('home.focus.startsTomorrow')}`,
    }),
  ],
}

describe('Texts in the weekly review flows', () => {
  it('are listed for every weekly review flow', () => {
    expect(Object.keys(expectedTexts).sort()).toEqual(reviewFlows.map((flow) => flow.name).sort())
  })

  it.each(Object.entries(expectedTexts))('%s asserts the strings from core-i18n', (name, texts) => {
    const { t } = createI18n({ language: 'en' })
    const render: T = (key, values) => t(key as never, { ...values })
    const flowText = fullText(flowNamed(name))
    expect(texts(render).filter((text) => !flowMatchesText(flowText, text))).toEqual([])
  })
})
