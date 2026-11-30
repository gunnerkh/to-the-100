import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View } from 'react-native'
import { maxFontSizeMultiplier, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText } from '../OnboardingParts'

// "AI" tag + "AI read this. Check it looks right." Always first under the title, bordered, never truncated
// (snap-confirm 1.2 and 3, glossary G48).
export const AiLabel = ({ testID }: { testID: string }) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <View style={[styles.box, { borderColor: themeColors.border }]} testID={testID} accessible accessibilityLabel={t('snap.aiLabel')}>
      <View style={[styles.tag, { backgroundColor: themeColors.selectedBackground }]}>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.tagText, { color: themeColors.text }]}>
          {t('snap.aiTag')}
        </Text>
      </View>
      <View style={styles.text}>
        <AppText>{t('snap.aiLabel')}</AppText>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.item,
  },
  tag: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  tagText: {
    fontSize: typography.secondary,
    fontWeight: '700',
  },
  text: {
    flex: 1,
  },
})
