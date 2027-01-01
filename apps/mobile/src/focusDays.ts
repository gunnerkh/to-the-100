import { checkInDayFor, isMorningWindow } from '@tothe100/core-scoring'
import type { FocusClock, FocusDayMeasures, FocusWeek } from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import type { FocusRecord } from '@tothe100/platform-storage'
import { focusRowsOn } from './carriedFocus'
import { addDays } from './checkInAnswers'
import { alcoholCaution, focusIdeaById, type FocusIdea } from './consts'
import type { AlcoholAnswer } from './onboardingAnswers'
import type { ReviewDayHistory } from './reviewDays'
import type { DrinkDaysAnswer } from './sync'
import { currentFocusFor, isFocusShown, lastFocusDayFor, reviewWeekFor, type runningFocusRows } from './weeklyReview'

/** The focus rule's clock from the screen's last refresh time (5.3.6): the buttons never change under a finger. */
export const focusClockFor = (refreshedAt: Date): FocusClock => ({ today: checkInDayFor(refreshedAt), inMorningWindow: isMorningWindow(refreshedAt) })

/** The focus week of a live focus row (`lastFocusDayFor`). `countsFrom` is set by a change of focus ("Make it my focus"). */
export const focusWeekFor = (row: FocusRecord, rows: readonly FocusRecord[], history: ReviewDayHistory, idea: FocusIdea): FocusWeek => ({
  weekStart: row.weekStart,
  lastDay: lastFocusDayFor(row, rows, history),
  action: row.action,
  countsFrom: row.countsFrom ?? null,
  targetDays: idea.targetDays,
})

/** What focus detail and Home show for "this week's focus" today (H8 and focus-detail S7, S8). */
export type FocusToday =
  // S8: no live row on or before today, one after its last day, or a row whose idea is no longer in the library (10.4 item 3) or not shown to this
  // person (`isFocusShown`).
  | { kind: 'none' }
  // S7: next week's row starts tomorrow (review day after "Save my week", or a change for tomorrow).
  | { kind: 'startsTomorrow'; row: FocusRecord; idea: FocusIdea; current: { row: FocusRecord; idea: FocusIdea } | null }
  // `isWeekSaved`: this week is finished (`isPickForNextWeek`) and no focus for next week shows. No Done or Undo by hand, and
  // "Change focus" is for next week.
  | { kind: 'active'; row: FocusRecord; idea: FocusIdea; isWeekSaved: boolean }

type FocusAndReviews = Parameters<typeof runningFocusRows>[0]

/**
 * Whether this week is finished: next week's focus is saved (shown to this person or not), or the review was saved today
 * without one. A focus picked now is then for next week (Kataoka, 1 Jan 2027).
 */
export const isPickForNextWeek = ({ focus, weeks }: FocusAndReviews, today: string): boolean =>
  focus.some((row) => row.weekStart === addDays(today, 1)) || weeks.some((week) => week.completedAt && week.weekStart === reviewWeekFor(today).weekStart)

/** `rows`: today's (`focusRowsOn`). Left out, a focus that started again isn't in them; what starts tomorrow is. */
export const focusTodayFor = (
  data: FocusAndReviews,
  today: string,
  wheelchair: boolean | null,
  history: ReviewDayHistory,
  rows: readonly FocusRecord[] = focusRowsOn(data, today, history, null),
): FocusToday => {
  const withIdea = (row: FocusRecord | null | undefined) => {
    const idea = row && isFocusShown(row, wheelchair) ? focusIdeaById(row.action) : undefined
    return row && idea ? { row, idea } : null
  }
  const current = withIdea(currentFocusFor(rows, today, history))
  const tomorrow = withIdea(rows.find((row) => row.weekStart === addDays(today, 1)))
  if (tomorrow) return { kind: 'startsTomorrow', ...tomorrow, current }
  return current ? { kind: 'active', ...current, isWeekSaved: isPickForNextWeek(data, today) } : { kind: 'none' }
}

/** Step totals per check-in day for the automatic rule: Health's total for date D counts for check-in day D (5.3.6). */
export const stepMeasuresFor = (health: HealthCoverageReport | null): FocusDayMeasures[] =>
  (health?.days ?? []).map((day) => ({ day: day.date, steps: day.steps }))

/** 10.3: a Health step total on at least one of the last 7 check-in days. */
export const hasRecentStepsFor = (health: HealthCoverageReport | null, today: string): boolean => {
  const from = addDays(today, -6)
  return (health?.days ?? []).some((day) => day.date >= from && day.date <= today && day.steps !== null)
}

/** Whether alcohol was logged on a day. 'otherPhone': not here, but another phone logged food or drink. null: not known. */
export type LoggedAlcohol = boolean | 'otherPhone' | null

/**
 * Whether the drinks card is asked on a day. After "No or rarely" only on a day with a logged drink, so the answer that the
 * log filled in can be seen and corrected (Dr. Fatima, RF-211). The grams of another phone never get here: a drinks answer on
 * a day it logged stands in for them. The same while the logs aren't known: the check-in can open before they are read.
 */
export const asksDrinksFor = (alcohol: AlcoholAnswer | null, logged: LoggedAlcohol, drinks: number | null): boolean => {
  if (alcohol === 'yes') return true
  if (alcohol !== 'noOrRarely') return false
  return logged === true || (logged !== false && drinks !== null)
}

/**
 * What one check-in day counts as in the alcohol safety rule. 'unknown' and 'otherPhone' are never read as a day without
 * drinks: the grams logged on another phone never get here (RF-157).
 */
