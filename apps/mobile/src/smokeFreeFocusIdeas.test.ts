import { az, en, ja } from '@tothe100/core-i18n'
import { tobaccoInputForFinishedQuitPlan, type PillarId, type PillarResult, type ScoreResult, type TobaccoStatus } from '@tothe100/core-scoring'
import type { FocusRecord } from '@tothe100/platform-storage'
import { focusIdeaById, focusLibrary, oneOffFocusIdeaIds } from './consts'
import { onboardingTobaccoStatus } from './firstScore'
import { emptyTobacco } from './onboardingAnswers'
import { canCarryFocusForward, focusAreasFor, heldBackOneOffsFor, ideasFor, suggestedAreaFor, type IdeaFilter } from './weeklyReview'

// RF-112, weekly review 8.2 (Dr. Fatima, 18 Dec 2026, #405) and Kataoka's no-ideas rule (8, 8.2): Malik's tests.

const tellSomeone = 'smokeFree.tellSomeone'
const cravingPlan = 'smokeFree.cravingPlan'
const smokeFreeHome = 'smokeFree.smokeFreeHome'

const filterFor = (tobaccoStatus: TobaccoStatus | null, smokeAtHome: boolean, heldBackIdeas: readonly string[] = []): IdeaFilter => ({
  wheelchair: false,
  smokeAtHome,
  hasRecentSteps: true,
  drinksAlcohol: true,
  canOfferAlcoholFreeDay: true,
  lowBmi: false,
  tobaccoStatus,
  heldBackIdeas,
  typicalDay: null,
  excludeAction: null,
})

const smokeFreeIdeas = (filter: IdeaFilter): string[] => ideasFor('smokeFree', filter).map((idea) => idea.id)

// The four groups who can reach the Smoke-free ideas (8.2 "Who can actually see it"), each status as the app works it
// out: onboarding answers, and core-scoring's own input for a quit plan that finished on its first anniversary.
const groups: { name: string; status: (smokeAtHome: boolean) => TobaccoStatus | null; getsCravingPlan: boolean }[] = [
  {
    name: 'a vape-only user',
    status: () => onboardingTobaccoStatus({ ...emptyTobacco, status: 'yes', products: ['vape'] }),
    getsCravingPlan: true,
  },
  {
    name: 'a former smoker',
    status: () => onboardingTobaccoStatus({ ...emptyTobacco, status: 'usedTo', stoppedAgo: '1to5', products: ['cigarettes'] }),
    getsCravingPlan: true,
  },
  {
    name: 'a former vaper whose plan finished on the anniversary',
    status: (smokingAtHome) => tobaccoInputForFinishedQuitPlan({ quitDate: '2025-12-18', checkInDay: '2026-12-18', smokingAtHome }).status,
    getsCravingPlan: true,
  },
  {
    name: 'a never-smoker',
    status: () => onboardingTobaccoStatus({ ...emptyTobacco, status: 'never' }),
    getsCravingPlan: false,
  },
]

describe('Smoke-free ideas by group (8.2)', () => {
  describe.each(groups)('$name', ({ status, getsCravingPlan }) => {
    it.each([true, false])('with smoking at home %s: cravingPlan and smokeFreeHome as ruled, never tellSomeone', (smokeAtHome) => {
      const ideas = smokeFreeIdeas(filterFor(status(smokeAtHome), smokeAtHome))
      expect(ideas).not.toContain(tellSomeone)
      expect(ideas.includes(cravingPlan)).toBe(getsCravingPlan)
      expect(ideas.includes(smokeFreeHome)).toBe(smokeAtHome)
    })
  })

  it('a former vaper at the anniversary has the former status, not vape-only', () => {
    expect(tobaccoInputForFinishedQuitPlan({ quitDate: '2025-12-18', checkInDay: '2026-12-18', smokingAtHome: false }).status).toBe('formerSmoker')
  })

  it('an unanswered tobacco question offers no cravingPlan', () => {
    expect(smokeFreeIdeas(filterFor(null, false))).toEqual([])
  })

  it('"Keep" follows the same filter: a never-smoker with a stored cravingPlan focus cannot keep it', () => {
    const current = focusRow('2026-11-23', cravingPlan)
    expect(canCarryFocusForward(current, false, filterFor('never', false))).toBe(false)
    expect(canCarryFocusForward(current, false, filterFor('vapeOnly', false))).toBe(true)
  })
})

