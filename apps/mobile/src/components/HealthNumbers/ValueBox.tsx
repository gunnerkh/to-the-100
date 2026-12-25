import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'
import { InputAccessoryView, Keyboard, Platform, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions, type TextInputInstance } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { TextLink } from '../OnboardingParts'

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
  // iOS toolbar "Next field": the box it moves to. Without it the toolbar has only "Done".
  onNextField?: () => void
  // Side by side with another box (blood pressure below 150% text): share the row.
  isInRow?: boolean
  testID: string
}

const valueSize = 28

// One number box (design 4.4): label above, digits at 28 pt with tabular figures, the unit inside at the end. No
// placeholder digits. The phone's own pad, so dictation, VoiceOver and a hardware keyboard all work.
// iOS `number-pad` has no Next or Done key, so on iOS a toolbar above the pad (`InputAccessoryView`) has "Next field" and
// "Done", each 48 pt (design 4.4, case 55). Android uses the pad's own Next. InputAccessoryView is marked deprecated in
// React Native 0.88 (a one-time dev warning) but still works; swap it when React Native ships the replacement.
export const ValueBox = forwardRef<TextInputInstance, ValueBoxProps>(
  (
    { label, value, unitSymbol, unitA11y, keyboardType, isOutlined, onChangeText, onSubmitEditing, returnKeyType, autoFocus, onNextField, isInRow, testID },
    ref,
  ) => {
    const { t } = useTranslation()
    const themeColors = useThemeColors()
    const hasToolbar = Platform.OS === 'ios'
    const toolbarId = `${testID}.toolbar`
    return (
      <View style={[styles.field, isInRow && styles.fieldInRow]}>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]} importantForAccessibility="no" accessibilityElementsHidden>
          {label}
        </Text>
        <View style={[styles.box, { backgroundColor: themeColors.card, borderColor: isOutlined ? themeColors.text : themeColors.border, borderWidth: isOutlined ? 2 : 1 }]}>
          <TextInput
            ref={ref}
            accessibilityLabel={`${label}, ${unitA11y}`}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={onSubmitEditing}
            returnKeyType={returnKeyType}
            keyboardType={keyboardType}
            autoFocus={autoFocus}
            inputAccessoryViewID={hasToolbar ? toolbarId : undefined}
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[styles.input, { color: themeColors.text }]}
            testID={testID}
          />
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.unit, { color: themeColors.secondaryText }]} importantForAccessibility="no" accessibilityElementsHidden>
            {unitSymbol}
          </Text>
        </View>
        {hasToolbar ? (
          // RF-106: React Native also lays the InputAccessoryView out here, in the field, as a screen-wide, toolbar-high
          // view at the top. Its `backgroundColor` painted that view too, which hid the label and the top of a box not
          // in a row. So the colour goes on the toolbar (shown by the keyboard), the in-place view stays clear, and its
          // holder takes no touches. Not clipped or sized 0: React Native then never mounts the toolbar.
          <View pointerEvents="none" style={styles.toolbarHolder} testID={`${toolbarId}.holder`}>
            <InputAccessoryView nativeID={toolbarId}>
              <View style={[styles.toolbar, { borderColor: themeColors.divider, backgroundColor: themeColors.background }]}>
                {onNextField ? <TextLink label={t('healthNumbers.nextField')} onPress={onNextField} testID={`${toolbarId}.next`} /> : <View />}
                <TextLink label={t('common.done')} onPress={() => Keyboard.dismiss()} testID={`${toolbarId}.done`} />
              </View>
            </InputAccessoryView>
          </View>
        ) : null}
      </View>
    )
  },
)

ValueBox.displayName = 'ValueBox'

const styles = StyleSheet.create({
  field: {
    gap: spacing.item,
  },
  fieldInRow: {
    flex: 1,
  },
  label: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
    fontWeight: '600',
  },
  box: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingHorizontal: spacing.card,
    borderRadius: radius.answer,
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
  toolbarHolder: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
    borderTopWidth: 1,
  },
})
