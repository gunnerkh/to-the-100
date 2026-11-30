import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TextInput, View } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, reviewSteppers, spacing, typography, type ReviewStepperId } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, Stepper, TextLink } from '../OnboardingParts'

export type ReviewStepperProps = {
  id: ReviewStepperId
  question: string
  helper?: string
  value: number | null
  onChange: (value: number | null) => void
  format: (value: number) => string
  // "Same as last week · {value}" (shown only when last week has a value).
  lastWeek: number | null
  // Overrides the configured first-tap value (cigarettes: last answer, else onboarding count).
  start?: number
  testID: string
}

const clampToStep = (value: number, min: number, max: number, step: number) => {
  const clamped = Math.min(max, Math.max(min, value))
  return Math.round(clamped / step) * step
}

// Section 5.7: starts at "—"; the first tap jumps to `start`; tapping the value opens the number pad; "Same as last
// week" and "Clear" under it. Out of range, the nearest allowed value is used, with no error message.
export const ReviewStepper = ({ id, question, helper, value, onChange, format, lastWeek, start, testID }: ReviewStepperProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const config = reviewSteppers[id]
  const [isTyping, setIsTyping] = useState(false)
  const [typed, setTyped] = useState('')

  const finishTyping = () => {
    setIsTyping(false)
    const number = Number(typed.replace(',', '.'))
    if (typed.trim() !== '' && Number.isFinite(number)) onChange(clampToStep(number, config.min, config.max, config.step))
  }

  return (
    <View style={styles.container}>
      <View style={styles.questionRow}>
        <View style={styles.question}>
          <AppText variant="question">{question}</AppText>
        </View>
        {value !== null ? (
          <TextLink
            label={t('common.clear')}
            onPress={() => onChange(null)}
            accessibilityLabel={`${t('common.clear')}: ${t(`weeklyReview.stepperLabel.${id}`)}`}
            testID={`${testID}.clear`}
          />
        ) : null}
      </View>
      {helper ? <AppText variant="secondary">{helper}</AppText> : null}
      {isTyping ? (
        <TextInput
          autoFocus
          value={typed}
          onChangeText={setTyped}
          onBlur={finishTyping}
          onSubmitEditing={finishTyping}
          keyboardType="decimal-pad"
          returnKeyType="done"
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          accessibilityLabel={t(`weeklyReview.stepperLabel.${id}`)}
          testID={`${testID}.input`}
          style={[styles.input, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.surface }]}
        />
      ) : (
        <Stepper
          label={t(`weeklyReview.stepperLabel.${id}`)}
          showLabel={false}
          value={value}
          onChange={onChange}
          min={config.min}
          max={config.max}
          step={config.step}
          start={start ?? config.start}
          format={format}
          onValuePress={() => {
            setTyped(value === null ? '' : new Intl.NumberFormat(i18n.language, { useGrouping: false }).format(value))
            setIsTyping(true)
          }}
          valuePressHint={t('weeklyReview.typeValueHint')}
          testID={testID}
        />
      )}
      {lastWeek !== null ? (
        <TextLink
          label={t('weeklyReview.sameAsLastWeek', { value: format(lastWeek) })}
          onPress={() => onChange(lastWeek)}
          testID={`${testID}.sameAsLastWeek`}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.item,
  },
  questionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: spacing.item,
  },
  question: {
    flex: 1,
    minWidth: 200,
  },
  input: {
    minHeight: minTapTarget + 4,
    borderWidth: 1,
    borderRadius: radius.button,
    paddingHorizontal: spacing.card,
    fontSize: typography.sectionTitle,
    textAlign: 'center',
  },
})
