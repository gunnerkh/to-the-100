import { isPeriodicAnswerCurrent } from '@tothe100/core-scoring'
import type { PeriodicAnswerRecord } from '@tothe100/platform-storage'
import { dateOf } from './checkInAnswers'
import { daysBetween } from './homeState'
import { safeLocale } from './locale'

// The weights and waists of Profile (docs/design/profile.md 6).

export type ListedMeasure = 'weight' | 'waist'

/**
 * One weight or waist. `day` is null for a weight from setup that isn't in the account yet: it shows "From setup". Once
 * copied it is a row like any other, with its date (rf210-answers-sync.md, section 6).
 */
export type MeasureEntry = {
  key: string
  // In kg or cm.
  value: number
  day: string | null
  record: PeriodicAnswerRecord | null
  // The same weight is still held in the setup answers on this phone: a delete takes it from there too.
  isHeldFromSetup: boolean
}

export type MeasureSources = {
  periodic: readonly PeriodicAnswerRecord[]
  setupWeightKg: number | null
  setupDay: string | null
}

/**
 * Newest first. The setup answers and the rows are read one after the other, so right after the one-time copy the weight
 * from setup can be in both: it is listed once, with its date.
 */
export const measureListFor = (kind: ListedMeasure, { periodic, setupWeightKg, setupDay }: MeasureSources): MeasureEntry[] => {
  const held = kind === 'weight' ? setupWeightKg : null
  const isCopyOfHeld = ({ answeredOn, value }: PeriodicAnswerRecord) => held !== null && answeredOn === setupDay && value === held
  const rows = periodic
    .filter(({ answerType }) => answerType === kind)
    .map((record): MeasureEntry => ({
      key: record.id || `${record.answeredOn}.${record.value}`,
      value: record.value,
      day: record.answeredOn,
      record,
      isHeldFromSetup: isCopyOfHeld(record),
    }))
    .sort((a, b) => (b.day ?? '').localeCompare(a.day ?? ''))
  if (held === null || rows.some(({ isHeldFromSetup }) => isHeldFromSetup)) return rows
  const setup: MeasureEntry = { key: 'setup', value: held, day: null, record: null, isHeldFromSetup: true }
  const firstOlder = setupDay === null ? -1 : rows.findIndex(({ day }) => day !== null && day < setupDay)
  return firstOlder === -1 ? [...rows, setup] : [...rows.slice(0, firstOlder), setup, ...rows.slice(firstOlder)]
}

/** The latest one that still counts in the score on `today`, or null. */
export const currentMeasure = (kind: ListedMeasure, entries: readonly MeasureEntry[], setupDay: string | null, today: string): MeasureEntry | null =>
  entries.find(({ day }) => {
    // As the score reads them: a weight from setup is never newer than today (`setupAnswerInputs`).
    if (day === null) return setupDay !== null && isPeriodicAnswerCurrent(kind, Math.max(0, daysBetween(setupDay, today)))
    return isPeriodicAnswerCurrent(kind, daysBetween(day, today))
  }) ?? null

const dateText = (day: string, today: string, locale: string, options: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat(safeLocale(locale), {
    ...options,
    day: 'numeric',
    month: 'long',
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
  }).format(dateOf(day))

/** "15 November", with the year when it isn't this one. */
export const measureDay = (day: string, today: string, locale: string): string => dateText(day, today, locale, {})

/** "Sunday 15 November", with the year when it isn't this one. */
export const measureWeekday = (day: string, today: string, locale: string): string => dateText(day, today, locale, { weekday: 'long' })
