import type { TranslationKey } from '@tothe100/core-i18n'
import type { ReactNode, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, Text, type ScrollViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { maxFontSizeMultiplier, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type PlaceholderScreenProps = {
  titleKey: TranslationKey
  // Screen test ID, `<feature>.<screen>` (docs/qa/e2e.md). The title gets `<feature>.<screen>.title`.
  testID: `${string}.${string}`
  children?: ReactNode
  // Lets a screen scroll to one of its rows (Me: the Export row when the delete screens' link lands there).
  scrollRef?: Ref<ScrollViewInstance>
}

// Temporary tab content: only the translated screen title, until each feature package ships its screen.
export const PlaceholderScreen = ({ titleKey, testID, children, scrollRef }: PlaceholderScreenProps) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const themeColors = useThemeColors()

  return (
    <ScrollView
      ref={scrollRef}
      testID={testID}
      style={{ backgroundColor: themeColors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.screenPadding }]}
    >
      <Text
        accessibilityRole="header"
        testID={`${testID}.title`}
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
