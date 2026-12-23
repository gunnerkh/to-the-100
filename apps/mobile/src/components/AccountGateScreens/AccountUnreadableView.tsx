import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { deletingLineDelayMs, spacing } from '../../consts'
import { useAnnounceOnShow, useDelayedFlag, useThemeColors } from '../../hooks'
import { AppText, LoadingLine, PrimaryButton } from '../OnboardingParts'
import { CoverNeedHelpLink } from './CoverNeedHelpLink'

export type AccountUnreadableViewProps = {
  /** "Try again" is running: the screen stays, further taps are ignored. */
  isRetrying: boolean
  onTryAgain: () => void
  onNeedHelp: () => void
  /** Need help was opened from here and is closed again: focus returns to its link, and the title isn't said again. */
  isBackFromNeedHelp?: boolean
}

// "To-the-100 can't open right now" (other-screens 3, RF-126): the phone can't tell whose information it holds. Laid out
// as the app lock screen, with no name, account or anything saved.
export const AccountUnreadableView = ({ isRetrying, onTryAgain, onNeedHelp, isBackFromNeedHelp = false }: AccountUnreadableViewProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const titleRef = useRef<ViewInstance | null>(null)
  const showsLoading = useDelayedFlag(isRetrying, deletingLineDelayMs)
  const title = t('account.unreadable.title')

  // A retry that ended here is said again: nothing else on the screen changes.
  const [failedRetries, setFailedRetries] = useState(0)
  const wasRetrying = useRef(isRetrying)
  useEffect(() => {
    if (wasRetrying.current && !isRetrying) setFailedRetries((count) => count + 1)
    wasRetrying.current = isRetrying
  }, [isRetrying])
  useAnnounceOnShow(titleRef, isBackFromNeedHelp && failedRetries === 0 ? null : title, failedRetries)

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]} testID="me.accountUnreadable">
      <ScrollView testID="me.accountUnreadable.scroll" contentContainerStyle={[styles.content, { paddingTop: spacing.section, paddingBottom: spacing.section }]}>
        <View style={styles.column}>
          <AppText variant="secondary">{t('app.name')}</AppText>
          <View ref={titleRef} accessible accessibilityRole="header">
            <AppText variant="title" testID="me.accountUnreadable.title">
              {title}
            </AppText>
          </View>
          <AppText testID="me.accountUnreadable.body">{t('account.unreadable.body')}</AppText>
          <PrimaryButton
            label={t('common.tryAgain')}
            onPress={() => {
              if (!isRetrying) onTryAgain()
            }}
            testID="me.accountUnreadable.tryAgain"
          />
          {showsLoading ? <LoadingLine testID="me.accountUnreadable.loading" /> : null}
        </View>
      </ScrollView>
      <CoverNeedHelpLink isShown takesFocus={isBackFromNeedHelp} onPress={onNeedHelp} testID="me.accountUnreadable.needHelp" />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.screenPadding,
  },
  column: {
    alignItems: 'center',
    gap: spacing.section,
  },
})
