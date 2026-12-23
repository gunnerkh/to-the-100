import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { checkingLineDelayMs, spacing } from '../../consts'
import { useDelayedFlag, useThemeColors } from '../../hooks'
import { AppText, LoadingLine } from '../OnboardingParts'

// While the app checks whose information this phone holds (other-screens 3, "While the app checks"): the app name on a
// plain background, nothing personal and nothing to tap. Usually too short to notice.
export const AccountCheckingCover = () => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const showsLoading = useDelayedFlag(true, checkingLineDelayMs)
  return (
    <View style={[styles.cover, { backgroundColor: themeColors.background }]} testID="me.accountChecking">
      <AppText variant="question">{t('app.name')}</AppText>
      {showsLoading ? <LoadingLine testID="me.accountChecking.loading" /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  cover: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.section,
    padding: spacing.screenPadding,
  },
})
