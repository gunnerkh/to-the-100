import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { AlcoholQuestionScreen } from '../../../components'
import { isDrinkingQuestion } from '../../../drinking'

// One of our three alcohol questions: /add/alcohol/days (docs/design/alcohol-questions.md 3). A question the app doesn't
// know, or nothing under it: "Do you drink alcohol?".
const AddAlcoholQuestionRoute = () => {
  const router = useRouter()
  const { question } = useLocalSearchParams<{ question?: string }>()
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/add/alcohol')), [router])
  if (!isDrinkingQuestion(question)) return <Redirect href="/add/alcohol" />
  return <AlcoholQuestionScreen question={question} place="areasToAdd" onClose={close} />
}

// Expo Router requires a default export for route files.
export default AddAlcoholQuestionRoute
