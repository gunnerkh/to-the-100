import { useTranslation } from 'react-i18next'
import { mainFocusOptions } from '../../consts'
import { useOnboarding, useOnboardingNavigation } from '../../hooks'
import { OnboardingScreen, PrimaryButton, SingleChoice } from '../OnboardingParts'

// Screen 2: one main focus. No auto-advance: older users expect to confirm (wireframe O2).
export const MainFocusStep = () => {
  const { t } = useTranslation()
  const { answers, update } = useOnboarding()
  const { goNext } = useOnboardingNavigation('mainFocus')

  return (
    <OnboardingScreen
      step="mainFocus"
      testID="onboarding.focus"
      title={t('onboarding.mainFocus.title')}
      footer={<PrimaryButton label={t('common.continue')} onPress={goNext} testID="onboarding.focus.continue" />}
    >
      <SingleChoice
        options={mainFocusOptions.map((option) => ({
          value: option.value,
          label: t(option.labelKey),
          testID: `onboarding.focus.option.${option.id}`,
        }))}
        selected={answers.mainFocus}
        onSelect={(mainFocus) => update((current) => ({ ...current, mainFocus }))}
      />
    </OnboardingScreen>
  )
}
