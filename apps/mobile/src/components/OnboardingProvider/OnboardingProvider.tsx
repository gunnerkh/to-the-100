import { useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { OnboardingContext, useAnnounceOnShow, useOnboarding, useOnboardingState, useOptionalAppLock, useThemeColors, useWipeState, type OnboardingServices } from '../../hooks'
import type { OnboardingStore } from '../../onboardingStore'
import { AppText, PrimaryButton } from '../OnboardingParts'

export type OnboardingProviderProps = {
  openStore: () => Promise<OnboardingStore>
  services: OnboardingServices
  children: ReactNode
}

export const OnboardingProvider = ({ openStore, services, children }: OnboardingProviderProps) => {
  const value = useOnboardingState(openStore, services)
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>
}

type CenteredProps = { children: ReactNode; testID: string }

const Centered = ({ children, testID }: CenteredProps) => {
  const themeColors = useThemeColors()
  return (
    <View testID={testID} accessibilityLiveRegion="polite" style={[styles.centered, { backgroundColor: themeColors.background }]}>
      {children}
    </View>
  )
}

// Shown while the encrypted database opens: a spinner always with words (design README 7).
export const OnboardingLoadingView = () => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <Centered testID="onboarding.loading">
      <ActivityIndicator color={themeColors.accent} />
      <AppText>{t('common.loading')}</AppText>
    </Centered>
  )
}

// The database could not be opened (for example SQLCipher missing): say what happened and offer a retry. A failure the app
// knows the reason of has its own screen over this one (failedStart.ts).
// `onRetry`: when it was other answers that couldn't be read.
export const OnboardingStorageErrorView = ({ onRetry }: { onRetry?: () => void }) => {
  const { t } = useTranslation()
  const { retry } = useOnboarding()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const titleRef = useRef<ViewInstance | null>(null)
  const title = t('onboarding.storageError.title')
  // Under the account gate's cover or app lock it stays silent, or two screens would speak.
  const appLock = useOptionalAppLock()?.snapshot
  const isUnderCover = useWipeState().failedMode !== null || appLock?.isLocked === true || appLock?.isCovered === true
  useAnnounceOnShow(titleRef, isUnderCover ? null : title, true)
  return (
    <View testID="onboarding.storageError" style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScrollView testID="onboarding.storageError.scroll" contentContainerStyle={styles.scrolled}>
        <AppText ref={titleRef} variant="title" testID="onboarding.storageError.title">
          {title}
        </AppText>
        <AppText>{t('onboarding.storageError.body')}</AppText>
        <PrimaryButton label={t('common.tryAgain')} onPress={onRetry ?? retry} testID="onboarding.storageError.tryAgain" />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrolled: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.screenPadding,
    gap: spacing.card,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.screenPadding,
    gap: spacing.card,
  },
})
