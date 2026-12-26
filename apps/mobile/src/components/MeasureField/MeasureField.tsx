import type { Ref } from 'react'
import { StyleSheet, TextInput, View, type TextInputInstance } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText } from '../OnboardingParts'

export type MeasureFieldProps = {
  // Spoken only: the page's title says what the number is.
  label: string
  // Left out: a number without one (a birth year).
  unitLabel?: string
  // The unit in words for the screen reader ("kilograms").
  unitA11y?: string
  value: string
  onChangeText: (text: string) => void
  // No decimals: a keyboard without a separator.
  isWhole?: boolean
  onFocus?: () => void
  // The keyboard's Done, and the field losing focus.
  onLeave?: () => void
  // "Hide my weight numbers": dots, and the screen reader says no digits.
  isHidden: boolean
  // A neutral 2 pt outline while a line under the field is about its number; never red.
  isOutlined?: boolean
  autoFocus?: boolean
  testID: string
  ref?: Ref<TextInputInstance>
}

// One height, weight, waist or birth year on a number pad, with its unit next to it.
export const MeasureField = ({ label, unitLabel, unitA11y, value, onChangeText, isWhole = false, onFocus, onLeave, isHidden, isOutlined = false, autoFocus, testID, ref }: MeasureFieldProps) => {
  const themeColors = useThemeColors()
  return (
    <View style={styles.row}>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        onBlur={onLeave}
        onSubmitEditing={onLeave}
        autoFocus={autoFocus}
        keyboardType={isWhole ? 'number-pad' : 'decimal-pad'}
        secureTextEntry={isHidden}
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        accessibilityLabel={unitLabel === undefined ? label : `${label}, ${unitA11y ?? unitLabel}`}
        testID={testID}
        style={[
          styles.field,
          { color: themeColors.text, backgroundColor: themeColors.card, borderColor: isOutlined ? themeColors.text : themeColors.border, borderWidth: isOutlined ? 2 : 1 },
        ]}
      />
      {unitLabel === undefined ? null : (
        <View accessibilityElementsHidden={unitA11y !== undefined} importantForAccessibility={unitA11y === undefined ? 'auto' : 'no-hide-descendants'}>
          <AppText>{unitLabel}</AppText>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  field: {
    flex: 1,
    minHeight: minTapTarget + 4,
    borderRadius: radius.answer,
    paddingHorizontal: spacing.card,
    fontSize: typography.sectionTitle,
  },
})
