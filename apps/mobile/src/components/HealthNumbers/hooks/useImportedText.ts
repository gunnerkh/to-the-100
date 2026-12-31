import type { TargetRangeRowAnswer } from '@tothe100/platform-storage'
import { useTranslation } from 'react-i18next'
import { useOnboarding } from '../../../hooks'
import { localeFor } from '../../../locale'
import { dateWithTime } from '../../AreaDetailScreen/areaFormat'
import { answerKeys } from '../consts'

type Imported = { measuredAt: string; inTargetRange: TargetRangeRowAnswer | null }

export type ImportedText = {
  // "26 December 2026, 08:40", in the phone's time zone.
  when: string
  // Never the name of the app: after a change of phone it could be wrong.
  source: string
  // The target line with the answer, or that it isn't answered.
  status: string
}

/** The lines of a blood pressure from the health app (health-numbers 6.1): the same in the list, on its page and on the area page. */
export const useImportedText = (): ((reading: Imported) => ImportedText) => {
  const { t, i18n } = useTranslation()
  const { services } = useOnboarding()
  return ({ measuredAt, inTargetRange }) => ({
    when: dateWithTime(measuredAt, localeFor(i18n.language, services.region)),
    source: t('healthNumbers.list.fromHealthApp'),
    status: inTargetRange === null ? t('healthNumbers.list.notAnswered') : t('pillar.healthNumbers.targetLine', { answer: t(answerKeys[inTargetRange]) }),
  })
}
