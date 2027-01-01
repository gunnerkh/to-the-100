import { en } from '@tothe100/core-i18n'
import type { FocusRecord } from '@tothe100/platform-storage'
import { historyFromSetup, nextReviewDay } from './reviewDays'
import { addDays } from './checkInAnswers'
import { alcoholCaution, focusIdeaById, focusLibrary, focusStepsAtLeast, oneOffFocusIdeaIds } from './consts'
import {
  asksDrinksFor,
  canOfferAlcoholFreeDayFor,
  drinkDayOf,
  focusClockFor,
  focusSlotFor,
  focusTodayFor,
  focusWeekFor,
  hasRecentStepsFor,
  needsAlcoholCautionFor,
  stepMeasuresFor,
} from './focusDays'
import { createFocusDaysStore, createMemoryFocusDaysStore } from './focusDaysStore'
import { noFocusDaysSafeguards } from './noSafeguardsTestHarness'
import { canCarryFocusForward, focusToSave, ideasFor, type IdeaOffer } from './weeklyReview'

const offer: IdeaOffer = { wheelchair: false, smokeAtHome: null, hasRecentSteps: true, drinksAlcohol: true, canOfferAlcoholFreeDay: true, lowBmi: false, tobaccoStatus: null, heldBackIdeas: [] }
const filter = { ...offer, typicalDay: null, excludeAction: null }

const row = (weekStart: string, action: string, extra: Partial<FocusRecord> = {}): FocusRecord => ({
  id: `focus-${weekStart}`,
  weekStart,
  pillar: action.split('.')[0] ?? 'activity',
  action,
  progressDays: 0,
  dismissedPillars: [],
  countsFrom: null,
  updatedAt: 't',
  ...extra,
})

const labelOf = (id: string): string => {
  const [pillar, name] = id.split('.') as [keyof typeof en.focusIdea, string]
  return (en.focusIdea[pillar] as Record<string, string>)[name] ?? ''
}

describe('focus library (focus-detail 10)', () => {
  it('content test 10.1: a 1-day target only for the one-off list, always with a tap check; targets 1 to 7', () => {
    for (const idea of focusLibrary) {
      expect(idea.targetDays).toBeGreaterThanOrEqual(1)
      expect(idea.targetDays).toBeLessThanOrEqual(7)
      const isOneOff = (oneOffFocusIdeaIds as readonly string[]).includes(idea.id)
      expect(idea.targetDays === 1).toBe(isOneOff)
      if (isOneOff) expect(idea.check).toEqual({ type: 'tap' })
      if (idea.check.type === 'automatic') expect(idea.check.measure).toBeDefined()
    }
    expect(oneOffFocusIdeaIds.every((id) => focusIdeaById(id) !== undefined)).toBe(true)
  })

  it('10.2: the steps idea is second in Activity, automatic at 7,000, target 5, and its label carries the same number', () => {
    const activity = focusLibrary.filter((idea) => idea.pillar === 'activity').map((idea) => idea.id)
    expect(activity[1]).toBe('activity.steps')
    const steps = focusIdeaById('activity.steps')
    expect(steps).toMatchObject({ targetDays: 5, onlyWithoutWheelchair: true, check: { type: 'automatic', measure: { kind: 'steps', atLeast: focusStepsAtLeast } } })
    expect(Number(labelOf('activity.steps').match(/[\d,]+/)?.[0].replace(/,/g, ''))).toBe(focusStepsAtLeast)
  })

  it('10.2: the changed targets and wording; the held health-numbers ideas are out of the library', () => {
    expect(focusIdeaById('familyFriends.meetSomeone')?.targetDays).toBe(2)
    expect(focusIdeaById('alcohol.oneMoreFreeDay')?.targetDays).toBe(2)
    expect(labelOf('alcohol.oneMoreFreeDay')).toBe('An alcohol-free day')
    expect(focusIdeaById('healthNumbers.bloodPressure')).toBeUndefined()
    expect(focusIdeaById('healthNumbers.writeDown')).toBeUndefined()
  })
})

