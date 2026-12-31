import { dateOf } from '../../checkInAnswers'
import { weekdayName } from '../../clockTimes'
import { localeFor, safeLocale } from '../../locale'

export type CalendarText = {
  // "Sunday 14 September 2025".
  dayInFull: (day: string) => string
  // The same for a screen reader.
  daySpoken: (day: string) => string
  // Months as "YYYY-MM".
  monthAndYear: (month: string) => string
  monthName: (month: string) => string
  yearName: (year: number) => string
  // 0 = Sunday.
  weekday: (weekday: number) => string
}

// Azerbaijani writes months in lower case, but these stand alone on a button. "İ" by hand: not every engine knows it.
const withCapital = (text: string, language: string): string => {
  if (language !== 'az') return text
  const [first = '', ...rest] = text
  return (first === 'i' ? 'İ' : first.toUpperCase()) + rest.join('')
}

/** The calendar's dates, in the app language and the phone's region. Keep it between renders: a month needs 31 of them. */
export const createCalendarText = (language: string, region: string | null): CalendarText => {
  const locale = safeLocale(localeFor(language, region), language)
  const formatOf = (options: Intl.DateTimeFormatOptions) => {
    const format = new Intl.DateTimeFormat(locale, options)
    return (day: string) => format.format(dateOf(day))
  }
  const daySpoken = formatOf({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const date = formatOf({ day: 'numeric', month: 'long', year: 'numeric' })
  const monthAndYear = formatOf({ month: 'long', year: 'numeric' })
  const monthName = formatOf({ month: 'long' })
  const yearName = formatOf({ year: 'numeric' })
  return {
    daySpoken,
    dayInFull: language === 'ja' ? (day) => `${date(day)}（${weekdayName(language, dateOf(day).getDay(), 'short')}）` : daySpoken,
    monthAndYear: (month) => withCapital(monthAndYear(`${month}-01`), language),
    monthName: (month) => withCapital(monthName(`${month}-01`), language),
    yearName: (year) => yearName(`${year}-01-01`),
    weekday: (weekday) => weekdayName(language, weekday, 'short'),
  }
}
