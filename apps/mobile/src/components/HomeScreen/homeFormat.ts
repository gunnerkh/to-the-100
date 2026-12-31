import { dateFormat, localeFor } from '../../locale'

// Locale formatting for Home. Intl does the work; Japanese gets its usual 「11月28日（土）」 form.

// Header date (build spec 2): "Saturday 28 November"; AZ "28 noyabr, şənbə"; JA 「11月28日（土）」.
export const formatHomeDate = (date: Date, language: string, region: string | null): string => {
  if (language === 'ja') {
    const monthDay = dateFormat('ja', { month: 'long', day: 'numeric' }).format(date)
    const weekday = dateFormat('ja', { weekday: 'short' }).format(date)
    return `${monthDay}（${weekday}）`
  }
  return dateFormat(localeFor(language, region), { weekday: 'long', day: 'numeric', month: 'long' }).format(date)
}
