import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import {
  clearPatch,
  isCardAnswered,
  isLimitAnswered,
  limitAnswerPatch,
  toggleGoodGroup,
  toggleLimitGroup,
  type GoodGroup,
  type LimitGroup,
} from '../../checkInAnswers'
import { goodGroupOptions, largestTextFontScale, limitGroupOptions, spacing } from '../../consts'
import { useMealLogs } from '../../hooks'
import { AppText, MultiChoice, SecondaryButton, SingleChoice } from '../OnboardingParts'
import { CheckInCard } from './CheckInCard'
import type { CardProps } from './types'

type GoodChip = GoodGroup | 'none'

// Card D (always; a day card). Yes or no per food group, no portions. Nothing is pre-ticked: an untouched question
// stays "not answered". The two questions are stored separately; "Yes" counts only once a chip says which foods.
// Groups from meals confirmed by Snap or say are already written into the answers when the log is saved; the note
// "From the meals you logged" says where they came from (daily check-in card D).
// TODO(Halimat): chip icons and "What counts?" examples.
export const FoodCard = ({ answers, day, onAnswer, onFinished, dayTag, onLayout, headerRef, onSnapOrSay, pastDay = false }: CardProps) => {
  const { t } = useTranslation()
  // Past days in the weekly review (5.6) keep every ID within 5 segments (docs/qa/e2e.md 3): the limit question
  // there is `weeklyReview.otherDays.limit.*`, not `weeklyReview.otherDays.food.limit.*`.
  const base = pastDay ? 'weeklyReview.otherDays.food' : 'checkIn.food'
  const limitBase = pastDay ? 'weeklyReview.otherDays.limit' : 'checkIn.food.limit'
  const { fontScale } = useWindowDimensions()
  const loggedDay = useMealLogs()?.forDay(day) ?? null
  const hasLoggedGroups = (loggedDay?.goodGroups.length ?? 0) + (loggedDay?.limitGroups.length ?? 0) > 0
  const isYesterday = dayTag !== undefined
  const goodSelected: GoodChip[] =
    answers.goodGroups === null ? [] : answers.goodGroups.length === 0 ? ['none'] : (answers.goodGroups as GoodGroup[])
  const anyLimit = answers.limitAnswer === null ? null : answers.limitAnswer ? 'yes' : 'no'

  // The list moves on after question 2 is answered, never on each chip of question 1.
  const answerLimit = (patch: Parameters<CardProps['onAnswer']>[0]) => {
    const wasAnswered = isLimitAnswered(answers)
    onAnswer(patch)
    if (!wasAnswered && isLimitAnswered({ ...answers, ...patch })) onFinished()
  }

  return (
    <CheckInCard
      eyebrow={dayTag}
      title={t(pastDay ? 'weeklyReview.otherDays.foodQuestion' : isYesterday ? 'checkIn.food.questionYesterday' : 'checkIn.food.question')}
      testID={base}
      cardName={t('checkIn.cardName.food')}
      isAnswered={isCardAnswered('food', answers)}
      onClear={() => onAnswer(clearPatch.food)}
      onLayout={onLayout}
      headerRef={headerRef}
    >
      <MultiChoice<GoodChip>
        options={[
          ...goodGroupOptions.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
            testID: `${base}.option.${option.id}`,
          })),
          { value: 'none', label: t('checkIn.food.noneOfThese'), testID: `${base}.option.noneOfThese` },
        ]}
        selected={goodSelected}
        onToggle={(chip) => onAnswer({ goodGroups: toggleGoodGroup(answers.goodGroups, chip) })}
      />
      <View style={styles.question}>
        <AppText variant="question">{t(pastDay ? 'weeklyReview.otherDays.limitQuestion' : isYesterday ? 'checkIn.food.limitQuestionYesterday' : 'checkIn.food.limitQuestion')}</AppText>
        <AppText variant="secondary">{t('checkIn.food.limitHelper')}</AppText>
        <SingleChoice<'yes' | 'no'>
          options={[
            { value: 'yes', label: t('common.yes'), testID: `${limitBase}.answer.yes` },
            { value: 'no', label: t('common.no'), testID: `${limitBase}.answer.no` },
          ]}
          selected={anyLimit}
          onSelect={(value) => {
            if (value !== anyLimit) answerLimit(limitAnswerPatch(answers, value === 'yes'))
          }}
          layout={fontScale >= largestTextFontScale ? 'fill' : 'chip'}
        />
        {anyLimit === 'yes' ? (
          <>
            {(answers.limitGroups?.length ?? 0) === 0 ? (
              <AppText variant="secondary" accessibilityRole="text">
                {t('checkIn.food.limitPick')}
              </AppText>
            ) : null}
            <MultiChoice<LimitGroup>
              options={limitGroupOptions.map((option) => ({
                value: option.value,
                label: t(option.labelKey),
                testID: `${limitBase}.option.${option.id}`,
              }))}
              selected={(answers.limitGroups ?? []) as LimitGroup[]}
              onToggle={(group) => answerLimit(toggleLimitGroup(answers, group))}
            />
          </>
        ) : null}
      </View>
      {hasLoggedGroups ? (
        <AppText variant="secondary" testID={`${base}.fromLogs`}>
          {t('checkIn.food.fromPhotos')}
        </AppText>
      ) : null}
      {pastDay ? null : <SecondaryButton label={t('checkIn.food.snapOrSay')} onPress={() => onSnapOrSay?.('choose')} testID={`${base}.snapOrSay`} />}
    </CheckInCard>
  )
}

const styles = StyleSheet.create({
  question: {
    gap: spacing.item,
  },
})
