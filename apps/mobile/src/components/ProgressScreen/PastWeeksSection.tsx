import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View } from 'react-native'
import { deletingLineDelayMs, maxFontSizeMultiplier, pillarLabelKeys, radius, spacing } from '../../consts'
import { useDelayedFlag, useThemeColors, type PastWeeksState } from '../../hooks'
import { weekDatesLabel, type PastWeek } from '../../pastWeeks'
import { AppText, LoadingLine, StatusMessage, TextLink } from '../OnboardingParts'

const asSentence = (text: string): string => (/[.。]$/.test(text) ? text : `${text}.`)

// Not a button: the summary of a past week comes later.
const WeekRow = ({ week, locale, isFirst }: { week: PastWeek; locale: string; isFirst: boolean }) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const area = week.pillar ? t(pillarLabelKeys[week.pillar]) : null
  const label = [
    weekDatesLabel(week, locale, 'long'),
    week.score === null ? t('progress.past.noScore') : t('home.score.a11y.number', { score: week.score }),
    ...(area ? [area] : []),
  ]
  return (
    <View
      accessible
      accessibilityLabel={label.map(asSentence).join(' ')}
      testID={`progress.past.week.${week.lastDay}`}
      style={[styles.row, !isFirst && { borderTopWidth: 1, borderColor: themeColors.divider }]}
    >
      <View style={styles.rowText}>
        <AppText variant="strong">{weekDatesLabel(week, locale)}</AppText>
        {area ? <AppText variant="secondary">{area}</AppText> : null}
      </View>
      {week.score === null ? (
        <AppText variant="secondary">—</AppText>
      ) : (
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.score, { color: themeColors.text }]}>
          {week.score}
        </Text>
      )}
    </View>
  )
}

export type PastWeeksSectionProps = { state: PastWeeksState; locale: string; onRetry: () => void }

// Past weeks (notes.md 1 and 2), newest first. A failed read never looks like weeks without a score.
export const PastWeeksSection = ({ state, locale, onRetry }: PastWeeksSectionProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const isSlow = useDelayedFlag(state.status === 'loading', deletingLineDelayMs)

  if (state.status === 'hidden' || (state.status === 'loading' && !isSlow) || (state.status === 'ready' && state.weeks.length === 0)) return null
  return (
    <View style={styles.section} testID="progress.past">
      <View style={styles.heading}>
        <AppText variant="question" testID="progress.past.title">
          {t('progress.past.title')}
        </AppText>
      </View>
      {state.status === 'loading' ? <LoadingLine testID="progress.past.loading" /> : null}
      {state.status === 'error' ? (
        <View style={[styles.card, styles.message, { backgroundColor: themeColors.card }]}>
          <StatusMessage text={t('progress.past.loadError')} testID="progress.past.error" />
          <TextLink isFlush label={t('common.tryAgain')} onPress={onRetry} testID="progress.past.tryAgain" />
        </View>
      ) : null}
      {state.status === 'ready' ? (
        <View style={[styles.card, styles.list, { backgroundColor: themeColors.card }]}>
          {state.weeks.map((week, index) => (
            <WeekRow key={week.lastDay} week={week} locale={locale} isFirst={index === 0} />
          ))}
        </View>
      ) : null}
    </View>
  )
}

const rowMinHeight = 76
const scoreSize = 25

const styles = StyleSheet.create({
  section: {
    gap: spacing.cardGap,
  },
  heading: {
    marginTop: spacing.item,
    marginHorizontal: 4,
  },
  card: {
    borderRadius: radius.card,
    paddingHorizontal: spacing.card,
  },
  message: {
    paddingVertical: spacing.card,
    gap: spacing.item,
  },
  list: {
    paddingVertical: 4,
  },
  row: {
    minHeight: rowMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
    paddingVertical: spacing.item,
  },
  rowText: {
    flex: 1,
  },
  score: {
    fontSize: scoreSize,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
})
