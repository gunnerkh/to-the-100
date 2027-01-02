import { Redirect } from 'expo-router'
import { useEffect, useState } from 'react'
import { useOnboarding } from '../../hooks'
import { resumeStep, stepPaths } from '../../onboardingFlow'

// /onboarding resumes on the saved step. Someone who is surely signed in never gets "Save your score": they resume on the
// step before it, where setup finishes (Dr. Fatima, RF-210 ruling 5).
const OnboardingIndex = () => {
  const { answers, currentStep, healthConsent, services } = useOnboarding()
  const step = resumeStep(currentStep, healthConsent, answers.alcohol)
  const asksSignedIn = step === 'save'
  const [isSignedIn, setIsSignedIn] = useState<boolean | null>(null)

  useEffect(() => {
    if (!asksSignedIn) return undefined
    let isActive = true
    void services
      .isSignedIn()
      .catch(() => false)
      .then((signedIn) => {
        if (isActive) setIsSignedIn(signedIn)
      })
    return () => {
      isActive = false
    }
  }, [asksSignedIn, services])

  if (asksSignedIn && isSignedIn === null) return null
  return <Redirect href={stepPaths[asksSignedIn && isSignedIn ? 'rhythm' : step]} />
}

export default OnboardingIndex
