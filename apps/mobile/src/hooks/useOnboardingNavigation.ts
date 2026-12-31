import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import type { HealthConsentState } from '../onboardingAnswers'
import { canSkip, isHealthStep, nextStep, previousStep, skipStep, stepPaths, type OnboardingStep } from '../onboardingFlow'
import { useOnboarding } from './useOnboarding'

// Moves between onboarding screens and remembers the current one, so a restart resumes there.
// Next and Back follow the steps this user is asked: without the health-data consent, screens 5-7 are left out.
export const useOnboardingNavigation = (step: OnboardingStep) => {
  const router = useRouter()
  const { answers, goToStep, update, updateHealthAnswer, healthConsent } = useOnboarding()
  const { alcohol } = answers
  const previous = previousStep(step, healthConsent, alcohol)

  const goTo = useCallback(
    (target: OnboardingStep) => {
      goToStep(target)
      router.push(stepPaths[target])
    },
    [goToStep, router],
  )

  // Lets the consent screen move on with the decision it has just stored, before the context re-renders.
  const goNextWith = useCallback(
    (decision: HealthConsentState | null) => {
      const target = nextStep(step, decision, alcohol)
      if (target) goTo(target)
    },
    [alcohol, goTo, step],
  )

  const goNext = useCallback(() => goNextWith(healthConsent), [goNextWith, healthConsent])

  // Back keeps every answer. It opens the previous step, also when pages that are no longer asked lie between (RF-248).
  // After a restart there is no history.
  const goBack = useCallback(() => {
    if (!previous) return
    goToStep(previous)
    if (router.canGoBack()) router.dismissTo(stepPaths[previous])
    else router.replace(stepPaths[previous])
  }, [goToStep, previous, router])

  const skip = useCallback(() => {
    const save = isHealthStep(step) ? updateHealthAnswer : update
    save((current) => skipStep(current, step))
    // Skipping "Do you drink alcohol?" skips its three questions too: `alcohol` is still the answer from before the skip.
    const target = nextStep(step, healthConsent, skipStep(answers, step).alcohol)
    if (target) goTo(target)
  }, [answers, goTo, healthConsent, step, update, updateHealthAnswer])

  return {
    goNext,
    goNextWith,
    goBack: previous ? goBack : undefined,
    skip: canSkip(step) ? skip : undefined,
    goTo,
  }
}
