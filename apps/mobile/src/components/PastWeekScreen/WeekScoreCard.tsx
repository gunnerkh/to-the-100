import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { dateOf } from '../../checkInAnswers'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { HomeLayout } from '../../homeState'
import { dateFormat } from '../../locale'
import type { PastWeek } from '../../pastWeeks'
import { ScoreRingBlock, scoreRowStyles } from '../HomeScreen'
import { AppText } from '../OnboardingParts'

export type WeekScoreCardProps = { week: PastWeek; layout: HomeLayout; locale: string }

// The score stored for the review day, or how a week gets one. Never another day's score.
export const WeekScoreCard = ({ week, layout, locale }: WeekScoreCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const cardStyle = [styles.card, { backgroundColor: themeColors.card }]

  if (week.score === null) {
    return (
      <View style={[cardStyle, styles.text]} testID="progress.week.noScore">
        <AppText variant="strong">{t('progress.past.noScore')}</AppText>
        <AppText variant="secondary">{t('progress.week.noScoreWhy')}</AppText>
      </View>
    )
  }
  const date = dateFormat(locale, { day: 'numeric', month: 'long' }).format(dateOf(week.lastDay))
  return (
    <View style={cardStyle}>
      <View accessible accessibilityLabel={t('progress.moved.then', { date, score: week.score })} style={scoreRowStyles[layout]} testID="progress.week.score">
        <ScoreRingBlock card={{ kind: 'number', score: week.score }} layout={layout} testID="progress.week.ring" />
        <View style={[styles.text, layout === 'default' && styles.textBeside]}>
          <AppText variant="strong">{t('home.score.label')}</AppText>
          <AppText>{date}</AppText>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
  },
  text: {
    gap: 4,
  },
  textBeside: {
    flex: 1,
  },
})
