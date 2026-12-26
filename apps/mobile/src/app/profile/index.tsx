import { useRouter } from 'expo-router'
import { ProfileScreen } from '../../components'
import type { ProfileRowId } from '../../profileFields'

const hrefFor = (row: ProfileRowId) => {
  switch (row) {
    case 'weight':
      return '/profile/weights'
    case 'waist':
      return '/profile/waists'
    case 'alcohol':
      return '/profile/alcohol'
    default:
      return { pathname: '/profile/[field]', params: { field: row } } as const
  }
}

// Me → Profile, also tothe100://profile. A link can open it with nothing under it.
const ProfileRoute = () => {
  const router = useRouter()
  return (
    <ProfileScreen
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/me'))}
      onOpen={(row) => router.push(hrefFor(row))}
    />
  )
}

// Expo Router requires a default export for route files.
export default ProfileRoute
