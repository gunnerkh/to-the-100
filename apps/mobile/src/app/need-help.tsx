import { useRouter } from 'expo-router'
import { useMemo } from 'react'
import { NeedHelpScreen } from '../components'
import { createNeedHelpServices } from '../needHelpServices'

// A modal above the check-in sheet or the tabs. The app lock screen opens the same screen inside the lock.
const NeedHelpRoute = () => {
  const router = useRouter()
  const services = useMemo(() => createNeedHelpServices(), [])
  return <NeedHelpScreen services={services} onClose={() => router.back()} showUnverified={__DEV__} />
}

export default NeedHelpRoute
