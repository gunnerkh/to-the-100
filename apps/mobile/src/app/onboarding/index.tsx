import { Redirect } from 'expo-router'
import { useOnboarding } from '../../hooks'
import { stepPaths } from '../../onboardingFlow'

// /onboarding resumes on the saved step.
const OnboardingIndex = () => {
  const { currentStep } = useOnboarding()
  return <Redirect href={stepPaths[currentStep]} />
}

export default OnboardingIndex
