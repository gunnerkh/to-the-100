import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { primaryButtonHeight, radius, spacing } from '../../consts'
import { useCheckIn, useHomeView, useOnboarding, usePastWeeks, useScoreLoadError, useThemeColors } from '../../hooks'
import { localeFor } from '../../locale'
import { AppText } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'
import { ReviewProgressEntry } from '../WeeklyReviewScreen'
import { PastWeeksSection } from './PastWeeksSection'
import { ProgressScoreCard } from './ProgressScoreCard'
import { ScoreHistoryCard } from './ScoreHistoryCard'

export type ProgressLink = { to: 'continueReview' } | { to: 'changeAnswers' } | { to: 'whyScoreMoved' } | { to: 'scoreConsent' } | { to: 'pastWeek'; day: string }

export type ProgressScreenProps = {
  onOpen: (link: ProgressLink) => void
  // Goes up each time the tab comes into view.
  refreshKey?: number
}

// The Progress tab (docs/design/looks-2026-12-25, dark-1.html 5): this week's review, the score, "Why your score
// moved", the score history and the past weeks (docs/design/home-and-pillars.md, Progress tab).
export const ProgressScreen = ({ onOpen, refreshKey }: ProgressScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { services } = useOnboarding()
  const checkIn = useCheckIn()
  const { scoreCard, layout } = useHomeView()
  const { state, retry } = usePastWeeks(refreshKey)
  const loadError = useScoreLoadError()
  const locale = localeFor(i18n.language, services.region)

  return (
    // The top inset is outside the scroll view: the status-bar strip stays solid and clear (MF-22).
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="tabs.progress" contentContainerStyle={styles.content}>
        <AppText variant="title" testID="tabs.progress.title">
          {t('tabs.progress')}
        </AppText>
        <ReviewProgressEntry onContinue={() => onOpen({ to: 'continueReview' })} onChangeAnswers={() => onOpen({ to: 'changeAnswers' })} />
        <ProgressScoreCard
          card={scoreCard}
          layout={layout}
          failed={loadError !== null}
          onRetry={loadError?.retry ?? checkIn.retry}
          onOpenConsent={() => onOpen({ to: 'scoreConsent' })}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('progress.moved.title')}
          onPress={() => onOpen({ to: 'whyScoreMoved' })}
          testID="progress.whyScoreMoved"
          style={({ pressed }) => [styles.linkRow, { backgroundColor: themeColors.card, opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={styles.linkText}>
            <AppText variant="strong">{t('progress.moved.title')}</AppText>
          </View>
          <SmallIcon name="chevron-forward" size={20} color={themeColors.accent} />
        </Pressable>
        {/* The score card already says what went wrong. */}
        {loadError !== null ? null : (
          <>
            {state.status === 'ready' ? <ScoreHistoryCard weeks={state.weeks} layout={layout} locale={locale} /> : null}
            <PastWeeksSection state={state} locale={locale} onRetry={retry} returnKey={refreshKey} onOpenWeek={(day) => onOpen({ to: 'pastWeek', day })} />
          </>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.screenPadding,
    paddingBottom: spacing.section,
    gap: spacing.cardGap,
  },
  linkRow: {
    minHeight: primaryButtonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    borderRadius: radius.card,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
  },
  linkText: {
    flex: 1,
  },
})
