import { createContext, useContext, type Ref } from 'react'
import { Pressable, StyleSheet, Text, type ViewInstance } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { SelectionMark, selectionFrame } from './SelectionMark'

// Setup's answers are a little taller than the ones in the check-in and the review (looks-2026-12-25, notes.md 28).
export const AnswerHeightContext = createContext<number>(minTapTarget)

export type AnswerButtonProps = {
  label: string
  isSelected: boolean
  onPress: () => void
  // "radio" for single choice, "checkbox" for multi-select chips.
  kind?: 'radio' | 'checkbox'
  accessibilityLabel?: string
  // The label's language, when it isn't the app's: VoiceOver then uses that voice (iPhone only).
  accessibilityLanguage?: string
  // Chips sit side by side and wrap; answer buttons fill the width. `compact`: a chip with less room at the sides, for a
  // row that must fit on one line.
  layout?: 'fill' | 'chip' | 'compact'
  testID?: string
  // Lets a screen move screen-reader focus back to this answer.
  ref?: Ref<ViewInstance>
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
  accessibilityLanguage,
  layout = 'fill',
  testID,
  ref,
}: AnswerButtonProps) => {
  const themeColors = useThemeColors()
  const minHeight = useContext(AnswerHeightContext)
  return (
    <Pressable
      ref={ref}
      accessibilityRole={kind}
      accessibilityLabel={accessibilityLabel}
      accessibilityLanguage={accessibilityLanguage}
      // `selected` on both kinds, so tests and Maestro read one state (docs/qa/e2e.md 3).
      accessibilityState={kind === 'radio' ? { selected: isSelected } : { selected: isSelected, checked: isSelected }}
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        layout === 'fill' ? styles.fill : styles.chip,
        selectionFrame(isSelected, layout === 'compact' ? compactFramePadding : framePadding),
        layout === 'compact' && styles.compact,
        {
          minHeight,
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
const compactFramePadding = { horizontal: spacing.item, vertical: spacing.item }

const styles = StyleSheet.create({
  button: {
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
  compact: {
    justifyContent: 'center',
    gap: spacing.item / 2,
  },
  label: {
    flexShrink: 1,
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
})
