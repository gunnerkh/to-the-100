import { addDays, dateKey, dateOf } from './checkInAnswers'
import { firstWeekdayByRegion } from './consts'

// Dates for a month calendar. A day is "YYYY-MM-DD" and a month "YYYY-MM", so both compare as text, and no time zone or
// clock change moves them.

export const daysInWeek = 7

export const monthOf = (day: string): string => day.slice(0, 7)

export const yearOf = (day: string): number => Number(day.slice(0, 4))

const firstDayOf = (month: string): string => `${month}-01`

export const addMonths = (month: string, months: number): string => {
  const date = dateOf(firstDayOf(month))
  date.setMonth(date.getMonth() + months)
  return monthOf(dateKey(date))
}

/** The same day some years earlier: 28 February for 29 February in a year without one. */
export const yearsBefore = (day: string, years: number): string => {
  const month = addMonths(monthOf(day), -years * 12)
  const lastDay = addDays(firstDayOf(addMonths(month, 1)), -1)
  const sameDay = `${month}-${day.slice(8)}`
  return sameDay < lastDay ? sameDay : lastDay
}

/** 0 = Sunday to 6 = Saturday. Azerbaijani and Japanese have one; English follows the phone's region. */
export const firstWeekdayFor = (language: string, region: string | null): number => {
  if (language === 'az') return 1
  if (language === 'ja') return 0
  return firstWeekdayByRegion[region?.toUpperCase() ?? ''] ?? 1
}

export type MonthRange = { firstDay: string; lastDay: string }

/** The weeks of a month, seven places each. Null: no day of this month, or one outside the range. Weeks without a day are left out. */
export const calendarWeeks = (month: string, firstWeekday: number, { firstDay, lastDay }: MonthRange): (string | null)[][] => {
  const start = firstDayOf(month)
  const placesBefore = (dateOf(start).getDay() - firstWeekday + daysInWeek) % daysInWeek
  const mostWeeks = 6
  return Array.from({ length: mostWeeks }, (_week, week) =>
    Array.from({ length: daysInWeek }, (_place, place) => {
      const day = addDays(start, week * daysInWeek + place - placesBefore)
      return monthOf(day) === month && day >= firstDay && day <= lastDay ? day : null
    }),
  ).filter((days) => days.some((day) => day !== null))
}

/** Newest first. */
export const yearsIn = ({ firstDay, lastDay }: MonthRange): number[] =>
  Array.from({ length: yearOf(lastDay) - yearOf(firstDay) + 1 }, (_year, index) => yearOf(lastDay) - index)

export const isMonthIn = (month: string, { firstDay, lastDay }: MonthRange): boolean => month >= monthOf(firstDay) && month <= monthOf(lastDay)

/** The months of a year with a day in the range. */
export const monthsIn = (year: number, range: MonthRange): string[] =>
  Array.from({ length: 12 }, (_month, index) => `${year}-${String(index + 1).padStart(2, '0')}`).filter((month) => isMonthIn(month, range))
