import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { deletingLineDelayMs, spacing } from '../../consts'
import { useAnnounceOnShow, useDelayedFlag, useThemeColors } from '../../hooks'
import { AppText, LoadingLine, PrimaryButton } from '../OnboardingParts'
import { CoverNeedHelpLink } from './CoverNeedHelpLink'

export type CoverRetryViewProps = {
  title: string
  body: string
  /** The body is part of what the title announces, for a title that doesn't say enough by itself. */
  readsBodyWithTitle?: boolean
  /** "Try again" is running: the screen stays, further taps are ignored. */
  isRetrying: boolean
  onTryAgain: () => void
  onNeedHelp: () => void
  /** Need help was opened from here and is closed again: focus returns to its link, and the title isn't said again. */
  isBackFromNeedHelp?: boolean
  testID: string
}

// A cover with one way on, "Try again", and Need help? (other-screens 3). Laid out as the app lock screen, with no name,
// account or anything saved.
export const CoverRetryView = ({ title, body, readsBodyWithTitle = false, isRetrying, onTryAgain, onNeedHelp, isBackFromNeedHelp = false, testID }: CoverRetryViewProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const titleRef = useRef<ViewInstance | null>(null)
  const showsLoading = useDelayedFlag(isRetrying, deletingLineDelayMs)

  // A retry that ended here is said again: nothing else on the screen changes.
  const [failedRetries, setFailedRetries] = useState(0)
  const wasRetrying = useRef(isRetrying)
  useEffect(() => {
    if (wasRetrying.current && !isRetrying) setFailedRetries((count) => count + 1)
    wasRetrying.current = isRetrying
  }, [isRetrying])
  const announced = readsBodyWithTitle ? `${title}\n${body}` : title
  useAnnounceOnShow(titleRef, isBackFromNeedHelp && failedRetries === 0 ? null : announced, failedRetries)

  const bodyText = <AppText testID={`${testID}.body`}>{body}</AppText>
  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]} testID={testID}>
      <ScrollView testID={`${testID}.scroll`} contentContainerStyle={[styles.content, { paddingTop: spacing.section, paddingBottom: spacing.section }]}>
        <View style={styles.column}>
          <AppText variant="secondary">{t('app.name')}</AppText>
          <View ref={titleRef} accessible accessibilityRole="header" style={styles.column} testID={`${testID}.heading`}>
            <AppText variant="title" testID={`${testID}.title`}>
              {title}
            </AppText>
            {readsBodyWithTitle ? bodyText : null}
          </View>
          {readsBodyWithTitle ? null : bodyText}
          <PrimaryButton
            label={t('common.tryAgain')}
            onPress={() => {
              if (!isRetrying) onTryAgain()
            }}
            testID={`${testID}.tryAgain`}
          />
          {showsLoading ? <LoadingLine testID={`${testID}.loading`} /> : null}
        </View>
      </ScrollView>
      <CoverNeedHelpLink isShown takesFocus={isBackFromNeedHelp} onPress={onNeedHelp} testID={`${testID}.needHelp`} />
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
