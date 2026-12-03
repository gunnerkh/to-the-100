import {
  crisisCountries,
  crisisLines,
  fallbackEmergencyNumber,
  helplineDirectoryUrl,
  maxCrisisLineCards,
  type CountryHelp,
  type CrisisCountry,
  type CrisisHours,
  type CrisisLine,
  type MonthlyWindow,
} from './consts'
import { needHelpCountryKey, type WipeMarkerStore } from './sync'

// What the Need help? screen shows for a country (docs/design/need-help.md 3, 3.1, 5, 5.1 and 6).
// Plain data and rules only, so every layout can be tested without rendering.

export type HelpContent =
  // Section 3: the emergency block, then up to 3 verified crisis-line cards, then "Talk to someone you trust".
  | { kind: 'lines'; country: CrisisCountry; emergency: string; secondEmergency: CountryHelp['secondEmergency']; lines: CrisisLine[] }
  // Section 5.1 (Azerbaijan in v1): the country's own emergency number, "Talk to someone you trust" in place of
  // the cards, then the directory link. Also used for any covered country while none of its lines is verified.
  | { kind: 'noVerifiedLine'; country: CrisisCountry; emergency: string; secondEmergency: CountryHelp['secondEmergency']; directoryUrl: string }
  // Section 3.1: country not covered or unknown. "Call your local emergency number", 112, and the directory.
  | { kind: 'notCovered'; emergency: string; directoryUrl: string }

export const isCrisisCountry = (country: string | null): country is CrisisCountry =>
  country !== null && (crisisCountries as readonly string[]).includes(country)

// Phone region first (not the app language: an Azerbaijani speaker in Germany needs German services).
export const countryFromRegion = (region: string | null): string | null => (region ? region.toUpperCase() : null)

// findahelpline.com/countries/{iso2} when the country is known, otherwise the home page. No extra parameters.
export const directoryUrlFor = (country: string | null): string =>
  country && /^[A-Z]{2}$/.test(country) ? `${helplineDirectoryUrl}countries/${country.toLowerCase()}` : helplineDirectoryUrl

// ---- The saved country (need-help.md 11.1, T14; architecture 5.4.2 section 8a) -------------------------------------

/** Secure storage (platform-storage's `expoSecureKeyStore` in the app), the same store as the app lock setting. */
export type NeedHelpCountryStore = WipeMarkerStore

/** A two-letter country code (the ISO 3166-1 alpha-2 shape). Anything else is not a saved country. */
export const isCountryCode = (value: unknown): value is string => typeof value === 'string' && /^[A-Z]{2}$/.test(value)

/**
 * The country picked with "Change country", or null for "Use my phone's region". No key, or a value that isn't a
 * two-letter code (damaged, or from a future version), reads as not saved.
 */
export const readNeedHelpCountry = async (store: Pick<NeedHelpCountryStore, 'getItem'>): Promise<string | null> => {
  const stored = await store.getItem(needHelpCountryKey)
  return isCountryCode(stored) ? stored : null
}

/** Saves the picked country. Null ("Use my phone's region"), or anything that isn't a country code, removes the key. */
export const writeNeedHelpCountry = async (store: Pick<NeedHelpCountryStore, 'setItem' | 'removeItem'>, country: string | null): Promise<void> => {
  if (isCountryCode(country)) await store.setItem(needHelpCountryKey, country)
  else await store.removeItem(needHelpCountryKey)
}

export type HelpOptions = {
  // Development builds show unverified drafts (with a debug banner); production builds never do.
  includeUnverified: boolean
}

export const helpContentFor = (country: string | null, { includeUnverified }: HelpOptions): HelpContent => {
  if (!isCrisisCountry(country)) return { kind: 'notCovered', emergency: fallbackEmergencyNumber, directoryUrl: directoryUrlFor(country) }
  const help = crisisLines[country]
  const lines = help.lines.filter((line) => line.verified || includeUnverified).slice(0, maxCrisisLineCards)
  const shared = { country, emergency: help.emergency, secondEmergency: help.secondEmergency }
  return lines.length > 0 ? { kind: 'lines', ...shared, lines } : { kind: 'noVerifiedLine', ...shared, directoryUrl: directoryUrlFor(country) }
}

// The time of day in the chosen country, read from the country's time zone, never from the phone clock alone.
export type ClockReading = { dayOfMonth: number; minutes: number; daysInMonth: number }

const minutesPerDay = 24 * 60

const minutesOf = (time: string): number => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * 60 + minutes
}

const timeOf = (minutes: number): string => {
  const inDay = ((minutes % minutesPerDay) + minutesPerDay) % minutesPerDay
  return `${String(Math.floor(inDay / 60)).padStart(2, '0')}:${String(inDay % 60).padStart(2, '0')}`
}

