import Ionicons from '@expo/vector-icons/Ionicons'
import type { TranslationKey } from '@tothe100/core-i18n'
import type { PillarId } from '@tothe100/core-scoring'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { maxFontSizeMultiplier, pillarLabelKeys, radius, spacing, typography } from '../../consts'
import { useOptionalQuitPlan, useThemeColors } from '../../hooks'
import { homeLayoutFor, type TrendStatus } from '../../homeState'
import type { WentWellLine } from '../../weeklyReview'
import {
  keepNameTogether,
  ScoreRingBlock,
  scoreRowStyles,
  ScoreStatusLine,
  SeeWhyLink,
  statusA11y,
  statusText,
  trendIconFor,
  type ScoreReasonLink,
} from '../HomeScreen'
import { AppText, TextLink } from '../OnboardingParts'

/** Row 6: "Scoring updated" in the trend's place, as on Home. */
export type ReviewTrend = TrendStatus | { kind: 'updated' }

export type ReviewScore =
  | { kind: 'building'; measured: number; total: number; missing: number }
  // `trend`: Home's rows 6, 7 and 8 against the last weekly score; null when there is none (row 4b) or it was still being read.
  | { kind: 'number'; score: number; measured: number; total: number; trend: ReviewTrend | null }

export type WeekFocus = { pillar: PillarId; actionKey: TranslationKey | null; done: number; target: number }

export type WeekStepView = {
  // The score when step 1 opened; it doesn't change while the review is open (section 4).
  score: ReviewScore | null
  isFirstReview: boolean
  wentWell: readonly WentWellLine[]
  isQuiet: boolean
  showsTeaser: boolean
  focus: WeekFocus | null
}

export type WeekStepProps = {
  view: WeekStepView
  locale: string
  onOpenTeaser?: () => void
  // "See why": pushed over the review, Back returns to step 1 (section 4).
  onOpenScoreReason: (link: ScoreReasonLink) => void
}

const lineText = (t: TFunction, line: WentWellLine, locale: string, isVaper: boolean): string => {
  switch (line.kind) {
    case 'smokeFreeDays':
      // Vapers in quit mode (quit-plan 7): never "smoke-free days" for a vaper.
      return t(isVaper ? 'weeklyReview.week.vapeFreeDays' : 'weeklyReview.week.smokeFreeDays', { count: line.count })
    case 'stepsDays':
      return t('weeklyReview.week.stepsDays', { count: line.count, steps: new Intl.NumberFormat(locale).format(line.goal) })
    case 'alcoholFreeDays':
      return t('weeklyReview.week.alcoholFreeDays', { count: line.count })
    case 'vegetableDays':
      return t('weeklyReview.week.vegetableDays', { count: line.count })
    case 'sleepNights':
      return t('weeklyReview.week.sleepNights', { count: line.count })
    case 'checkInDays':
      return t('weeklyReview.week.checkInDays', { count: line.count })
  }
}

// The trend shown on step 1: never on the first review (its baseline line) or below 6 areas.
const trendOf = (score: ReviewScore, isFirstReview: boolean): ReviewTrend | null =>
  score.kind === 'number' && !isFirstReview ? score.trend : null

// One status line, as on Home: the first review's baseline line, "Building your score", or Home's trend line. With no
// earlier weekly score (row 4b) the number shows alone.
const statusFor = (t: TFunction, score: ReviewScore, isFirstReview: boolean): string | null => {
  if (score.kind === 'building') return t('home.score.building', { missing: score.missing })
  if (isFirstReview) return t('weeklyReview.week.firstWeek')
  return score.trend ? statusText(t, score.trend) : null
}

// The trend reads as on Home's card ("…, 3 higher than last week."); the other lines as shown.
const a11yFor = (t: TFunction, score: ReviewScore, status: string | null, trend: ReviewTrend | null): string =>
  score.kind === 'building'
    ? t('home.score.a11y.building', { count: score.measured, total: score.total, missing: score.missing })
    : [t('home.score.a11y.number', { score: score.score }), trend ? statusA11y(t, trend) : status].filter(Boolean).join(' ')

