import { clockTimeFormat } from './locale'

// Local clock times are stored as "HH:MM"; steppers count in minutes since midnight.

export const minutesPerDay = 24 * 60

export const toMinutes = (time: string): number => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export const toTime = (minutes: number): string => {
  const wrapped = ((minutes % minutesPerDay) + minutesPerDay) % minutesPerDay
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`
}

/** "20:00" as the locale from `localeFor` writes it. */
export const clockText = (locale: string, time: string): string => {
  const minutes = toMinutes(time)
  return clockTimeFormat(locale).format(new Date(2026, 0, 4, Math.floor(minutes / 60), minutes % 60))
}

// A Sunday, so `weekday` 0-6 maps to a real date for Intl weekday names.
const referenceSunday = new Date(2026, 0, 4)

export const weekdayName = (language: string, weekday: number, style: 'short' | 'long') =>
  new Intl.DateTimeFormat(language, { weekday: style }).format(
    new Date(referenceSunday.getFullYear(), referenceSunday.getMonth(), referenceSunday.getDate() + weekday),
  )

/** The full name where it stands alone, on a button: Azerbaijani writes days in lower case, so "Bazar ertəsi" needs this. */
export const weekdayTitle = (language: string, weekday: number): string => {
  const [first = '', ...rest] = weekdayName(language, weekday, 'long')
  return first.toLocaleUpperCase(language) + rest.join('')
}
