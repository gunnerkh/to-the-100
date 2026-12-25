import Ionicons from '@expo/vector-icons/Ionicons'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View, type ViewInstance } from 'react-native'
import { largestTextFontScale, lineHeights, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { SnapItem } from '../../snapItems'
import { busyState } from '../OnboardingParts'
import { itemA11yLabel, itemDetail, itemTitle } from './snapText'

export type ItemChipProps = {
  item: SnapItem
  index: number
  fontScale: number
  // While the log is saving: no taps, and the controls in quiet colours, as the buttons under the list.
  isBusy: boolean
  onChange: () => void
  onRemove: () => void
  onUndo: () => void
  // Focus moves to Undo after a remove (snap-confirm 4.5).
  undoRef?: RefObject<ViewInstance | null>
}

// One item = one wide chip, at least 56 pt tall (snap-confirm 4). "Not sure" is a dashed border, a "?" icon and
// words, never colour (4.3). At 200% text the two controls move to their own row under the text (4.2).
export const ItemChip = ({ item, index, fontScale, isBusy, onChange, onRemove, onUndo, undoRef }: ItemChipProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const title = itemTitle(t, item)
  const testID = `snap.confirm.item.${index}`
  const controlColor = isBusy ? themeColors.secondaryText : themeColors.accent
  const busyProps = isBusy ? { accessibilityState: busyState, disabled: true } : undefined

  if (item.removed) {
    return (
      <View style={[styles.removedRow, { backgroundColor: themeColors.card }]} testID={`${testID}.removed`}>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.detail, styles.removedText, { color: themeColors.secondaryText }]}>
          {t('snap.item.removed', { name: title })}
        </Text>
        <Pressable
          ref={undoRef}
          accessibilityRole="button"
          accessibilityLabel={t('snap.item.undoA11yLabel', { name: title })}
          onPress={onUndo}
          {...busyProps}
          testID={`${testID}.undo`}
          style={({ pressed }) => [styles.textButton, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.buttonText, { color: controlColor }]}>
            {t('snap.item.undo')}
          </Text>
        </Pressable>
      </View>
    )
  }

  const detail = itemDetail(t, item, i18n.language)
  const isLarge = fontScale >= largestTextFontScale
  const controls = (
    <View style={[styles.controls, isLarge && styles.controlsBelow]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('snap.item.changeA11yLabel', { name: title })}
        onPress={onChange}
        {...busyProps}
        testID={`${testID}.change`}
        style={({ pressed }) => [styles.textButton, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.buttonText, { color: controlColor }]}>
          {t('snap.item.change')}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('snap.item.removeA11yLabel', { name: title })}
        onPress={onRemove}
        {...busyProps}
        testID={`${testID}.remove`}
        style={({ pressed }) => [isLarge ? styles.textButton : styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
      >
        {isLarge ? (
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.buttonText, { color: controlColor }]}>
            {t('snap.item.remove')}
          </Text>
        ) : (
          <Ionicons name="close" size={26} color={controlColor} accessibilityElementsHidden importantForAccessibility="no" />
        )}
      </Pressable>
    </View>
  )

  return (
    <View
      style={[
        styles.chip,
        { borderColor: themeColors.border, backgroundColor: themeColors.card, borderStyle: item.notSure ? 'dashed' : 'solid' },
        isLarge && styles.chipLarge,
      ]}
      testID={testID}
    >
      {/* Tapping the text opens the editor too (4.2). */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={itemA11yLabel(t, item, i18n.language)}
        onPress={onChange}
        {...busyProps}
        testID={`${testID}.text`}
        style={styles.text}
      >
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.title, { color: themeColors.text }]}>
          {title}
        </Text>
        {item.notSure ? (
          <View style={styles.unsureRow} testID={`${testID}.notSure`}>
            <Ionicons name="help-circle-outline" size={18} color={themeColors.text} accessibilityElementsHidden importantForAccessibility="no" />
            <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.detail, styles.unsureText, { color: themeColors.text }]}>
              {t('snap.item.unsure')}
            </Text>
          </View>
        ) : null}
        {detail ? (
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.detail, { color: themeColors.secondaryText }]}>
            {detail}
          </Text>
        ) : null}
      </Pressable>
      {controls}
    </View>
  )
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 56,
    borderWidth: 2,
    borderRadius: radius.card,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  chipLarge: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  text: {
    flex: 1,
    minHeight: minTapTarget,
    justifyContent: 'center',
    gap: 2,
  },
  title: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
    fontWeight: '600',
  },
  detail: {
    fontSize: typography.secondary,
    lineHeight: lineHeights.secondary,
  },
  unsureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  unsureText: {
    flexShrink: 1,
    fontWeight: '600',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  controlsBelow: {
    justifyContent: 'flex-start',
  },
  textButton: {
    minHeight: minTapTarget,
    minWidth: minTapTarget,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.item,
  },
  iconButton: {
    width: minTapTarget,
    height: minTapTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    fontSize: typography.body,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  removedRow: {
    minHeight: 56,
    borderRadius: radius.card,
    paddingHorizontal: spacing.card,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    gap: spacing.item,
  },
  removedText: {
    flexShrink: 1,
  },
})
