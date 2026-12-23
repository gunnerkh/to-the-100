import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, LoadingLine, LoadingLineRoom } from '../OnboardingParts'
import { CoverNeedHelpLink } from './CoverNeedHelpLink'

export type AccountCheckingCoverProps = {
  /** The check takes longer than `checkingLineDelayMs`: "Loading…" and Need help? show. */
  isSlow: boolean
  /** Need help was opened from here and is closed again. */
  isBackFromNeedHelp: boolean
  onNeedHelp: () => void
}

// While the app checks whose information this phone holds (other-screens 3, "While the app checks"): the app name on a
// plain background and nothing personal. Usually too short to notice; Need help? never waits for the answer (RF-135).
export const AccountCheckingCover = ({ isSlow, isBackFromNeedHelp, onNeedHelp }: AccountCheckingCoverProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.cover, { backgroundColor: themeColors.background, paddingTop: insets.top }]} testID="me.accountChecking">
      <View style={styles.content}>
        <AppText variant="question">{t('app.name')}</AppText>
        {isSlow ? <LoadingLine testID="me.accountChecking.loading" isSilent={isBackFromNeedHelp} /> : <LoadingLineRoom />}
      </View>
      <CoverNeedHelpLink isShown={isSlow} takesFocus={isBackFromNeedHelp} onPress={onNeedHelp} testID="me.accountChecking.needHelp" />
    </View>
  )
}

const styles = StyleSheet.create({
  cover: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.section,
    padding: spacing.screenPadding,
  },
})
