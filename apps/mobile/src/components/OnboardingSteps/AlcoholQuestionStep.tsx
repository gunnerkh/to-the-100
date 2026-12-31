import { Redirect, useCanGoBack } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { longTitleMaxFontSizeMultiplier } from '../../consts'
import { alcoholSteps } from '../../drinking'
import { useOnboarding, useOnboardingNavigation } from '../../hooks'
import { keepAlcoholTitleWhole } from '../../japaneseBreaks'
import type { DrinkingQuestion } from '../../onboardingAnswers'
import { canCalculateScore, resumeStep, setDrinking, stepPaths } from '../../onboardingFlow'
import { AlcoholQuestionBody, alcoholQuestionTitleKeys } from '../AlcoholQuestions'
import { OnboardingScreen, PrimaryButton } from '../OnboardingParts'

const testIDs = {
  days: 'onboarding.alcohol.days',
  usual: 'onboarding.alcohol.usual',
  most: 'onboarding.alcohol.most',
} as const satisfies Record<DrinkingQuestion, string>

type Step = (typeof alcoholSteps)[number]

// One of our three questions after "Yes" on screen 6 (alcohol-questions.md 2). Continue works without an answer, and
// nothing comes after the third: no result, no thanks.
export const AlcoholQuestionStep = ({ step }: { step: Step['id'] }) => {
  const { t } = useTranslation()
  const canGoBack = useCanGoBack()
  const { answers, healthConsent, update } = useOnboarding()
  const { goNext } = useOnboardingNavigation(step)
  const question = alcoholSteps.find(({ id }) => id === step)?.question ?? 'days'
  // On the first of the three pages, and on the one setup reopens on: that one has no page under it.
  const [isFirstSeen] = useState(() => question === 'days' || !canGoBack)
  const testID = testIDs[question]
  const title = t(alcoholQuestionTitleKeys[question])
  // Only a link opens it without an agreement that counts, or without "Yes". Then as where setup reopens: the agreement
  // first. A saved "Yes" stays.
  if (!canCalculateScore(healthConsent)) return <Redirect href={stepPaths[resumeStep(step, healthConsent, answers.alcohol)]} />
  if (answers.alcohol !== 'yes') return <Redirect href="/onboarding/alcohol" />

  return (
    <OnboardingScreen
      step={step}
      testID={testID}
      title={title}
      drawnTitle={keepAlcoholTitleWhole(title)}
      titleMaxScale={longTitleMaxFontSizeMultiplier}
      footer={<PrimaryButton label={t('common.continue')} onPress={goNext} testID={`${testID}.continue`} />}
    >
      <AlcoholQuestionBody
        question={question}
        value={answers.drinking[question]}
        onSelect={(answer) => update((current) => setDrinking(current, question, answer))}
        showsIntro={isFirstSeen}
        testID={testID}
      />
    </OnboardingScreen>
  )
}
