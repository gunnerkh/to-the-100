import Ionicons from '@expo/vector-icons/Ionicons'
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type ConsentCheckboxProps = {
  label: string
  isChecked: boolean
  onToggle: () => void
  testID?: string
}

// Starts unticked; never pre-ticked (compliance 3.3). The whole row is the 48 pt target.
export const ConsentCheckbox = ({ label, isChecked, onToggle, testID }: ConsentCheckboxProps) => {
  const themeColors = useThemeColors()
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
        size={30}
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
    alignItems: 'flex-start',
    gap: spacing.card,
    borderWidth: 1,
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
    lineHeight: typography.body * 1.4,
  },
})