describe('who is offered which idea', () => {
  it('10.4 item 2: "Talk with the people you live with" only when someone smokes at home', () => {
    const ids = (smokeAtHome: boolean | null) => ideasFor('smokeFree', { ...filter, smokeAtHome }).map((idea) => idea.id)
    expect(ids(true)).toContain('smokeFree.smokeFreeHome')
    expect(ids(false)).not.toContain('smokeFree.smokeFreeHome')
    expect(ids(null)).not.toContain('smokeFree.smokeFreeHome')
  })

  it('10.3: the steps idea needs a recent step total and is never offered to wheelchair users', () => {
    expect(ideasFor('activity', filter).map((idea) => idea.id)).toContain('activity.steps')
    expect(ideasFor('activity', { ...filter, hasRecentSteps: false }).map((idea) => idea.id)).not.toContain('activity.steps')
    expect(ideasFor('activity', { ...filter, wheelchair: true }).map((idea) => idea.id)).not.toContain('activity.steps')
  })

  it('Dr. Fatima 5.4: while it may not be offered, the smaller glass and water come first, never "An alcohol-free day"', () => {
    expect(ideasFor('alcohol', filter)[0]?.id).toBe('alcohol.oneMoreFreeDay')
    const guarded = ideasFor('alcohol', { ...filter, canOfferAlcoholFreeDay: false }).map((idea) => idea.id)
    expect(guarded).toEqual(['alcohol.smallerGlass', 'alcohol.waterBetween'])
  })

  it('Dr. Fatima 5.4: "Keep" leaves out the alcohol-free day while it may not be offered; nothing ticked saves nothing', () => {
    const current = row('2026-11-30', alcoholCaution.freeDayIdeaId)
    expect(canCarryFocusForward(current, false, offer)).toBe(true)
    expect(canCarryFocusForward(current, false, { ...offer, canOfferAlcoholFreeDay: false })).toBe(false)
    const options = { focusWeekStart: '2026-12-07', current, suggested: null, offer: { ...offer, canOfferAlcoholFreeDay: false } }
    expect(focusToSave({ kind: 'keep' }, options)).toBeNull()
  })

  it('RF-146, test 8: no Alcohol idea at all without a "Yes" in setup', () => {
    expect(ideasFor('alcohol', { ...filter, drinksAlcohol: false })).toEqual([])
    expect(canCarryFocusForward(row('2026-11-30', 'alcohol.smallerGlass'), false, { ...offer, drinksAlcohol: false })).toBe(false)
  })

  it('change mode never keeps, and a change inside the week carries countsFrom', () => {
    const current = row('2026-11-30', 'sleep.sameBedtime')
    const options = { focusWeekStart: '2026-11-30', current, suggested: null, canKeep: false, countsFrom: '2026-12-02' }
    expect(focusToSave({ kind: 'none' }, options)).toBeNull()
    const idea = focusIdeaById('activity.walkAfterLunch')
    if (!idea) throw new Error('missing idea')
    expect(focusToSave({ kind: 'idea', idea }, options)).toMatchObject({ weekStart: '2026-11-30', action: idea.id, countsFrom: '2026-12-02' })
  })
})

