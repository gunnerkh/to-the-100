import type { ScoreResult } from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import { historyFromSetup } from './reviewDays'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { keepsSeeWhatChangedRoom, keepsSeeWhyRoom, scoreCardRowsFor, waitingStatusSample } from './components/HomeScreen/scoreText'
import type { ScoreCardView } from './homeState'
import { baselineStartDayFor, greetingFor, homeViewFor, type HomeInput } from './homeState'
import { isHealthDataMissing, sleepRowFor, stepsRowFor } from './homeToday'

// Monday 30 November 2026, 15:00 local time.
const now = new Date(2026, 10, 30, 15, 0)
const today = '2026-11-30'

const result = (score: number | null, measuredCount: number): ScoreResult => ({ score, measuredCount, totalPillars: 11, pillars: [], configVersion: 'v1' })

const startedOn = (day: string | null): HomeInput['baselineStart'] => ({ status: 'ready', day })
const weeklyOf = (score: number, areasChanged = false): HomeInput['lastWeeklyScore'] => ({ status: 'ready', weekly: { score, areasChanged } })

const input = (change: Partial<HomeInput> = {}): HomeInput => ({
  now,
  score: { status: 'ready', result: result(68, 8) },
  baselineStart: startedOn('2026-11-10'),
  onboardingDay: '2026-11-10',
  lastWeeklyScore: weeklyOf(65),
  scoringUpdated: false,
  reviewDays: historyFromSetup('sun'),
  reviewSavedToday: false,
  lastActiveDay: addDays(today, -1),
  isOffline: false,
  hasBackend: true,
  fontScale: 1,
  ...change,
})

const view = (change: Partial<HomeInput> = {}) => homeViewFor(input(change))

describe('a changed review day (RF-201)', () => {
  // Reviews on Sunday 22 November, then Monday 30.
  const reviewDays = [{ fromDay: '2026-11-01', day: 'sun' }, { fromDay: '2026-11-26', day: 'mon' }] as const
  const noScoreYet: HomeInput['lastWeeklyScore'] = { status: 'ready', weekly: null }
  const cardOn = (day: number, change: Partial<HomeInput> = {}) => view({ now: new Date(2026, 10, day, 15, 0), reviewDays, ...change }).showReviewCard

  it('the review card follows the history, also on the weekday of the new day before it counts', () => {
    // Monday 23 is a Monday, but the change starts on Thursday 26.
    expect([22, 23, 29, 30].map((day) => cardOn(day))).toEqual([true, false, false, true])
  })

  it('the waiting line names the coming review', () => {
    expect(view({ now: new Date(2026, 10, 25, 15, 0), reviewDays, lastWeeklyScore: noScoreYet }).scoreCard).toMatchObject({ status: { kind: 'waiting', reviewDay: 'mon' } })
  })

  it('while the days are not known: no review card, and no line that names a day', () => {
    expect(cardOn(29, { reviewDays: null })).toBe(false)
    expect(view({ reviewDays: null, lastWeeklyScore: noScoreYet }).scoreCard).toMatchObject({ status: { kind: 'pending' } })
  })
})

