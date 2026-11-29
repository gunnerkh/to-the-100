import { Redirect } from 'expo-router'
import { useOnboarding } from '../../hooks'
import { resumeStep, stepPaths } from '../../onboardingFlow'

// /onboarding resumes on the saved step.
const OnboardingIndex = () => {
  const { currentStep, healthConsent } = useOnboarding()
  return <Redirect href={stepPaths[resumeStep(currentStep, healthConsent)]} />
}

export default OnboardingIndex
