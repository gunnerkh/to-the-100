import { dateOf } from './checkInAnswers'
import { dateFormat } from './locale'

/** "June 2026": the month of an answer that no longer counts. */
export const monthYear = (day: string, locale: string): string => dateFormat(locale, { month: 'long', year: 'numeric' }).format(dateOf(day))
