import { useRouter } from 'expo-router'
import { PlaceholderScreen, ReviewProgressEntry } from '../../components'

// Progress is still a placeholder; only "This week's review · Continue / Change answers" is built (weekly review 11).
const ProgressScreen = () => {
  const router = useRouter()
  return (
    <PlaceholderScreen titleKey="tabs.progress" testID="tabs.progress">
      <ReviewProgressEntry
        onContinue={() => router.push('/weekly-review')}
        onChangeAnswers={() => router.push({ pathname: '/weekly-review', params: { mode: 'edit' } })}
      />
    </PlaceholderScreen>
  )
}

export default ProgressScreen
