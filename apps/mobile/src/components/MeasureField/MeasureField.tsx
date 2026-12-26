import type { Ref } from 'react'
import { StyleSheet, TextInput, View, type TextInputInstance } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText } from '../OnboardingParts'

export type MeasureFieldProps = {
  // Spoken only: the page's title says what the number is.
  label: string
  unitLabel: string
  // The unit in words for the screen reader ("kilograms").
  unitA11y?: string
  value: string
  onChangeText: (text: string) => void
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

// One height, weight or waist on a number pad, with its unit next to it.
export const MeasureField = ({ label, unitLabel, unitA11y, value, onChangeText, onLeave, isHidden, isOutlined = false, autoFocus, testID, ref }: MeasureFieldProps) => {
  const themeColors = useThemeColors()
  return (
    <View style={styles.row}>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        onBlur={onLeave}
        onSubmitEditing={onLeave}
        autoFocus={autoFocus}
        keyboardType="decimal-pad"
        secureTextEntry={isHidden}
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        accessibilityLabel={`${label}, ${unitA11y ?? unitLabel}`}
        testID={testID}
        style={[
          styles.field,
          { color: themeColors.text, backgroundColor: themeColors.card, borderColor: isOutlined ? themeColors.text : themeColors.border, borderWidth: isOutlined ? 2 : 1 },
        ]}
      />
      <View accessibilityElementsHidden={unitA11y !== undefined} importantForAccessibility={unitA11y === undefined ? 'auto' : 'no-hide-descendants'}>
        <AppText>{unitLabel}</AppText>
      </View>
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