describe('offer inputs', () => {
  const health = (days: { date: string; steps: number | null }[]) => ({ days }) as never

  it('a step total on one of the last 7 check-in days', () => {
    expect(hasRecentStepsFor(null, '2026-12-04')).toBe(false)
    expect(hasRecentStepsFor(health([{ date: '2026-11-28', steps: 9000 }]), '2026-12-04')).toBe(true)
    expect(hasRecentStepsFor(health([{ date: '2026-11-27', steps: 9000 }]), '2026-12-04')).toBe(false)
    expect(hasRecentStepsFor(health([{ date: '2026-12-04', steps: null }]), '2026-12-04')).toBe(false)
  })

  it.each([
    ['yes', null, null, true],
    ['yes', false, 0, true],
    ['noOrRarely', true, null, true],
    ['noOrRarely', true, 0, true],
    ['noOrRarely', false, null, false],
    ['noOrRarely', false, 2, false],
    ['noOrRarely', null, 2, true],
    ['noOrRarely', null, 0, true],
    ['noOrRarely', null, null, false],
    ['noOrRarely', 'otherPhone', 1, true],
    ['noOrRarely', 'otherPhone', null, false],
    [null, true, null, false],
  ] as const)('the drinks card after "%s", logged %s, answer %s: %s', (alcohol, logged, drinks, isAsked) => {
    expect(asksDrinksFor(alcohol, logged, drinks)).toBe(isAsked)
  })

  it('the alcohol caution: drinks logged on 6 or 7 of the last 7 days', () => {
    // Drinks on the `count` most recent check-in days, none before.
    const drinkingDays = (count: number) => (day: string) => {
      const recent = Array.from({ length: count }, (_, index) => addDays('2026-12-04', -index))
      return recent.includes(day) ? ('drinks' as const) : ('noDrinks' as const)
    }
    expect(needsAlcoholCautionFor(drinkingDays(5), '2026-12-04')).toBe(false)
    expect(needsAlcoholCautionFor(drinkingDays(6), '2026-12-04')).toBe(true)
    expect(needsAlcoholCautionFor(drinkingDays(7), '2026-12-04')).toBe(true)
    expect(needsAlcoholCautionFor(() => 'unknown', '2026-12-04')).toBe(false)
  })

  // One entry for each check-in day, the oldest first and today last. null: no drinks answer.
  it.each<[string, (number | null)[], { offered: boolean; note: boolean }]>([
    ['test 1, day 1', [2], { offered: false, note: false }],
    ['nothing answered yet', [], { offered: false, note: false }],
    ['6 answered days without drinks, today included', [0, 0, 0, 0, 0, 0], { offered: false, note: false }],
    ['test 2, 7 days answered, drinks on 5', [2, 2, 0, 2, 0, 2, 2], { offered: true, note: false }],
    ['test 3, 7 days answered, drinks on 6', [2, 2, 0, 2, 2, 2, 2], { offered: false, note: true }],
    ['7 days answered, drinks on 7', [2, 2, 2, 2, 2, 2, 2], { offered: false, note: true }],
    ['test 4, one day missing, drinks on 3', [2, 2, null, 0, 0, 0, 2], { offered: false, note: false }],
    ['one day missing, drinks on 6', [2, 2, null, 2, 2, 2, 2], { offered: false, note: true }],
    ['test 5, today unanswered, drinks on 3 of the 7 days before', [2, 0, 2, 0, 0, 2, 0, null], { offered: true, note: false }],
    ['today unanswered and one of the 7 days before missing', [null, 0, 2, 0, 0, 2, 0, null], { offered: false, note: false }],
    ['test 6, today unanswered, drinks on all 6 days before', [0, 2, 2, 2, 2, 2, 2, null], { offered: false, note: true }],
    ['today unanswered, drinks on 6 of the 7 days before but 5 in the last 6', [2, 2, 2, 2, 0, 2, 2, null], { offered: false, note: false }],
    ['a gap before the window', [null, 0, 0, 0, 0, 0, 0, 0], { offered: true, note: false }],
  ])('RF-146, %s: the offer and the area note are two answers', (_name, drinksAnswers, { offered, note }) => {
    const today = '2026-12-04'
    const byDay = new Map(drinksAnswers.map((drinks, index) => [addDays(today, index - drinksAnswers.length + 1), drinks]))
    const dayFor = (day: string) => drinkDayOf(byDay.get(day) ?? null, false)
    expect(canOfferAlcoholFreeDayFor(true, dayFor, today)).toBe(offered)
    expect(needsAlcoholCautionFor(dayFor, today)).toBe(note)
    // No "Yes" in setup: never.
    expect(canOfferAlcoholFreeDayFor(false, dayFor, today)).toBe(false)
  })

  it.each([
    [2, false, 'drinks'],
    [2, null, 'drinks'],
    [0, true, 'drinks'],
    [null, true, 'drinks'],
    [0, false, 'noDrinks'],
    [null, false, 'unknown'],
    [0, null, 'unknown'],
    [null, null, 'unknown'],
    [2, 'otherPhone', 'drinks'],
    [0, 'otherPhone', 'otherPhone'],
    [null, 'otherPhone', 'otherPhone'],
  ] as const)('RF-147, RF-157: a drinks answer of %s with logged alcohol %s is "%s"', (answer, hasLoggedAlcohol, day) => {
    expect(drinkDayOf(answer, hasLoggedAlcohol)).toBe(day)
  })

  it('step totals per date go to the same check-in day (Q-H4)', () => {
    expect(stepMeasuresFor(health([{ date: '2026-12-03', steps: 7100 }]))).toEqual([{ day: '2026-12-03', steps: 7100 }])
    expect(stepMeasuresFor(null)).toEqual([])
  })
})

