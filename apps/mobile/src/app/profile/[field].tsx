import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { ProfileEntryScreen } from '../../components'
import { useOnboarding } from '../../hooks'
import { isProfilePage } from '../../profileFields'

// One answer of Profile: /profile/birthYear. A field the app doesn't know, or nothing under it: Profile.
const ProfileEntryRoute = () => {
  const router = useRouter()
  const { field } = useLocalSearchParams<{ field?: string }>()
  const { editProfile } = useOnboarding()
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/profile')), [router])
  if (!isProfilePage(field)) return <Redirect href="/profile" />
  return <ProfileEntryScreen field={field} save={editProfile} onOpenQuitPlan={() => router.push('/quit-plan')} onClose={close} />
}

// Expo Router requires a default export for route files.
export default ProfileEntryRoute
