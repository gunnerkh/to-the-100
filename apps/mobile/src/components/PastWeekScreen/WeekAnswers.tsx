import type { WeeklyAnswers } from '@tothe100/platform-storage'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { minTapTarget, radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText } from '../OnboardingParts'

// In the review's order. Only these: never wellbeing, purpose, alcohol, weight, waist or readings.
const shownAnswers = [
  { id: 'socialDays', unit: 'days' },
  { id: 'strengthDays', unit: 'days' },
  { id: 'sittingHours', unit: 'hours' },
  { id: 'tvHours', unit: 'hours' },
  { id: 'cigarettes', unit: 'cigarettes' },
] as const

export type WeekAnswersProps = { answers: WeeklyAnswers | null }

// The person's own answers of that week, without a comment. Nothing says that one is missing or the review wasn't saved.
export const WeekAnswers = ({ answers }: WeekAnswersProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const given = shownAnswers.flatMap(({ id, unit }) => {
    const count = answers?.[id] ?? null
    return count === null ? [] : [{ id, label: t(`weeklyReview.stepperLabel.${id}`), value: t(`weeklyReview.value.${unit}`, { count }) }]
  })
  if (given.length === 0) return null
  return (
    <>
      <View style={styles.heading}>
        <AppText variant="question">{t('settings.notifications.review.heading')}</AppText>
      </View>
      <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="progress.week.answers">
        {given.map(({ id, label, value }, index) => (
          <View key={id} accessible accessibilityLabel={t('home.rowA11yLabel', { label, value })} style={[styles.row, index > 0 && { borderTopWidth: 1, borderColor: themeColors.divider }]}>
            <View style={styles.label}>
              <AppText>{label}</AppText>
            </View>
            <View style={styles.value}>
              <AppText>{value}</AppText>
            </View>
          </View>
        ))}
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  heading: {
    marginTop: spacing.item,
    marginHorizontal: 4,
  },
  card: {
    borderRadius: radius.card,
    paddingHorizontal: spacing.card,
    paddingVertical: 4,
  },
  row: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    // A line that leaves room in the minimum height stands in its middle.
    alignContent: 'center',
    columnGap: spacing.cardGap,
    rowGap: 4,
    paddingVertical: 6,
  },
  label: {
    flexShrink: 1,
  },
  value: {
    marginStart: 'auto',
  },
})
