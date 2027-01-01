import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { itemLineFor, itemLinkFor, type AreaItem, type ItemLink } from '../areasToAdd'
import { pillarLabelKeys } from '../consts'
import { connectHealthLabelKeys } from '../healthAccess'
import { localeFor } from '../locale'
import { monthYear } from '../monthYear'
import { useAreaAnswers } from './useAreaAnswers'
import { useOnboarding } from './useOnboarding'
import { useSavedReadings } from './useSavedReadings'

export type AreaItemTexts = { area: string; line: string; buttonLabel: string; link: ItemLink | null }

/** One item of Areas to add in words, the same on Home's card and in the list (home-and-pillars A1). */
export const useAreaItemTexts = (): ((item: AreaItem) => AreaItemTexts) => {
  const { t, i18n } = useTranslation()
  const { services, healthLink } = useOnboarding()
  const answers = useAreaAnswers()
  const isBloodSugarLeftOut = useSavedReadings()?.readings.bloodSugarLeftOut ?? false
  const { language } = i18n
  return useCallback(
    (item) => {
      const line = itemLineFor(item, answers, isBloodSugarLeftOut)
      const link = itemLinkFor(item, answers, healthLink)
      const buttonKeys = {
        area: 'pillar.detail.addNow',
        connectHealth: connectHealthLabelKeys[services.healthAdapter.platform],
        connectedData: 'home.checkSettings',
        healthNumberEntry: 'pillar.healthNumbers.addReading',
        addQuestion: 'pillar.detail.addNow',
      } as const
      return {
        area: t(pillarLabelKeys[item.pillar]),
        line: 'expiredOn' in line ? t('pillar.detail.gapExpired', { monthYear: monthYear(line.expiredOn, localeFor(language, services.region)) }) : t(line.key),
        buttonLabel: t(buttonKeys[link?.to ?? 'addQuestion']),
        link,
      }
    },
    [answers, healthLink, isBloodSugarLeftOut, language, services, t],
  )
}
