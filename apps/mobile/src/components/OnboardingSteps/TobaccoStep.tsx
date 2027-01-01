import { useTranslation } from 'react-i18next'
import { useOnboarding, useOnboardingNavigation } from '../../hooks'
import { OnboardingScreen, PrimaryButton } from '../OnboardingParts'
import { TobaccoQuestions } from './TobaccoQuestions'

// Screen 5: tobacco. Follow-ups appear on the same screen depending on the answer.
export const TobaccoStep = () => {
  const { t } = useTranslation()
  const { answers, updateHealthAnswer } = useOnboarding()
  const { goNext } = useOnboardingNavigation('tobacco')

  return (
    <OnboardingScreen
      step="tobacco"
      testID="onboarding.tobacco"
      title={t('onboarding.tobacco.title')}
      footer={<PrimaryButton label={t('common.continue')} onPress={goNext} testID="onboarding.tobacco.continue" />}
    >
      <TobaccoQuestions
        tobacco={answers.tobacco}
        onChange={(change) => updateHealthAnswer((current) => ({ ...current, tobacco: change(current.tobacco) }))}
        hasQuitOffer
        testIDPrefix="onboarding.tobacco"
      />
    </OnboardingScreen>
  )
}
