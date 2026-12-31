import type { ReactNode, RefObject } from 'react'
import type { LayoutChangeEvent, ScrollViewInstance, ViewInstance } from 'react-native'
import { useTranslation } from 'react-i18next'
import { BackHandler, KeyboardAvoidingView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { useFocusEffect, useNavigation, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useOnboarding, useOnboardingNavigation, useReadOnShow, useThemeColors } from '../../hooks'
import { onboardingSteps, previousStep, progressFor, showsStepText, stepInsteadOf, stepPaths, type OnboardingStep, type Progress } from '../../onboardingFlow'
import { FieldScrollView } from '../FieldScrollView'
import { BackButton } from '../TopBar'
import { AnswerHeightContext, setupAnswerHeight } from './AnswerButton'
import { AppText } from './AppText'
import { TextLink } from './Buttons'
import { StatusMessage } from './Disclosure'
import { ProgressBar } from './ProgressBar'

type SetupProgressProps = { progress: Progress; showsText: boolean }

// Thin bar on every numbered screen; the words "Step N of 9" only on screens 1 and 2 (onboarding rules).
const SetupProgress = ({ progress, showsText }: SetupProgressProps) => {
  const { t } = useTranslation()
  const label = t('onboarding.progress', progress)
  // Spoken separately, so "3/9" is never read out as "3 slash 9".
  const spokenLabel = t('onboarding.progressA11yLabel', progress)

  return (
    <View style={styles.progress}>
      <ProgressBar
        accessible
        accessibilityRole="progressbar"
        testID="onboarding.progress"
        accessibilityLabel={spokenLabel}
        accessibilityValue={{ min: 0, max: progress.total, now: progress.step }}
        share={progress.step / progress.total}
      />
      {showsText ? (
        <AppText variant="secondary" accessibilityLabel={spokenLabel}>
          {label}
        </AppText>
      ) : null}
    </View>
  )
}

export type OnboardingFrameProps = {
  title?: string
  // The title with its line breaks (japaneseBreaks.ts), for drawing only.
  drawnTitle?: string
  // For a title whose longest word wouldn't fit at 200%.
  titleMaxScale?: number
  // In Skip's place, on a screen without one: the language button on screen 1.
  headerEnd?: ReactNode
  // A picture above the title.
  drawing?: ReactNode
  children: ReactNode
  // The pinned bottom area: the one primary button and at most one secondary action.
  footer: ReactNode
  scrollRef?: RefObject<ScrollViewInstance | null>
  // The content from the start of the scroll, for measuring against it.
  contentRef?: RefObject<ViewInstance | null>
  onScrollLayout?: (event: LayoutChangeEvent) => void
  // The screen says itself that saving failed, so "Your last answer wasn't saved" stays away (RF-180).
  hidesSaveError?: boolean
  // On iPhone (RF-186). 'wait': the screen may still say it itself. 'never': it did, so the next pages are silent too.
  saveErrorReading?: 'now' | 'wait' | 'never'
  // Root test ID, `onboarding.<screen>` (docs/qa/e2e.md 4). Skip becomes `<testID>.skip`.
  testID: string
  progress?: SetupProgressProps
  onBack?: () => void
  onSkip?: () => void
  // A sign-in is running: Back, Skip and Android Back do nothing.
  isBusy?: boolean
}

// `onSkip` replaces the step's own Skip, for a step that may be the last one.
export type OnboardingScreenProps = Omit<OnboardingFrameProps, 'progress' | 'onBack'> & { step: OnboardingStep }

// From this text size the footer scrolls with the content instead of being pinned, so large buttons
// never cover the question (design README 7, "Large text").
const largeTextFontScale = 1.5
export const doesFooterScroll = (fontScale: number): boolean => fontScale >= largeTextFontScale

// A numbered onboarding screen. A health page without an agreement that counts opens the step where setup would reopen (RF-248).
export const OnboardingScreen = (props: OnboardingScreenProps) => {
  const { answers, healthConsent } = useOnboarding()
  const instead = stepInsteadOf(props.step, healthConsent, answers.alcohol)
  return instead ? <OpenInstead step={instead} before={previousStep(props.step, healthConsent, answers.alcohol)} /> : <StepScreen {...props} />
}

// `dismissTo` goes back to a page when it is under this one, so Back doesn't pass it again; otherwise it replaces this one.
// `before`: the last page still asked before this one. A later page opens on top of it, without the pages between. When
// this page came up with the swipe back or Android's Back, the person was going there.
const OpenInstead = ({ step, before }: { step: OnboardingStep; before: OnboardingStep | null }) => {
  const router = useRouter()
  const navigation = useNavigation()
  const [wasUnderAnother] = useState(() => !navigation.isFocused())
  const isLater = before !== null && onboardingSteps.indexOf(step) > onboardingSteps.indexOf(before)
  useFocusEffect(
    useCallback(() => {
      if (!isLater) {
        router.dismissTo(stepPaths[step])
        return
      }
      router.dismissTo(stepPaths[before])
      if (!wasUnderAnother) router.push(stepPaths[step])
    }, [before, isLater, router, step, wasUnderAnother]),
  )
  return null
}

// The step follows the focused screen, so the system back gesture and
// Android back keep the saved step right, not only the Back link.
const StepScreen = ({ step, onSkip, ...frame }: OnboardingScreenProps) => {
  const { currentStep, goToStep, healthConsent } = useOnboarding()
  const { goBack, skip } = useOnboardingNavigation(step)
  // Read through a ref so the effect runs on focus only, not when Next changes the step on the way out.
  const currentStepRef = useRef(currentStep)
  currentStepRef.current = currentStep

  useFocusEffect(
    useCallback(() => {
      if (currentStepRef.current !== step) goToStep(step)
    }, [goToStep, step]),
  )

  return (
    <AnswerHeightContext value={setupAnswerHeight}>
      <OnboardingFrame
        {...frame}
        progress={{ progress: progressFor(step, healthConsent), showsText: showsStepText(step) }}
        onBack={goBack}
        onSkip={onSkip ?? skip}
      />
    </AnswerHeightContext>
  )
}

// Shared layout: progress, Back and Skip (48 pt targets), scrolling content, footer with the one primary
// button. Everything scrolls at 200% text, so nothing is clipped. With the keyboard open the screen ends above it, footer
// included, so the last field and button can be scrolled into view (RF-141). `padding` on Android too: our window reaches
// under the keyboard there, and where Android does make it smaller, the padding comes out as 0.
export const OnboardingFrame = ({ title, drawnTitle = title, titleMaxScale, headerEnd, drawing, children, footer, scrollRef, contentRef, onScrollLayout, hidesSaveError = false, saveErrorReading = 'now', testID, progress, onBack, onSkip, isBusy = false }: OnboardingFrameProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  const { saveError, saveErrorNotice } = useOnboarding()
  // Here and not in `StatusMessage`, which isn't there while the message is hidden.
  useReadOnShow(saveError && saveErrorReading !== 'wait' ? t('onboarding.saveError') : null, { notice: saveErrorNotice, isSilent: saveErrorReading === 'never' })
  const isFooterPinned = !doesFooterScroll(fontScale)

  useEffect(() => {
    if (!isBusy) return undefined
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true)
    return () => subscription.remove()
  }, [isBusy])

  const footerView = (
    <View
      style={[
        styles.footer,
        { paddingBottom: insets.bottom + spacing.card, borderColor: themeColors.divider, backgroundColor: themeColors.background },
      ]}
    >
      {saveError && !hidesSaveError ? <StatusMessage isSilent text={t('onboarding.saveError')} /> : null}
      {footer}
    </View>
  )

  return (
    <KeyboardAvoidingView behavior="padding" testID={testID} style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSide}>{onBack ? <BackButton onBack={onBack} testID="onboarding.back" isBusy={isBusy} /> : null}</View>
        <View style={styles.headerSide}>{onSkip ? <TextLink label={t('common.skip')} onPress={onSkip} testID={`${testID}.skip`} isBusy={isBusy} /> : headerEnd}</View>
      </View>
      {progress ? <SetupProgress {...progress} /> : null}
      <FieldScrollView scrollRef={scrollRef} onLayout={onScrollLayout} testID={`${testID}.scroll`}>
        <View ref={contentRef} collapsable={false} style={[styles.content, onBack && !progress && styles.contentUnderBack]}>
          {drawing}
          {title ? (
            <AppText variant="title" maxScale={titleMaxScale} accessibilityLabel={drawnTitle === title ? undefined : title}>
              {drawnTitle}
            </AppText>
          ) : null}
          {children}
        </View>
        {isFooterPinned ? null : footerView}
      </FieldScrollView>
      {isFooterPinned ? footerView : null}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingStart: spacing.screenPadding,
    paddingEnd: spacing.item,
  },
  headerSide: {
    flexShrink: 1,
    minHeight: 48,
    justifyContent: 'center',
  },
  progress: {
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.item,
  },
  content: {
    padding: spacing.screenPadding,
    gap: spacing.section,
  },
  // Nothing between Back and the title.
  contentUnderBack: {
    paddingTop: spacing.item,
  },
  footer: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.card,
    gap: spacing.item,
    borderTopWidth: 1,
  },
})