describe('tellSomeone is deleted (8.2)', () => {
  it('is not in the focus library or the one-off list, and a stored focus on it finds no idea', () => {
    expect(focusLibrary.map((idea) => idea.id)).not.toContain(tellSomeone)
    expect(oneOffFocusIdeaIds as readonly string[]).not.toContain(tellSomeone)
    expect(focusIdeaById(tellSomeone)).toBeUndefined()
    expect(oneOffFocusIdeaIds).toEqual([smokeFreeHome, cravingPlan, 'healthNumbers.bookCheck', 'familyFriends.trySomething', 'purpose.lookForward'])
  })

  it.each([
    ['en', en],
    ['az', az],
    ['ja', ja],
  ] as const)('the key is gone from %s', (_, resource) => {
    expect(Object.keys(resource.focusIdea.smokeFree)).not.toContain('tellSomeone')
    expect(resource.focusIdea.smokeFree).toHaveProperty('cravingPlan')
  })
})

// ---- The no-ideas rule with one-offs held back for 4 focus weeks (8.1, 8.2) ----------------------------------------

const focusRow = (weekStart: string, action: string): FocusRecord => ({
  id: `f-${weekStart}`,
  weekStart,
  pillar: action.split('.')[0] ?? '',
  action,
  progressDays: 0,
  dismissedPillars: [],
  countsFrom: null,
  updatedAt: 't',
})

const pillar = (id: PillarId, weight: number, fraction: number): PillarResult => ({
  id,
  weight,
  measured: true,
  earned: weight * fraction,
  available: weight,
  fraction,
  level: 'good',
  components: [],
  progress: null,
})

// Smoke-free out of 13 points; Sleep and Mood with little to gain, so Smoke-free is suggested whenever it can be.
const resultWith = (smokeFreePoints: number): ScoreResult => ({
  score: 70,
  measuredCount: 3,
  totalPillars: 11,
  configVersion: '1',
  pillars: [pillar('smokeFree', 13, smokeFreePoints / 13), pillar('sleep', 12, 0.95), pillar('mood', 6, 0.95)],
})
const onlySmokeFree = (smokeFreePoints: number): ScoreResult => ({ ...resultWith(smokeFreePoints), measuredCount: 1, pillars: [pillar('smokeFree', 13, smokeFreePoints / 13)] })
const order: PillarId[] = ['sleep', 'smokeFree', 'mood']

// The one-off was done in the week of 2 Nov; the next 4 focus weeks were on Sleep.
const doneWeek = '2026-11-02'
const historyFor = (oneOff: string): { rows: FocusRecord[]; days: { weekStart: string; action: string }[] } => ({
  rows: [
    focusRow(doneWeek, oneOff),
    focusRow('2026-11-09', 'sleep.sameBedtime'),
    focusRow('2026-11-16', 'sleep.sameBedtime'),
    focusRow('2026-11-23', 'sleep.sameBedtime'),
    focusRow('2026-11-30', 'sleep.sameBedtime'),
  ],
  days: [
    { weekStart: doneWeek, action: oneOff },
    { weekStart: '2026-11-30', action: 'sleep.sameBedtime' },
  ],
})

type Case = { name: string; status: TobaccoStatus; smokeAtHome: boolean; points: number; oneOff: string }

const heldBackCases: Case[] = [
  { name: 'a vape-only user who has done cravingPlan, nobody smoking at home', status: 'vapeOnly', smokeAtHome: false, points: 3, oneOff: cravingPlan },
  { name: 'a never-smoker at 11 of 13 who has done smokeFreeHome', status: 'never', smokeAtHome: true, points: 11, oneOff: smokeFreeHome },
]

