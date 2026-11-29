import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { AppText, PlaceholderScreen, TextLink } from '../components'
import { notBuiltTargetTestID } from '../notBuiltTarget'

// STUB for screens Home links to that are not built yet: How your score works, Areas to add, area detail,
// focus detail and picker, the weekly review, the score consent screen and Me → Connected data.
const NotBuiltRoute = () => {
  const { t } = useTranslation()
  const router = useRouter()
  const { target } = useLocalSearchParams<{ target?: string }>()
  const targetID = notBuiltTargetTestID(target)
  return (
    <PlaceholderScreen titleKey="home.notBuilt.title" testID="home.notBuilt">
      <AppText>{t('home.notBuilt.body')}</AppText>
      <TextLink label={t('common.back')} onPress={() => router.back()} testID="home.notBuilt.back" />
      {/* For Maestro only: which link opened the stub. Empty and not an accessibility element, so screen readers
          never reach it; 1 pt so the test tools count it as on screen. */}
      {targetID ? <View testID={targetID} pointerEvents="none" style={styles.target} /> : null}
    </PlaceholderScreen>
  )
}

const styles = StyleSheet.create({
  target: {
    width: 1,
    height: 1,
  },
})

// Expo Router requires a default export for route files.
export default NotBuiltRoute
