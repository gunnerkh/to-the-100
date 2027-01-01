import { countsSteps } from '@tothe100/core-scoring'
import type { WeeklyAnswers } from '@tothe100/platform-storage'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { dateOf } from '../../checkInAnswers'
import { radius, spacing } from '../../consts'
import { useOnboarding, useOptionalWeeklyReview, useReviewToday, useThemeColors } from '../../hooks'
import { catchUpQuestionFor, withCatchUpOffered } from '../../weeklyReview'
import { dateFormat, localeFor } from '../../locale'
import { AppText } from '../OnboardingParts'
import { CigarettesQuestion, SittingQuestion, SocialQuestion, StrengthQuestion } from './QuestionScreens'
import { asksCigarettesFor } from './reviewSession'

export type CatchUpCardProps = {
  isLarge: boolean
  // Each answer as it is being saved; false when it could not be, rejected when the health agreement refused it.
  onSaving: (saving: Promise<boolean>) => void
}

const formatDate = (locale: string, day: string) => dateFormat(locale, { day: 'numeric', month: 'long' }).format(dateOf(day))

// Section 12.1: after a skipped review, one of its unanswered weekly questions a day, as an optional card after the
// last check-in card. Saves to the skipped week's row; not counted in the check-in's "2 of 3 answered" line.
export const CatchUpCard = ({ isLarge, onSaving }: CatchUpCardProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  // Optional: the check-in also runs without the weekly review store (tests, or before it opens).
  const weekly = useOptionalWeeklyReview()
  const { answers, services } = useOnboarding()
  const { skipped, today, hasConsent } = useReviewToday()
  const asksCigarettes = asksCigarettesFor(answers, false)
  const question =
    weekly?.status === 'ready' && skipped && hasConsent
      ? catchUpQuestionFor({ week: skipped, today, weeks: weekly.data.weeks, state: weekly.data.state, asksStrength: true, asksSitting: countsSteps(answers.profile.wheelchair), asksCigarettes })
      : null
  const updateState = weekly?.updateState

  // Each question is offered once: the one shown today is recorded, and stays today's question.
  useEffect(() => {
    if (!skipped || !question || !updateState) return
    updateState(
      (state) => (state.catchUp?.weekStart === skipped.weekStart && state.catchUp.today?.day === today ? state : withCatchUpOffered(state, skipped.weekStart, today, question)),
      { isAppMade: true },
    )
  }, [question, skipped, today, updateState])

  if (!weekly || !skipped || !question) return null
  const record = weekly.data.weeks.find((entry) => entry.weekStart === skipped.weekStart) ?? null
  const props = {
    week: skipped,
    record,
    weeks: weekly.data.weeks,
    answer: (patch: Partial<WeeklyAnswers>, typedAtEraseCount?: number) => onSaving(weekly.answerWeek(skipped.weekStart, patch, typedAtEraseCount)),
    showSameAsLastWeek: false,
    testIDPrefix: 'checkIn.catchUp',
  }
  return (
    <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="checkIn.catchUp">
      <AppText variant="secondary" testID="checkIn.catchUp.tag">
        {t('weeklyReview.catchUp.tag', { date: formatDate(localeFor(i18n.language, services.region), skipped.reviewDay) })}
      </AppText>
      {question === 'social' ? <SocialQuestion {...props} question={t('weeklyReview.catchUp.conversationDays')} /> : null}
      {question === 'strength' ? <StrengthQuestion {...props} question={t('weeklyReview.catchUp.strengthDays')} /> : null}
      {question === 'sitting' ? (
        <SittingQuestion
          {...props}
          notWorking={false}
          isLarge={isLarge}
          showTvAlone={false}
          questions={{ sitting: t('weeklyReview.catchUp.sittingHours'), tv: t('weeklyReview.catchUp.screenHours') }}
        />
      ) : null}
      {question === 'cigarettes' ? (
        <CigarettesQuestion {...props} start={answers.tobacco.perDay ?? 10} quitOffer={null} question={t('weeklyReview.catchUp.cigarettes')} />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.card,
  },
})
