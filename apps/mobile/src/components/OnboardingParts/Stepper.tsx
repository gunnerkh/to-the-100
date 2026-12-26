import Ionicons from '@expo/vector-icons/Ionicons'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText } from './AppText'

export type StepperProps = {
  label: string
  value: number | null
  onChange: (value: number) => void
  min: number
  max: number
  step: number
  // The first tap on an empty stepper jumps here instead of to min or max.
  start: number
  format: (value: number) => string
  testID?: string
  // Tapping the value opens a number field (weekly review 5.7), so 6.5 hours isn't 13 taps.
  onValuePress?: () => void
  valuePressHint?: string
  // The label stays the screen reader name; hide the visible copy when the screen shows the question above it.
  showLabel?: boolean
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

// Minus and plus with the value in the middle. Replaces sliders everywhere (design README 3).
export const Stepper = ({ label, value, onChange, min, max, step, start, format, testID, onValuePress, valuePressHint, showLabel = true }: StepperProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const shown = value === null ? t('common.stepper.notSet') : format(value)

  const change = (direction: 1 | -1) => {
    onChange(value === null ? start : clamp(value + direction * step, min, max))
  }

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') change(1)
    if (event.nativeEvent.actionName === 'decrement') change(-1)
  }

  const stepButton = (direction: 1 | -1) => {
    // Switched off at the end of the range, so it doesn't look as if there were more. An empty stepper has no end.
    const isAtEnd = value !== null && (direction === 1 ? value >= max : value <= min)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={isAtEnd ? { disabled: true } : undefined}
        disabled={isAtEnd}
        accessibilityLabel={t(direction === 1 ? 'common.stepper.increase' : 'common.stepper.decrease', { label })}
        onPress={() => change(direction)}
        testID={testID ? `${testID}.${direction === 1 ? 'increase' : 'decrease'}` : undefined}
        style={({ pressed }) => [
          styles.stepButton,
          isAtEnd
            ? { borderColor: themeColors.border, backgroundColor: themeColors.surface }
            : { borderColor: themeColors.accent, backgroundColor: themeColors.card, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Ionicons name={direction === 1 ? 'add' : 'remove'} size={28} color={isAtEnd ? themeColors.secondaryText : themeColors.accent} />
      </Pressable>
    )
  }

  return (
    <View style={styles.container} testID={testID}>
      {showLabel ? <AppText>{label}</AppText> : null}
      <View style={styles.row}>
        {stepButton(-1)}
        <Pressable
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityHint={onValuePress ? valuePressHint : undefined}
          accessibilityValue={{ text: shown }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, ...(onValuePress ? [{ name: 'activate' }] : [])]}
          onAccessibilityAction={(event) => (event.nativeEvent.actionName === 'activate' ? onValuePress?.() : onAccessibilityAction(event))}
          onPress={onValuePress}
          disabled={!onValuePress}
          testID={testID ? `${testID}.value` : undefined}
          style={[styles.value, { backgroundColor: themeColors.surface }]}
        >
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.valueText, { color: themeColors.text }]}>
            {value === null ? '—' : shown}
          </Text>
        </Pressable>
        {stepButton(1)}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.item,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  stepButton: {
    width: minTapTarget + 4,
    height: minTapTarget + 4,
    borderRadius: radius.button,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    flex: 1,
    minHeight: minTapTarget + 4,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.item,
  },
  valueText: {
    fontSize: typography.sectionTitle,
    fontWeight: '600',
    textAlign: 'center',
  },
})
