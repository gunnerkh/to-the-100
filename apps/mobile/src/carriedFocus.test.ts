import type { FocusRecord } from '@tothe100/platform-storage'
import { focusRowsOn, type CarryOffer } from './carriedFocus'
import { addDays } from './checkInAnswers'
import { focusIdeaById } from './consts'
import { focusSlotFor, focusTodayFor, focusWeekFor } from './focusDays'
import { historyFromSetup, type ReviewDayHistory } from './reviewDays'
import { heldBackOneOffsFor } from './weeklyReview'

// RF-295: after one skipped weekly review the focus starts again by itself, once. Worked out, never stored.
// Reviews on Sunday: 13, 20 and 27 December 2026 and 3 January 2027. The focus starts on Monday 14 December.

const sundays = historyFromSetup('sun')
const walk = 'activity.walkAfterDinner'
const bedtime = 'sleep.sameBedtime'
const trySomething = 'familyFriends.trySomething'
const freeDay = 'alcohol.oneMoreFreeDay'
const firstMonday = '2026-12-14'
const firstSunday = '2026-12-20'
const nextMonday = '2026-12-21'
const nextSunday = '2026-12-27'
const thirdMonday = '2026-12-28'

const row = (weekStart: string, action = walk, extra: Partial<FocusRecord> = {}): FocusRecord => ({
  id: `focus-${weekStart}`,
  weekStart,
  pillar: action.split('.')[0] ?? '',
  action,
  progressDays: 0,
  dismissedPillars: [],
  countsFrom: null,
  updatedAt: 't',
  ...extra,
})

const offer: CarryOffer = { wheelchair: false, smokeAtHome: false, drinksAlcohol: true, lowBmi: false, tobaccoStatus: 'never', hasActiveQuitPlan: false, days: [] }

type Given = { focus: FocusRecord[]; reviewed?: string[]; history?: ReviewDayHistory; offer?: Partial<CarryOffer> | null }

// `reviewed`: the Sundays whose review was saved.
const rowsOn = (day: string, { focus, reviewed = [], history = sundays, offer: change = {} }: Given) =>
  focusRowsOn({ focus, weeks: reviewed.map((sunday) => ({ weekStart: addDays(sunday, -6), completedAt: 't' })) }, day, history, change && { ...offer, ...change })

// The focus that counts on a day, with its week.
const focusOn = (day: string, given: Given) => {
  const { history = sundays } = given
  const rows = rowsOn(day, given)
  const { current } = focusSlotFor(rows, day, history)
  if (!current) return null
  const { weekStart, lastDay, countsFrom } = focusWeekFor(current, rows, history, focusIdeaById(current.action)!)
  return { action: current.action, weekStart, lastDay, countsFrom }
}

const again = { action: walk, weekStart: nextMonday, lastDay: nextSunday, countsFrom: null }

