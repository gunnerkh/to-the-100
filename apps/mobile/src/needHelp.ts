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
} from './consts'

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

export type OpenState = { open: true } | { open: false; reopensAt: string }

const minutesOf = (time: string): number => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * 60 + minutes
}

// Phone time is used as the service's local time: the list is chosen by the phone's region.
export const openStateAt = (hours: CrisisHours, now: Date): OpenState => {
  if (hours.kind === 'open24') return { open: true }
  const current = now.getHours() * 60 + now.getMinutes()
  const isOpen = current >= minutesOf(hours.opens) && current < minutesOf(hours.closes)
  return isOpen ? { open: true } : { open: false, reopensAt: hours.opens }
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
