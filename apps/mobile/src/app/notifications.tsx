import { Redirect, useRouter } from 'expo-router'
import { NotificationsScreen, OnboardingLoadingView, OnboardingStorageErrorView } from '../components'
import { useOnboarding } from '../hooks'
import { appReminderPermission } from '../notificationServices'

// Me → Notifications, also tothe100://notifications. Pushed, with its own Back arrow. A link can start the app here.
const NotificationsRoute = () => {
  const router = useRouter()
  const { status, completed } = useOnboarding()
  if (status === 'loading') return <OnboardingLoadingView />
  if (status === 'error') return <OnboardingStorageErrorView />
  // Home sends someone in the middle of setup back to it.
  if (!completed) return <Redirect href="/" />
  return <NotificationsScreen access={appReminderPermission} onDone={() => (router.canGoBack() ? router.back() : router.replace('/me'))} />
}

export default NotificationsRoute
