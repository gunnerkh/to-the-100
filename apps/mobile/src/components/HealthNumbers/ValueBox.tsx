import { forwardRef } from 'react'
import { StyleSheet, Text, TextInput, View, type KeyboardTypeOptions, type TextInputInstance } from 'react-native'
import { maxFontSizeMultiplier, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type ValueBoxProps = {
  label: string
  value: string
  unitSymbol: string
  // The unit in words for the screen reader ("millimetres of mercury").
  unitA11y: string
  keyboardType: KeyboardTypeOptions
  // A 2 pt neutral outline when a check names this box (design 4.7); never red.
  isOutlined: boolean
  onChangeText: (text: string) => void
  onSubmitEditing?: () => void
  returnKeyType?: 'next' | 'done'
  autoFocus?: boolean
  testID: string
}

const valueSize = 28

// One number box (design 4.4): label above, digits at 28 pt with tabular figures, the unit inside at the end. No
// placeholder digits. The phone's own pad, so dictation, VoiceOver and a hardware keyboard all work.
export const ValueBox = forwardRef<TextInputInstance, ValueBoxProps>(
  ({ label, value, unitSymbol, unitA11y, keyboardType, isOutlined, onChangeText, onSubmitEditing, returnKeyType, autoFocus, testID }, ref) => {
    const themeColors = useThemeColors()
    return (
      <View style={styles.field}>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]} importantForAccessibility="no" accessibilityElementsHidden>
          {label}
        </Text>
        <View style={[styles.box, { borderColor: isOutlined ? themeColors.text : themeColors.border, borderWidth: isOutlined ? 2 : 1 }]}>
          <TextInput
            ref={ref}
            accessibilityLabel={`${label}, ${unitA11y}`}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={onSubmitEditing}
            returnKeyType={returnKeyType}
            keyboardType={keyboardType}
            autoFocus={autoFocus}
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[styles.input, { color: themeColors.text }]}
            testID={testID}
          />
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.unit, { color: themeColors.secondaryText }]} importantForAccessibility="no" accessibilityElementsHidden>
            {unitSymbol}
          </Text>
        </View>
      </View>
    )
  },
)

ValueBox.displayName = 'ValueBox'

const styles = StyleSheet.create({
  field: {
    flexGrow: 1,
    flexBasis: 140,
    gap: spacing.item,
  },
  label: {
    fontSize: typography.body,
    lineHeight: typography.body * 1.3,
    fontWeight: '600',
  },
  box: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingHorizontal: spacing.card,
    borderRadius: radius.button,
  },
  input: {
    flex: 1,
    minHeight: 60,
    fontSize: valueSize,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontSize: typography.secondary,
  },
})
