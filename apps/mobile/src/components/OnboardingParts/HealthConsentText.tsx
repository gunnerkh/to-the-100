import Ionicons from '@expo/vector-icons/Ionicons'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { drawingColors, largeTextFontScale } from '../../consts'
import { useAppColorScheme, useThemeColors } from '../../hooks'
import { AppText } from './AppText'
import { Disclosure } from './Disclosure'
import { DividedCard } from './DividedCard'

type PointProps = { icon: 'heart-outline' | 'ban-outline' | 'trash-outline'; iconColor: string; circle: string; text: string }

const Point = ({ icon, iconColor, circle, text }: PointProps) => {
  // The circle keeps its size, so beside large text it stands at the top.
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  return (
    <View style={[styles.point, isLarge && styles.pointLarge]}>
      <View style={[styles.circle, { backgroundColor: circle }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Ionicons name={icon} size={24} color={iconColor} />
      </View>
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
  const themeColors = useThemeColors()
  const { agreement } = drawingColors[useAppColorScheme()]
  return (
    <DividedCard>
      <Point icon="heart-outline" iconColor={agreement.heart} circle={themeColors.highlight} text={t('onboarding.consent.pointUse')} />
      <Point icon="ban-outline" iconColor={themeColors.text} circle={themeColors.areaCircle} text={t('onboarding.consent.pointAds')} />
      <Point icon="trash-outline" iconColor={agreement.bin} circle={themeColors.levelGreat} text={t('onboarding.consent.pointDelete')} />
    </DividedCard>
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

const circleSize = 44

const styles = StyleSheet.create({
  point: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
  },
  pointLarge: {
    alignItems: 'flex-start',
  },
  circle: {
    width: circleSize,
    height: circleSize,
    borderRadius: circleSize / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointText: {
    flex: 1,
  },
})
