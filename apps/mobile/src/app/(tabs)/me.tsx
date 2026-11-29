import { Link } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { StyleSheet, Text } from 'react-native'
import { PlaceholderScreen } from '../../components'
import { maxFontSizeMultiplier, minTapTarget, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

// The health data check link exists only in development builds.
const MeScreen = () => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()

  return (
    <PlaceholderScreen titleKey="tabs.me" testID="tabs.me">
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
