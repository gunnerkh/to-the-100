import { useState, type ReactNode } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useOnboarding, useQuitPlan, useThemeColors, useWeeklyReview } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
import { OnboardingStorageErrorView } from '../OnboardingProvider'

export type ProfileGateProps = {
  // Weights and waists, and the tobacco answer, have their own reads. Without the health agreement they aren't shown.
  hasMeasures?: boolean
  hasTobacco?: boolean
  children: ReactNode
}

// Profile's screens show the stored answers: nothing of them before those are read.
export const ProfileGate = ({ hasMeasures = false, hasTobacco = false, children }: ProfileGateProps) => {
  const { status, healthConsent } = useOnboarding()
  const weekly = useWeeklyReview()
  const quitPlan = useQuitPlan()
  // Once read, a later read of the weights doesn't take the screen away: a window may be open on it (AppModal).
  const [wereMeasuresRead, setMeasuresRead] = useState(false)
  const isHealthOn = canCalculateScore(healthConsent)
  const areMeasuresRead = status === 'ready' && (weekly.status === 'ready' || !isHealthOn)
  if (areMeasuresRead && !wereMeasuresRead) setMeasuresRead(true)

  if (status === 'error') return <OnboardingStorageErrorView />
  if (status === 'loading') return <ProfileLoading />
  if (hasMeasures && !areMeasuresRead && !wereMeasuresRead) return weekly.status === 'error' ? <OnboardingStorageErrorView onRetry={weekly.retry} /> : <ProfileLoading />
  if (hasTobacco && isHealthOn && !quitPlan.isRead) return quitPlan.status === 'error' ? <OnboardingStorageErrorView onRetry={quitPlan.retry} /> : <ProfileLoading />
  return children
}

export const ProfileLoading = () => {
  const themeColors = useThemeColors()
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
