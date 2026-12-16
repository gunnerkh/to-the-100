import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { clearPatch, isCardAnswered, sleepTimesOf, sleepWindowFor, type SleepTimes } from '../../checkInAnswers'
import { defaultSleepTimes, largestTextFontScale, lastMinuteOfDay, restedFaceOptions, sleepTimeStepMinutes, spacing } from '../../consts'
import { useOnboarding } from '../../hooks'
import { clockTimeFormat, localeFor } from '../../locale'
import { AppText, SingleChoice, Stepper } from '../OnboardingParts'
import { CheckInCard } from './CheckInCard'
import { FaceScale } from './FaceScale'
import type { CardProps } from './types'

type SleepChoice = 'yes' | 'change'

// `locale` comes from localeFor: "23:00" on a GB phone, "11:00 PM" on a US one (RF-108).
const formatTime = (locale: string, minutes: number): string =>
  clockTimeFormat(locale).format(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60))

// Card A (only when no sleep data arrived for last night; records today). The usual times are a suggestion,
// never an answer: nothing is stored until "Yes" or a changed time. A rested face alone doesn't confirm the times.
// TODO(Sulaman): native time pickers; until then "Change" opens two 15-minute steppers (never a slider).
export const SleepCard = ({ answers, day, onAnswer, onFinished, onLayout, headerRef }: CardProps) => {
  const { t, i18n } = useTranslation()
  const { services } = useOnboarding()
  const locale = localeFor(i18n.language, services.region)
  const { fontScale } = useWindowDimensions()
  const [isChanging, setIsChanging] = useState(false)
  const confirmed = sleepTimesOf(answers)
  const times: SleepTimes = confirmed ?? defaultSleepTimes
  const choice: SleepChoice | null = isChanging ? 'change' : confirmed ? 'yes' : null
  const format = (minutes: number) => formatTime(locale, minutes)
  const question = t(confirmed ? 'checkIn.sleep.confirmed' : 'checkIn.sleep.confirm', {
    start: format(times.fellAsleep),
    end: format(times.wokeUp),
  })

  const select = (next: SleepChoice) => {
    setIsChanging(next === 'change')
    if (next === 'yes' && !confirmed) {
      onAnswer(sleepWindowFor(day, times))
      onFinished()
    }
  }

  const timeStepper = (key: keyof SleepTimes, labelKey: 'checkIn.sleep.fellAsleep' | 'checkIn.sleep.wokeUp') => (
    <Stepper
      label={t(labelKey)}
      testID={`checkIn.sleep.${key}`}
      value={times[key]}
      onChange={(minutes) => onAnswer(sleepWindowFor(day, { ...times, [key]: minutes }))}
      min={0}
      max={lastMinuteOfDay}
      step={sleepTimeStepMinutes}
      start={times[key]}
      format={format}
    />
  )

  return (
    <CheckInCard
      title={t('checkIn.sleep.title')}
      testID="checkIn.sleep"
      cardName={t('checkIn.cardName.sleep')}
      isAnswered={isCardAnswered('sleep', answers)}
      onClear={() => {
        setIsChanging(false)
        onAnswer(clearPatch.sleep)
      }}
      onLayout={onLayout}
      headerRef={headerRef}
    >
      <AppText>{question}</AppText>
      <SingleChoice<SleepChoice>
        options={[
          { value: 'yes', label: t('common.yes'), testID: 'checkIn.sleep.answer.yes' },
          { value: 'change', label: t('checkIn.sleep.change'), testID: 'checkIn.sleep.answer.change' },
        ]}
        selected={choice}
        onSelect={select}
        layout={fontScale >= largestTextFontScale ? 'fill' : 'chip'}
      />
      {isChanging ? (
        <View style={styles.group}>
          {timeStepper('fellAsleep', 'checkIn.sleep.fellAsleep')}
          {timeStepper('wokeUp', 'checkIn.sleep.wokeUp')}
        </View>
      ) : null}
      <View style={styles.group}>
        <AppText>{t('checkIn.sleep.rested')}</AppText>
        <FaceScale
          question={t('checkIn.sleep.rested')}
          options={restedFaceOptions}
          selected={answers.rested as 1 | 2 | 3 | 4 | 5 | null}
          onSelect={(rested) => onAnswer({ rested })}
          testIDPrefix="checkIn.sleep.rested.answer"
        />
      </View>
    </CheckInCard>
  )
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.card,
  },
})
