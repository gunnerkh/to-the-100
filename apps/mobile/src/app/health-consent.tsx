import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { appAiConsentGate } from '../aiConsentServices'
import { ConnectHealthScreen, HealthConsentScreen, OnboardingLoadingView, OnboardingStorageErrorView } from '../components'
import { useConnectStep, useOnboarding } from '../hooks'

// The health-data consent as a full-screen modal, opened from Me, Home or an area page when it is off. Agreeing never
// turns AI reading back on (consent ruling 3). After a "yes" the step that connects Apple Health or Health Connect
// takes its place; `?step=connect` (the row in Me and the links) opens that step at once, while health is on.
const HealthConsentRoute = () => {
  const { status, completed } = useOnboarding()
  // RF-209: a link can start the app here. Until the agreement is read, it looks like "not given", and someone who agreed
  // would be asked again, next to a button that turns health information off.
  if (status === 'loading') return <OnboardingLoadingView />
  if (status === 'error') return <OnboardingStorageErrorView />
  // Setup asks for the agreement at its own step. Home sends someone in the middle of setup back to it.
  if (!completed) return <Redirect href="/" />
  return <LoadedHealthConsent />
}

// `useConnectStep` decides once, when it is first shown, so this is shown only with the agreement read.
const LoadedHealthConsent = () => {
  const router = useRouter()
  const { step } = useLocalSearchParams<{ step?: string }>()
  const { healthConsent } = useOnboarding()
  // Opened by a link with nothing under it: Home.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'))
  const connectStep = useConnectStep({ onClose: close, opensAtOnce: step === 'connect' && healthConsent === 'granted' })
  if (connectStep.isOpen) return <ConnectHealthScreen onClose={close} />
  return <HealthConsentScreen gate={appAiConsentGate()} onAgreed={connectStep.onAgreed} onDone={close} />
}

export default HealthConsentRoute
