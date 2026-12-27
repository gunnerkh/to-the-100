import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useOnboarding, useThemeColors } from '../../hooks'
import { OnboardingStorageErrorView } from '../OnboardingProvider'

export type HealthNumbersGateProps = {
  testID: string
  onHome: () => void
  children: ReactNode
}

// Every Health numbers screen waits for the setup answers: until they are read, the agreement looks like "not given".
export const HealthNumbersGate = ({ testID, onHome, children }: HealthNumbersGateProps) => {
  const { status, completed } = useOnboarding()
  // RF-205: a link can start the app here. Home sends someone in the middle of setup back to their step.
  const isSetupUnfinished = status === 'ready' && !completed
  useEffect(() => {
    if (isSetupUnfinished) onHome()
  }, [isSetupUnfinished, onHome])

  if (status === 'loading') return <HealthNumbersLoading testID={testID} />
  if (status === 'error') return <OnboardingStorageErrorView />
  if (isSetupUnfinished) return null
  return children
}

export const HealthNumbersLoading = ({ testID }: { testID: string }) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <View
      accessible
      accessibilityLabel={t('common.loading')}
      accessibilityState={{ busy: true }}
      testID={testID}
      style={[styles.loading, { backgroundColor: themeColors.background }]}
    >
      <ActivityIndicator color={themeColors.accent} />
    </View>
  )
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
})
