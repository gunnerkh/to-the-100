import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, TextLink } from '../OnboardingParts'

// "Couldn't load this area. Try again.": in place of the page, or under the parts of a measured area (pillar-detail 4.4).
export const AreaLoadError = ({ onTryAgain, testID }: { onTryAgain: () => void; testID: string }) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <View testID={testID} style={[styles.card, { backgroundColor: themeColors.card }]}>
      <AppText>{t('pillar.detail.error')}</AppText>
      <TextLink isFlush label={t('common.tryAgain')} onPress={onTryAgain} testID="area.detail.tryAgain" />
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
})