describe('score card (decision table)', () => {
  it('H1: consent off beats every row and hides review, focus and areas', () => {
    const home = view({ score: { status: 'noConsent', isPaused: false }, onboardingDay: '2026-11-20', now: new Date(2026, 10, 29, 10, 0) })
    expect(home.scoreCard).toEqual({ kind: 'off' })
    expect(home).toMatchObject({ showReviewCard: false, showFocusCard: false, showAreas: false })
  })

  it('RF-156: a "yes" that waits: "paused" in the place of "off", with the same slots', () => {
    const at = { onboardingDay: '2026-11-20', now: new Date(2026, 10, 29, 10, 0) }
    const off = view({ score: { status: 'noConsent', isPaused: false }, ...at })
    expect(view({ score: { status: 'noConsent', isPaused: true }, ...at })).toEqual({ ...off, scoreCard: { kind: 'paused' } })
  })

  it('H3: fewer than 6 areas shows the segmented ring, never a number; "add 2 more" only when 2 areas left count at once (firstScore.test.ts)', () => {
    expect(view({ score: { status: 'ready', result: result(null, 4) } }).scoreCard).toEqual({ kind: 'building', measured: 4, total: 11, missing: null })
  })

  it('H4: the baseline line on days 1 to 7, counted from the day the number first showed', () => {
    expect(view({ baselineStart: startedOn(today) }).scoreCard).toMatchObject({ status: { kind: 'baseline', day: 1, total: 7 } })
    expect(view({ baselineStart: startedOn(addDays(today, -6)) }).scoreCard).toMatchObject({ status: { kind: 'baseline', day: 7 } })
    expect(view({ baselineStart: startedOn(null) }).scoreCard).toMatchObject({ status: { kind: 'baseline', day: 1 } })
  })

  it('H4 baseline day 1 (RF-113 14): the onboarding day, or the day after an erase floor, unless a stored row is earlier', () => {
    const start = (earliestRowDay: string | null, eraseFloorDay: string | null, onboardingDay: string | null) =>
      baselineStartDayFor({ earliestRowDay, eraseFloorDay, onboardingDay })
    // No floor, the early rows not here yet (before the first pull): the onboarding day.
    expect(start('2026-11-28', null, '2026-11-10')).toBe('2026-11-10')
    // No floor, a pulled row from before onboarding (onboarding again on a reinstall): that row.
    expect(start('2026-11-05', null, '2026-11-10')).toBe('2026-11-05')
    // A floor: the earliest row after it.
    expect(start('2026-11-21', '2026-11-20', '2026-11-10')).toBe('2026-11-21')
    // A floor, today's row on the erase day: the erase day.
    expect(start('2026-11-20', '2026-11-20', '2026-11-10')).toBe('2026-11-20')
    // A floor, the rows after it not pulled yet: the day after the floor's day, never a later row.
    expect(start('2026-11-29', '2026-11-20', '2026-11-10')).toBe('2026-11-21')
    expect(start(null, '2026-11-20', '2026-11-10')).toBe('2026-11-21')
    // A floor from before onboarding again: the onboarding day.
    expect(start(null, '2026-11-01', '2026-11-10')).toBe('2026-11-10')
    // Nothing known: today is day 1.
    expect(start(null, null, null)).toBeNull()
    expect(start('2026-11-28', null, null)).toBe('2026-11-28')
  })

  it('H4: while the baseline start is read the status line waits, so the day count never changes on screen', () => {
    // Onboarding day 3 (or not known): a baseline day comes next, so no room for "See why".
    expect(view({ baselineStart: { status: 'pending' }, onboardingDay: addDays(today, -2) }).scoreCard).toMatchObject({
      kind: 'number',
      score: 68,
      status: { kind: 'pending', afterBaseline: false },
    })
    expect(view({ baselineStart: { status: 'pending' }, onboardingDay: null }).scoreCard).toMatchObject({ status: { kind: 'pending', afterBaseline: false } })
  })

  it('RF-117: while the baseline start is read after the onboarding week, the card is laid out for after the baseline week', () => {
    // Onboarding day 21: on a cold start the baseline start and the last weekly score are read together, so this is
    // the wait the user sees, and "See why" may come next.
    expect(view({ baselineStart: { status: 'pending' } }).scoreCard).toMatchObject({ status: { kind: 'pending', afterBaseline: true, scoringUpdated: false } })
    // Onboarding day 8 is the first day after the week; day 7 is still in it.
    expect(view({ baselineStart: { status: 'pending' }, onboardingDay: addDays(today, -7) }).scoreCard).toMatchObject({ status: { afterBaseline: true } })
    expect(view({ baselineStart: { status: 'pending' }, onboardingDay: addDays(today, -6) }).scoreCard).toMatchObject({ status: { afterBaseline: false } })
    // Onboarding day 8 with row 6 known: room for "See what changed", not "See why" (Halimat, #476 review).
    const updated = view({ baselineStart: { status: 'pending' }, onboardingDay: addDays(today, -7), scoringUpdated: true }).scoreCard
    expect(updated).toMatchObject({ status: { kind: 'pending', afterBaseline: true, scoringUpdated: true } })
    expect(keepsSeeWhatChangedRoom(updated)).toBe(true)
    expect(keepsSeeWhyRoom(updated)).toBe(false)
    // Check-in days: at 02:00 it is still the day before.
    expect(view({ baselineStart: { status: 'pending' }, onboardingDay: addDays(today, -7), now: new Date(2026, 10, 30, 2, 0) }).scoreCard).toMatchObject({
      status: { afterBaseline: false },
    })
  })

  it('H5: day 8 or later without an earlier weekly score shows the waiting line with the review day', () => {
    expect(view({ baselineStart: startedOn(addDays(today, -7)), lastWeeklyScore: { status: 'ready', weekly: null } }).scoreCard).toMatchObject({
      status: { kind: 'waiting', reviewDay: 'sun' },
    })
  })

  it('H6: "Scoring updated" replaces the trend, but never the baseline line', () => {
    expect(view({ scoringUpdated: true }).scoreCard).toMatchObject({ status: { kind: 'updated' } })
    expect(view({ scoringUpdated: true, baselineStart: startedOn(today) }).scoreCard).toMatchObject({ status: { kind: 'baseline' } })
  })

  it('H6 while the weekly score is read: the waiting card already knows "Scoring updated" comes next (Halimat, #472)', () => {
    expect(view({ scoringUpdated: true, lastWeeklyScore: { status: 'pending' } }).scoreCard).toMatchObject({
      status: { kind: 'pending', afterBaseline: true, scoringUpdated: true },
    })
    expect(view({ lastWeeklyScore: { status: 'pending' } }).scoreCard).toMatchObject({ status: { kind: 'pending', afterBaseline: true, scoringUpdated: false } })
    // While the baseline start is read too (RF-117), after the onboarding week; never in it.
    expect(view({ scoringUpdated: true, baselineStart: { status: 'pending' } }).scoreCard).toMatchObject({
      status: { kind: 'pending', afterBaseline: true, scoringUpdated: true },
    })
    expect(view({ scoringUpdated: true, baselineStart: { status: 'pending' }, onboardingDay: addDays(today, -2) }).scoreCard).toMatchObject({
      status: { kind: 'pending', afterBaseline: false, scoringUpdated: false },
    })
  })

  it('H7 and row 8: neutral trend; "See why" when lower, or in both directions after an area changed', () => {
    expect(view().scoreCard).toMatchObject({ score: 68, status: { kind: 'trend', change: 3, seeWhy: false } })
    expect(view({ lastWeeklyScore: weeklyOf(70) }).scoreCard).toMatchObject({ status: { change: -2, seeWhy: true, areasChanged: false } })
    expect(view({ lastWeeklyScore: weeklyOf(64, true) }).scoreCard).toMatchObject({ status: { change: 4, seeWhy: true, areasChanged: true } })
  })

  it('shows the loading state, never 0, until the first score exists', () => {
    expect(view({ score: { status: 'loading' } }).scoreCard).toEqual({ kind: 'loading' })
    expect(view({ score: { status: 'loading' }, storedScore: null }).scoreCard).toEqual({ kind: 'loading' })
  })

  it('RF-119: with a stored score, Home opens with it at once and its line waits (build spec 3.4)', () => {
    const loading = { score: { status: 'loading' }, storedScore: { score: 91, measured: 9, total: 11 }, baselineStart: { status: 'pending' }, lastWeeklyScore: { status: 'pending' } } as const
    // Onboarding day 21: laid out for the trend line and "See why" that come next.
    const card = view(loading).scoreCard
    expect(card).toEqual({ kind: 'number', score: 91, measured: 9, total: 11, status: { kind: 'pending', afterBaseline: true, scoringUpdated: false } })
    expect(keepsSeeWhyRoom(card)).toBe(true)
    // In the baseline week: a baseline day comes next.
    expect(view({ ...loading, onboardingDay: addDays(today, -3) }).scoreCard).toMatchObject({ score: 91, status: { kind: 'pending', afterBaseline: false } })
    // Consent off still wins.
    expect(view({ ...loading, score: { status: 'noConsent', isPaused: false } }).scoreCard).toEqual({ kind: 'off' })
  })

  it('RF-119: the loading card reserves the rows of the waiting card after the baseline week, so every later card has the same or fewer', () => {
    const t = ((key: string) => key) as unknown as Parameters<typeof waitingStatusSample>[0]
    const loading: ScoreCardView = { kind: 'loading' }
    const number = (status: Extract<ScoreCardView, { kind: 'number' }>['status']): ScoreCardView => ({ kind: 'number', score: 66, measured: 7, total: 11, status })
    const waiting = number({ kind: 'pending', afterBaseline: true, scoringUpdated: false })
    expect(keepsSeeWhyRoom(loading)).toBe(true)
    expect(keepsSeeWhatChangedRoom(loading)).toBe(false)
    expect(waitingStatusSample(t, loading)).toBe(waitingStatusSample(t, waiting))
    expect(waitingStatusSample(t, loading)).toBe('home.score.trendDown')
    expect(scoreCardRowsFor(loading)).toEqual(scoreCardRowsFor(waiting))
    const count = (card: ScoreCardView) => Object.values(scoreCardRowsFor(card)).filter(Boolean).length
    const later: ScoreCardView[] = [
      { kind: 'off' },
      { kind: 'paused' },
      { kind: 'building', measured: 4, total: 11, missing: 2 },
      waiting,
      number({ kind: 'pending', afterBaseline: true, scoringUpdated: true }),
      number({ kind: 'pending', afterBaseline: false, scoringUpdated: false }),
      number({ kind: 'baseline', day: 3, total: 7 }),
      number({ kind: 'waiting', reviewDay: 'sun' }),
      number({ kind: 'updated' }),
      number({ kind: 'trend', change: -2, seeWhy: true, areasChanged: false }),
      number({ kind: 'trend', change: 3, seeWhy: false, areasChanged: false }),
    ]
    for (const card of later) expect(count(card)).toBeLessThanOrEqual(count(loading))
  })
})

