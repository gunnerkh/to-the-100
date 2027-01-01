import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { AddEntryScreen, isEntryQuestion } from '../../components'

// One missing answer: /add/strength, tothe100://add/weight (home-and-pillars, A4). A question the app doesn't know: Home.
// Opened with nothing under it, it closes to Home.
const AddEntryRoute = () => {
  const router = useRouter()
  const { question } = useLocalSearchParams<{ question?: string }>()
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router])
  const home = useCallback(() => router.replace('/'), [router])
  if (!isEntryQuestion(question)) return <Redirect href="/" />
  return <AddEntryScreen question={question} onClose={close} onHome={home} onOpenAlcoholQuestion={(opened) => router.push({ pathname: '/add/alcohol/[question]', params: { question: opened } })} onOpenQuitPlan={() => router.push('/quit-plan')} />
}

// Expo Router requires a default export for route files.
export default AddEntryRoute