describe('the focus after a skipped review (RF-295)', () => {
  it('runs to the review day, then starts again once, as a whole new week', () => {
    const given = { focus: [row(firstMonday)] }
    expect(focusOn(firstSunday, given)).toEqual({ action: walk, weekStart: firstMonday, lastDay: firstSunday, countsFrom: null })
    expect(focusOn(nextMonday, given)).toEqual(again)
    expect(focusOn(nextSunday, given)).toEqual(again)
    // That review skipped too: not again.
    for (const day of [thirdMonday, '2027-01-03', '2027-01-04', '2027-01-11']) expect(rowsOn(day, given)).toEqual([])
  })

  it('nothing chosen: nothing starts', () => {
    expect(rowsOn(nextMonday, { focus: [] })).toEqual([])
  })

  it('the old focus is not in the list any more', () => {
    expect(rowsOn(nextMonday, { focus: [row(firstMonday)] }).map(({ weekStart }) => weekStart)).toEqual([nextMonday])
    expect(rowsOn(nextMonday, { focus: [row(firstMonday)], offer: null })).toEqual([])
  })

  it('without a valid health agreement nothing starts again, and a running focus stays', () => {
    const given = { focus: [row(firstMonday)], offer: null }
    expect(focusOn(nextMonday, given)).toBeNull()
    expect(focusOn(firstSunday, given)).toMatchObject({ weekStart: firstMonday })
  })

  describe('when "Keep" would not be offered', () => {
    const doneOnThursday = [{ weekStart: firstMonday, action: trySomething }]
    it.each<[string, string, Partial<CarryOffer>]>([
      ['a one-off that was done', trySomething, { days: doneOnThursday }],
      ['a one-off, and whether it was done could not be read', trySomething, { days: null }],
      ['Smoke-free with an active quit plan', 'smokeFree.cravingPlan', { tobaccoStatus: 'formerSmoker', hasActiveQuitPlan: true }],
      ['Body with the low-weight protection on', 'body.walkAfterMeal', { lowBmi: true }],
      ['a walking idea after "Yes" to the wheelchair question', walk, { wheelchair: true }],
      ['a walking idea without an answer to it', walk, { wheelchair: null }],
      ['"An alcohol-free day", always', freeDay, {}],
      ['an Alcohol idea after "No or rarely"', 'alcohol.smallerGlass', { drinksAlcohol: false }],
    ])('%s: it does not start again', (_name, action, change) => {
      expect(focusIdeaById(action)).toBeDefined()
      const given = { focus: [row(firstMonday, action)], offer: change }
      expect(focusOn(firstSunday, given)).toMatchObject({ action })
      expect(rowsOn(nextMonday, given)).toEqual([])
    })

    it.each<[string, string, Partial<CarryOffer>]>([
      ['a one-off that was not done', trySomething, {}],
      ['any other focus when the counted days could not be read', walk, { days: null }],
      ['Smoke-free without a quit plan', 'smokeFree.cravingPlan', { tobaccoStatus: 'formerSmoker' }],
      ['another area with a quit plan', walk, { hasActiveQuitPlan: true }],
      ['Body without the protection', 'body.walkAfterMeal', {}],
      // Steps may come again any day, so the focus waits for them.
      ['the steps idea without recent steps', 'activity.steps', {}],
      ['another Alcohol idea', 'alcohol.smallerGlass', {}],
    ])('%s: it starts again', (_name, action, change) => {
      expect(focusOn(nextMonday, { focus: [row(firstMonday, action)], offer: change })).toMatchObject({ action, weekStart: nextMonday })
    })

    it('a one-off done inside its second week stays, as done', () => {
      const given = { focus: [row(firstMonday, trySomething)], offer: { days: [{ weekStart: nextMonday, action: trySomething }] } }
      expect(focusOn('2026-12-24', given)).toMatchObject({ action: trySomething, weekStart: nextMonday })
    })
  })

  it('a one-off done in the second week is held back in the 4 focus weeks after it', () => {
    const done = [{ weekStart: nextMonday, action: trySomething }]
    const later = ['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18'].map((start) => row(start, walk))
    const rows = [row(firstMonday, trySomething), ...later]
    expect(heldBackOneOffsFor(rows.slice(0, 1), done, '2026-12-28')).toEqual([trySomething])
    expect(heldBackOneOffsFor(rows.slice(0, 4), done, '2027-01-18')).toEqual([trySomething])
    expect(heldBackOneOffsFor(rows, done, '2027-01-25')).toEqual([])
  })

  describe('another focus', () => {
    it('chosen in the second week: a new row for that week, counting from today, and the old row stays', () => {
      const focus = [row(firstMonday)]
      const wednesday = '2026-12-23'
      const slot = focusSlotFor(rowsOn(wednesday, { focus }), wednesday, sundays)
      expect(slot).toMatchObject({ weekStart: nextMonday, countsFrom: wednesday, current: { action: walk } })
      const changed = { focus: [...focus, row(nextMonday, bedtime, { countsFrom: wednesday })] }
      expect(focusOn(wednesday, changed)).toEqual({ action: bedtime, weekStart: nextMonday, lastDay: nextSunday, countsFrom: wednesday })
      // It is a focus of its own, so it starts again once too.
      expect(focusOn(thirdMonday, changed)).toMatchObject({ action: bedtime, weekStart: thirdMonday })
      expect(focusOn('2027-01-04', changed)).toBeNull()
    })

    it('from another phone, starting later in that week: the old one ends the day before, and never comes back', () => {
      const given = { focus: [row(firstMonday), row('2026-12-24', bedtime)] }
      expect(focusOn('2026-12-23', given)).toEqual({ ...again, lastDay: '2026-12-23' })
      expect(focusOn('2026-12-24', given)).toMatchObject({ action: bedtime, weekStart: '2026-12-24' })
      expect(focusOn(thirdMonday, given)).toMatchObject({ action: bedtime, weekStart: thirdMonday })
    })
  })

  describe('the review is saved after all (another phone, later)', () => {
    it.each<[string, FocusRecord[], string | null]>([
      ['the same focus', [row(nextMonday)], walk],
      ['another focus', [row(nextMonday, bedtime)], bedtime],
      ['no focus', [], null],
    ])('with %s', (_name, saved, action) => {
      const focus = focusOn('2026-12-23', { focus: [row(firstMonday), ...saved], reviewed: [firstSunday] })
      expect(focus && { action: focus.action, weekStart: focus.weekStart }).toEqual(action && { action, weekStart: nextMonday })
    })
  })

  it('the review at the end of the second week ends it', () => {
    const given = { focus: [row(firstMonday)], reviewed: [nextSunday] }
    expect(focusOn(nextSunday, given)).toEqual(again)
    expect(focusOn(thirdMonday, given)).toBeNull()
  })

  describe('chosen or changed around the review day', () => {
    it.each([['Saturday', '2026-12-19'], ['Sunday', firstSunday]])('the first focus on %s: its own full week, then once more', (_name, start) => {
      const given = { focus: [row(start)] }
      expect(focusOn(nextSunday, given)).toMatchObject({ weekStart: start, lastDay: nextSunday })
      expect(focusOn(thirdMonday, given)).toMatchObject({ weekStart: thirdMonday, lastDay: '2027-01-03' })
      expect(focusOn('2027-01-04', given)).toBeNull()
    })

    it.each([['the day before the review', '2026-12-19'], ['the review day', firstSunday]])('changed on %s: it ends with its week and starts again at 0', (_name, countsFrom) => {
      const given = { focus: [row(firstMonday, walk, { countsFrom })] }
      expect(focusOn(firstSunday, given)).toMatchObject({ weekStart: firstMonday, lastDay: firstSunday, countsFrom })
      expect(focusOn(nextMonday, given)).toEqual(again)
      expect(focusOn(thirdMonday, given)).toBeNull()
    })

    it('changed on the review day before the review was saved without a focus: it goes on by the same rules', () => {
      const changed = (action: string) => ({ focus: [row(firstMonday, action, { countsFrom: firstSunday })], reviewed: [firstSunday] })
      expect(focusOn(nextMonday, changed(walk))).toEqual(again)
      expect(focusOn(nextMonday, changed(freeDay))).toBeNull()
    })

    it('changed to "An alcohol-free day" on a skipped review day: gone on Monday', () => {
      const given = { focus: [row(firstMonday, freeDay, { countsFrom: firstSunday })] }
      expect(focusOn(firstSunday, given)).toMatchObject({ action: freeDay })
      expect(focusOn(nextMonday, given)).toBeNull()
    })
  })

  it.each<[string, ReviewDayHistory, string]>([
    ['Monday', [...sundays, { fromDay: '2026-12-24', day: 'mon' }], '2026-12-28'],
    ['Saturday', [...sundays, { fromDay: '2026-12-24', day: 'sat' }], '2026-12-26'],
  ])('a review day changed to %s in the second week: it runs to the new day', (_name, history, lastDay) => {
    const given = { focus: [row(firstMonday)], history }
    expect(focusOn(nextMonday, given)).toEqual({ ...again, lastDay })
    expect(focusOn(addDays(lastDay, 1), given)).toBeNull()
  })

  it('the longest focus week, 10 days to a later review day, starts again too', () => {
    // Started on Saturday the 12th; then the review day moved from Sunday to Monday the 21st.
    const history: ReviewDayHistory = [...sundays, { fromDay: '2026-12-17', day: 'mon' }]
    const given = { focus: [row('2026-12-12')], history }
    expect(focusOn('2026-12-21', given)).toMatchObject({ weekStart: '2026-12-12', lastDay: '2026-12-21' })
    expect(focusOn('2026-12-22', given)).toMatchObject({ weekStart: '2026-12-22', lastDay: '2026-12-28' })
  })

  it('focus detail and Home: active again on Monday, and never "starts tomorrow" on the skipped review day', () => {
    const data = { focus: [row(firstMonday)], weeks: [] }
    const todayOn = (day: string) => focusTodayFor(data, day, false, sundays, rowsOn(day, data))
    expect(todayOn(firstSunday)).toMatchObject({ kind: 'active', row: { weekStart: firstMonday } })
    expect(todayOn(nextMonday)).toMatchObject({ kind: 'active', row: { weekStart: nextMonday }, isWeekSaved: false })
    expect(todayOn(thirdMonday)).toEqual({ kind: 'none' })
  })
})
