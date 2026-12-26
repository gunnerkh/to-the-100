import { useRouter } from 'expo-router'
import { ProfileScreen } from '../../components'

// Me → Profile, also tothe100://profile. A link can open it with nothing under it.
const ProfileRoute = () => {
  const router = useRouter()
  return (
    <ProfileScreen
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/me'))}
      onOpen={(field) => router.push({ pathname: '/profile/[field]', params: { field } })}
    />
  )
}

// Expo Router requires a default export for route files.
export default ProfileRoute
