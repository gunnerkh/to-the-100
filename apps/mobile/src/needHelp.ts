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

/** A two-letter country code (the ISO 3166-1 alpha-2 shape, ZZ included). Anything else is not a saved country. */
export const isCountryCode = (value: unknown): value is string => typeof value === 'string' && /^[A-Z]{2}$/.test(value)

/**
 * "ZZ": the ISO 3166 user-assigned code CLDR uses for an unknown region. Saved for "Another country" (founder, 3 Dec;
 * architecture 5.4.2 section 8a): every open shows the 3.1 fallback until the person picks a country or the phone's
 * region. Some Android builds also report it as the phone's region when none is set. Never a crisis country, so it
 * never gets lines, a time zone or a directory country page.
 */
export const anotherCountry = 'ZZ'

/**
 * A value "Change country" can save: a covered country, or ZZ for "Another country". Anything else in storage (damaged,
 * a code we don't cover, or from a future version) can't be read as a choice and counts as nothing saved, so the screen
 * uses the phone's region (need-help.md 3.1 step 2; T14 (d)).
 */
export const isSavedCountryValue = (value: unknown): value is string =>
  value === anotherCountry || (typeof value === 'string' && isCrisisCountry(value))

// A real country: a two-letter code that isn't ZZ.
const isKnownCountry = (country: string | null): country is string => isCountryCode(country) && country !== anotherCountry

// Phone region first (not the app language: an Azerbaijani speaker in Germany needs German services). A region that
// isn't a known country (none, ZZ, or not a two-letter code) is null, which shows the 3.1 fallback.
export const countryFromRegion = (region: string | null): string | null => {
  const country = region ? region.toUpperCase() : null
  return isKnownCountry(country) ? country : null
}

// findahelpline.com/countries/{iso2} when the country is known, otherwise the home page (also for ZZ). No extra
// parameters.
export const directoryUrlFor = (country: string | null): string =>
  isKnownCountry(country) ? `${helplineDirectoryUrl}countries/${country.toLowerCase()}` : helplineDirectoryUrl

// ---- The saved country (need-help.md 11.1, T14; architecture 5.4.2 section 8a) -------------------------------------

/** Secure storage (platform-storage's `expoSecureKeyStore` in the app), the same store as the app lock setting. */
export type NeedHelpCountryStore = WipeMarkerStore

/**
 * The country picked with "Change country" ("ZZ" for "Another country"), or null for "Use my phone's region". No key,
 * or a value "Change country" can't have saved (damaged, an uncovered code, or from a future version), reads as not saved.
 */
export const readNeedHelpCountry = async (store: Pick<NeedHelpCountryStore, 'getItem'>): Promise<string | null> => {
  const stored = await store.getItem(needHelpCountryKey)
  return isSavedCountryValue(stored) ? stored : null
}

/** Saves the picked country. Null ("Use my phone's region"), or anything that isn't a savable value, removes the key. */
export const writeNeedHelpCountry = async (store: Pick<NeedHelpCountryStore, 'setItem' | 'removeItem'>, country: string | null): Promise<void> => {
  if (isSavedCountryValue(country)) await store.setItem(needHelpCountryKey, country)
  else await store.removeItem(needHelpCountryKey)
}

/**
 * The saved country kept in memory, so Need help? has it on its first frame. `now()`: the value, read once with the
 * synchronous read when there is one (at app start, or the first open); undefined while unknown (no synchronous read,
 * or it failed), and the screen then reads it with `read()`. A save updates memory at once, so a failed write still
 * holds for the rest of this app run.
 */
export type SavedCountryMemory = {
  now: () => string | null | undefined
  read: () => Promise<string | null>
  save: (country: string | null) => Promise<void>
  /** After the wipe removed the key (sign-out, account deletion): nothing saved for the rest of this run. */
  forget: () => void
}

export const createSavedCountryMemory = (store: NeedHelpCountryStore, readNow?: (key: string) => string | null): SavedCountryMemory => {
  let value: string | null | undefined
  let triedNow = false
  const now = () => {
    if (value === undefined && !triedNow && readNow) {
      triedNow = true
      try {
        const stored = readNow(needHelpCountryKey)
        value = isSavedCountryValue(stored) ? stored : null
      } catch {
        // Left unknown: the async read tries again, and the screen shows the phone's region meanwhile.
      }
    }
    return value
  }
  return {
    now,
    read: async () => {
      const known = now()
      if (known !== undefined) return known
      const stored = await readNeedHelpCountry(store)
      // A save made while this read was running wins.
      if (value === undefined) value = stored
      return value
    },
    save: async (country) => {
      value = isSavedCountryValue(country) ? country : null
      await writeNeedHelpCountry(store, country)
    },
    forget: () => {
      value = null
    },
  }
}

export type ReadTimingOptions = {
  isDev: boolean
  log: (line: string) => void
  clock: () => number
}

/**
 * Development builds only: logs how long the start-up read of the saved country took, for Hirao's measurement step
 * (PR #174). Only the duration, never the value. A release build gets `readNow` back unchanged and logs nothing.
 */
export const withSavedCountryReadTiming = (
  readNow: (key: string) => string | null,
  { isDev, log, clock }: ReadTimingOptions,
): ((key: string) => string | null) => {
  if (!isDev) return readNow
  return (key) => {
    const startedAt = clock()
    let hasFailed = true
    try {
      const stored = readNow(key)
      hasFailed = false
      return stored
    } finally {
      const duration = (clock() - startedAt).toFixed(1)
      log(hasFailed ? `[needHelp] saved country read failed: ${duration} ms` : `[needHelp] saved country read: ${duration} ms`)
    }
  }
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

// Messages with the text filled in and nobody chosen (need-help.md 3 item 5): iOS only, where the share sheet can't be used.
export const messageUrl = (body: string): string => `sms:&body=${encodeURIComponent(body)}`

// Screen readers read numbers digit by digit ("Call 1 1 2, button"; need-help.md 5.1 and 6).
export const spokenDigits = (number: string): string => dialDigits(number).split('').join(' ')

// Keeps a number on one line: non-breaking spaces and hyphens (need-help.md 6, large text).
export const unbreakable = (number: string): string => number.replace(/ /g, ' ').replace(/-/g, '‑')

// "In Japanese" only when the service doesn't answer in the app language.
export const serviceLanguageNote = (line: CrisisLine, appLanguage: string): CrisisLine['languages'][number] | null => {
  if (line.languages.some((language) => language === appLanguage)) return null
  return line.languages[0] ?? null
}
