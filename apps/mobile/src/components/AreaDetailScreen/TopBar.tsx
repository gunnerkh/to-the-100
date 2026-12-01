import Ionicons from '@expo/vector-icons/Ionicons'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { largeTextFontScale, maxFontSizeMultiplier, minTapTarget, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type TopBarProps = {
  onBack: () => void
  testID: string
}

// Pushed screens without the tab bar (pillar-detail 2.2): "‹ Back" at default text, the chevron alone from 150%.
// The screen reader says "Back" in both.
export const TopBar = ({ onBack, testID }: TopBarProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  const isLarge = fontScale >= largeTextFontScale

  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        onPress={onBack}
        testID={testID}
        hitSlop={spacing.item}
        style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Ionicons name="chevron-back" size={24} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
        {isLarge ? null : (
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.accent }]}>
            {t('common.back')}
          </Text>
        )}
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
  },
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
