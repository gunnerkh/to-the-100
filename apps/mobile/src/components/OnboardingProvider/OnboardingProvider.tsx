import { useIsFocused } from 'expo-router'
import { NavigationContext } from 'expo-router/react-navigation'
import { useContext, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { OnboardingContext, useAnnounceOnShow, useAreScreensCovered, useOnboarding, useOnboardingState, useThemeColors, type OnboardingServices } from '../../hooks'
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

type StorageErrorViewProps = { onRetry?: () => void }

// The database could not be opened (for example SQLCipher missing): say what happened and offer a retry. A failure the app
// knows the reason of has its own screen over this one (failedStart.ts).
// `onRetry`: when it was other answers that couldn't be read.
export const OnboardingStorageErrorView = (props: StorageErrorViewProps) =>
  // Undefined in a test without navigation: nothing can be on top there.
  useContext(NavigationContext) ? <RouteStorageErrorView {...props} /> : <StorageErrorView {...props} isInFront />

// A route under another one stays mounted.
const RouteStorageErrorView = (props: StorageErrorViewProps) => <StorageErrorView {...props} isInFront={useIsFocused()} />

const StorageErrorView = ({ onRetry, isInFront }: StorageErrorViewProps & { isInFront: boolean }) => {
  const { t } = useTranslation()
  const { retry } = useOnboarding()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const titleRef = useRef<ViewInstance | null>(null)
  const title = t('onboarding.storageError.title')
  // Only the screen the person sees speaks.
  const isCovered = useAreScreensCovered()
  useAnnounceOnShow(titleRef, isCovered || !isInFront ? null : title, true)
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
