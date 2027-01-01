import type { FocusDay, FocusWeek } from '@tothe100/core-scoring'
import type { TFunction } from 'i18next'
import { dateOf } from '../../checkInAnswers'
import type { FocusIdea } from '../../consts'
import { dateFormat } from '../../locale'

export type ProgressCounts = { done: number; target: number }

/** Slot E, the same words as Home's card: "3 of 5 days", "… · starts today", "… · done for this week". */
export const progressLineFor = (t: TFunction, done: number, week: FocusWeek, today: string): string => {
  const counts: ProgressCounts = { done: Math.min(done, week.targetDays), target: week.targetDays }
  if (done >= week.targetDays) return t('home.focus.reached', counts)
  if ((week.countsFrom ?? week.weekStart) === today && done === 0) return t('home.focus.startsToday', counts)
  return t('home.focus.days', counts)
}

/** Slot I: how this idea counts (focus-detail 4). The step number comes from the rule's own measure (10.1). */
export const howItCountsFor = (t: TFunction, idea: FocusIdea, locale: string): string => {
  if (idea.check.type === 'automatic' && idea.check.measure.kind === 'steps') {
    return t('focusDetail.howSteps', { steps: new Intl.NumberFormat(locale).format(idea.check.measure.atLeast) })
  }
  return idea.targetDays === 1 ? t('focusDetail.howOnce') : t('focusDetail.howTap')
}

/** Slot J: "Until Sunday 6 December". */
export const untilLineFor = (t: TFunction, lastDay: string, locale: string): string =>
  t('focusDetail.until', { date: dateFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(dateOf(lastDay)) })

/** Slot K: "Days counted: Monday, Tuesday", oldest first. Never names a day not done. */
export const daysCountedLineFor = (t: TFunction, countedDays: readonly string[], locale: string): string | null => {
  if (countedDays.length === 0) return null
  const weekday = dateFormat(locale, { weekday: 'long' })
  const names = [...countedDays].sort().map((day) => weekday.format(dateOf(day)))
  return t('focusDetail.daysCounted', { days: names.join(t('focusDetail.daySeparator')) })
}

/** A day of this focus counted from Health (an `automatic` row): no Undo, the steps line (5.1). */
export const isCountedBySteps = (week: FocusWeek, days: readonly FocusDay[], day: string): boolean =>
  days.some((row) => row.day === day && row.action === week.action && row.source === 'automatic')
