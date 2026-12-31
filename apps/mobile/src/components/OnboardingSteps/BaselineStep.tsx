import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { View, type ScrollViewInstance } from 'react-native'
import { bloodPressureOptions, closePeopleOptions, strengthDayOptions, vegDayOptions, type RangeOption } from '../../consts'
import { useOnboarding, useOnboardingNavigation, useReducedMotion } from '../../hooks'
import type { BaselineAnswers } from '../../onboardingAnswers'
import { OnboardingScreen, PrimaryButton, SingleChoice, type ChoiceItem } from '../OnboardingParts'

type BaselineQuestion = keyof BaselineAnswers

const questionOrder: readonly BaselineQuestion[] = ['vegDays', 'closePeople', 'strengthDays', 'bloodPressure']

// Screen 7: 4 quick questions, each with "Not sure". After each answer the screen scrolls to the next
// question (wireframes recommendation 10), without animation when reduced motion is on.
export const BaselineStep = () => {
  const { t } = useTranslation()
  const { answers, updateHealthAnswer } = useOnboarding()
  const { goNext } = useOnboardingNavigation('baseline')
  const isReducedMotion = useReducedMotion()
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  const positions = useRef<Partial<Record<BaselineQuestion, number>>>({})

  const rangeItems = <Value extends string>(
    idPrefix: string,
    options: readonly RangeOption<Value>[],
  ): ChoiceItem<Value | 'notSure'>[] => [
    ...options.map((option) => {
      const testID = `${idPrefix}.${option.id}`
      if (option.orMore) {
        return {
          testID,
          value: option.value,
          label: t('onboarding.baseline.orMore', { count: option.from }),
          accessibilityLabel: t('onboarding.baseline.orMoreA11yLabel', { count: option.from }),
        }
      }
      if (option.to === undefined) return { testID, value: option.value, label: String(option.from) }
      return {
        testID,
        value: option.value,
        label: t('onboarding.baseline.range', { from: option.from, to: option.to }),
        accessibilityLabel: t('onboarding.baseline.rangeA11yLabel', { from: option.from, to: option.to }),
      }
    }),
    { value: 'notSure', label: t('common.notSure'), testID: `${idPrefix}.notSure` },
  ]

  const answer = <Question extends BaselineQuestion>(question: Question, value: BaselineAnswers[Question]) => {
    updateHealthAnswer((current) => ({ ...current, baseline: { ...current.baseline, [question]: value } }))
    const next = questionOrder[questionOrder.indexOf(question) + 1]
    const y = next ? positions.current[next] : undefined
    if (y !== undefined) scrollRef.current?.scrollTo({ y, animated: !isReducedMotion })
  }

  const remember = (question: BaselineQuestion) => (event: { nativeEvent: { layout: { y: number } } }) => {
    positions.current[question] = event.nativeEvent.layout.y
  }

  const { baseline } = answers

  return (
    <OnboardingScreen
      step="baseline"
      testID="onboarding.baseline"
      title={t('onboarding.baseline.title')}
      scrollRef={scrollRef}
      footer={<PrimaryButton label={t('common.continue')} onPress={goNext} testID="onboarding.baseline.continue" />}
    >
      <View onLayout={remember('vegDays')}>
        <SingleChoice
          question={t('onboarding.baseline.vegDays')}
          options={rangeItems('onboarding.baseline.vegetables', vegDayOptions)}
          selected={baseline.vegDays}
          onSelect={(value) => answer('vegDays', value)}
          layout="chip"
        />
      </View>
      <View onLayout={remember('closePeople')}>
        <SingleChoice
          question={t('onboarding.baseline.closePeople')}
          options={rangeItems('onboarding.baseline.crisisContacts', closePeopleOptions)}
          selected={baseline.closePeople}
          onSelect={(value) => answer('closePeople', value)}
          layout="chip"
        />
      </View>
      <View onLayout={remember('strengthDays')}>
        <SingleChoice
          question={t('onboarding.baseline.strengthDays')}
          options={rangeItems('onboarding.baseline.strength', strengthDayOptions)}
          selected={baseline.strengthDays}
          onSelect={(value) => answer('strengthDays', value)}
          layout="chip"
        />
      </View>
      <View onLayout={remember('bloodPressure')}>
        <SingleChoice
          question={t('onboarding.baseline.bloodPressure')}
          options={bloodPressureOptions.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
            testID: `onboarding.baseline.bloodPressure.${option.id}`,
          }))}
          selected={baseline.bloodPressure}
          onSelect={(value) => answer('bloodPressure', value)}
          layout="chip"
        />
      </View>
    </OnboardingScreen>
  )
}
