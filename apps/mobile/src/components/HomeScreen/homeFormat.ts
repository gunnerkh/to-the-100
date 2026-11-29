// Locale formatting for Home. Intl does the work; Japanese gets its usual 「11月28日（土）」 form.

export const localeFor = (language: string, region: string | null): string => (region ? `${language}-${region}` : language)

const safeLocale = (locale: string, language: string): string => {
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([locale]).length > 0 ? locale : language
  } catch {
    return language
  }
}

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
