import Ionicons from '@expo/vector-icons/Ionicons'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText } from './AppText'
import { Disclosure } from './Disclosure'

type PointProps = { icon: 'heart-outline' | 'ban-outline' | 'trash-outline'; text: string }

const Point = ({ icon, text }: PointProps) => {
  const themeColors = useThemeColors()
  return (
    <View style={styles.point}>
      <Ionicons name={icon} size={26} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
      <View style={styles.pointText}>
        <AppText>{text}</AppText>
      </View>
    </View>
  )
}

// The health-data consent text (compliance 3.3, onboarding screen 3): the three points. Shared by onboarding and the
// health-data consent asked before AI reading (decision 44), so both show the same text for the same version.
export const HealthConsentPoints = () => {
  const { t } = useTranslation()
  return (
    <View style={styles.points}>
      <Point icon="heart-outline" text={t('onboarding.consent.pointUse')} />
      <Point icon="ban-outline" text={t('onboarding.consent.pointAds')} />
      <Point icon="trash-outline" text={t('onboarding.consent.pointDelete')} />
    </View>
  )
}

// "Read more" under the health-data consent: what, where, how long and rights.
export const HealthConsentDetails = ({ testID }: { testID: string }) => {
  const { t } = useTranslation()
  return (
    <Disclosure label={t('common.readMore')} testID={testID}>
      <AppText>{t('onboarding.consent.details.what')}</AppText>
      <AppText>{t('onboarding.consent.details.where')}</AppText>
      <AppText>{t('onboarding.consent.details.howLong')}</AppText>
      <AppText>{t('onboarding.consent.details.rights')}</AppText>
    </Disclosure>
  )
}

const styles = StyleSheet.create({
  points: {
    gap: spacing.card,
  },
  point: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.card,
  },
  pointText: {
    flex: 1,
  },
})
