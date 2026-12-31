// The formatting locale: the app language plus the phone's region ("en-GB", "en-US", "az-AZ"), so dates and clock
// times follow the phone as well as the language (RF-103, RF-105, RF-108). Strings are still in the app language.

export const localeFor = (language: string, region: string | null): string => (region ? `${language}-${region}` : language)

// Intl throws on a malformed tag and may not know a language-region pair: fall back to the language alone.
export const safeLocale = (locale: string, language: string = locale.split(/[-_]/)[0] ?? locale): string => {
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([locale]).length > 0 ? locale : language
  } catch {
    return language
  }
}

// A clock time ("hh:mm") for a locale from localeFor. A 24-hour clock writes the hour with two digits ("04:00" on a GB
// or AZ phone, RF-108); a 12-hour clock doesn't ("4:00 AM" on a US phone). Japanese keeps its usual 「4:00」.
/**
 * Every date and time the app shows, for the locale from `localeFor`. A region can bring its own calendar: a phone in
 * Thailand wrote 2569 for 2026. The calendar is in the tag, because iPhones ignore the option `calendar: 'gregory'`.
 */
export const dateFormat = (locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat =>
  new Intl.DateTimeFormat(`${safeLocale(locale)}-u-ca-gregory`, options)

export const clockTimeFormat = (locale: string): Intl.DateTimeFormat => {
  const isTwelveHour = dateFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12 === true
  const hour = isTwelveHour || locale.startsWith('ja') ? 'numeric' : '2-digit'
  return dateFormat(locale, { hour, minute: '2-digit' })
}
