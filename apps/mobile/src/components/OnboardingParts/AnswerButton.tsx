import Ionicons from '@expo/vector-icons/Ionicons'
import { Pressable, StyleSheet, Text } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type AnswerButtonProps = {
  label: string
  isSelected: boolean
  onPress: () => void
  // "radio" for single choice, "checkbox" for multi-select chips.
  kind?: 'radio' | 'checkbox'
  accessibilityLabel?: string
  // Chips sit side by side and wrap; answer buttons fill the width.
  layout?: 'fill' | 'chip'
  testID?: string
}

// Selected state uses a tint, a thicker border and a tick icon, never colour alone (design README 3).
export const AnswerButton = ({
  label,
  isSelected,
  onPress,
  kind = 'radio',
  accessibilityLabel,
  layout = 'fill',
  testID,
}: AnswerButtonProps) => {
  const themeColors = useThemeColors()
  return (
    <Pressable
      accessibilityRole={kind}
      accessibilityLabel={accessibilityLabel}
      // `selected` on both kinds, so tests and Maestro read one state (docs/qa/e2e.md 3).
      accessibilityState={kind === 'radio' ? { selected: isSelected } : { selected: isSelected, checked: isSelected }}
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        layout === 'fill' ? styles.fill : styles.chip,
        {
          borderColor: isSelected ? themeColors.accent : themeColors.border,
          borderWidth: isSelected ? 3 : 1,
          backgroundColor: isSelected ? themeColors.selectedBackground : themeColors.background,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {isSelected ? (
        <Ionicons name="checkmark-circle" size={22} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
      ) : null}
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]}>
        {label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    minHeight: minTapTarget,
    borderRadius: radius.button,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  fill: {
    alignSelf: 'stretch',
  },
  chip: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  label: {
    flexShrink: 1,
    fontSize: typography.body,
    lineHeight: typography.body * 1.3,
  },
})
