import { Stack } from 'expo-router'
import { OnboardingLoadingView, OnboardingStorageErrorView } from '../../components'
import { useOnboarding, useThemeColors } from '../../hooks'

// Onboarding screens push onto one stack, so the system back gesture works like the Back link. Each
// screen saves its step when it gains focus (OnboardingScreen), so a gesture back is remembered too.
// Nothing is shown until the saved answers are loaded, so an early tap can't be overwritten by the load.
const OnboardingLayout = () => {
  const { status } = useOnboarding()
  const themeColors = useThemeColors()

  if (status === 'loading') return <OnboardingLoadingView />
  if (status === 'error') return <OnboardingStorageErrorView />
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: themeColors.background } }} />
}

export default OnboardingLayout
