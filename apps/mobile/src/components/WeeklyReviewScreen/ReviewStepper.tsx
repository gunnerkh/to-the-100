import { useRef, useState, type ComponentRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TextInput, View, type Text } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, reviewSteppers, spacing, typography, type ReviewStepperId } from '../../consts'
import { useOptionalWeeklyReview, useThemeColors, useTypedNumber } from '../../hooks'
import { AppText, Stepper, TextLink, type QuestionVariant } from '../OnboardingParts'

export type ReviewStepperProps = {
  id: ReviewStepperId
  question: string
  questionVariant?: QuestionVariant
  helper?: string
  value: number | null
  // `typedAtEraseCount` comes with a typed number only (see `answerWeek`).
  onChange: (value: number | null, typedAtEraseCount?: number) => void
  format: (value: number) => string
  // "Same as last week · {value}" (shown only when last week has a value).
  lastWeek: number | null
  // Overrides the configured first-tap value (cigarettes: last answer, else onboarding count).
  start?: number
  questionRef?: RefObject<ComponentRef<typeof Text> | null>
  onLayout?: () => void
  testID: string
}

const roundToStep = (value: number, step: number) => Math.round(value / step) * step

const numberFrom = (typed: string): number | null => {
  const number = Number(typed.replace(',', '.'))
  return typed.trim() !== '' && Number.isFinite(number) ? number : null
}

// Section 5.7: starts at "—"; the first tap jumps to `start`; tapping the value opens the number pad; "Same as last
// week" and "Clear" under it. Out of range, the nearest allowed value is used, with no error message; on leaving the
// screen it is not saved, because the person would not see the changed value (RF-168).
export const ReviewStepper = ({ id, question, questionVariant = 'question', helper, value, onChange, format, lastWeek, start, questionRef, onLayout, testID }: ReviewStepperProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const config = reviewSteppers[id]
  const [isTyping, setIsTyping] = useState(false)
  const [typed, setTyped] = useState('')

  // The phone can still send `onBlur` after the field is closed; it must not save again.
  const isOpen = useRef(false)
  const eraseCountNow = useOptionalWeeklyReview()?.eraseCountNow
  const openedAtEraseCount = useRef<number | undefined>(undefined)

  const openField = () => {
    setTyped(value === null ? '' : new Intl.NumberFormat(i18n.language, { useGrouping: false }).format(value))
    openedAtEraseCount.current = eraseCountNow?.()
    isOpen.current = true
    setIsTyping(true)
  }

  // The typed number, once: null when the field is empty or already closed.
  const closeField = (): number | null => {
    if (!isOpen.current) return null
    isOpen.current = false
    setIsTyping(false)
    return numberFrom(typed)
  }

  const finishTyping = () => {
    const number = closeField()
    if (number !== null) onChange(roundToStep(Math.min(config.max, Math.max(config.min, number)), config.step), openedAtEraseCount.current)
  }

  const saveIfAllowed = (number: number | null) => {
    if (number !== null && number >= config.min && number <= config.max) onChange(roundToStep(number, config.step), openedAtEraseCount.current)
  }

  const saveOnLeaving = () => saveIfAllowed(closeField())

  const saveAndStay = () => {
    if (isOpen.current) saveIfAllowed(numberFrom(typed))
  }

  const setInstead = (next: number | null) => {
    closeField()
    onChange(next)
  }

  useTypedNumber({ save: saveOnLeaving, saveAndStay, drop: closeField })

  return (
    <View style={styles.container} onLayout={onLayout} testID={`${testID}.group`}>
      <View style={styles.questionRow}>
        <View style={styles.question}>
          <AppText variant={questionVariant} ref={questionRef}>
            {question}
          </AppText>
        </View>
        {value !== null ? (
          <TextLink
            label={t('common.clear')}
            onPress={() => setInstead(null)}
            accessibilityLabel={`${t('common.clear')}: ${t(`weeklyReview.stepperLabel.${id}`)}`}
            isFlush
            isEndAligned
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
          style={[styles.input, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.card }]}
        />
      ) : (
        <Stepper
          label={t(`weeklyReview.stepperLabel.${id}`)}
          showLabel={false}
          value={value}
          onChange={(next) => onChange(next)}
          min={config.min}
          max={config.max}
          step={config.step}
          start={start ?? config.start}
          format={format}
          onValuePress={openField}
          valuePressHint={t('weeklyReview.typeValueHint')}
          testID={testID}
        />
      )}
      {lastWeek !== null ? (
        <TextLink
          label={t('weeklyReview.sameAsLastWeek', { value: format(lastWeek) })}
          onPress={() => setInstead(lastWeek)}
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
    borderRadius: radius.answer,
    paddingHorizontal: spacing.card,
    fontSize: typography.sectionTitle,
    textAlign: 'center',
  },
})
