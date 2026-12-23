import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import type { HealthConsentState } from '../onboardingAnswers'
import { canSkip, nextStep, previousStep, skipStep, stepPaths, type OnboardingStep } from '../onboardingFlow'
import { useOnboarding } from './useOnboarding'

// Moves between onboarding screens and remembers the current one, so a restart resumes there.
// Next and Back follow the steps this user is asked: without the health-data consent, screens 5-7 are left out.
export const useOnboardingNavigation = (step: OnboardingStep) => {
  const router = useRouter()
  const { goToStep, update, healthConsent } = useOnboarding()
  const previous = previousStep(step, healthConsent)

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
      const target = nextStep(step, decision)
      if (target) goTo(target)
    },
    [goTo, step],
  )

  const goNext = useCallback(() => goNextWith(healthConsent), [goNextWith, healthConsent])

  // Back keeps every answer. After a restart there is no history, so it opens the previous screen instead.
  const goBack = useCallback(() => {
    if (!previous) return
    goToStep(previous)
    if (router.canGoBack()) router.back()
    else router.replace(stepPaths[previous])
  }, [goToStep, previous, router])

  const skip = useCallback(() => {
    update((answers) => skipStep(answers, step))
    goNext()
  }, [goNext, step, update])

  return {
    goNext,
    goNextWith,
    goBack: previous ? goBack : undefined,
    skip: canSkip(step) ? skip : undefined,
    goTo,
  }
}
