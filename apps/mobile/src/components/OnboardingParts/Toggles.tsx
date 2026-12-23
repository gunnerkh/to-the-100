import Ionicons from '@expo/vector-icons/Ionicons'
import { Pressable, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type ConsentCheckboxProps = {
  label: string
  isChecked: boolean
  onToggle: () => void
  testID?: string
}

const squareSize = 30
const labelLineHeight = typography.body * 1.4

const borderWidth = 1

const lastLineHeight = (fontScale: number): number => labelLineHeight * Math.min(fontScale, maxFontSizeMultiplier)

// From the top of the square, or of the last line where that is taller, to the bottom of the box.
export const checkboxSquareReach = (fontScale: number): number => Math.max(squareSize, lastLineHeight(fontScale)) + spacing.card + borderWidth

// Starts unticked; never pre-ticked (compliance 3.3). The whole row is the 48 pt target. The square stands beside the
// last line, near the button: large text can be taller than the screen (RF-174).
export const ConsentCheckbox = ({ label, isChecked, onToggle, testID }: ConsentCheckboxProps) => {
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isChecked }}
      onPress={onToggle}
      testID={testID}
      style={({ pressed }) => [styles.checkboxRow, { borderColor: themeColors.border, opacity: pressed ? 0.8 : 1 }]}
    >
      <Ionicons
        name={isChecked ? 'checkbox' : 'square-outline'}
        size={squareSize}
        color={themeColors.accent}
        style={{ marginBottom: Math.max(0, (lastLineHeight(fontScale) - squareSize) / 2) }}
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
  value: boolean
  onChange: (value: boolean) => void
  testID?: string
}

export const ToggleRow = ({ label, value, onChange, testID }: ToggleRowProps) => {
  const themeColors = useThemeColors()
  return (
    <View style={styles.toggleRow}>
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]}>
        {label}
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
    alignItems: 'flex-end',
    gap: spacing.card,
    borderWidth,
    borderRadius: radius.card,
    padding: spacing.card,
  },
  toggleRow: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.card,
  },
  label: {
    flex: 1,
    minWidth: 160,
    fontSize: typography.body,
    lineHeight: labelLineHeight,
  },
})