export type DrinkDay = 'drinks' | 'noDrinks' | 'otherPhone' | 'unknown'

/**
 * Dr. Fatima's rule for one day (RF-147), for the offer and the safety note only: the score uses the person's answer
 * instead, which a confirmed log can fill in (platform-storage `saveLogIn`). An answer above 0 or any logged alcohol is a day with drinks. `hasLoggedAlcohol` null: the logs are
 * loading or can't be read, so an answer of 0 can't be trusted either.
 */
export const drinkDayOf = (drinksAnswer: number | null, hasLoggedAlcohol: LoggedAlcohol): DrinkDay => {
  if ((drinksAnswer ?? 0) > 0 || hasLoggedAlcohol === true) return 'drinks'
  if (hasLoggedAlcohol === 'otherPhone') return 'otherPhone'
  return drinksAnswer === 0 && hasLoggedAlcohol === false ? 'noDrinks' : 'unknown'
}

type DrinkDayFor = (day: string) => DrinkDay

// The 7 check-in days up to `lastDay`.
const drinkDaysUpTo = (drinkDayFor: DrinkDayFor, lastDay: string): DrinkDay[] =>
  Array.from({ length: alcoholCaution.windowDays }, (_, index) => drinkDayFor(addDays(lastDay, -index)))

const countDrinks = (days: readonly DrinkDay[]): number => days.filter((day) => day === 'drinks').length

/**
 * The safety note on the Alcohol area page (Dr. Fatima 5.4): drinks on 6 or 7 of today and the 6 days before (draft
 * condition, advisor item D4). Unknown days never show it.
 */
export const needsAlcoholCautionFor = (drinkDayFor: DrinkDayFor, today: string): boolean =>
  countDrinks(drinkDaysUpTo(drinkDayFor, today)) >= alcoholCaution.minDrinkDays

/**
 * Whether "An alcohol-free day" may be offered (Dr. Fatima, RF-146 and RF-147): the person said they drink, none of the
 * 7 days of the window is unknown or has logs from another phone (RF-157), fewer than 6 of them have drinks, and the
 * safety note's condition isn't met. The window ends yesterday only while nothing at all is known about today. Stopping
 * suddenly can be dangerous for someone who drinks every day, so an unknown day means no.
 */
export const canOfferAlcoholFreeDayFor = (drinksAlcohol: boolean, drinkDayFor: DrinkDayFor, today: string): boolean => {
  const days = drinkDaysUpTo(drinkDayFor, drinkDayFor(today) === 'unknown' ? addDays(today, -1) : today)
  return (
    drinksAlcohol &&
    !days.includes('unknown') &&
    !days.includes('otherPhone') &&
    countDrinks(days) < alcoholCaution.minDrinkDays &&
    !needsAlcoholCautionFor(drinkDayFor, today)
  )
}

/**
 * "An alcohol-free day" on one screen while it is open (RF-267; Halimat, 31 Dec 2026). With one phone it follows the days,
 * as before. With another phone on the account, or before the account was downloaded to the end, it shows only if the days
 * were known when the screen opened, so it never appears on an open screen. It stays while a new sync is under way, and
 * goes for good when the days rule it out.
 */
export type FreeDayOpening = {
  // This phone alone couldn't tell, at least once since the screen opened.
  isGated: boolean
  // null: not worked out yet.
  isShown: boolean | null
  // Known at every moment since the screen opened. The safety note of a focus already chosen shows without it.
  isCertain: boolean | null
}

export const newFreeDayOpening: FreeDayOpening = { isGated: false, isShown: null, isCertain: null }

export const nextFreeDayOpening = (opening: FreeDayOpening, isAllowedByDays: boolean, drinkDays: DrinkDaysAnswer): FreeDayOpening => {
  const isGated = opening.isGated || drinkDays !== 'onePhone'
  if (!isGated) return { isGated, isShown: isAllowedByDays, isCertain: isAllowedByDays }
  const isKnown = isAllowedByDays && drinkDays !== 'notYet'
  return { isGated, isShown: isAllowedByDays && (opening.isShown ?? isKnown), isCertain: isKnown && opening.isCertain !== false }
}

/**
 * Where a focus chosen outside the weekly review is saved (focus-detail 7, area detail 13, architecture 5.3.6). With a
 * focus already running this week its row is replaced and counting starts today (`countsFrom`); the old action's days
 * stay stored but no longer count. A focus that started again after a skipped review is replaced by a row for its week (RF-295). With none running, a new one
 * starts its own week today (RF-294). `forTomorrow` (S7) replaces next week's row, which has nothing counted yet.
 */
export const focusSlotFor = (
  rows: readonly FocusRecord[],
  today: string,
  history: ReviewDayHistory,
  forTomorrow = false,
): { weekStart: string; countsFrom: string | null; current: FocusRecord | null } => {
  if (forTomorrow) {
    const tomorrow = addDays(today, 1)
    return { weekStart: tomorrow, countsFrom: null, current: rows.find((row) => row.weekStart === tomorrow) ?? null }
  }
  const current = currentFocusFor(rows, today, history)
  if (!current) return { weekStart: today, countsFrom: null, current: null }
  return { weekStart: current.weekStart, countsFrom: current.weekStart < today ? today : null, current }
}

/** Whether a focus saved now would still go where it would have gone before (the same week, counting from the same day). */
export const isSameFocusSlot = (
  one: { weekStart: string; countsFrom?: string | null },
  other: { weekStart: string; countsFrom?: string | null },
): boolean => one.weekStart === other.weekStart && (one.countsFrom ?? null) === (other.countsFrom ?? null)
