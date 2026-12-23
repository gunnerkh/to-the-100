import { useTranslation } from 'react-i18next'
import { stoppedAgoOptions, tobaccoPerDayStepper, tobaccoProductOptions } from '../../consts'
import { useOnboarding, useOnboardingNavigation } from '../../hooks'
import type { TobaccoAnswers, TobaccoStatus } from '../../onboardingAnswers'
import { setTobaccoStatus, toggleChange, tobaccoFollowUps } from '../../onboardingFlow'
import { AppText, Disclosure, MultiChoice, OnboardingScreen, PrimaryButton, SingleChoice, Stepper } from '../OnboardingParts'

const statusOptions: readonly { value: TobaccoStatus; labelKey: 'onboarding.tobacco.never' | 'onboarding.tobacco.usedTo' | 'common.yes' }[] = [
  { value: 'never', labelKey: 'onboarding.tobacco.never' },
  { value: 'usedTo', labelKey: 'onboarding.tobacco.usedTo' },
  { value: 'yes', labelKey: 'common.yes' },
]

const yesNo = (value: boolean | null) => (value === null ? null : value ? 'yes' : 'no')

// Screen 5: tobacco. Follow-ups appear on the same screen depending on the answer.
export const TobaccoStep = () => {
  const { t, i18n } = useTranslation()
  const { answers, update } = useOnboarding()
  const { goNext } = useOnboardingNavigation('tobacco')
  const { tobacco } = answers
  const followUps = tobaccoFollowUps(tobacco)
  const numberFormat = new Intl.NumberFormat(i18n.language)

  const set = (change: (current: TobaccoAnswers) => TobaccoAnswers) =>
    update((current) => ({ ...current, tobacco: change(current.tobacco) }))

  return (
    <OnboardingScreen
      step="tobacco"
      testID="onboarding.tobacco"
      title={t('onboarding.tobacco.title')}
      footer={<PrimaryButton label={t('common.continue')} onPress={goNext} testID="onboarding.tobacco.continue" />}
    >
      <Disclosure label={t('common.whyWeAsk')} testID="onboarding.tobacco.whyWeAsk">
        <AppText>{t('onboarding.tobacco.whyWeAskBody')}</AppText>
      </Disclosure>
      <SingleChoice
        options={statusOptions.map((option) => ({
          value: option.value,
          label: t(option.labelKey),
          testID: `onboarding.tobacco.answer.${option.value}`,
        }))}
        selected={tobacco.status}
        onSelect={(status) => set((current) => setTobaccoStatus(current, status))}
      />
      {followUps.whenStopped ? (
        <SingleChoice
          question={t('onboarding.tobacco.whenStopped')}
          options={stoppedAgoOptions.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
            testID: `onboarding.tobacco.stopped.${option.id}`,
          }))}
          selected={tobacco.stoppedAgo}
          onSelect={(stoppedAgo) => set((current) => ({ ...current, stoppedAgo }))}
        />
      ) : null}
      {followUps.products ? (
        <MultiChoice
          question={t('onboarding.tobacco.whichOnes')}
          options={tobaccoProductOptions.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
            testID: `onboarding.tobacco.type.${option.id}`,
          }))}
          selected={tobacco.products}
          onToggle={(product) => {
            const toggle = toggleChange(product)
            set((current) => ({ ...current, products: toggle(current.products) }))
          }}
        />
      ) : null}
      {followUps.perDay ? (
        <Stepper
          label={t('onboarding.tobacco.howMany')}
          testID="onboarding.tobacco.perDay"
          value={tobacco.perDay}
          onChange={(perDay) => set((current) => ({ ...current, perDay }))}
          min={tobaccoPerDayStepper.min}
          max={tobaccoPerDayStepper.max}
          step={tobaccoPerDayStepper.step}
          start={tobaccoPerDayStepper.start}
          format={(value) => numberFormat.format(value)}
        />
      ) : null}
      {followUps.quitOffer ? (
        <SingleChoice
          question={t('onboarding.tobacco.quitOffer')}
          options={[
            { value: 'yes', label: t('onboarding.tobacco.quitOfferYes'), testID: 'onboarding.tobacco.quitPlan.yesLater' },
            { value: 'no', label: t('onboarding.tobacco.quitOfferNo'), testID: 'onboarding.tobacco.quitPlan.no' },
          ]}
          selected={yesNo(tobacco.wantsQuitPlan)}
          onSelect={(choice) => set((current) => ({ ...current, wantsQuitPlan: choice === 'yes' }))}
          layout="chip"
        />
      ) : null}
      <SingleChoice
        question={t('onboarding.tobacco.smokeAtHome')}
        options={[
          { value: 'yes', label: t('common.yes'), testID: 'onboarding.tobacco.smokeAtHome.yes' },
          { value: 'no', label: t('common.no'), testID: 'onboarding.tobacco.smokeAtHome.no' },
        ]}
        selected={yesNo(tobacco.smokeAtHome)}
        onSelect={(choice) => set((current) => ({ ...current, smokeAtHome: choice === 'yes' }))}
        layout="chip"
      />
    </OnboardingScreen>
  )
}