describe('other slots', () => {
  it('H8: review card on the review day from onboarding day 3, until it is saved (K1)', () => {
    const sunday = new Date(2026, 10, 29, 9, 0)
    const onSunday = (change: Partial<HomeInput>) => homeViewFor(input({ now: sunday, ...change }))
    expect(onSunday({}).showReviewCard).toBe(true)
    expect(onSunday({ onboardingDay: '2026-11-28' }).showReviewCard).toBe(false)
    expect(onSunday({ onboardingDay: '2026-11-27' }).showReviewCard).toBe(true)
    expect(onSunday({ reviewSavedToday: true }).showReviewCard).toBe(false)
    expect(view().showReviewCard).toBe(false)
  })

  it('H12: "Welcome back" after 3 or more days away, otherwise the time of day', () => {
    expect(greetingFor(new Date(2026, 10, 30, 5, 0), null)).toBe('morning')
    expect(greetingFor(new Date(2026, 10, 30, 11, 59), null)).toBe('morning')
    expect(greetingFor(new Date(2026, 10, 30, 12, 0), null)).toBe('afternoon')
    expect(greetingFor(new Date(2026, 10, 30, 18, 0), null)).toBe('evening')
    expect(greetingFor(new Date(2026, 10, 30, 4, 59), null)).toBe('evening')
    expect(greetingFor(now, addDays(today, -2))).toBe('afternoon')
    expect(greetingFor(now, addDays(today, -3))).toBe('welcomeBack')
  })

  it('RF-53 follow-up: counts check-in days, so 02:00 on 14 Dec is 2 days after 11 Dec and 04:00 is 3', () => {
    expect(greetingFor(new Date(2026, 11, 14, 2, 0), '2026-12-11')).toBe('evening')
    expect(greetingFor(new Date(2026, 11, 14, 4, 0), '2026-12-11')).toBe('welcomeBack')
  })

  it('RF-53 follow-up: Day N counts check-in days, so 02:00 on 2 Dec is still day 2 from 30 Nov and 04:00 is day 3', () => {
    const at = (hour: number) => homeViewFor(input({ now: new Date(2026, 11, 2, hour, 0), baselineStart: startedOn('2026-11-30') }))
    expect(at(2).scoreCard).toMatchObject({ status: { kind: 'baseline', day: 2 } })
    expect(at(4).scoreCard).toMatchObject({ status: { kind: 'baseline', day: 3 } })
  })

  it('RF-53 follow-up: the review day follows the check-in day, so 02:00 on Monday is still Sunday', () => {
    const at = (day: number, hour: number) => homeViewFor(input({ now: new Date(2026, 10, day, hour, 0) })).showReviewCard
    expect(at(30, 2)).toBe(true)
    expect(at(30, 4)).toBe(false)
    expect(at(29, 2)).toBe(false)
    expect(at(29, 4)).toBe(true)
  })

  it('H13 and H14: the offline note at every size; large text hides only the date', () => {
    expect(view({ isOffline: true, fontScale: 2 })).toMatchObject({ showOffline: true, showDate: false, layout: 'large' })
    expect(view({ fontScale: 1.49 })).toMatchObject({ showDate: true, layout: 'default' })
    expect(view({ fontScale: 1.5 }).layout).toBe('large')
  })

  it('no offline note in a build without a backend, where nothing ever syncs (MF-07)', () => {
    expect(view({ isOffline: true, hasBackend: false }).showOffline).toBe(false)
    expect(view({ isOffline: false, hasBackend: false }).showOffline).toBe(false)
    expect(view({ isOffline: true, hasBackend: true }).showOffline).toBe(true)
  })
})

