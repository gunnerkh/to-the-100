import { useRouter } from 'expo-router'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { BackHandler } from 'react-native'
import { NeedHelpScreen } from '../components'
import { useScreenHolds } from '../hooks'
import { createNeedHelpServices } from '../needHelpServices'
import { needHelpPath } from '../routeGate'

// A modal above the check-in sheet or the tabs. The app lock screen opens the same screen inside the lock.
// Opened from a link, so it has the back arrow (need-help.md 3 item 1, RF-55); the lock screen's copy keeps ✕.
// While it is on top the account gate covers and closes nothing (RF-126); what waited comes when it closes.
const NeedHelpRoute = () => {
  const router = useRouter()
  const services = useMemo(() => createNeedHelpServices(), [])
  const { holdScreens, isOtherAccount } = useScreenHolds()
  const releaseScreens = useRef<() => void>(() => undefined)
  useLayoutEffect(() => {
    const release = holdScreens(needHelpPath)
    releaseScreens.current = release
    return release
  }, [holdScreens])

  const close = useCallback(() => {
    const wasOtherAccount = isOtherAccount()
    releaseScreens.current()
    // Now someone else's information: the account gate closes every open screen, this one too, under its cover.
    if (isOtherAccount() && !wasOtherAccount && router.canGoBack()) return
    // The owner is back: the mismatch screen underneath is closed by now, and Back would show it for a moment.
    if (isOtherAccount() !== wasOtherAccount || !router.canGoBack()) router.replace('/')
    else router.back()
  }, [isOtherAccount, router])

  // Android Back is the arrow, or it would go back past the check above.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close()
      return true
    })
    return () => subscription.remove()
  }, [close])

  return <NeedHelpScreen services={services} onClose={close} showUnverified={__DEV__} presentation="pushed" />
}

export default NeedHelpRoute
