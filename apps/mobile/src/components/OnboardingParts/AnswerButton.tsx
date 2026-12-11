import Ionicons from '@expo/vector-icons/Ionicons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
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

const tickSize = 22
const borderWidths = { selected: 3, unselected: 1 } as const

// The border thickens when selected; the padding gives the difference back, so border plus padding (the outer size)
// is the same in both states (MF-16).
const answerButtonFrame = (isSelected: boolean) => {
  const borderWidth = isSelected ? borderWidths.selected : borderWidths.unselected
  const inset = borderWidth - borderWidths.unselected
  return { borderWidth, paddingHorizontal: spacing.card - inset, paddingVertical: spacing.item - inset }
}

// Selected state uses a tint, a thicker border and a tick icon, never colour alone (design README 3). The tick has
// its own slot in both states, so ticking never widens a chip, re-wraps its label or moves the chips after it (MF-16).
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
        answerButtonFrame(isSelected),
        {
          borderColor: isSelected ? themeColors.accent : themeColors.border,
          backgroundColor: isSelected ? themeColors.selectedBackground : themeColors.background,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={styles.tick} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={testID ? `${testID}.tick` : undefined}>
        {isSelected ? <Ionicons name="checkmark-circle" size={tickSize} color={themeColors.accent} /> : null}
      </View>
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
  tick: {
    width: tickSize,
    height: tickSize,
  },
  label: {
    flexShrink: 1,
    fontSize: typography.body,
    lineHeight: typography.body * 1.3,
  },
})
