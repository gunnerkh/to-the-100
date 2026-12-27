import { currentScoringConfig } from './consts/scoringConfig'
import type { ClockTime, ScoringConfig } from './consts/scoringConfig'

// The check-in day and the morning window (scoring spec 5, config `checkIn`). The app, the notifications and every
// scoring input read the day from here, so the 04:00 boundary has one source.

const minutesOf = (time: ClockTime): number => time.hour * 60 + time.minute

const localMinutes = (now: Date): number => now.getHours() * 60 + now.getMinutes()

const pad = (value: number): string => String(value).padStart(2, '0')

/** The calendar date of `date` in local time, "YYYY-MM-DD". */
export const localDateKey = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

// Noon, so a daylight-saving change can't move the result to another date.
const calendarDayBefore = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, 12)

/** The check-in day `now` belongs to, "YYYY-MM-DD" in local time. Before `checkIn.dayStartsAt` it is the day before. */
export const checkInDayFor = (now: Date, config: ScoringConfig = currentScoringConfig): string =>
  localMinutes(now) < minutesOf(config.checkIn.dayStartsAt) ? localDateKey(calendarDayBefore(now)) : localDateKey(now)

/** True from `checkIn.dayStartsAt` up to, not including, `checkIn.morningUntil`, local time. */
export const isMorningWindow = (now: Date, config: ScoringConfig = currentScoringConfig): boolean => {
  const minutes = localMinutes(now)
  return minutes >= minutesOf(config.checkIn.dayStartsAt) && minutes < minutesOf(config.checkIn.morningUntil)
}
