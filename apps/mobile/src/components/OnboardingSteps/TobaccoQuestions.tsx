import { useTranslation } from 'react-i18next'
import { stoppedAgoOptions, tobaccoPerDayStepper, tobaccoProductOptions } from '../../consts'
import type { TobaccoAnswers, TobaccoStatus } from '../../onboardingAnswers'
import { setTobaccoStatus, toggleChange, tobaccoFollowUps } from '../../onboardingFlow'
import { AppText, Disclosure, MultiChoice, SingleChoice, Stepper } from '../OnboardingParts'

const statusOptions: readonly { value: TobaccoStatus; labelKey: 'onboarding.tobacco.never' | 'onboarding.tobacco.usedTo' | 'common.yes' }[] = [
  { value: 'never', labelKey: 'onboarding.tobacco.never' },
  { value: 'usedTo', labelKey: 'onboarding.tobacco.usedTo' },
  { value: 'yes', labelKey: 'common.yes' },
]

const yesNo = (value: boolean | null) => (value === null ? null : value ? 'yes' : 'no')

export type TobaccoQuestionProps = {
  tobacco: TobaccoAnswers
  onChange: (change: (current: TobaccoAnswers) => TobaccoAnswers) => void
  testIDPrefix: string
}

export const TobaccoProductsQuestion = ({ question, tobacco, onChange, testIDPrefix }: TobaccoQuestionProps & { question: string }) => {
  const { t } = useTranslation()
  return (
    <MultiChoice
      question={question}
      options={tobaccoProductOptions.map((option) => ({
        value: option.value,
        label: t(option.labelKey),
        testID: `${testIDPrefix}.type.${option.id}`,
      }))}
      selected={tobacco.products}
      onToggle={(product) => {
        const toggle = toggleChange(product)
        onChange((current) => ({ ...current, products: toggle(current.products) }))
      }}
    />
  )
}

export const TobaccoPerDayQuestion = ({ tobacco, onChange, testIDPrefix }: TobaccoQuestionProps) => {
  const { t, i18n } = useTranslation()
  const numberFormat = new Intl.NumberFormat(i18n.language)
  return (
    <Stepper
      label={t('onboarding.tobacco.howMany')}
      testID={`${testIDPrefix}.perDay`}
      value={tobacco.perDay}
      onChange={(perDay) => onChange((current) => ({ ...current, perDay }))}
      min={tobaccoPerDayStepper.min}
      max={tobaccoPerDayStepper.max}
      step={tobaccoPerDayStepper.step}
      start={tobaccoPerDayStepper.start}
      format={(value) => numberFormat.format(value)}
    />
  )
}

export const SmokeAtHomeQuestion = ({ tobacco, onChange, testIDPrefix }: TobaccoQuestionProps) => {
  const { t } = useTranslation()
  return (
    <SingleChoice
      question={t('onboarding.tobacco.smokeAtHome')}
      options={[
        { value: 'yes', label: t('common.yes'), testID: `${testIDPrefix}.smokeAtHome.yes` },
        { value: 'no', label: t('common.no'), testID: `${testIDPrefix}.smokeAtHome.no` },
      ]}
      selected={yesNo(tobacco.smokeAtHome)}
      onSelect={(choice) => onChange((current) => ({ ...current, smokeAtHome: choice === 'yes' }))}
      layout="chip"
    />
  )
}

export type TobaccoQuestionsProps = TobaccoQuestionProps & {
  // Setup only: later on, the Smoke-free page has "Start a quit plan".
  hasQuitOffer: boolean
}

// "Why we ask", the question's answers and the follow-ups to the answer given. The page's title is the question.
export const TobaccoQuestions = ({ tobacco, onChange, hasQuitOffer, testIDPrefix }: TobaccoQuestionsProps) => {
  const { t } = useTranslation()
  const followUps = tobaccoFollowUps(tobacco)
  const questionProps = { tobacco, onChange, testIDPrefix }

  return (
    <>
      <Disclosure label={t('common.whyWeAsk')} testID={`${testIDPrefix}.whyWeAsk`}>
        <AppText>{t('onboarding.tobacco.whyWeAskBody')}</AppText>
      </Disclosure>
      <SingleChoice
        options={statusOptions.map((option) => ({
          value: option.value,
          label: t(option.labelKey),
          testID: `${testIDPrefix}.answer.${option.value}`,
        }))}
        selected={tobacco.status}
        onSelect={(status) => onChange((current) => setTobaccoStatus(current, status))}
      />
      {followUps.whenStopped ? (
        <SingleChoice
          question={t('onboarding.tobacco.whenStopped')}
          options={stoppedAgoOptions.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
            testID: `${testIDPrefix}.stopped.${option.id}`,
          }))}
          selected={tobacco.stoppedAgo}
          onSelect={(stoppedAgo) => onChange((current) => ({ ...current, stoppedAgo }))}
        />
      ) : null}
      {followUps.products ? <TobaccoProductsQuestion question={t('onboarding.tobacco.whichOnes')} {...questionProps} /> : null}
      {followUps.perDay ? <TobaccoPerDayQuestion {...questionProps} /> : null}
      {hasQuitOffer && followUps.quitOffer ? (
        <SingleChoice
          question={t('onboarding.tobacco.quitOffer')}
          options={[
            { value: 'yes', label: t('onboarding.tobacco.quitOfferYes'), testID: `${testIDPrefix}.quitPlan.yesLater` },
            { value: 'no', label: t('onboarding.tobacco.quitOfferNo'), testID: `${testIDPrefix}.quitPlan.no` },
          ]}
          selected={yesNo(tobacco.wantsQuitPlan)}
          onSelect={(choice) => onChange((current) => ({ ...current, wantsQuitPlan: choice === 'yes' }))}
          layout="chip"
        />
      ) : null}
      <SmokeAtHomeQuestion {...questionProps} />
    </>
  )
}
