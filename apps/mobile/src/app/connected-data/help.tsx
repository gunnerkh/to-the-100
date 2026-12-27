import { Redirect, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { ConnectedDataHelpScreen } from '../../components'
import { useOnboarding } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'

// iPhone: the steps in the Health app, opened from Connected data, or by a link with nothing under it.
const ConnectedDataHelpRoute = () => {
  const router = useRouter()
  const { status, healthConsent, services } = useOnboarding()
  const back = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/connected-data')), [router])
  if (services.healthAdapter.platform !== 'ios') return <Redirect href="/connected-data" />
  return <ConnectedDataHelpScreen isHealthOff={status === 'ready' && !canCalculateScore(healthConsent)} onBack={back} />
}

export default ConnectedDataHelpRoute
