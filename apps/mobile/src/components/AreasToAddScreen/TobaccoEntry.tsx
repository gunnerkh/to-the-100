import { healthSaveRefusalOf, type HealthSaveRefusal } from '@tothe100/platform-storage'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAreasToAdd, useEntrySave, useQuitPlan } from '../../hooks'
import { emptyTobacco } from '../../onboardingAnswers'
import { isTobaccoAnswered } from '../../onboardingFlow'
import { AppText } from '../OnboardingParts'
import { TobaccoQuestions } from '../OnboardingSteps'
import { EntryFooter } from './EntryFooter'
import { EntryFrame } from './EntryFrame'
import type { EntryProps } from './types'

// `onRefused`: the agreement refused the save. The page closes, and the toast says why.
export type TobaccoEntryProps = EntryProps & { onRefused: (refusedAs: HealthSaveRefusal) => void }

// The first tobacco answer. One that is there already is changed in Profile, so this screen closes then: opened by an old
// link, or answered on another phone meanwhile. One too old to count never gets here (`AddEntryScreen`).
export const TobaccoEntry = ({ onSaved, onRefused, onBack }: TobaccoEntryProps) => {
  const { t } = useTranslation()
  const { save } = useAreasToAdd()
  const { row } = useQuitPlan()
  const { run, message, show, clear } = useEntrySave()
  const [tobacco, setTobacco] = useState(emptyTobacco)
  const isSaving = useRef(false)
  const hasAnswer = row !== null

  useEffect(() => {
    if (hasAnswer && !isSaving.current) onBack()
  }, [hasAnswer, onBack])

  const saveAnswer = () =>
    run(async () => {
      if (!isTobaccoAnswered(tobacco)) {
        show(t('profile.tobacco.needAnswer'))
        return
      }
      isSaving.current = true
      try {
        if (await save.tobacco(tobacco)) onSaved()
        else show(t('common.saveError'))
      } catch (error) {
        const refusedAs = healthSaveRefusalOf(error)
        if (refusedAs) onRefused(refusedAs)
        else show(t('common.saveError'))
      } finally {
        isSaving.current = false
      }
    })

  return (
    <EntryFrame testID="area.add.tobacco" onBack={onBack} footer={<EntryFooter onSave={saveAnswer} message={message} />}>
      <AppText variant="title">{t('onboarding.tobacco.title')}</AppText>
      <TobaccoQuestions
        tobacco={tobacco}
        onChange={(change) => {
          setTobacco(change)
          clear()
        }}
        hasQuitOffer={false}
        testIDPrefix="area.add"
      />
    </EntryFrame>
  )
}
