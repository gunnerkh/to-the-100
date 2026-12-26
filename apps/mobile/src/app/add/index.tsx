import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { AreasToAddScreen } from '../../components'
import { useConnectStepReturn, useOpenAreaLink } from '../../hooks'

// Areas to add: /add, tothe100://add (home-and-pillars, A3). Opened with nothing under it, Back goes to Home.
const AreasToAddRoute = () => {
  const router = useRouter()
  const open = useOpenAreaLink()
  const connectStepReturn = useConnectStepReturn()
  const back = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router])
  const home = useCallback(() => router.replace('/'), [router])
  return <AreasToAddScreen onOpen={open} onBack={back} onHome={home} connectStepReturn={connectStepReturn} />
}

// Expo Router requires a default export for route files.
export default AreasToAddRoute
