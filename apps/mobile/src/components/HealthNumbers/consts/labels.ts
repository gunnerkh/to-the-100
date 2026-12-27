import type { HealthNumberType } from '@tothe100/core-health-numbers'
import type { TranslationKey } from '@tothe100/core-i18n'
import type { TargetRangeRowAnswer } from '@tothe100/platform-storage'

export const typeLabelKeys: Record<HealthNumberType, TranslationKey> = {
  blood_pressure: 'healthNumbers.entry.bp.title',
  hba1c: 'healthNumbers.entry.sugar.hba1c',
  fasting_glucose: 'healthNumbers.entry.sugar.fasting',
  ldl_cholesterol: 'healthNumbers.entry.chol.ldl',
  non_hdl_cholesterol: 'healthNumbers.entry.chol.nonHdl',
}

export const answerKeys: Record<TargetRangeRowAnswer, TranslationKey> = { yes: 'common.yes', no: 'common.no', not_sure: 'common.notSure' }
