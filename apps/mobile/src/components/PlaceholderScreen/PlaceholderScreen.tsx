import type { TranslationKey } from '@tothe100/core-i18n'
import type { ReactNode, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native'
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
    // The top inset is on this view, not inside the scroll view, so scrolled content stops below the transparent
    // status bar (Android edge-to-edge) instead of being drawn over the clock (MF-22).
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView ref={scrollRef} testID={testID} contentContainerStyle={styles.content}>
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
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.screenPadding,
  },
  title: {
    fontSize: typography.screenTitle,
    fontWeight: '700',
  },
})