describe('focus week and clock', () => {
  const sundays = historyFromSetup('sun')

  it('the clock comes from the refresh time: before 04:00 is still yesterday; the morning window is 04:00-11:59', () => {
    expect(focusClockFor(new Date(2026, 11, 4, 3, 30))).toEqual({ today: '2026-12-03', inMorningWindow: false })
    expect(focusClockFor(new Date(2026, 11, 4, 10, 0))).toEqual({ today: '2026-12-04', inMorningWindow: true })
    expect(focusClockFor(new Date(2026, 11, 4, 12, 0))).toEqual({ today: '2026-12-04', inMorningWindow: false })
  })

  it('runs to the next review day, or the day before the next row, at most 10 days', () => {
    const idea = focusIdeaById('activity.walkAfterLunch')
    if (!idea) throw new Error('missing idea')
    expect(nextReviewDay(sundays, '2026-11-30')).toBe('2026-12-06')
    const current = row('2026-11-30', idea.id, { countsFrom: '2026-12-02' })
    expect(focusWeekFor(current, [current], sundays, idea)).toEqual({ weekStart: '2026-11-30', lastDay: '2026-12-06', action: idea.id, countsFrom: '2026-12-02', targetDays: 5 })
    expect(focusWeekFor(current, [current, row('2026-12-04', idea.id)], sundays, idea).lastDay).toBe('2026-12-03')
    const early = row('2026-11-24', idea.id)
    expect(focusWeekFor(early, [early], sundays, idea).lastDay).toBe('2026-11-29')
  })

  // Sunday reviews. A normal focus starts on Monday 30 November.
  it.each<[string, string, string | null, string]>([
    ['Monday', '2026-11-30', null, '2026-12-06'],
    ['Friday', '2026-12-04', null, '2026-12-06'],
    ['Saturday, the day before the review', '2026-12-05', null, '2026-12-13'],
    ['Sunday, the review day', '2026-12-06', null, '2026-12-13'],
    ['Monday, changed on Friday', '2026-11-30', '2026-12-04', '2026-12-06'],
    ['Monday, changed on the review day: it ends with its week (RF-295)', '2026-11-30', '2026-12-06', '2026-12-06'],
  ])('started on %s: the last day (RF-294)', (_name, weekStart, countsFrom, lastDay) => {
    const idea = focusIdeaById('activity.walkAfterLunch')!
    const focus = row(weekStart, idea.id, { countsFrom })
    expect(focusWeekFor(focus, [focus], sundays, idea).lastDay).toBe(lastDay)
    expect(focusTodayFor({ focus: [focus], weeks: [] }, lastDay, false, sundays)).toMatchObject({ kind: 'active' })
    expect(focusTodayFor({ focus: [focus], weeks: [] }, addDays(lastDay, 1), false, sundays)).toEqual({ kind: 'none' })
  })

  it("a focus that ended after a skipped review stays ended when the next review saves a row (RF-294)", () => {
    const idea = focusIdeaById('activity.walkAfterLunch')!
    // Started on Friday 4 December; the review on the 6th was skipped. The one on the 13th wrote next week's row.
    const over = row('2026-12-04', idea.id)
    const both = [over, row('2026-12-14', 'sleep.sameBedtime')]
    expect(focusWeekFor(over, both, sundays, idea).lastDay).toBe('2026-12-06')
    const reviewed = { focus: both, weeks: [{ weekStart: '2026-12-07', completedAt: 't' }] }
    expect(focusTodayFor(reviewed, '2026-12-13', false, sundays)).toMatchObject({ kind: 'startsTomorrow', current: null })
  })

  it('a focus chosen after the running one is over starts its own week today (RF-294)', () => {
    const over = row('2026-11-30', 'sleep.sameBedtime')
    expect(focusSlotFor([over], '2026-12-06', sundays)).toEqual({ weekStart: '2026-11-30', countsFrom: '2026-12-06', current: over })
    expect(focusSlotFor([over], '2026-12-07', sundays)).toEqual({ weekStart: '2026-12-07', countsFrom: null, current: null })
  })

  it('this week, starts tomorrow (S7), none (S8); an idea no longer in the library reads as none (10.4 item 3)', () => {
    expect(focusTodayFor({ focus: [], weeks: [] }, '2026-12-04', false, sundays)).toEqual({ kind: 'none' })
    expect(focusTodayFor({ focus: [row('2026-11-30', 'healthNumbers.writeDown')], weeks: [] }, '2026-12-04', false, sundays)).toEqual({ kind: 'none' })
    expect(focusTodayFor({ focus: [row('2026-11-30', 'sleep.sameBedtime')], weeks: [] }, '2026-12-04', false, sundays)).toMatchObject({ kind: 'active', isWeekSaved: false, idea: { id: 'sleep.sameBedtime' } })
    const both = [row('2026-11-30', 'sleep.sameBedtime'), row('2026-12-05', 'activity.walkAfterLunch')]
    expect(focusTodayFor({ focus: both, weeks: [] }, '2026-12-04', false, sundays)).toMatchObject({ kind: 'startsTomorrow', idea: { id: 'activity.walkAfterLunch' }, current: { idea: { id: 'sleep.sameBedtime' } } })
  })

  it.each([
    ['yes', true],
    ['not answered', null],
  ])('wheelchair answer %s: a walking focus is not shown, this week or from tomorrow', (_name, wheelchair) => {
    const walk = row('2026-11-30', 'activity.walkAfterLunch')
    expect(focusTodayFor({ focus: [walk], weeks: [] }, '2026-12-04', wheelchair, sundays)).toEqual({ kind: 'none' })
    const both = [row('2026-11-30', 'sleep.sameBedtime'), row('2026-12-05', 'activity.walkAfterLunch')]
    expect(focusTodayFor({ focus: both, weeks: [] }, '2026-12-04', wheelchair, sundays)).toMatchObject({ kind: 'active', isWeekSaved: true, idea: { id: 'sleep.sameBedtime' } })
    // The older focus never comes back in its place.
    expect(focusTodayFor({ focus: [row('2026-11-27', 'sleep.sameBedtime'), walk], weeks: [] }, '2026-12-04', wheelchair, sundays)).toEqual({ kind: 'none' })
  })

  it('where a chosen focus is saved: today without one; the running week from today with one; tomorrow in S7', () => {
    expect(focusSlotFor([], '2026-12-04', sundays)).toEqual({ weekStart: '2026-12-04', countsFrom: null, current: null })
    const current = row('2026-11-30', 'sleep.sameBedtime')
    expect(focusSlotFor([current], '2026-12-04', sundays)).toEqual({ weekStart: '2026-11-30', countsFrom: '2026-12-04', current })
    expect(focusSlotFor([row('2026-12-04', 'sleep.sameBedtime')], '2026-12-04', sundays)).toMatchObject({ weekStart: '2026-12-04', countsFrom: null })
    expect(focusSlotFor([current], '2026-12-04', sundays, true)).toEqual({ weekStart: '2026-12-05', countsFrom: null, current: null })
  })
})

