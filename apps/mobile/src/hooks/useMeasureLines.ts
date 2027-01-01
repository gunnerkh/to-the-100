import { useTranslation } from 'react-i18next'
import { localeFor } from '../locale'
import { measureAddedText, measureLineFor } from '../measureLine'
import { currentMeasure, measureListFor, type ListedMeasure } from '../measureList'
import { measureText, measureUnitFor, typedFrom } from '../measureUnits'
import { useCheckIn } from './useCheckIn'
import { useOnboarding } from './useOnboarding'
import { useUnits } from './useUnits'
import { emptySnapshot, useOptionalWeeklyReview } from './useWeeklyReview'

/** By part of Body. */
export type MeasureLines = Partial<Record<string, string | null>>

/** The status lines of weight and waist on the Body page, for the same ones as Profile's rows (RF-296). */
export const useMeasureLines = (): MeasureLines => {
  const { t, i18n } = useTranslation()
  const { answers, services } = useOnboarding()
  const { periodic, healthWeights } = useOptionalWeeklyReview()?.data ?? emptySnapshot
  const { setupDay, checkInDay: today } = useCheckIn()
  const units = useUnits()
  const { weightKg, hideWeight } = answers.profile
  const locale = localeFor(i18n.language, services.region)

  const lineFor = (kind: ListedMeasure): string | null => {
    const current = currentMeasure(kind, measureListFor(kind, { periodic, setupWeightKg: weightKg, setupDay, healthWeights }), setupDay, today)
    if (current === null) return null
    if (hideWeight) return measureAddedText(t, current, today, locale)
    const unit = measureUnitFor(kind, units)
    return measureLineFor(t, current, measureText(t, typedFrom(current.value, unit, i18n.language), unit, i18n.language), today, locale)
  }

  return { bmi: lineFor('weight'), waistToHeight: lineFor('waist') }
}
