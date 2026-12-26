import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import type { Greeting } from '../../homeState'
import { HareLogo } from '../Drawings'
import { AppText } from '../OnboardingParts'

export type HomeHeaderProps = {
  greeting: Greeting
  // Already formatted in the app language; null when hidden (150% text and up).
  date: string | null
  showOffline: boolean
}

// Slot A (build spec 2, H12, H13): the greeting, the date with the logo at its end at default text, and at most one
// note line. Nothing else ever goes in the header. There is no name in the profile yet, so the greeting has none.
export const HomeHeader = ({ greeting, date, showOffline }: HomeHeaderProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.header} testID="home.header">
      <AppText variant="title" testID="home.header.greeting">
        {t(`home.greeting.${greeting}`)}
      </AppText>
      {date ? (
        <View style={styles.dateLine}>
          <View style={styles.date}>
            <AppText variant="secondary" testID="home.header.date">
              {date}
            </AppText>
          </View>
          <HareLogo variant="header" testID="home.header.logo" />
        </View>
      ) : null}
      {showOffline ? (
        <AppText variant="secondary" testID="home.header.offline">
          {t('home.offline')}
        </AppText>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    gap: 2,
  },
  dateLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  // A long date wraps beside the logo.
  date: {
    flex: 1,
  },
})
