import { useRouter } from 'expo-router'
import { useMemo } from 'react'
import { NeedHelpScreen } from '../components'
import { createNeedHelpServices } from '../needHelpServices'

// A modal above the check-in sheet or the tabs. The app lock screen opens the same screen inside the lock.
// Opened from a link, so it has the back arrow (need-help.md 3 item 1, RF-55); the lock screen's copy keeps ✕.
const NeedHelpRoute = () => {
  const router = useRouter()
  const services = useMemo(() => createNeedHelpServices(), [])
  return <NeedHelpScreen services={services} onClose={() => router.back()} showUnverified={__DEV__} presentation="pushed" />
}

export default NeedHelpRoute