describe('focus days store', () => {
  it('writes through the repository with the time, the device and a new id, and asks for a sync pass', async () => {
    const repository = {
      listFocusDays: jest.fn(async () => []),
      insertFocusDays: jest.fn(async (rows: readonly { day: string }[]) => rows.map((value) => ({ ...value, id: 'new', updatedAt: 't' }))),
      tombstoneFocusDays: jest.fn(async () => undefined),
    }
    const onSaved = jest.fn()
    const newId = () => 'id'
    const store = createFocusDaysStore(repository as never, { ...noFocusDaysSafeguards, now: () => new Date('2026-12-04T10:00:00Z'), newId, deviceId: 'phone', onSaved })
    const day = { weekStart: '2026-11-30', day: '2026-12-04', action: 'sleep.sameBedtime', source: 'tap' as const, markedOn: '2026-12-04' }
    await store.insertFocusDays([day])
    expect(repository.insertFocusDays).toHaveBeenCalledWith([day], { updatedAt: '2026-12-04T10:00:00.000Z', newId, deviceId: 'phone' })
    await store.tombstoneFocusDays(['new'])
    expect(repository.tombstoneFocusDays).toHaveBeenCalledWith(['new'], { updatedAt: '2026-12-04T10:00:00.000Z', deviceId: 'phone' })
    expect(onSaved).toHaveBeenCalledTimes(2)
  })

  it('the memory store fails the next write once when asked', async () => {
    const store = createMemoryFocusDaysStore()
    store.failNextWrite = true
    const day = { weekStart: '2026-11-30', day: '2026-12-04', action: 'sleep.sameBedtime', source: 'tap' as const, markedOn: '2026-12-04' }
    await expect(store.insertFocusDays([day])).rejects.toThrow()
    await store.insertFocusDays([day])
    expect(await store.listFocusDays('2026-11-30')).toHaveLength(1)
  })
})
