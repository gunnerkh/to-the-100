import type { HealthNumberRecord } from '@tothe100/platform-storage'
import { useTranslation } from 'react-i18next'
import { formatReadingValue, unitIds, unitSymbols } from '../../../healthNumberEntry'
import { typeLabelKeys } from '../consts'

export type ReadingText = {
  // "Blood pressure", "HbA1c".
  type: string
  // As entered, with its unit: "128/82 mmHg", "HbA1c · 39 mmol/mol".
  shown: string
  // Read by a screen reader: "128 over 82 millimetres of mercury", never "slash".
  spoken: string
}

type Measured = Pick<HealthNumberRecord, 'numberType' | 'unit' | 'value' | 'valueSecondary'>

export const useReadingText = (): ((reading: Measured) => ReadingText) => {
  const { t, i18n } = useTranslation()
  return ({ numberType, unit, value, valueSecondary }) => {
    const format = (first: number, second: number | null = null) => formatReadingValue({ value: first, valueSecondary: second, unit }, i18n.language)
    const type = t(typeLabelKeys[numberType])
    const withUnit = `${format(value, valueSecondary)}\u00A0${unitSymbols[unit]}`
    const numbers = valueSecondary === null ? format(value) : t('healthNumbers.a11y.bp', { top: format(value), bottom: format(valueSecondary) })
    return {
      type,
      shown: numberType === 'blood_pressure' ? withUnit : `${type} · ${withUnit}`,
      spoken: `${numbers} ${t(`healthNumbers.unitA11y.${unitIds[unit]}`)}`,
    }
  }
}
