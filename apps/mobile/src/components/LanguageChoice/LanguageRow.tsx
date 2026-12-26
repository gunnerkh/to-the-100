import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewInstance } from 'react-native'
import { languageNames } from '../../consts'
import { useUnits } from '../../hooks'
import type { LanguageSetting } from '../../languageChoice'
import { unitLabelKeys } from '../../measureUnits'
import { MenuRow } from '../CardRow'

export type LanguageRowProps = {
  setting: Pick<LanguageSetting, 'language'>
  onOpen: () => void
  ref?: Ref<ViewInstance>
}

// "Language and units" on Me, with what is in use: "English · kg · cm" (language-and-units.md 5). `useTranslation` and
// `useUnits` render it again after a change.
export const LanguageRow = ({ setting, onOpen, ref }: LanguageRowProps) => {
  const { t } = useTranslation()
  const { weight, length } = useUnits()
  const helper = t('settings.language.summary', {
    language: languageNames[setting.language()],
    weightUnit: t(unitLabelKeys[weight]),
    lengthUnit: t(length === 'cm' ? unitLabelKeys.cm : 'settings.units.ft'),
  })
  return <MenuRow ref={ref} label={t('settings.language.title')} helper={helper} onPress={onOpen} testID="tabs.me.language" />
}
