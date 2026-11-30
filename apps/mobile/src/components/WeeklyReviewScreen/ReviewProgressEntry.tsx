import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import { useReviewToday, useThemeColors } from '../../hooks'
import { AppText, TextLink } from '../OnboardingParts'

export type ReviewProgressEntryProps = {
  onContinue: () => void
  onChangeAnswers: () => void
}

// Progress → Past weekly reviews, top row (section 11): "This week's review · Continue" while a review is open in its
// window and not saved; "Change answers" until the next review window once it is saved. Nothing with consent off.
// TODO(Sulaman): the rest of Past weekly reviews (each week's weekly score) once weekly score snapshots exist.
export const ReviewProgressEntry = ({ onContinue, onChangeAnswers }: ReviewProgressEntryProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { review, editable } = useReviewToday()
  const canContinue = review !== null && !review.completed
  if (!canContinue && !editable) return null
  return (
    <View style={[styles.card, { borderColor: themeColors.border }]} testID="progress.past.thisWeek">
      <AppText variant="question">{t('weeklyReview.thisWeek')}</AppText>
      {canContinue ? (
        <TextLink label={t('weeklyReview.continue')} onPress={onContinue} testID="progress.past.continue" />
      ) : (
        <TextLink label={t('weeklyReview.edit.open')} onPress={onChangeAnswers} testID="progress.past.changeAnswers" />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
})
