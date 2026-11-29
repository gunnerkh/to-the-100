import type { TranslationKey } from '@tothe100/core-i18n'

// crisisLines.v1 (docs/design/need-help.md section 5). Draft content from Dr. Fatima's desk check of
// 29 Nov 2026. EVERY entry is unverified: production builds show only lines with `verified: true`
// (need-help.md rule 6), so until the mental-health advisor signs entries off, production shows the
// no-verified-line layout for these countries. Development builds show the drafts under a debug banner.
//
// Azerbaijan: the two candidate lines (İnam line, youth crisis line) are deliberately NOT in this file.
// They stay in need-help.md 5 and 5.2 until they pass the verification steps, so no unverified Azerbaijani
// number can reach any build (5.1 rule "No unverified number anywhere").

export type CrisisCountry = 'AZ' | 'JP' | 'US' | 'GB' | 'IE' | 'CA' | 'AU' | 'IN'

// Languages a service answers in, for the "In {language}" line. Only the ones the app can name.
export type ServiceLanguage = 'en' | 'ja'

export type CrisisHours =
  | { kind: 'open24' }
  // Local "HH:MM" times, the same every day.
  | { kind: 'daily'; opens: string; closes: string }

export type CrisisLine = {
  // As the service writes it; never translated.
  name: string
  // Exactly as dialled; null when the service is text only.
  call: string | null
  text: { number: string; body: string | null } | null
  chatUrl: string | null
  hours: CrisisHours
  languages: readonly ServiceLanguage[]
  // "free" only when the entry says the call is free; "charged" shows "Call charges apply"; "unknown" shows neither.
  cost: 'free' | 'charged' | 'unknown'
  verified: boolean
  verifiedBy: string | null
  dateChecked: string | null
  sourceUrl: string
}

export type CountryHelp = {
  emergency: string
  // A second, smaller emergency button (Japan: 110 police). Azerbaijan's 103 waits for need-help.md 5.2 step E.
  secondEmergency: { number: string; labelKey: TranslationKey } | null
  // At most 3 are shown, in this order.
  lines: readonly CrisisLine[]
}

const draft = { verified: false, verifiedBy: null, dateChecked: null } as const

export const crisisLinesVersion = 1

export const crisisLines: Record<CrisisCountry, CountryHelp> = {
  AZ: { emergency: '112', secondEmergency: null, lines: [] },
  JP: {
    emergency: '119',
    secondEmergency: { number: '110', labelKey: 'help.emergency.police' },
    lines: [
      {
        ...draft,
        name: 'よりそいホットライン',
        call: '0120-279-338',
        text: null,
        chatUrl: null,
        hours: { kind: 'open24' },
        languages: ['ja'],
        cost: 'free',
        sourceUrl: 'https://www.mhlw.go.jp/mamorouyokokoro/soudan/tel/',
      },
      {
        ...draft,
        name: '#いのちSOS',
        call: '0120-061-338',
        text: null,
        chatUrl: null,
        hours: { kind: 'open24' },
        languages: ['ja'],
        cost: 'free',
        sourceUrl: 'https://www.mhlw.go.jp/mamorouyokokoro/soudan/tel/',
      },
      {
        // Also open from 08:00 on the 10th of each month to 08:00 the next day; not shown yet.
        ...draft,
        name: 'いのちの電話',
        call: '0120-783-556',
        text: null,
        chatUrl: null,
        hours: { kind: 'daily', opens: '16:00', closes: '21:00' },
        languages: ['ja'],
        cost: 'free',
        sourceUrl: 'https://www.mhlw.go.jp/mamorouyokokoro/soudan/tel/',
      },
    ],
  },
  US: {
    emergency: '911',
    secondEmergency: null,
    lines: [
      {
        ...draft,
        name: '988 Suicide & Crisis Lifeline',
        call: '988',
        text: { number: '988', body: null },
        chatUrl: 'https://chat.988lifeline.org/',
        hours: { kind: 'open24' },
        languages: ['en'],
        cost: 'free',
        sourceUrl: 'https://988lifeline.org/',
      },
    ],
  },
  GB: {
    emergency: '999',
    secondEmergency: null,
    lines: [
      {
        ...draft,
        name: 'Samaritans',
        call: '116 123',
        text: null,
        chatUrl: null,
        hours: { kind: 'open24' },
        languages: ['en'],
        cost: 'free',
        sourceUrl: 'https://www.samaritans.org/how-we-can-help/contact-samaritan/',
      },
      {
        ...draft,
        name: 'Shout',
        call: null,
        text: { number: '85258', body: 'SHOUT' },
        chatUrl: null,
        hours: { kind: 'open24' },
        languages: ['en'],
        cost: 'free',
        sourceUrl: 'https://giveusashout.org/',
      },
    ],
  },
  IE: {
    emergency: '112',
    secondEmergency: null,
    lines: [
      {
        ...draft,
        name: 'Samaritans',
        call: '116 123',
        text: null,
        chatUrl: null,
        hours: { kind: 'open24' },
        languages: ['en'],
        cost: 'free',
        sourceUrl: 'https://www.samaritans.org/ireland/how-we-can-help/contact-samaritan/',
      },
      {
        ...draft,
        name: 'Text About It',
        call: null,
        text: { number: '50808', body: 'HELLO' },
        chatUrl: null,
        hours: { kind: 'open24' },
        languages: ['en'],
        cost: 'free',
        sourceUrl: 'https://text50808.ie/',
      },
    ],
  },
  CA: {
    emergency: '911',
    secondEmergency: null,
    lines: [
      {
        ...draft,
        name: '9-8-8 Suicide Crisis Helpline',
        call: '988',
        text: { number: '988', body: null },
        chatUrl: null,
        hours: { kind: 'open24' },
        languages: ['en'],
        cost: 'free',
        sourceUrl: 'https://988.ca/',
      },
    ],
  },
  AU: {
    emergency: '000',
    secondEmergency: null,
    lines: [
      {
        ...draft,
        name: 'Lifeline',
        call: '13 11 14',
        text: { number: '0477 13 11 14', body: null },
        chatUrl: 'https://www.lifeline.org.au/crisis-chat/',
        hours: { kind: 'open24' },
        languages: ['en'],
        // need-help.md 5 doesn't say whether calls are free.
        cost: 'unknown',
        sourceUrl: 'https://www.lifeline.org.au/',
      },
    ],
  },
  IN: {
    emergency: '112',
    secondEmergency: null,
    lines: [
      {
        ...draft,
        name: 'Tele-MANAS',
        call: '14416',
        text: null,
        chatUrl: null,
        hours: { kind: 'open24' },
        languages: ['en'],
        cost: 'free',
        sourceUrl: 'https://telemanas.mohfw.gov.in/',
      },
    ],
  },
}

export const crisisCountries = Object.keys(crisisLines) as CrisisCountry[]

// need-help.md 3.1: countries we don't cover yet, or an unknown country. 112 reaches emergency services on
// most mobile networks (verify for the countries where most fallback users are).
export const fallbackEmergencyNumber = '112'

// need-help.md 3.1 and H4: Find A Helpline, opened in the system browser with no extra parameters.
export const helplineDirectoryUrl = 'https://findahelpline.com/'

// At most this many crisis-line cards (need-help.md 3, item 4).
export const maxCrisisLineCards = 3
