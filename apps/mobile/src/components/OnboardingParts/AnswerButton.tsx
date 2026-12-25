import { Pressable, StyleSheet, Text } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { SelectionMark, selectionFrame } from './SelectionMark'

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

// Selected state uses a tint, a thicker border and a filled mark, never colour alone (design README 3). The mark shows
// in both states at the same size (an empty circle or square until picked), and the border grows inward, so picking
// never widens a chip, re-wraps its label or moves the chips after it (MF-16, Halimat).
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
        selectionFrame(isSelected, framePadding),
        {
          borderColor: isSelected ? themeColors.accent : themeColors.border,
          backgroundColor: isSelected ? themeColors.selectedBackground : themeColors.card,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <SelectionMark kind={kind} isSelected={isSelected} testID={testID} />
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]}>
        {label}
      </Text>
    </Pressable>
  )
}

const framePadding = { horizontal: spacing.card, vertical: spacing.item }

const styles = StyleSheet.create({
  button: {
    minHeight: minTapTarget,
    borderRadius: radius.answer,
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
    lineHeight: lineHeights.body,
  },
})
