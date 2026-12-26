import type { ReactNode } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useOnboarding, useThemeColors } from '../../hooks'
import { OnboardingStorageErrorView } from '../OnboardingProvider'

// Profile's screens show the stored answers: nothing of them before those are read.
export const ProfileGate = ({ children }: { children: ReactNode }) => {
  const { status } = useOnboarding()
  const themeColors = useThemeColors()
  if (status === 'error') return <OnboardingStorageErrorView />
  if (status !== 'loading') return children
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
