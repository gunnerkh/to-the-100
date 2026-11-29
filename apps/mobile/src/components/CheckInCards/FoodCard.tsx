import { useState } from 'react'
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
import { AppText, MultiChoice, SecondaryButton, SingleChoice, StatusMessage } from '../OnboardingParts'
import { CheckInCard } from './CheckInCard'
import type { CardProps } from './types'

type GoodChip = GoodGroup | 'none'

// Card D (always; a day card). Yes or no per food group, no portions. Nothing is pre-ticked: an untouched question
// stays "not answered". The two questions are stored separately; "Yes" counts only once a chip says which foods.
// TODO(Halimat): chip icons, "What counts?" examples, and pre-fill from confirmed meal logs (Snap or say).
export const FoodCard = ({ answers, onAnswer, onFinished, dayTag, onLayout, headerRef }: CardProps) => {
  const { t } = useTranslation()
  const { fontScale } = useWindowDimensions()
  const [showsSnapPlaceholder, setShowsSnapPlaceholder] = useState(false)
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
      title={t(isYesterday ? 'checkIn.food.questionYesterday' : 'checkIn.food.question')}
      testID="checkIn.food"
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
            testID: `checkIn.food.option.${option.id}`,
          })),
          { value: 'none', label: t('checkIn.food.noneOfThese'), testID: 'checkIn.food.option.noneOfThese' },
        ]}
        selected={goodSelected}
        onToggle={(chip) => onAnswer({ goodGroups: toggleGoodGroup(answers.goodGroups, chip) })}
      />
      <View style={styles.question}>
        <AppText variant="question">{t(isYesterday ? 'checkIn.food.limitQuestionYesterday' : 'checkIn.food.limitQuestion')}</AppText>
        <AppText variant="secondary">{t('checkIn.food.limitHelper')}</AppText>
        <SingleChoice<'yes' | 'no'>
          options={[
            { value: 'yes', label: t('common.yes'), testID: 'checkIn.food.limit.answer.yes' },
            { value: 'no', label: t('common.no'), testID: 'checkIn.food.limit.answer.no' },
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
                testID: `checkIn.food.limit.option.${option.id}`,
              }))}
              selected={(answers.limitGroups ?? []) as LimitGroup[]}
              onToggle={(group) => answerLimit(toggleLimitGroup(answers, group))}
            />
          </>
        ) : null}
      </View>
      <SecondaryButton label={t('checkIn.food.snapOrSay')} onPress={() => setShowsSnapPlaceholder(true)} testID="checkIn.food.snapOrSay" />
      {showsSnapPlaceholder ? <StatusMessage text={t('checkIn.food.snapComingSoon')} testID="checkIn.food.snapPlaceholder" /> : null}
    </CheckInCard>
  )
}

const styles = StyleSheet.create({
  question: {
    gap: spacing.item,
  },
})
