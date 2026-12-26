import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { deletingLineDelayMs, spacing } from '../../consts'
import { useAnnounceOnShow, useDelayedFlag, useThemeColors } from '../../hooks'
import { HareLogo } from '../Drawings'
import { AppText, LoadingLine, PrimaryButton, SecondaryButton, TextLink } from '../OnboardingParts'
import { CoverNeedHelpLink } from './CoverNeedHelpLink'

type CoverAction = { label: string; onPress: () => void; testID: string }

export type CoverRetryViewProps = {
  title: string
  /** A blank line starts a new paragraph, which a screen reader reads separately. */
  body: string
  /** The body is part of what the title announces, for a title that doesn't say enough by itself. */
  readsBodyWithTitle?: boolean
  /** Opening also says the first paragraph, which stays outside the title. */
  saysFirstParagraph?: boolean
  /** "Try again" is running: the screen stays, further taps are ignored. */
  isRetrying: boolean
  onTryAgain: () => void
  /** Another way on (RF-191): it is the primary button then, with "Try again" as a link under it, or `secondButton` instead. */
  main?: CoverAction
  secondButton?: CoverAction
  onNeedHelp: () => void
  /** Need help was opened from here and is closed again: focus returns to its link, and the title isn't said again. */
  isBackFromNeedHelp?: boolean
  testID: string
}

// A cover with one way on, "Try again" (or `main` and a second action), and Need help? (other-screens 3). Laid out as the app lock screen, with no name,
// account or anything saved.
export const CoverRetryView = ({ title, body, readsBodyWithTitle = false, saysFirstParagraph = false, isRetrying, onTryAgain, main, secondButton, onNeedHelp, isBackFromNeedHelp = false, testID }: CoverRetryViewProps) => {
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
  const paragraphs = body.split('\n\n')
  const announced = readsBodyWithTitle ? `${title}\n${body}` : saysFirstParagraph ? `${title}\n${paragraphs[0]}` : title
  useAnnounceOnShow(titleRef, isBackFromNeedHelp && failedRetries === 0 ? null : announced, failedRetries)

  const tryAgain: CoverAction = { label: t('common.tryAgain'), onPress: onTryAgain, testID: `${testID}.tryAgain` }
  const primary = main ?? tryAgain
  const unlessRetrying = (action: () => void) => () => {
    if (!isRetrying) action()
  }

  const bodyText = (
    <View style={styles.paragraphs} testID={`${testID}.body`}>
      {paragraphs.map((paragraph, index) => (
        // Android says it through the live region, after the title that has focus; iOS through the announcement.
        <View key={paragraph} accessibilityLiveRegion={saysFirstParagraph && index === 0 ? 'polite' : 'none'}>
          <AppText>{paragraph}</AppText>
        </View>
      ))}
    </View>
  )
  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]} testID={testID}>
      <ScrollView testID={`${testID}.scroll`} contentContainerStyle={[styles.content, { paddingTop: spacing.section, paddingBottom: spacing.section }]}>
        <View style={styles.column}>
          <HareLogo testID={`${testID}.logo`} />
          <View ref={titleRef} accessible accessibilityRole="header" style={styles.column} testID={`${testID}.heading`}>
            <AppText variant="title" testID={`${testID}.title`}>
              {title}
            </AppText>
            {readsBodyWithTitle ? bodyText : null}
          </View>
          {readsBodyWithTitle ? null : bodyText}
          <PrimaryButton label={primary.label} onPress={unlessRetrying(primary.onPress)} testID={primary.testID} />
          {secondButton ? <SecondaryButton label={secondButton.label} onPress={unlessRetrying(secondButton.onPress)} testID={secondButton.testID} /> : null}
          {main && !secondButton ? <TextLink label={tryAgain.label} onPress={unlessRetrying(tryAgain.onPress)} testID={tryAgain.testID} /> : null}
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
  paragraphs: {
    gap: spacing.card,
  },
})
