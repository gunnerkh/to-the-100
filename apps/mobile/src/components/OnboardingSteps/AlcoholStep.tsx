import { useTranslation } from 'react-i18next'
import { useOnboarding, useOnboardingNavigation } from '../../hooks'
import type { AlcoholAnswer } from '../../onboardingAnswers'
import { setAlcohol } from '../../onboardingFlow'
import { AppText, Disclosure, OnboardingScreen, PrimaryButton, SingleChoice } from '../OnboardingParts'

export const alcoholOptions: readonly { value: AlcoholAnswer; labelKey: 'onboarding.alcohol.noOrRarely' | 'common.yes' }[] = [
  { value: 'noOrRarely', labelKey: 'onboarding.alcohol.noOrRarely' },
  { value: 'yes', labelKey: 'common.yes' },
]

// Screen 6: alcohol. "No or rarely" has no follow-up and no "why" (compliance 6.4).
// TODO(Dr. Fatima, Kataoka): the 3 AUDIT-C questions for "Yes" wait for the WHO licence and the validated
// translations (compliance 7); they are not shown until then.
export const AlcoholStep = () => {
  const { t } = useTranslation()
  const { answers, update } = useOnboarding()
  const { goNext } = useOnboardingNavigation('alcohol')

  return (
    <OnboardingScreen
      step="alcohol"
      testID="onboarding.alcohol"
      title={t('onboarding.alcohol.title')}
      footer={<PrimaryButton label={t('common.continue')} onPress={goNext} testID="onboarding.alcohol.continue" />}
    >
      <Disclosure label={t('common.whyWeAsk')} testID="onboarding.alcohol.whyWeAsk">
        <AppText>{t('onboarding.alcohol.whyWeAskBody')}</AppText>
      </Disclosure>
      <SingleChoice
        options={alcoholOptions.map((option) => ({
          value: option.value,
          label: t(option.labelKey),
          testID: `onboarding.alcohol.answer.${option.value}`,
        }))}
        selected={answers.alcohol}
        onSelect={(alcohol) => update((current) => setAlcohol(current, alcohol))}
      />
    </OnboardingScreen>
  )
}
