import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { drinkAmountWordsOf, keepDrinkAmountWhole } from '../../japaneseBreaks'
import type { DrinkingAnswer, DrinkingQuestion } from '../../onboardingAnswers'
import { DrinkSizes } from '../DrinkSizes'
import { AnswerGrid, AppText } from '../OnboardingParts'
import { alcoholQuestionTitleKeys, drinkingAnswerOptions, drinkingAnswerText } from './answers'

export type AlcoholQuestionBodyProps = {
  question: DrinkingQuestion
  value: DrinkingAnswer | null
  onSelect: (answer: DrinkingAnswer) => void
  // "These answers don't change your score. …"
  showsIntro: boolean
  // `<testID>.caution`, `.sizes` and `.answer.<value>`.
  testID: string
}

// Under the title of one of our three alcohol questions (alcohol-questions.md 2), in setup, Profile and Areas to add.
// The safety note is there for everyone who sees the question, above the answers, so it is never a result.
export const AlcoholQuestionBody = ({ question, value, onSelect, showsIntro, testID }: AlcoholQuestionBodyProps) => {
  const { t, i18n } = useTranslation()
  const isAmount = question !== 'days'
  const options = drinkingAnswerOptions[question].map((given) => {
    const { answer } = given
    const label = drinkingAnswerText(t, i18n.language, given)
    const base = { value: answer, label, testID: `${testID}.answer.${answer}` }
    return isAmount
      ? { ...base, drawnLabel: keepDrinkAmountWhole(label), words: drinkAmountWordsOf(label) }
      : { ...base, isWide: answer === 'lessThan1' || answer === 'notSure' }
  })
  return (
    <View style={styles.body}>
      {showsIntro ? <AppText testID={`${testID}.intro`}>{t('alcoholQuestions.intro')}</AppText> : null}
      <AppText variant="secondary" testID={`${testID}.caution`}>
        {t('focusDetail.alcoholCaution')}
      </AppText>
      {isAmount ? (
        <>
          <View>
            <AppText variant="secondary">{t('checkIn.drinks.helper')}</AppText>
            <DrinkSizes testID={`${testID}.sizes`} />
          </View>
          <AppText>{t('alcoholQuestions.chooseHigher')}</AppText>
        </>
      ) : null}
      <AnswerGrid
        accessibilityLabel={t(alcoholQuestionTitleKeys[question])}
        options={options}
        columns={isAmount ? 2 : 4}
        selected={value}
        onSelect={onSelect}
        testID={`${testID}.answers`}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: spacing.cardGap,
  },
})
