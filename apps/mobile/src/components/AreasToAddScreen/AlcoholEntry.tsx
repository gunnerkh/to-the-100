import { useFocusEffect } from 'expo-router'
import { useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View, type ViewInstance } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import { spacing } from '../../consts'
import { drinkingOf, drinkingQuestions } from '../../drinking'
import { useAreasToAdd, useFocusOffer, useOnboarding, useThemeColors } from '../../hooks'
import { keepAlcoholTitleWhole } from '../../japaneseBreaks'
import type { AlcoholAnswer, DrinkingQuestion } from '../../onboardingAnswers'
import { alcoholQuestionTitleKeys, drinkingAnswerText, givenDrinkingAnswer } from '../AlcoholQuestions'
import { CardRowButton } from '../CardRow'
import { AppText, Disclosure, DividedCard, SingleChoice } from '../OnboardingParts'
import { alcoholOptions } from '../OnboardingSteps'
import { SmallIcon } from '../SmallIcon'
import { useAnswerTap } from './AnswerEntries'
import { EntryStatus } from './EntryFooter'
import { EntryFrame } from './EntryFrame'
import type { EntryProps } from './types'

// The setup question. The signed safety note stands under the answers from the start when it applies (profile 7.4, ruling
// 5.3; alcohol-questions.md 4). The screen reader hears it with the question, before the first tap.
const testIDs = {
  areasToAdd: {
    screen: 'area.add.alcohol',
    back: 'area.add.back',
    why: 'area.add.whyWeAsk',
    answer: 'area.add.answer',
    caution: 'area.add.alcoholCaution',
    message: 'area.add.message',
    // Not `area.add.alcohol.days`: its answers would have six parts, and five is the most.
    rows: { days: 'area.add.alcoholDays', usual: 'area.add.alcoholUsual', most: 'area.add.alcoholMost' },
  },
  profile: {
    screen: 'me.alcohol',
    back: 'me.alcohol.back',
    why: 'me.alcohol.whyWeAsk',
    answer: 'me.alcohol.answer',
    caution: 'me.alcohol.caution',
    message: 'me.alcohol.message',
    rows: { days: 'me.alcohol.days', usual: 'me.alcohol.usual', most: 'me.alcohol.most' },
  },
} as const

// Profile asks the same question on the same screen, under its own test IDs.
export type AlcoholEntryPlace = keyof typeof testIDs

export type AlcoholEntryProps = EntryProps & {
  place?: AlcoholEntryPlace
  // False: the tap was ignored, as another question is opening already.
  onOpenQuestion: (question: DrinkingQuestion) => boolean
}

export const AlcoholEntry = ({ place = 'areasToAdd', onOpenQuestion, onSaved, onRefused, onBack }: AlcoholEntryProps) => {
  const ids = testIDs[place]
  const { t } = useTranslation()
  const areas = useAreasToAdd()
  const { alcoholCaution } = useFocusOffer()
  const { save, isSaving, message } = useAnswerTap(onSaved, onRefused)
  const { alcohol } = useOnboarding().answers
  const title = t('onboarding.alcohol.title')
  const note = alcoholCaution ? t('focusDetail.alcoholCaution') : null

  // "Yes" stays: its three questions come up under it.
  const choose = (chosen: AlcoholAnswer) => {
    if (isSaving()) return
    save(() => areas.save.alcohol(chosen), chosen === 'yes' ? () => undefined : undefined)
  }

  return (
    <EntryFrame testID={ids.screen} backTestID={ids.back} onBack={onBack}>
      <AppText variant="title" accessibilityLabel={note ? `${title} ${note}` : undefined} testID={`${ids.screen}.title`}>
        {title}
      </AppText>
      <Disclosure label={t('common.whyWeAsk')} testID={ids.why}>
        <AppText>{t('onboarding.alcohol.whyWeAskBody')}</AppText>
      </Disclosure>
      <SingleChoice
        options={alcoholOptions.map((option) => ({ value: option.value, label: t(option.labelKey), testID: `${ids.answer}.${option.value}` }))}
        selected={alcohol}
        onSelect={choose}
      />
      {note ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={ids.caution}>
          <AppText variant="secondary">{note}</AppText>
        </View>
      ) : null}
      <EntryStatus message={message} testID={ids.message} />
      {alcohol === 'yes' ? <DrinkingRows onOpen={onOpenQuestion} testIDs={ids.rows} /> : null}
    </EntryFrame>
  )
}

// Our three questions with their saved answers (alcohol-questions.md 3).
const DrinkingRows = ({ onOpen, testIDs: rowTestIDs }: { onOpen: AlcoholEntryProps['onOpenQuestion']; testIDs: Record<DrinkingQuestion, string> }) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const drinking = drinkingOf(useOnboarding().answers)
  const rowRefs = useRef<Partial<Record<DrinkingQuestion, ViewInstance | null>>>({})
  const opened = useRef<DrinkingQuestion | null>(null)

  // Back from a question: its row gets the screen reader's focus.
  useFocusEffect(
    useCallback(() => {
      const question = opened.current
      opened.current = null
      if (question === null) return undefined
      const frame = focusOn({ current: rowRefs.current[question] })
      return () => cancelAnimationFrame(frame)
    }, []),
  )

  return (
    <DividedCard>
      {drinkingQuestions.map((question) => {
        const label = t(alcoholQuestionTitleKeys[question])
        const given = givenDrinkingAnswer(drinking, question)
        const value = given && drinkingAnswerText(t, i18n.language, given)
        return (
          <CardRowButton
            key={question}
            ref={(view) => {
              rowRefs.current[question] = view
            }}
            accessibilityRole="button"
            accessibilityLabel={value === null ? t('profile.rowEmptyA11y', { label }) : `${label}, ${value}`}
            onPress={() => {
              if (onOpen(question)) opened.current = question
            }}
            testID={rowTestIDs[question]}
          >
            <View style={styles.row}>
              <View style={styles.texts}>
                <AppText>{keepAlcoholTitleWhole(label)}</AppText>
                <AppText variant="secondary">{value ?? '—'}</AppText>
              </View>
              <SmallIcon name="chevron-forward" size={24} color={themeColors.accent} />
            </View>
          </CardRowButton>
        )
      })}
    </DividedCard>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
  },
  texts: {
    flex: 1,
  },
})
