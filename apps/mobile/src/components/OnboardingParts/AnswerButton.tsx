import { createContext, useContext, type Ref } from 'react'
import { Pressable, StyleSheet, Text, View, type ViewInstance } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { SelectionMark, selectionFrame } from './SelectionMark'

// Setup's answers are a little taller than the ones in the check-in and the review (looks-2026-12-25, notes.md 28).
export const AnswerHeightContext = createContext<number>(minTapTarget)
export const setupAnswerHeight = 52

export type AnswerButtonProps = {
  label: string
  // A second line, in smaller text. Read after the label.
  detail?: string
  isSelected: boolean
  onPress: () => void
  // "radio" for single choice, "checkbox" for multi-select chips.
  kind?: 'radio' | 'checkbox'
  accessibilityLabel?: string
  // The label's language, when it isn't the app's: VoiceOver then uses that voice (iPhone only).
  accessibilityLanguage?: string
  // Chips sit side by side and wrap; answer buttons fill the width. `compact`: a chip with less room at the sides, for a
  // row that must fit on one line. `cell`: one place of an `AnswerGrid`, as high as the others in its row.
  layout?: 'fill' | 'chip' | 'compact' | 'cell'
  // False for a button that is only measured, so a keyboard on Android can't reach it.
  isFocusable?: boolean
  testID?: string
  // Lets a screen move screen-reader focus back to this answer.
  ref?: Ref<ViewInstance>
}

// Selected state uses a tint, a thicker border and a filled mark, never colour alone (design README 3). The mark shows
// in both states at the same size (an empty circle or square until picked), and the border grows inward, so picking
// never widens a chip, re-wraps its label or moves the chips after it (MF-16, Halimat).
export const AnswerButton = ({
  label,
  detail,
  isSelected,
  onPress,
  kind = 'radio',
  accessibilityLabel,
  accessibilityLanguage,
  layout = 'fill',
  isFocusable = true,
  testID,
  ref,
}: AnswerButtonProps) => {
  const themeColors = useThemeColors()
  const minHeight = useContext(AnswerHeightContext)
  const labelText = (
    <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]}>
      {label}
    </Text>
  )
  return (
    <Pressable
      ref={ref}
      accessibilityRole={kind}
      accessibilityLabel={accessibilityLabel ?? (detail === undefined ? undefined : `${label}, ${detail}`)}
      accessibilityLanguage={accessibilityLanguage}
      // `selected` on both kinds, so tests and Maestro read one state (docs/qa/e2e.md 3).
      accessibilityState={kind === 'radio' ? { selected: isSelected } : { selected: isSelected, checked: isSelected }}
      testID={testID}
      onPress={onPress}
      focusable={isFocusable}
      style={({ pressed }) => [
        styles.button,
        layout === 'fill' || layout === 'cell' ? styles.fill : styles.chip,
        selectionFrame(isSelected, framePaddings[layout]),
        layout === 'compact' && styles.compact,
        layout === 'cell' && styles.cell,
        {
          minHeight,
          borderColor: isSelected ? themeColors.accent : themeColors.border,
          backgroundColor: isSelected ? themeColors.selectedBackground : themeColors.card,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <SelectionMark kind={kind} isSelected={isSelected} size={layout === 'cell' ? cellMarkSize : undefined} testID={testID} />
      {detail === undefined ? (
        labelText
      ) : (
        <View style={styles.texts}>
          {labelText}
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.detail, { color: themeColors.secondaryText }]}>
            {detail}
          </Text>
        </View>
      )}
    </Pressable>
  )
}

const framePadding = { horizontal: spacing.card, vertical: spacing.item }
const framePaddings = {
  fill: framePadding,
  chip: framePadding,
  compact: { horizontal: spacing.item, vertical: spacing.item },
  cell: { horizontal: spacing.cardGap, vertical: spacing.item / 2 },
} as const
const cellMarkSize = 20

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
  cell: {
    flexGrow: 1,
  },
  label: {
    flexShrink: 1,
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
  texts: {
    flexShrink: 1,
  },
  detail: {
    fontSize: typography.secondary,
    lineHeight: lineHeights.secondary,
  },
})
