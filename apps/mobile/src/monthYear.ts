import { dateOf } from './checkInAnswers'

/** "June 2026": the month of an answer that no longer counts. */
export const monthYear = (day: string, language: string, locale: string): string => {
  const options = { month: 'long', year: 'numeric' } as const
  try {
    return new Intl.DateTimeFormat(locale, options).format(dateOf(day))
  } catch {
    return new Intl.DateTimeFormat(language, options).format(dateOf(day))
  }
}
