import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet } from 'react-native'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText } from '../OnboardingParts'
import type { OpenHomeLink } from './types'

export type ReviewCardProps = { onOpen: OpenHomeLink }

// Slot C (H8): review day, from onboarding day 3, until the review is opened. Never merged with "All done".
export const ReviewCard = ({ onOpen }: ReviewCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('home.review.a11yLabel')}
      onPress={() => onOpen({ to: 'weeklyReview' })}
      testID="home.review"
      style={({ pressed }) => [styles.card, { borderColor: themeColors.border, opacity: pressed ? 0.7 : 1 }]}
    >
      <AppText>{t('home.review.card')}</AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
  },
})
