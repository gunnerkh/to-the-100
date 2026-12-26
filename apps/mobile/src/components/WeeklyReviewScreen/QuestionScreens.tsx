import type { WeeklyAnswers, WeeklyAnswersRecord } from '@tothe100/platform-storage'
import type { ComponentRef, RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View, type Text } from 'react-native'
import { callShareOptions, spacing, typicalDayOptions, type TypicalDay } from '../../consts'
import { useReviewDays } from '../../hooks'
import { lastWeekValue, socialDaysPatch, type ReviewWeek } from '../../weeklyReview'
import { AppText, SecondaryButton, TextLink, type QuestionVariant } from '../OnboardingParts'
import { AnswerList } from './AnswerList'
import { ReviewStepper } from './ReviewStepper'

export type ValueFormat = { days: (value: number) => string; hours: (value: number) => string; cigarettes: (value: number) => string }

export const useValueFormat = (): ValueFormat => {
  const { t } = useTranslation()
  return {
    days: (count) => t('weeklyReview.value.days', { count }),
    hours: (count) => t('weeklyReview.value.hours', { count }),
    cigarettes: (count) => t('weeklyReview.value.cigarettes', { count }),
  }
}

export type WeekQuestionProps = {
  week: ReviewWeek
  record: Partial<WeeklyAnswers> | null
  weeks: readonly WeeklyAnswersRecord[]
  answer: (patch: Partial<WeeklyAnswers>, typedAtEraseCount?: number) => void
  // "Same as last week" is left out in the skipped-week card (it asks about last week itself).
  showSameAsLastWeek?: boolean
  testIDPrefix?: string
}

const useLastWeek = ({ weeks, week, showSameAsLastWeek = true }: WeekQuestionProps) => {
  const { history } = useReviewDays()
  return (key: keyof WeeklyAnswers) => (showSameAsLastWeek ? lastWeekValue(weeks, history, week.weekStart, key) : null)
}

// 5.1 Your typical day. Answer buttons; stored on profile.typical_day, not scored.
export const TypicalDayQuestion = ({ value, onSelect }: { value: TypicalDay | null; onSelect: (value: TypicalDay) => void }) => {
  const { t } = useTranslation()
  return (
    <>
      <AppText variant="title">{t('weeklyReview.typicalDay.title')}</AppText>
      <AppText variant="secondary">{t('weeklyReview.typicalDay.helper')}</AppText>
      <AnswerList
        options={typicalDayOptions.map((option) => ({
          value: option.value,
          label: t(option.labelKey),
          testID: `weeklyReview.typicalDay.option.${option.value}`,
        }))}
        selected={value}
        onSelect={onSelect}
      />
    </>
  )
}

// The weekly review follows its second question (section 15); the check-in's card does not.
type SecondQuestionProps = {
  secondQuestionRef?: RefObject<ComponentRef<typeof Text> | null>
  onSecondQuestionLayout?: () => void
}

// 5.2 Social days, with the follow-up under the stepper once it has a value of 1 or more.
export type SocialQuestionProps = WeekQuestionProps & SecondQuestionProps & { question?: string }

export const SocialQuestion = (props: SocialQuestionProps) => {
  const { t } = useTranslation()
  const format = useValueFormat()
  const lastWeekOf = useLastWeek(props)
  const { record, answer, testIDPrefix = 'weeklyReview.social', question, secondQuestionRef, onSecondQuestionLayout } = props
  const socialDays = record?.socialDays ?? null
  return (
    <View style={styles.group}>
      <ReviewStepper
        id="socialDays"
        question={question ?? t('weeklyReview.q.conversationDays')}
        value={socialDays}
        onChange={(value, typedAtEraseCount) => answer(socialDaysPatch(value), typedAtEraseCount)}
        format={format.days}
        lastWeek={lastWeekOf('socialDays')}
        testID={`${testIDPrefix}.days`}
      />
      {socialDays !== null && socialDays > 0 ? (
        <View style={styles.group} onLayout={onSecondQuestionLayout} testID={`${testIDPrefix}.followUp`}>
          <AppText variant="question" ref={secondQuestionRef}>
            {t('weeklyReview.q.inPersonOrPhone')}
          </AppText>
          <AnswerList
            options={callShareOptions.map((option) => ({
              value: option.value,
              label: t(option.labelKey),
              testID: `${testIDPrefix}.answer.${option.id}`,
            }))}
            selected={record?.callShare ?? null}
            onSelect={(value) => answer({ callShare: value })}
          />
        </View>
      ) : null}
    </View>
  )
}

