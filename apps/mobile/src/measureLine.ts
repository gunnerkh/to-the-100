import type { TFunction } from 'i18next'
import { measureDay, type MeasureEntry } from './measureList'

/** With the numbers hidden: "Added 15 November", "27 December" for a weight from the health app, or "From setup". */
export const measureAddedText = (t: TFunction, { day, isFromHealthApp }: MeasureEntry, today: string, locale: string): string => {
  if (day === null) return t('profile.weights.fromSetup')
  const date = measureDay(day, today, locale)
  // The person didn't add that one.
  return isFromHealthApp ? date : t('pillar.body.bmi.statusHidden', { date })
}

/** "72 kg · added 15 November", "73.1 kg · 27 December" or "75 kg · From setup" (pillar-detail 9.8). */
export const measureLineFor = (t: TFunction, entry: MeasureEntry, value: string, today: string, locale: string): string =>
  entry.day === null || entry.isFromHealthApp
    ? t('pillar.body.bmi.statusWith', { value, detail: measureAddedText(t, entry, today, locale) })
    : t('pillar.body.bmi.status', { value, date: measureDay(entry.day, today, locale) })