const healthWith = (steps: (number | null)[], nights: { date: string; asleepMinutes: number }[] = []): HealthCoverageReport =>
  ({
    days: steps.map((value, index) => ({ date: addDays(today, index - steps.length + 1), steps: value })),
    nights: nights.map((night) => ({ ...night, inBedMinutes: night.asleepMinutes, sessionCount: 1 })),
  }) as unknown as HealthCoverageReport

describe('Today rows (H10)', () => {
  it('shows steps against the goal, with the tick once the goal is reached', () => {
    expect(stepsRowFor(today, healthWith([5000, 6240]), 8000, false)).toEqual({ kind: 'value', steps: 6240, goal: 8000, reached: false })
    expect(stepsRowFor(today, healthWith([5000, 8000]), 8000, false)).toMatchObject({ reached: true })
  })

  it('says "Not in yet" when only today is missing, and "No step data" after 4 empty days or without health data', () => {
    expect(stepsRowFor(today, healthWith([5000, null, null, null]), 8000, false)).toEqual({ kind: 'notInYet' })
    expect(stepsRowFor(today, healthWith([5000, null, null, null, null]), 8000, false)).toEqual({ kind: 'noData' })
    expect(stepsRowFor(today, null, 8000, false)).toEqual({ kind: 'noData' })
  })

  it('without "No" to the wheelchair question there is no goal: a plain number without an answer, and no row after "Yes"', () => {
    expect(stepsRowFor(today, healthWith([5000, 9000]), 8000, null)).toEqual({ kind: 'count', steps: 9000 })
    expect(stepsRowFor(today, healthWith([5000, null]), 8000, null)).toBeNull()
    expect(stepsRowFor(today, null, 8000, null)).toBeNull()
    expect(stepsRowFor(today, healthWith([5000, 9000]), 8000, true)).toBeNull()
  })

  it('health data is missing after 4 days without steps; where steps do not count, only without sleep too', () => {
    const noSteps = [null, null, null, null]
    const slept = healthWith(noSteps, [{ date: today, asleepMinutes: 430 }])
    for (const wheelchair of [true, null, false]) {
      expect(isHealthDataMissing(today, null, wheelchair)).toBe(true)
      expect(isHealthDataMissing(today, healthWith(noSteps), wheelchair)).toBe(true)
      expect(isHealthDataMissing(today, healthWith([5000, null]), wheelchair)).toBe(false)
      expect(isHealthDataMissing(today, slept, wheelchair)).toBe(wheelchair === false)
    }
  })

  it('takes last night from Health first, then from the check-in confirm', () => {
    expect(sleepRowFor(today, null, healthWith([1], [{ date: today, asleepMinutes: 430 }]))).toEqual({ kind: 'value', minutes: 430 })
    const confirmed = checkInRecord(today, { sleepStart: new Date(2026, 10, 29, 23, 0).toISOString(), sleepEnd: new Date(2026, 10, 30, 7, 0).toISOString() })
    expect(sleepRowFor(today, confirmed, null)).toEqual({ kind: 'value', minutes: 480 })
    expect(sleepRowFor(today, null, null)).toEqual({ kind: 'confirm' })
  })
})
