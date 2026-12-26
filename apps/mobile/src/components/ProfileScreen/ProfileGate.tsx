import { useState, type ReactNode } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useOnboarding, useThemeColors, useWeeklyReview } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
import { OnboardingStorageErrorView } from '../OnboardingProvider'

// Profile's screens show the stored answers: nothing of them before those are read.
export const ProfileGate = ({ children }: { children: ReactNode }) => {
  const { status } = useOnboarding()
  if (status === 'error') return <OnboardingStorageErrorView />
  return status === 'loading' ? <Loading /> : children
}

// The same for the screens with weights and waists, which are read only with the health agreement. Once shown, a later read
// doesn't take the screen away: a window may be open on it (AppModal).
export const MeasuresGate = ({ children }: { children: ReactNode }) => {
  const { healthConsent } = useOnboarding()
  const { status, retry } = useWeeklyReview()
  const [isShown, setShown] = useState(false)
  const isRead = status === 'ready' || !canCalculateScore(healthConsent)
  if (isRead && !isShown) setShown(true)
  if (isRead || isShown) return children
  return status === 'error' ? <OnboardingStorageErrorView onRetry={retry} /> : <Loading />
}

const Loading = () => {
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
