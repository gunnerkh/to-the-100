import Ionicons from '@expo/vector-icons/Ionicons'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import { changeSleepTime, clearPatch, isCardAnswered, sleepTimesOf, sleepWindowFor, type SleepTimes } from '../../checkInAnswers'
import { defaultSleepTimes, largestTextFontScale, largeTextFontScale, lastMinuteOfDay, minTapTarget, restedFaceOptions, sleepTimeStepMinutes, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { clockTimeFormat } from '../../locale'
import { AppText, SingleChoice, Stepper, TextLink } from '../OnboardingParts'
import { CheckInCard } from './CheckInCard'
import { FaceScale } from './FaceScale'
import type { CardProps } from './types'

type SleepChoice = 'yes' | 'change'

// `locale` comes from the sheet (localeFor): "23:00" on a GB phone, "11:00 PM" on a US one (RF-108).
const formatTime = (locale: string, minutes: number): string =>
  clockTimeFormat(locale).format(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60))

// Card A (only when no sleep data arrived for last night; records today). The usual times are a suggestion,
// never an answer: nothing is stored until "Yes" or a changed time. A rested face alone doesn't confirm the times.
// Once confirmed, the times stand on one line with a tick and "Change" (Morning Garden, screens-1, 3). While the
// steppers are open the question and its answers stay, so nothing moves under the finger.
// TODO(Sulaman): native time pickers; until then "Change" opens two 15-minute steppers (never a slider).
export const SleepCard = ({ answers, day, locale, onAnswer, onFinished, onLayout, headerRef }: CardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  const isLarge = fontScale >= largeTextFontScale
  const timesRef = useRef<ViewInstance | null>(null)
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
    if (next !== 'yes') return
    // The pressed answer goes away, so screen-reader focus needs a place: the times, or the next card the first time.
    if (confirmed) focusOn(timesRef)
    else {
      onAnswer(sleepWindowFor(day, times))
      onFinished()
    }
  }

  const change = () => {
    setIsChanging(true)
    focusOn(timesRef)
  }

  const timeStepper = (key: keyof SleepTimes, labelKey: 'checkIn.sleep.fellAsleep' | 'checkIn.sleep.wokeUp') => (
    <Stepper
      label={t(labelKey)}
      testID={`checkIn.sleep.${key}`}
      value={times[key]}
      onChange={(minutes) => onAnswer(changeSleepTime(day, key, minutes, defaultSleepTimes))}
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
      {confirmed && !isChanging ? (
        <View style={isLarge ? null : styles.confirmedRow} testID="checkIn.sleep.confirmed">
          <View ref={timesRef} accessible style={[styles.times, isLarge ? null : styles.timesBesideLink]}>
            <Ionicons name="checkmark-circle" size={tickSize} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
            <View style={styles.timesText}>
              <AppText>{question}</AppText>
            </View>
          </View>
          <View style={isLarge ? styles.underTimes : null}>
            <TextLink label={t('checkIn.sleep.change')} onPress={change} isFlush testID="checkIn.sleep.answer.change" />
          </View>
        </View>
      ) : (
        <>
          <View ref={timesRef} accessible>
            <AppText>{question}</AppText>
          </View>
          <SingleChoice<SleepChoice>
            options={[
              { value: 'yes', label: t('common.yes'), testID: 'checkIn.sleep.answer.yes' },
              { value: 'change', label: t('checkIn.sleep.change'), testID: 'checkIn.sleep.answer.change' },
            ]}
            selected={choice}
            onSelect={select}
            layout={fontScale >= largestTextFontScale ? 'fill' : 'chip'}
          />
        </>
      )}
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

// As on Home's Today card.
const tickSize = 26

const styles = StyleSheet.create({
  confirmedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
    minHeight: minTapTarget,
  },
  times: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
  },
  timesBesideLink: {
    flex: 1,
  },
  timesText: {
    flex: 1,
  },
  underTimes: {
    alignItems: 'flex-start',
    paddingStart: tickSize + spacing.cardGap,
  },
  group: {
    gap: spacing.card,
  },
})
