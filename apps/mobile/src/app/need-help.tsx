import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { PlaceholderScreen, TextLink } from '../components'

// STUB: the Need help? screen (docs/design/need-help.md) is not built yet. This keeps the link on the mood card
// working and shows the screen title only.
const NeedHelpRoute = () => {
  const { t } = useTranslation()
  const router = useRouter()
  return (
    <PlaceholderScreen titleKey="help.link" testID="needHelp.screen">
      <TextLink label={t('common.back')} onPress={() => router.back()} testID="needHelp.screen.back" />
    </PlaceholderScreen>
  )
}

export default NeedHelpRoute
