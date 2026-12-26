import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, useWindowDimensions, type ViewInstance } from 'react-native'
import { largeTextFontScale, maxFontSizeMultiplier, minTapTarget, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { SmallIcon } from '../SmallIcon'

export type BackButtonProps = {
  onBack: () => void
  // Back stays where it is, in the secondary text colour, and does nothing.
  isBusy?: boolean
  testID?: string
  // Lets a screen move screen-reader focus back to it.
  ref?: Ref<ViewInstance>
}

// The app's one Back (pillar-detail 2.2; looks-2026-12-25, notes.md 20): "‹ Back" at default text, the chevron alone
// from 150%. The screen reader says "Back" in both.
export const BackButton = ({ onBack, isBusy = false, testID, ref }: BackButtonProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const color = isBusy ? themeColors.secondaryText : themeColors.accent

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      accessibilityState={isBusy ? { disabled: true, busy: true } : undefined}
      disabled={isBusy}
      onPress={onBack}
      testID={testID}
      hitSlop={spacing.item}
      style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}
    >
      <SmallIcon name="chevron-back" size={24} color={color} />
      {isLarge ? null : (
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color }]}>
          {t('common.back')}
        </Text>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  back: {
    minHeight: minTapTarget,
    minWidth: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    fontSize: typography.body,
    fontWeight: '600',
  },
})
