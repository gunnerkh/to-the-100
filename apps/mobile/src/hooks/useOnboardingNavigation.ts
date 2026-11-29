import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { canSkip, nextStep, previousStep, skipStep, stepPaths, type OnboardingStep } from '../onboardingFlow'
import { useOnboarding } from './useOnboarding'

// Moves between onboarding screens and remembers the current one, so a restart resumes there.
export const useOnboardingNavigation = (step: OnboardingStep) => {
  const router = useRouter()
  const { goToStep, update } = useOnboarding()

  const goTo = useCallback(
    (target: OnboardingStep) => {
      goToStep(target)
      router.push(stepPaths[target])
    },
    [goToStep, router],
  )

  const goNext = useCallback(() => {
    const target = nextStep(step)
    if (target) goTo(target)
  }, [goTo, step])

  // Back keeps every answer. After a restart there is no history, so it opens the previous screen instead.
  const goBack = useCallback(() => {
    const target = previousStep(step)
    if (!target) return
    goToStep(target)
    if (router.canGoBack()) router.back()
    else router.replace(stepPaths[target])
  }, [goToStep, router, step])

  const skip = useCallback(() => {
    update((answers) => skipStep(answers, step))
    goNext()
  }, [goNext, step, update])

  return {
    goNext,
    goBack: previousStep(step) ? goBack : undefined,
    skip: canSkip(step) ? skip : undefined,
    goTo,
  }
}
