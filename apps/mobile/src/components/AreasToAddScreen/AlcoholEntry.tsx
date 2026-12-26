import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'
import { useAreasToAdd, useFocusOffer, useOnboarding } from '../../hooks'
import type { AlcoholAnswer } from '../../onboardingAnswers'
import { AppText, Disclosure, SingleChoice } from '../OnboardingParts'
import { alcoholOptions } from '../OnboardingSteps'
import { useAnswerTap } from './AnswerEntries'
import { EntryStatus } from './EntryFooter'
import { EntryFrame } from './EntryFrame'
import type { EntryProps } from './types'

// The setup question. With drinks on 6 or 7 of the last 7 days the signed safety note stands under the answers from the
// start (profile 7.4, ruling 5.3). The screen reader hears it with the question, before the first tap.
const testIDs = {
  areasToAdd: { screen: 'area.add.alcohol', back: 'area.add.back', why: 'area.add.whyWeAsk', answer: 'area.add.answer', caution: 'area.add.alcoholCaution', message: 'area.add.message' },
  profile: { screen: 'me.alcohol', back: 'me.alcohol.back', why: 'me.alcohol.whyWeAsk', answer: 'me.alcohol.answer', caution: 'me.alcohol.caution', message: 'me.alcohol.message' },
} as const

// Profile asks the same question on the same screen, under its own test IDs.
export type AlcoholEntryPlace = keyof typeof testIDs

export const AlcoholEntry = ({ place = 'areasToAdd', onSaved, onBack }: EntryProps & { place?: AlcoholEntryPlace }) => {
  const ids = testIDs[place]
  const { t } = useTranslation()
  const areas = useAreasToAdd()
  const { alcoholCaution } = useFocusOffer()
  const { save, isSaving, message } = useAnswerTap(onSaved)
  const { alcohol } = useOnboarding().answers
  const [value, setValue] = useState<AlcoholAnswer | null>(alcohol)
  const title = t('onboarding.alcohol.title')
  const note = alcoholCaution ? t('focusDetail.alcoholCaution') : null

  const choose = (chosen: AlcoholAnswer) => {
    if (isSaving()) return
    setValue(chosen)
    save(() => areas.save.alcohol(chosen))
  }

  return (
    <EntryFrame testID={ids.screen} backTestID={ids.back} onBack={onBack}>
      <AppText variant="title" accessibilityLabel={note ? `${title} ${note}` : undefined} testID={`${ids.screen}.title`}>
        {title}
      </AppText>
      <Disclosure label={t('common.whyWeAsk')} testID={ids.why}>
        <AppText>{t('onboarding.alcohol.whyWeAskBody')}</AppText>
      </Disclosure>
      <SingleChoice
        options={alcoholOptions.map((option) => ({ value: option.value, label: t(option.labelKey), testID: `${ids.answer}.${option.value}` }))}
        selected={value}
        onSelect={choose}
      />
      {note ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={ids.caution}>
          <AppText variant="secondary">{note}</AppText>
        </View>
      ) : null}
      <EntryStatus message={message} testID={ids.message} />
    </EntryFrame>
  )
}
