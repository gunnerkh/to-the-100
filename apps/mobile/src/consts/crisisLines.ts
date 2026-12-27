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

// A longer window once a month that crosses midnight: from `from` on `dayOfMonth` for `hours` hours
// (いのちの電話: 08:00 on the 10th to 08:00 on the 11th). `noteKey` names that day, so a new day needs a new string.
export type MonthlyWindow = { dayOfMonth: number; from: string; hours: number; noteKey: TranslationKey }

export type CrisisHours =
  | { kind: 'open24' }
  // "HH:MM" in the country's time zone, the same every day, plus an optional monthly window.
  | { kind: 'daily'; opens: string; closes: string; monthly: MonthlyWindow | null }

type CrisisLineDetails = {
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
  sourceUrl: string
}

// A verified entry says when it was verified and in which role, never the person's name (need-help.md 5.2 step G).
// A draft has neither.
type VerifiedEntry = { verified: true; verifiedBy: string; dateChecked: string }
type DraftEntry = { verified: false; verifiedBy: null; dateChecked: null }

export type CrisisLine = CrisisLineDetails & (VerifiedEntry | DraftEntry)

export type CountryHelp = {
  // Opening hours are read in this zone, not the phone's. Null only where every line is open 24 hours
  // (countries with several zones).
  timeZone: string | null
  emergency: string
  // A second, smaller emergency button (Japan: 110 police). Azerbaijan's 103 waits for need-help.md 5.2 step E.
  // `labelKey` is the Call button; `noCallsLabelKey` is the plain label above the number on a phone that can't call
  // (need-help.md 6), so it doesn't read like a button.
  secondEmergency: { number: string; labelKey: TranslationKey; noCallsLabelKey: TranslationKey } | null
  // At most 3 are shown, in this order.
  lines: readonly CrisisLine[]
}

const draft = { verified: false, verifiedBy: null, dateChecked: null } as const

export const crisisLinesVersion = 1

export const crisisLines: Record<CrisisCountry, CountryHelp> = {
  AZ: { timeZone: 'Asia/Baku', emergency: '112', secondEmergency: null, lines: [] },
  JP: {
    timeZone: 'Asia/Tokyo',
    emergency: '119',
    secondEmergency: { number: '110', labelKey: 'help.emergency.police', noCallsLabelKey: 'help.emergency.policeLabel' },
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
        ...draft,
        name: 'いのちの電話',
        call: '0120-783-556',
        text: null,
        chatUrl: null,
        hours: {
          kind: 'daily',
          opens: '16:00',
          closes: '21:00',
          monthly: { dayOfMonth: 10, from: '08:00', hours: 24, noteKey: 'help.card.openLongerOn10th' },
        },
        languages: ['ja'],
        cost: 'free',
        sourceUrl: 'https://www.mhlw.go.jp/mamorouyokokoro/soudan/tel/',
      },
    ],
  },
  US: {
    timeZone: null,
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
    timeZone: 'Europe/London',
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
    timeZone: 'Europe/Dublin',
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
    timeZone: null,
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
        // "Calling 9-8-8 is toll-free ... from any device" (checked 30 Nov 2026); texting is free only on unlimited plans.
        sourceUrl: 'https://988.ca/get-help/what-to-expect',
      },
    ],
  },
  AU: {
    timeZone: null,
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
        cost: 'free',
        // Lifeline's "Contacting Lifeline – Guide" (checked 30 Nov 2026): calls from a mobile are free;
        // texts and landline calls may be charged by the provider, so "free" applies to the Call action only.
        sourceUrl: 'https://www.lifeline.org.au/articles/general/contacting-lifeline',
      },
    ],
  },
  IN: {
    timeZone: 'Asia/Kolkata',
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
