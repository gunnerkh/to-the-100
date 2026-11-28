import type { TranslationKey } from '@tothe100/core-i18n'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { maxFontSizeMultiplier, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type PlaceholderScreenProps = {
  titleKey: TranslationKey
  children?: ReactNode
}

// Temporary tab content: only the translated screen title, until each feature package ships its screen.
export const PlaceholderScreen = ({ titleKey, children }: PlaceholderScreenProps) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const themeColors = useThemeColors()

  return (
    <ScrollView
      style={{ backgroundColor: themeColors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.screenPadding }]}
    >
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        style={[styles.title, { color: themeColors.text }]}
      >
        {t(titleKey)}
      </Text>
      {children}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.screenPadding,
  },
  title: {
    fontSize: typography.screenTitle,
    fontWeight: '700',
  },
})
