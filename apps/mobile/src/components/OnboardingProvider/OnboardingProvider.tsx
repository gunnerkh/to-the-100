import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { OnboardingContext, useOnboarding, useOnboardingState, useThemeColors, type OnboardingServices } from '../../hooks'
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

// The database could not be opened (for example SQLCipher missing): say what happened and offer a retry.
// `onRetry`: when it was other answers that couldn't be read.
export const OnboardingStorageErrorView = ({ onRetry }: { onRetry?: () => void }) => {
  const { t } = useTranslation()
  const { retry } = useOnboarding()
  return (
    <Centered testID="onboarding.storageError">
      <AppText variant="title">{t('onboarding.storageError.title')}</AppText>
      <AppText>{t('onboarding.storageError.body')}</AppText>
      <PrimaryButton label={t('common.tryAgain')} onPress={onRetry ?? retry} testID="onboarding.storageError.tryAgain" />
    </Centered>
  )
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.screenPadding,
    gap: spacing.card,
  },
})
