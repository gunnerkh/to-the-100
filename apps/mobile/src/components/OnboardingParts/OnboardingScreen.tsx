import type { ReactNode, RefObject } from 'react'
import type { ScrollViewInstance } from 'react-native'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { useOnboarding, useOnboardingNavigation, useThemeColors } from '../../hooks'
import { progressFor, showsStepText, type OnboardingStep } from '../../onboardingFlow'
import { AppText } from './AppText'
import { TextLink } from './Buttons'
import { StatusMessage } from './Disclosure'

type ProgressBarProps = { step: OnboardingStep }

// Thin bar on every screen; the words "Step N of 9" only on screens 1 and 2 (onboarding rules).
const ProgressBar = ({ step }: ProgressBarProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const progress = progressFor(step)
  const label = t('onboarding.progress', progress)

  return (
    <View style={styles.progress}>
      <View
        accessible
        accessibilityRole="progressbar"
        testID="onboarding.progress"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: progress.total, now: progress.step }}
        style={[styles.track, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}
      >
        <View style={[styles.fill, { width: `${(progress.step / progress.total) * 100}%`, backgroundColor: themeColors.accent }]} />
      </View>
      {showsStepText(step) ? <AppText variant="secondary">{label}</AppText> : null}
    </View>
  )
}

export type OnboardingScreenProps = {
  step: OnboardingStep
  title?: string
  children: ReactNode
  // The pinned bottom area: the one primary button and at most one secondary action.
  footer: ReactNode
  scrollRef?: RefObject<ScrollViewInstance | null>
  // Root test ID, `onboarding.<screen>` (docs/qa/e2e.md 4). Skip becomes `<testID>.skip`.
  testID: string
}

// From this text size the footer scrolls with the content instead of being pinned, so large buttons
// never cover the question (design README 7, "Large text").
const largeTextFontScale = 1.5

// Shared layout: progress, Back and Skip (48 pt targets), scrolling content, footer with the one primary
// button. Everything scrolls at 200% text, so nothing is clipped.
export const OnboardingScreen = ({ step, title, children, footer, scrollRef, testID }: OnboardingScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  const { saveError } = useOnboarding()
  const { goBack, skip } = useOnboardingNavigation(step)
  const isFooterPinned = fontScale < largeTextFontScale

  const footerView = (
    <View
      style={[
        styles.footer,
        { paddingBottom: insets.bottom + spacing.card, borderColor: themeColors.surface, backgroundColor: themeColors.background },
      ]}
    >
      {saveError ? <StatusMessage text={t('onboarding.saveError')} /> : null}
      {footer}
    </View>
  )

  return (
    <View testID={testID} style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSide}>{goBack ? <TextLink label={t('common.back')} onPress={goBack} testID="onboarding.back" /> : null}</View>
        <View style={styles.headerSide}>{skip ? <TextLink label={t('common.skip')} onPress={skip} testID={`${testID}.skip`} /> : null}</View>
      </View>
      <ProgressBar step={step} />
      <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled">
        <View style={styles.content}>
          {title ? <AppText variant="title">{title}</AppText> : null}
          {children}
        </View>
        {isFooterPinned ? null : footerView}
      </ScrollView>
      {isFooterPinned ? footerView : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.item,
  },
  headerSide: {
    minHeight: 48,
    justifyContent: 'center',
  },
  progress: {
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.item,
  },
  track: {
    height: 6,
    borderRadius: 3,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
  content: {
    padding: spacing.screenPadding,
    gap: spacing.section,
  },
  footer: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.card,
    gap: spacing.item,
    borderTopWidth: 1,
  },
})
