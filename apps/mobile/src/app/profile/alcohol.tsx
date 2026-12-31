import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { AddEntryScreen } from '../../components'

// Profile → Alcohol: /profile/alcohol, the question of /add/alcohol (docs/design/profile.md 7.4). With the health agreement
// off it isn't asked, and the screen closes to Profile.
const AlcoholRoute = () => {
  const router = useRouter()
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/profile')), [router])
  return (
    <AddEntryScreen
      question="alcohol"
      place="profile"
      onClose={close}
      onHome={close}
      onOpenAlcoholQuestion={(question) => router.push({ pathname: '/profile/alcohol/[question]', params: { question } })}
    />
  )
}

// Expo Router requires a default export for route files.
export default AlcoholRoute
