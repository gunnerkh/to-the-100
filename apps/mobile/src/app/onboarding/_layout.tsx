import { Stack } from 'expo-router'
import { OnboardingLoadingView, OnboardingStorageErrorView } from '../../components'
import { useOnboarding } from '../../hooks'

// Onboarding screens push onto one stack, so the system back gesture works like the Back link.
// Nothing is shown until the saved answers are loaded, so an early tap can't be overwritten by the load.
const OnboardingLayout = () => {
  const { status } = useOnboarding()

  if (status === 'loading') return <OnboardingLoadingView />
  if (status === 'error') return <OnboardingStorageErrorView />
  return <Stack screenOptions={{ headerShown: false }} />
}

export default OnboardingLayout