const readingOf = (year: number, month: number, dayOfMonth: number, hour: number, minute: number): ClockReading | null => {
  const values = [year, month, dayOfMonth, hour, minute]
  if (values.some((value) => !Number.isFinite(value))) return null
  return { dayOfMonth, minutes: (hour % 24) * 60 + minute, daysInMonth: new Date(Date.UTC(year, month, 0)).getUTCDate() }
}

// Null when the platform's Intl can't read the zone (a Hermes build without full time zone data).
export const clockInZone = (timeZone: string, now: Date): ClockReading | null => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    }).formatToParts(now)
    const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((entry) => entry.type === type)?.value)
    return readingOf(part('year'), part('month'), part('day'), part('hour'), part('minute'))
  } catch {
    return null
  }
}

const phoneClock = (now: Date): ClockReading | null =>
  readingOf(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes())

// The country's zone first. Without it, the phone clock only when the phone is in that country; otherwise
// null, and the cards show just the hours range, never "Open again at".
export const clockFor = (country: CrisisCountry, phoneRegion: string | null, now: Date): ClockReading | null => {
  const timeZone = crisisLines[country].timeZone
  const inZone = timeZone ? clockInZone(timeZone, now) : null
  if (inZone) return inZone
  return countryFromRegion(phoneRegion) === country ? phoneClock(now) : null
}

export type OpenState =
  | { kind: 'open24' }
  // `until` is set inside the monthly window ("Open until 08:00"); otherwise the card shows the hours range.
  | { kind: 'open'; until: string | null }
  | { kind: 'closed'; reopensAt: string }
  // The country's time isn't known: show the hours range only.
  | { kind: 'unknownTime' }

// Minutes since the monthly window started, or null outside it. It doesn't wrap across months, which holds
// while the window starts before the month's last day.
const minutesIntoMonthly = (window: MonthlyWindow, clock: ClockReading): number | null => {
  const since = (clock.dayOfMonth - window.dayOfMonth) * minutesPerDay + clock.minutes - minutesOf(window.from)
  return since >= 0 && since < window.hours * 60 ? since : null
}

const nextDayOfMonth = (clock: ClockReading): number => (clock.dayOfMonth >= clock.daysInMonth ? 1 : clock.dayOfMonth + 1)

export const openStateAt = (hours: CrisisHours, clock: ClockReading | null): OpenState => {
  if (hours.kind === 'open24') return { kind: 'open24' }
  if (!clock) return { kind: 'unknownTime' }

  const { monthly } = hours
  if (monthly && minutesIntoMonthly(monthly, clock) !== null) {
    return { kind: 'open', until: timeOf(minutesOf(monthly.from) + monthly.hours * 60) }
  }

  const opens = minutesOf(hours.opens)
  if (clock.minutes >= opens && clock.minutes < minutesOf(hours.closes)) return { kind: 'open', until: null }

  // Closed: the soonest of the daily opening and the monthly window's start, today or tomorrow.
  const waits = [clock.minutes < opens ? opens - clock.minutes : minutesPerDay - clock.minutes + opens]
  if (monthly) {
    const from = minutesOf(monthly.from)
    if (clock.dayOfMonth === monthly.dayOfMonth && clock.minutes < from) waits.push(from - clock.minutes)
    if (nextDayOfMonth(clock) === monthly.dayOfMonth) waits.push(minutesPerDay - clock.minutes + from)
  }
  return { kind: 'closed', reopensAt: timeOf(clock.minutes + Math.min(...waits)) }
}

// The digits to dial ("116 123" → "116123").
export const dialDigits = (number: string): string => number.replace(/[^\d+]/g, '')

export const telUrl = (number: string): string => `tel:${dialDigits(number)}`

// iOS and Android put the message body differently.
export const smsUrl = (number: string, body: string | null, platform: 'ios' | 'android'): string => {
  const base = `sms:${dialDigits(number)}`
  if (!body) return base
  return `${base}${platform === 'ios' ? '&' : '?'}body=${encodeURIComponent(body)}`
}

// Screen readers read numbers digit by digit ("Call 1 1 2, button"; need-help.md 5.1 and 6).
export const spokenDigits = (number: string): string => dialDigits(number).split('').join(' ')

// Keeps a number on one line: non-breaking spaces and hyphens (need-help.md 6, large text).
export const unbreakable = (number: string): string => number.replace(/ /g, ' ').replace(/-/g, '‑')

// "In Japanese" only when the service doesn't answer in the app language.
export const serviceLanguageNote = (line: CrisisLine, appLanguage: string): CrisisLine['languages'][number] | null => {
  if (line.languages.some((language) => language === appLanguage)) return null
  return line.languages[0] ?? null
}
