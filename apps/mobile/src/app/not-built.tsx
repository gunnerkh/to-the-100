import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { AppText, PlaceholderScreen, TextLink } from '../components'

// STUB for screens Home links to that are not built yet: How your score works, Areas to add, area detail,
// focus detail and picker, the weekly review, the score consent screen and Me → Connected data.
const NotBuiltRoute = () => {
  const { t } = useTranslation()
  const router = useRouter()
  return (
    <PlaceholderScreen titleKey="home.notBuilt.title" testID="home.notBuilt">
      <AppText>{t('home.notBuilt.body')}</AppText>
      <TextLink label={t('common.back')} onPress={() => router.back()} testID="home.notBuilt.back" />
    </PlaceholderScreen>
  )
}

export default NotBuiltRoute
