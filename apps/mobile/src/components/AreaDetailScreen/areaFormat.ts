import type { PillarId } from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import type { CheckInAnswers } from '@tothe100/platform-storage'
import type { TFunction } from 'i18next'
import type { Formatters } from '../../areaDetail'
import { addDays, dateKey, dateOf, isLimitAnswered } from '../../checkInAnswers'
import { confirmedHours } from '../../checkInScore'
import { clockTimeFormat, dateFormat } from '../../locale'

// Numbers, dates and durations for area detail (build note 20.7): Intl in the app language and region.

const safeNumberFormat = (locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat => {
  try {
    return new Intl.NumberFormat(locale, options)
  } catch {
    return new Intl.NumberFormat('en', options)
  }
}

export const durationText = (t: TFunction, hours: number): string => {
  const totalMinutes = Math.round(hours * 60)
  return t('home.sleepValue', { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 })
}

const closePeopleKeys = {
  '0': 'weeklyReview.quarterly.closePeople0',
  '1-2': 'weeklyReview.quarterly.closePeople1to2',
  '3-5': 'weeklyReview.quarterly.closePeople3to5',
  '6+': 'weeklyReview.quarterly.closePeople6plus',
} as const

export const formattersFor = (t: TFunction, locale: string): Formatters => {
  const integer = safeNumberFormat(locale, { maximumFractionDigits: 0 })
  const decimal = safeNumberFormat(locale, { maximumFractionDigits: 1 })
  return {
    integer: (value) => integer.format(Math.round(value)),
    decimal: (value) => decimal.format(value),
    duration: (hours) => durationText(t, hours),
    answer: (value) => t(value ? 'common.yes' : 'common.no'),
    closePeople: (band) => (band in closePeopleKeys ? t(closePeopleKeys[band as keyof typeof closePeopleKeys]) : band),
  }
}

// "Sat 28 Nov"; JA 「11/28（土）」 (section 7). The long form is for the screen reader.
export const shortDate = (day: string, language: string, locale: string): string => {
  const date = dateOf(day)
  if (language === 'ja') {
    const weekday = dateFormat('ja', { weekday: 'short' }).format(date)
    return `${date.getMonth() + 1}/${date.getDate()}（${weekday}）`
  }
  return dateFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(date)
}

// In the app language and the phone's region (RF-105): a GB phone gets "Saturday 28 November", not US order.
export const longDate = (day: string, locale: string): string => dateFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(dateOf(day))

export const mediumDate = (day: string, locale: string): string => dateFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(dateOf(day))

/** "26 December 2026, 08:40" for an ISO time, in the phone's time zone; JA 「2026年12月26日 8:40」. */
export const dateWithTime = (at: string, locale: string): string => {
  const time = new Date(at)
  return [mediumDate(dateKey(time), locale), clockTimeFormat(locale).format(time)].join(locale.startsWith('ja') ? ' ' : ', ')
}

/** "12 December"; JA 「12月12日」. */
export const dayAndMonth = (day: string, locale: string): string => dateFormat(locale, { day: 'numeric', month: 'long' }).format(dateOf(day))

// Joined in the app language ("Apple Health and your check-ins"). Hermes may lack ListFormat: then a comma list.
export const joinList = (items: readonly string[], language: string): string => {
  const ListFormat = (Intl as { ListFormat?: new (locale: string, options: object) => { format: (list: readonly string[]) => string } }).ListFormat
  if (!ListFormat) return items.join(language === 'ja' ? '、' : ', ')
  try {
    return new ListFormat(language, { style: 'long', type: 'conjunction' }).format(items)
  } catch {
    return items.join(', ')
  }
}

// ---- Your data (section 7) ---------------------------------------------------------------------------------

export type DataRow = { day: string; value: string | null }

export type DataList = { periodKey: 'pillar.activity.data' | 'pillar.food.data' | 'pillar.alcohol.data' | 'pillar.sleep.data'; rows: DataRow[] }

export type DataSources = {
  today: string
  answersFor: (day: string) => CheckInAnswers | null
  health: HealthCoverageReport | null
  nonDrinker: boolean
}

const lastSevenDays = (today: string): string[] => Array.from({ length: 7 }, (_, index) => addDays(today, -index))

const sleepHoursFor = (day: string, sources: DataSources): number | null => {
  const night = sources.health?.nights.find((entry) => entry.date === day)
  if (night && night.sessionCount > 0) return (night.asleepMinutes > 0 ? night.asleepMinutes : night.inBedMinutes) / 60
  return confirmedHours(sources.answersFor(day))
}

// Newest first. Null when the area has no list, or no value in it (the section is then hidden).
// TODO(Sulaman): the 4-week lists for Fitness, Family and friends and Mood (weekly_answers, practice days).
export const dataListFor = (pillar: PillarId, sources: DataSources, t: TFunction, format: Formatters): DataList | null => {
  const days = lastSevenDays(sources.today)
  const build = (periodKey: DataList['periodKey'], valueOf: (day: string) => string | null): DataList | null => {
    const rows = days.map((day) => ({ day, value: valueOf(day) }))
    return rows.some((row) => row.value !== null) ? { periodKey, rows } : null
  }
  switch (pillar) {
    case 'activity':
      return build('pillar.activity.data', (day) => {
        const steps = sources.health?.days.find((entry) => entry.date === day)?.steps
        return typeof steps === 'number' ? format.integer(steps) : null
      })
    case 'food':
      return build('pillar.food.data', (day) => {
        const answers = sources.answersFor(day)
        if (!answers || answers.goodGroups === null || !isLimitAnswered(answers)) return null
        return t('pillar.food.dataRow', { good: answers.goodGroups.length, limit: answers.limitGroups?.length ?? 0 })
      })
    case 'alcohol':
      if (sources.nonDrinker) return null
      return build('pillar.alcohol.data', (day) => {
        const drinks = sources.answersFor(day)?.drinks
        if (drinks === null || drinks === undefined) return null
        return drinks === 0 ? t('checkIn.drinks.none') : t('pillar.alcohol.dataRow', { count: drinks })
      })
    case 'sleep':
      return build('pillar.sleep.data', (day) => {
        const hours = sleepHoursFor(day, sources)
        return hours === null ? null : format.duration(hours)
      })
    default:
      return null
  }
}