describe('no-ideas rule: an area with no fitting idea is never suggested, the fallback or listed (Kataoka, 18 Dec)', () => {
  describe.each(heldBackCases)('$name', ({ status, smokeAtHome, points, oneOff }) => {
    const { rows, days } = historyFor(oneOff)
    const filterForWeek = (targetWeekStart: string) => filterFor(status, smokeAtHome, heldBackOneOffsFor(rows, days, targetWeekStart))

    it('before the one-off: Smoke-free is suggested and listed', () => {
      const filter = filterFor(status, smokeAtHome)
      expect(smokeFreeIdeas(filter)).toEqual([oneOff])
      expect(suggestedAreaFor(resultWith(points), [], null, false, filter)).toBe('smokeFree')
      expect(focusAreasFor(resultWith(points), order, false, filter)).toContain('smokeFree')
    })

    it.each(['2026-11-02', '2026-11-09', '2026-11-23', '2026-11-30'])('choosing for %s: not suggested, not the fallback, not in "Choose an area"', (week) => {
      const filter = filterForWeek(week)
      expect(filter.heldBackIdeas).toEqual([oneOff])
      expect(smokeFreeIdeas(filter)).toEqual([])
      expect(suggestedAreaFor(resultWith(points), [], null, false, filter)).toBe('sleep')
      expect(suggestedAreaFor(onlySmokeFree(points), [], 'smokeFree', false, filter)).toBeNull()
      expect(focusAreasFor(resultWith(points), order, false, filter)).toEqual(['sleep', 'mood'])
    })

    it('comes back once the 4 focus weeks have passed (choosing for 7 Dec)', () => {
      const filter = filterForWeek('2026-12-07')
      expect(filter.heldBackIdeas).toEqual([])
      expect(smokeFreeIdeas(filter)).toEqual([oneOff])
      expect(suggestedAreaFor(resultWith(points), [], null, false, filter)).toBe('smokeFree')
      expect(suggestedAreaFor(onlySmokeFree(points), [], 'smokeFree', false, filter)).toBe('smokeFree')
      expect(focusAreasFor(resultWith(points), order, false, filter)).toEqual(['sleep', 'smokeFree', 'mood'])
    })
  })

  it('a never-smoker at 13 of 13 with nobody smoking at home: never suggested, never the fallback, never listed', () => {
    const filter = filterFor('never', false)
    expect(smokeFreeIdeas(filter)).toEqual([])
    expect(suggestedAreaFor(onlySmokeFree(13), [], 'smokeFree', false, filter)).toBeNull()
    expect(focusAreasFor(resultWith(13), order, false, filter)).toEqual(['sleep', 'mood'])
  })
})

describe('heldBackOneOffsFor (8.1)', () => {
  it('counts one-offs only, from the target week and the 4 focus rows before it, gaps between rows included', () => {
    const rows = [focusRow('2026-10-05', cravingPlan), focusRow('2026-11-02', 'sleep.sameBedtime'), focusRow('2026-11-09', 'purpose.lookForward')]
    const days = [
      { weekStart: '2026-10-05', action: cravingPlan },
      { weekStart: '2026-11-02', action: 'sleep.sameBedtime' },
      { weekStart: '2026-11-09', action: 'purpose.lookForward' },
    ]
    // Three rows before 16 Nov, the oldest a month earlier: rows, not calendar weeks (the dismissed_pillars window).
    expect(heldBackOneOffsFor(rows, days, '2026-11-16').sort()).toEqual(['purpose.lookForward', cravingPlan])
    // A one-off done in the target week itself (a mid-week change) is held back for the rest of that week.
    expect(heldBackOneOffsFor(rows, days, '2026-11-09')).toEqual([cravingPlan, 'purpose.lookForward'])
  })

  it('a one-off with no counted day is not held back', () => {
    expect(heldBackOneOffsFor([focusRow('2026-11-23', cravingPlan)], [], '2026-11-30')).toEqual([])
  })
})
