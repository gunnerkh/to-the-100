import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import Svg, { Circle, Line } from 'react-native-svg'
import { dateOf } from '../../checkInAnswers'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { HomeLayout } from '../../homeState'
import { dateFormat } from '../../locale'
import { historyWeeksMax, type PastWeek } from '../../pastWeeks'
import { AppText } from '../OnboardingParts'

const chartHeight = 112
const dotRadius = 5
const lineWidth = 3
// Room above 100 and below 0 for half a dot.
const edge = 6

// Always 0 to 100, so a small change looks small.
const heightOf = (score: number) => edge + ((100 - score) * (chartHeight - 2 * edge)) / 100

const dayLabel = (day: string, locale: string, month: 'short' | 'long') => dateFormat(locale, { day: 'numeric', month }).format(dateOf(day))

type ScoredWeek = PastWeek & { score: number }
const hasScore = (week: PastWeek): week is ScoredWeek => week.score !== null

// Up to 4 weeks share the width in 4 parts, more in 8, from the start side.
const slotsFor = (count: number) => (count <= 4 ? 4 : historyWeeksMax)

const Chart = ({ weeks }: { weeks: readonly PastWeek[] }) => {
  const themeColors = useThemeColors()
  const slots = slotsFor(weeks.length)
  const placeOf = (index: number) => `${((index + 0.5) * 100) / slots}%`
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.chart}>
      <Svg width="100%" height={chartHeight}>
        {[0, 100].map((score) => (
          <Line key={score} x1="0" x2="100%" y1={heightOf(score)} y2={heightOf(score)} stroke={themeColors.divider} strokeWidth={1} />
        ))}
        {weeks.map((week, index) => {
          const before = weeks[index - 1]
          // Never through a week without a score, and never between two sets of scoring rules: those don't compare.
          if (!before || !hasScore(before) || !hasScore(week) || before.configVersion !== week.configVersion) return null
          return (
            <Line
              key={week.lastDay}
              x1={placeOf(index - 1)}
              y1={heightOf(before.score)}
              x2={placeOf(index)}
              y2={heightOf(week.score)}
              stroke={themeColors.scoreArc}
              strokeWidth={lineWidth}
              strokeLinecap="round"
              testID={`progress.history.line.${week.lastDay}`}
            />
          )
        })}
        {weeks.map((week, index) =>
          hasScore(week) ? (
            <Circle key={week.lastDay} cx={placeOf(index)} cy={heightOf(week.score)} r={dotRadius} fill={themeColors.scoreArc} testID={`progress.history.dot.${week.lastDay}`} />
          ) : null,
        )}
      </Svg>
    </View>
  )
}

const ScoreText = ({ week }: { week: PastWeek }) => <AppText variant={hasScore(week) ? 'strong' : 'quiet'}>{week.score ?? '—'}</AppText>

export type ScoreHistoryCardProps = {
  // Newest first, as in the list under it: the same numbers from the same read.
  weeks: readonly PastWeek[]
  layout: HomeLayout
  locale: string
}

// Progress, the score of the last 8 finished weeks (docs/design/home-and-pillars.md, Score history card). It never says
// higher or lower, and not why a week has no score. Not a button: the weeks open from the list.
export const ScoreHistoryCard = ({ weeks: listed, layout, locale }: ScoreHistoryCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const weeks = listed.slice(0, historyWeeksMax).reverse()
  const [first, last] = [weeks[0], weeks.at(-1)]
  const scored = weeks.filter(hasScore)
  const [firstScored, latestScored] = [scored[0], scored.at(-1)]
  const cardStyle = [styles.card, { backgroundColor: themeColors.card }]

  if (!first || !last || !firstScored || !latestScored || scored.length < 2) {
    return (
      <View style={cardStyle} testID="progress.history">
        <AppText variant="question">{t('progress.history.title')}</AppText>
        <AppText testID="progress.history.notYet">{t('progress.history.notYet')}</AppText>
      </View>
    )
  }

  const share = `${(100 * weeks.length) / slotsFor(weeks.length)}%` as const
  return (
    <View
      accessible
      accessibilityLabel={t('progress.history.a11y', {
        firstDate: dayLabel(firstScored.lastDay, locale, 'long'),
        first: firstScored.score,
        lastDate: dayLabel(latestScored.lastDay, locale, 'long'),
        last: latestScored.score,
      })}
      style={cardStyle}
      testID="progress.history"
    >
      <AppText variant="question">{t('progress.history.title')}</AppText>
      <AppText variant="secondary">{t('progress.history.range')}</AppText>
      <Chart weeks={weeks} />
      {layout === 'large' ? (
        // Eight numbers don't fit side by side: the first and the last week only. The others are in the list.
        <View testID="progress.history.ends">
          {[first, last].map((week) => (
            <View key={week.lastDay} style={styles.end}>
              <AppText>{dayLabel(week.lastDay, locale, 'short')}</AppText>
              <ScoreText week={week} />
            </View>
          ))}
        </View>
      ) : (
        <View>
          <View style={[styles.numbers, { width: share }]} testID="progress.history.numbers">
            {weeks.map((week) => (
              <View key={week.lastDay} style={styles.number}>
                <ScoreText week={week} />
              </View>
            ))}
          </View>
          <View style={[styles.dates, { minWidth: share }]} testID="progress.history.dates">
            {[first, last].map((week) => (
              <AppText key={week.lastDay} variant="secondary">
                {dayLabel(week.lastDay, locale, 'short')}
              </AppText>
            ))}
          </View>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: 4,
  },
  chart: {
    marginTop: spacing.item,
  },
  numbers: {
    flexDirection: 'row',
  },
  // Wider than its part of the row, so "100" never breaks on a small phone.
  number: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: -spacing.item,
  },
  // At least as wide as the weeks, and wider when the two dates need it.
  dates: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.item,
  },
  end: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.item,
  },
})
