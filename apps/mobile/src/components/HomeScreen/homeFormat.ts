import { localeFor, safeLocale } from '../../locale'

// Locale formatting for Home. Intl does the work; Japanese gets its usual 「11月28日（土）」 form.

export { localeFor }

// Header date (build spec 2): "Saturday 28 November"; AZ "28 noyabr, şənbə"; JA 「11月28日（土）」.
export const formatHomeDate = (date: Date, language: string, region: string | null): string => {
  const locale = safeLocale(localeFor(language, region), language)
  if (language === 'ja') {
    const monthDay = new Intl.DateTimeFormat('ja', { month: 'long', day: 'numeric' }).format(date)
    const weekday = new Intl.DateTimeFormat('ja', { weekday: 'short' }).format(date)
    return `${monthDay}（${weekday}）`
  }
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(date)
}