// 5.3 Strength days (only for users without automatic strength workouts).
export const StrengthQuestion = (props: WeekQuestionProps & { question?: string; questionVariant?: QuestionVariant }) => {
  const { t } = useTranslation()
  const format = useValueFormat()
  const lastWeekOf = useLastWeek(props)
  const { record, answer, testIDPrefix = 'weeklyReview.strength', question, questionVariant } = props
  return (
    <ReviewStepper
      id="strengthDays"
      question={question ?? t('weeklyReview.q.strengthDays')}
      questionVariant={questionVariant}
      helper={t('weeklyReview.q.strengthHelper')}
      value={record?.strengthDays ?? null}
      onChange={(value, typedAtEraseCount) => answer({ strengthDays: value }, typedAtEraseCount)}
      format={format.days}
      lastWeek={lastWeekOf('strengthDays')}
      testID={`${testIDPrefix}.days`}
    />
  )
}

export type SittingQuestionProps = WeekQuestionProps & SecondQuestionProps & {
  notWorking: boolean
  // At 150% and up, TV shows only after sitting has a value, or on its own after Skip/Continue (section 15).
  isLarge: boolean
  showTvAlone: boolean
  questions?: { sitting: string; tv: string }
}

// 5.4 Sitting and TV: two half-hour steppers, each half stored on its own.
export const SittingQuestion = (props: SittingQuestionProps) => {
  const { t } = useTranslation()
  const format = useValueFormat()
  const lastWeekOf = useLastWeek(props)
  const { record, answer, notWorking, isLarge, showTvAlone, testIDPrefix = 'weeklyReview.sitting', questions, secondQuestionRef, onSecondQuestionLayout } = props
  const sitting = record?.sittingHours ?? null
  const showSitting = !showTvAlone
  const showTv = showTvAlone || !isLarge || sitting !== null
  return (
    <View style={styles.group}>
      {showSitting ? (
        <ReviewStepper
          id="sittingHours"
          question={questions?.sitting ?? t(notWorking ? 'weeklyReview.q.sittingHoursAll' : 'weeklyReview.q.sittingHours')}
          helper={t('weeklyReview.q.sittingHelper')}
          value={sitting}
          onChange={(value, typedAtEraseCount) => answer({ sittingHours: value }, typedAtEraseCount)}
          format={format.hours}
          lastWeek={lastWeekOf('sittingHours')}
          testID={`${testIDPrefix}.sitting`}
        />
      ) : null}
      {showTv ? (
        <ReviewStepper
          id="tvHours"
          question={questions?.tv ?? t('weeklyReview.q.screenHours')}
          value={record?.tvHours ?? null}
          onChange={(value, typedAtEraseCount) => answer({ tvHours: value }, typedAtEraseCount)}
          format={format.hours}
          lastWeek={lastWeekOf('tvHours')}
          questionRef={secondQuestionRef}
          onLayout={onSecondQuestionLayout}
          testID={`${testIDPrefix}.tv`}
        />
      ) : null}
    </View>
  )
}

export type CigarettesQuestionProps = WeekQuestionProps & {
  start: number
  quitOffer: 'zero' | 'lower' | null
  onOpenQuitPlan?: () => void
  onHideQuitOffer?: () => void
  question?: string
}

// 5.5 Cigarettes (current cigarette smokers not in quit mode). Not scored; feeds the quit offer only.
export const CigarettesQuestion = (props: CigarettesQuestionProps) => {
  const { t } = useTranslation()
  const format = useValueFormat()
  const lastWeekOf = useLastWeek(props)
  const { record, answer, start, quitOffer, onOpenQuitPlan, onHideQuitOffer, testIDPrefix = 'weeklyReview.cigarettes', question } = props
  return (
    <View style={styles.group}>
      <ReviewStepper
        id="cigarettes"
        question={question ?? t('weeklyReview.q.cigarettes')}
        value={record?.cigarettes ?? null}
        onChange={(value, typedAtEraseCount) => answer({ cigarettes: value }, typedAtEraseCount)}
        format={format.cigarettes}
        lastWeek={lastWeekOf('cigarettes')}
        start={start}
        testID={`${testIDPrefix}.count`}
      />
      {quitOffer && onOpenQuitPlan && onHideQuitOffer ? (
        // Plain text in place, never a dialog, no colour; announced when it appears (section 17).
        <View style={styles.group} accessibilityLiveRegion="polite" testID={`${testIDPrefix}.quitOffer`}>
          <AppText>{t(quitOffer === 'zero' ? 'weeklyReview.q.quitOfferZero' : 'weeklyReview.q.quitOffer')}</AppText>
          <SecondaryButton label={t('weeklyReview.q.quitOfferOpen')} onPress={onOpenQuitPlan} testID={`${testIDPrefix}.quitOffer.open`} />
          <TextLink label={t('common.notNow')} onPress={onHideQuitOffer} testID={`${testIDPrefix}.quitOffer.notNow`} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.card,
  },
})
