import type { LocalDay, LocalTime } from './types'

const dayPattern = /^(\d{4})-(\d{2})-(\d{2})$/
const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/
const dayMs = 24 * 60 * 60 * 1000

const parseDay = (day: LocalDay): number => {
  const match = dayPattern.exec(day)
  const utc = match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : Number.NaN
  // Date.UTC rolls 2026-02-30 over to March; a day that does not round-trip is not a real day.
  if (Number.isNaN(utc) || new Date(utc).toISOString().slice(0, 10) !== day) {
    throw new RangeError(`Not a local day (YYYY-MM-DD): ${JSON.stringify(day)}.`)
  }
  return utc
}

/** Checks a `HH:MM` time; throws `RangeError` otherwise. */
export const assertLocalTime = (time: LocalTime): LocalTime => {
  if (!timePattern.test(time)) throw new RangeError(`Not a local time (HH:MM): ${JSON.stringify(time)}.`)
  return time
}

/** Checks a `YYYY-MM-DD` day; throws `RangeError` otherwise. */
export const assertLocalDay = (day: LocalDay): LocalDay => {
  parseDay(day)
  return day
}

/** Calendar arithmetic on local days. No time zone is involved, so a daylight-saving change cannot shift a day. */
export const addDays = (day: LocalDay, count: number): LocalDay => new Date(parseDay(day) + count * dayMs).toISOString().slice(0, 10)

/** Sunday 0 to Saturday 6. */
export const weekdayOf = (day: LocalDay): number => new Date(parseDay(day)).getUTCDay()

/** Day 1 for `from` itself. */
export const dayNumber = (from: LocalDay, day: LocalDay): number => Math.round((parseDay(day) - parseDay(from)) / dayMs) + 1

/** `HH:MM` strings compare correctly as text once checked. */
export const isBefore = (time: LocalTime, other: LocalTime): boolean => assertLocalTime(time) < assertLocalTime(other)

/**
 * The phone-local `Date` for a reminder, for the adapter's date trigger. Built from local fields, so it follows the
 * phone's time zone and daylight-saving rules; a time skipped by a spring-forward change moves to just after it.
 */
export const reminderDate = ({ day, time }: { day: LocalDay; time: LocalTime }): Date => {
  const [year, month, date] = assertLocalDay(day).split('-').map(Number) as [number, number, number]
  const [hours, minutes] = assertLocalTime(time).split(':').map(Number) as [number, number]
  return new Date(year, month - 1, date, hours, minutes, 0, 0)
}
