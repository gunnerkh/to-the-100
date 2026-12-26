import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAreasToAdd, useEntrySave, useQuitPlan } from '../../hooks'
import { emptyTobacco, type TobaccoAnswers } from '../../onboardingAnswers'
import { tobaccoFollowUps } from '../../onboardingFlow'
import { AppText } from '../OnboardingParts'
import { TobaccoQuestions } from '../OnboardingSteps'
import { EntryFooter } from './EntryFooter'
import { EntryFrame } from './EntryFrame'
import type { EntryProps } from './types'

// Without a product the app would guess between smoking and vaping (Dr. Fatima's step 1 rulings, 5).
const isAnswered = (tobacco: TobaccoAnswers): boolean => {
  const { whenStopped, products } = tobaccoFollowUps(tobacco)
  return tobacco.status !== null && !(whenStopped && tobacco.stoppedAgo === null) && !(products && tobacco.products.length === 0)
}

// The first tobacco answer. One that is there already is changed in Profile, so this screen closes then: opened by an old
// link, or answered on another phone meanwhile.
export const TobaccoEntry = ({ onSaved, onBack }: EntryProps) => {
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
      if (!isAnswered(tobacco)) {
        show(t('profile.tobacco.needAnswer'))
        return
      }
      isSaving.current = true
      const isSaved = await save.tobacco(tobacco)
      isSaving.current = false
      if (isSaved) onSaved()
      else show(t('common.saveError'))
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
