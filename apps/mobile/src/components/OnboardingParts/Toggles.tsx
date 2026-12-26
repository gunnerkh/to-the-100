import Ionicons from '@expo/vector-icons/Ionicons'
import { Pressable, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native'
import { largeTextFontScale, lineHeights, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { Span } from '../../measureSpan'

export type ConsentCheckboxProps = {
  label: string
  isChecked: boolean
  onToggle: () => void
  testID?: string
}

const squareSize = 30
const boxBorderWidth = 1

// How far the square stands above the bottom of the text, in the middle of the last line.
const lastLineSpace = (fontScale: number): number =>
  Math.max(0, (lineHeights.body * Math.min(fontScale, maxFontSizeMultiplier) - squareSize) / 2)

// Where the square starts in a measured tick box.
export const consentSquareTop = (box: Span, fontScale: number): number =>
  fontScale < largeTextFontScale
    ? (box.top + box.bottom - squareSize) / 2
    : box.bottom - boxBorderWidth - spacing.card - lastLineSpace(fontScale) - squareSize

// Starts unticked; never pre-ticked (compliance 3.3). The whole row is the 48 pt target. The square stands beside
// the middle of the text; from 150% text beside its last line, near the button, because the text can be taller than the
// screen (RF-174, design README 5).
export const ConsentCheckbox = ({ label, isChecked, onToggle, testID }: ConsentCheckboxProps) => {
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  const isLarge = fontScale >= largeTextFontScale
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isChecked }}
      onPress={onToggle}
      testID={testID}
      style={({ pressed }) => [styles.checkboxRow, isLarge && styles.besideLastLine, { borderColor: themeColors.border, backgroundColor: themeColors.card, opacity: pressed ? 0.8 : 1 }]}
    >
      <Ionicons
        name={isChecked ? 'checkbox' : 'square-outline'}
        size={squareSize}
        style={isLarge && { marginBottom: lastLineSpace(fontScale) }}
        color={themeColors.accent}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]}>
        {label}
      </Text>
    </Pressable>
  )
}

export type ToggleRowProps = {
  label: string
  // The label with its line breaks (japaneseBreaks.ts), for drawing only.
  drawnLabel?: string
  value: boolean
  onChange: (value: boolean) => void
  testID?: string
}

export const ToggleRow = ({ label, drawnLabel = label, value, onChange, testID }: ToggleRowProps) => {
  const themeColors = useThemeColors()
  return (
    <View style={styles.toggleRow}>
      <Text accessibilityLabel={label} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]}>
        {drawnLabel}
      </Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        testID={testID}
        trackColor={{ true: themeColors.accent, false: themeColors.border }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  checkboxRow: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.card,
    borderWidth: boxBorderWidth,
    borderRadius: radius.card,
    padding: spacing.card,
  },
  besideLastLine: {
    alignItems: 'flex-end',
  },
  toggleRow: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    alignContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.card,
  },
  label: {
    flex: 1,
    minWidth: 160,
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
})
