import type { ReactNode } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useOnboarding, useQuitPlan, useThemeColors } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
import { OnboardingStorageErrorView } from '../OnboardingProvider'

export type ProfileGateProps = {
  // The tobacco answer has its own read; without the health agreement it isn't shown.
  hasTobacco?: boolean
  children: ReactNode
}

// Profile's screens show the stored answers: nothing of them before those are read.
export const ProfileGate = ({ hasTobacco = false, children }: ProfileGateProps) => {
  const { status, healthConsent } = useOnboarding()
  const quitPlan = useQuitPlan()
  const themeColors = useThemeColors()
  if (status === 'error') return <OnboardingStorageErrorView />
  const isTobaccoUnread = hasTobacco && canCalculateScore(healthConsent) && !quitPlan.isRead
  if (isTobaccoUnread && quitPlan.status === 'error') return <OnboardingStorageErrorView onRetry={quitPlan.retry} />
  if (status !== 'loading' && !isTobaccoUnread) return children
  return (
    <View testID="me.profile.loading" style={[styles.loading, { backgroundColor: themeColors.background }]}>
      <ActivityIndicator color={themeColors.accent} />
    </View>
  )
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