// Step 1 (section 4): reward first, nothing to answer. No confetti, no count-up, no praise word.
export const WeekStep = ({ view, locale, onOpenTeaser, onOpenScoreReason }: WeekStepProps) => {
  const { t } = useTranslation()
  const isVaper = useOptionalQuitPlan()?.product === 'vape'
  const themeColors = useThemeColors()
  // Home's large-text rule (150% and up): the ring block stacks above the text, as on Home (section 15).
  const layout = homeLayoutFor(useWindowDimensions().fontScale)
  const { score, focus } = view
  const status = score ? statusFor(t, score, view.isFirstReview) : null
  const trend = score ? trendOf(score, view.isFirstReview) : null

  return (
    <>
      <AppText variant="title">{t('weeklyReview.week.title')}</AppText>
      {score ? (
        // Not a button here: no trip to How your score works in the middle of the review. Only "See why" is a link.
        <View style={[styles.card, { borderColor: themeColors.border }]}>
          <View accessible accessibilityLabel={a11yFor(t, score, status, trend)} style={scoreRowStyles[layout]} testID="weeklyReview.week.score">
            <ScoreRingBlock card={score} layout={layout} testID="weeklyReview.week.ring" />
            <View style={[styles.scoreText, layout === 'large' && styles.scoreTextLarge]}>
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]}>
                {keepNameTogether(t('home.score.label'))}
              </Text>
              {status ? (
                <ScoreStatusLine text={status} icon={trend ? trendIconFor(trend) : null} testID="weeklyReview.week.status" iconTestID="weeklyReview.week.trendIcon" />
              ) : null}
            </View>
          </View>
          {trend?.kind === 'trend' ? <SeeWhyLink trend={trend} onOpen={onOpenScoreReason} testID="weeklyReview.week.seeWhy" /> : null}
          {trend?.kind === 'updated' ? (
            // Row 6: "See what changed" on its own line, as on Home's card.
            <TextLink
              role="link"
              label={t('home.score.seeWhatChanged')}
              onPress={() => onOpenScoreReason({ to: 'whatChanged' })}
              testID="weeklyReview.week.seeWhatChanged"
            />
          ) : null}
        </View>
      ) : null}
      {view.isQuiet ? (
        <AppText testID="weeklyReview.week.quiet">{t('weeklyReview.week.quiet')}</AppText>
      ) : view.wentWell.length > 0 ? (
        <View style={[styles.card, { borderColor: themeColors.border }]} testID="weeklyReview.week.wentWell">
          <AppText variant="question">{t('weeklyReview.week.wentWell')}</AppText>
          {view.wentWell.map((line, index) => (
            <View key={line.kind} style={styles.line} testID={`weeklyReview.week.wentWell.line${index}`}>
              <Ionicons name="checkmark-circle" size={22} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
              <View style={styles.lineText}>
                <AppText>{lineText(t, line, locale, isVaper)}</AppText>
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {view.showsTeaser && onOpenTeaser ? (
        <TextLink role="link" label={t('weeklyReview.week.insightTeaser')} onPress={onOpenTeaser} testID="weeklyReview.week.teaser" />
      ) : null}
      {focus ? (
        <View style={[styles.card, { borderColor: themeColors.border }]} testID="weeklyReview.week.focusResult">
          <AppText variant="secondary">{t('home.focus.title', { area: t(pillarLabelKeys[focus.pillar]) })}</AppText>
          {focus.actionKey ? <AppText>{t(focus.actionKey)}</AppText> : null}
          {/* "0 of 5" is never shown in the review: with 0 days only the action is shown. */}
          {focus.done > 0 ? (
            <>
              <View style={[styles.track, { backgroundColor: themeColors.ringTrack }]} testID="weeklyReview.week.focusBar">
                <View style={[styles.fill, { backgroundColor: themeColors.accent, width: `${(Math.min(focus.done, focus.target) / focus.target) * 100}%` }]} />
              </View>
              <AppText testID="weeklyReview.week.focusDays">
                {focus.done >= focus.target
                  ? t('home.focus.reached', { done: Math.min(focus.done, focus.target), target: focus.target })
                  : t('home.focus.days', { done: focus.done, target: focus.target })}
              </AppText>
            </>
          ) : null}
        </View>
      ) : null}
    </>
  )
}

const barHeight = 8

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  scoreText: {
    flex: 1,
    gap: 4,
  },
  scoreTextLarge: {
    flex: 0,
  },
  label: {
    fontSize: typography.body,
    fontWeight: '600',
  },
  line: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.item,
  },
  lineText: {
    flex: 1,
  },
  track: {
    height: barHeight,
    borderRadius: barHeight / 2,
    overflow: 'hidden',
  },
  fill: {
    height: barHeight,
  },
})
