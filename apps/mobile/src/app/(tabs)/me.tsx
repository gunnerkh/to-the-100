import Ionicons from '@expo/vector-icons/Ionicons'
import { Link, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text } from 'react-native'
import { PlaceholderScreen } from '../../components'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

// Me is still a placeholder. "Need help?" is already here, as the first row (need-help.md 2: row 2, under the
// name and plan, which don't exist yet). The health data check link exists only in development builds.
const MeScreen = () => {
  const { t } = useTranslation()
  const router = useRouter()
  const themeColors = useThemeColors()

  return (
    <PlaceholderScreen titleKey="tabs.me" testID="tabs.me">
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/need-help')}
        testID="tabs.me.needHelp"
        style={({ pressed }) => [styles.row, { borderColor: themeColors.border, opacity: pressed ? 0.7 : 1 }]}
      >
        {/* An open hand, not a cross, heart monitor or siren (need-help.md 2). */}
        <Ionicons name="hand-left-outline" size={24} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowText, { color: themeColors.text }]}>
          {t('help.link')}
        </Text>
      </Pressable>
      {__DEV__ ? (
        <Link href="/debug/health" accessibilityRole="link" style={styles.link}>
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.linkText, { color: themeColors.accent }]}>
            {t('debugHealth.openLink')}
          </Text>
        </Link>
      ) : null}
    </PlaceholderScreen>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTapTarget,
    marginTop: spacing.section,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
    borderWidth: 1,
    borderRadius: radius.card,
  },
  rowText: {
    flex: 1,
    fontSize: typography.body,
  },
  link: {
    minHeight: minTapTarget,
    marginTop: spacing.section,
    paddingVertical: spacing.item,
  },
  linkText: {
    fontSize: typography.body,
    textDecorationLine: 'underline',
  },
})

export default MeScreen
