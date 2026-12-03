import Ionicons from '@expo/vector-icons/Ionicons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { maxFontSizeMultiplier, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type ChoiceRowProps = {
  label: string
  // The second line: the date under "Today", or the helper under a stop answer. Wraps on its own line.
  detail?: string
  // Radio rows (the setup's answers) show a tick and a heavier border when chosen; button rows never are.
  role: 'radio' | 'button'
  isSelected?: boolean
  onPress: () => void
  testID: string
}

// A full-width answer, 56 pt or more, growing with the text (quit-plan 8). Chosen: a tick, a 3 pt border and a tint,
// never colour alone (9). The screen reader reads the label, then the detail, as one element.
export const ChoiceRow = ({ label, detail, role, isSelected = false, onPress, testID }: ChoiceRowProps) => {
  const themeColors = useThemeColors()
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityState={role === 'radio' ? { selected: isSelected } : undefined}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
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
      <View style={styles.text}>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]}>
          {label}
        </Text>
        {detail ? (
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.detail, { color: themeColors.secondaryText }]}>
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
    borderRadius: radius.button,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontSize: typography.body,
    lineHeight: typography.body * 1.3,
    fontWeight: '600',
  },
  detail: {
    fontSize: typography.secondary,
    lineHeight: typography.secondary * 1.4,
  },
})
