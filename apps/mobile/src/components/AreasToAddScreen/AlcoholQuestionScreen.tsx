import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'
import { longTitleMaxFontSizeMultiplier } from '../../consts'
import { drinkingOf } from '../../drinking'
import { useAreasToAdd, useLeaveInFront, useLeaveRefused, useMessageInView, useOnboarding } from '../../hooks'
import { keepAlcoholTitleWhole } from '../../japaneseBreaks'
import type { DrinkingAnswer, DrinkingQuestion } from '../../onboardingAnswers'
import { canCalculateScore } from '../../onboardingFlow'
import { AlcoholQuestionBody, alcoholQuestionTitleKeys } from '../AlcoholQuestions'
import { OnboardingStorageErrorView } from '../OnboardingProvider'
import { AppText, TextLink } from '../OnboardingParts'
import type { AlcoholEntryPlace } from './AlcoholEntry'
import { useAnswerTap } from './AnswerEntries'
import { EntryStatus } from './EntryFooter'
import { EntryFrame } from './EntryFrame'
import { EntryLoading } from './EntryLoading'

const testIDs = {
  areasToAdd: {
    days: { row: 'area.add.alcoholDays', screen: 'area.add.alcoholDays.screen', back: 'area.add.alcoholDays.back' },
    usual: { row: 'area.add.alcoholUsual', screen: 'area.add.alcoholUsual.screen', back: 'area.add.alcoholUsual.back' },
    most: { row: 'area.add.alcoholMost', screen: 'area.add.alcoholMost.screen', back: 'area.add.alcoholMost.back' },
  },
  profile: {
    days: { row: 'me.alcohol.days', screen: 'me.alcohol.days.screen', back: 'me.alcohol.days.back' },
    usual: { row: 'me.alcohol.usual', screen: 'me.alcohol.usual.screen', back: 'me.alcohol.usual.back' },
    most: { row: 'me.alcohol.most', screen: 'me.alcohol.most.screen', back: 'me.alcohol.most.back' },
  },
} as const satisfies Record<AlcoholEntryPlace, Record<DrinkingQuestion, { row: string; screen: string; back: string }>>

export type AlcoholQuestionScreenProps = {
  question: DrinkingQuestion
  place: AlcoholEntryPlace
  // To "Do you drink alcohol?".
  onClose: () => void
}

// One of our three alcohol questions on its own page (alcohol-questions.md 3): a tap on an answer saves and closes, and
// "Clear" takes the saved one away.
export const AlcoholQuestionScreen = (props: AlcoholQuestionScreenProps) => {
  const { status } = useOnboarding()
  if (status === 'error') return <OnboardingStorageErrorView />
  if (status === 'loading') return <EntryLoading />
  return <LoadedQuestion {...props} />
}

const LoadedQuestion = ({ question, place, onClose }: AlcoholQuestionScreenProps) => {
  const { t } = useTranslation()
  const { answers, healthConsent } = useOnboarding()
  const areas = useAreasToAdd()
  const { leave: leaveInFront } = useLeaveInFront()
  const { leave, leaveRefused } = useLeaveRefused(leaveInFront)
  const close = useCallback(() => leave(onClose), [leave, onClose])
  const { save, isSaving, message } = useAnswerTap(close, (refusedAs) => leaveRefused(refusedAs, onClose))
  const messageInView = useMessageInView()
  // Without "Yes" or the health agreement it isn't asked: a link opened it, or another phone changed the answer.
  const isAsked = canCalculateScore(healthConsent) && answers.alcohol === 'yes'

  useEffect(() => {
    if (!isAsked) close()
  }, [close, isAsked])
  if (!isAsked) return null

  const { row, screen, back } = testIDs[place][question]
  const value = drinkingOf(answers)[question]
  const title = t(alcoholQuestionTitleKeys[question])
  const drawnTitle = keepAlcoholTitleWhole(title)
  const saveAnswer = (answer: DrinkingAnswer | null) => {
    if (!isSaving()) save(() => areas.save.drinking(question, answer))
  }

  return (
    <EntryFrame testID={screen} backTestID={back} onBack={close} scrollRef={messageInView.scrollRef}>
      <AppText variant="title" maxScale={longTitleMaxFontSizeMultiplier} accessibilityLabel={drawnTitle === title ? undefined : title}>
        {drawnTitle}
      </AppText>
      <AlcoholQuestionBody question={question} value={value} onSelect={saveAnswer} showsIntro testID={row} />
      {value === null ? null : <TextLink isFlush label={t('common.clear')} onPress={() => saveAnswer(null)} testID={`${row}.clear`} />}
      {message ? (
        <View {...messageInView.place} testID={`${row}.messagePlace`}>
          <EntryStatus message={message} testID={`${row}.message`} />
        </View>
      ) : null}
    </EntryFrame>
  )
}
