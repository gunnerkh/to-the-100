import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { AppState, BackHandler, StyleSheet, View } from 'react-native'
import type { AccountGate } from '../../accountGate'
import type { AccountGateView } from '../../accountGateView'
import { closeScreensMs } from '../../consts'
import { useAccountGateView, useOptionalAppLock } from '../../hooks'
import { NeedHelpScreen, type NeedHelpServices } from '../NeedHelpScreen'
import { WindowCover } from '../WindowCover'
import { AccountCheckingCover } from './AccountCheckingCover'
import { AccountUnreadableView } from './AccountUnreadableView'

export type AccountGateScreensProps = {
  gate: AccountGate
  needHelpServices: NeedHelpServices
  /** Closes the screens open above the first one; answers whether there were any. */
  closeOpenScreens: () => boolean
  /** The phone was wiped and the app starts again: `onRestart` is called once the open screens are closed. */
  isRestartWaiting: boolean
  onRestart: () => void
  /** True while the open screens close; false once the app is mounted again. */
  onClosingChange: (isClosing: boolean) => void
  /** The app: its stores and its routes. Not called before the first answer. */
  children: (view: Pick<AccountGateView, 'isOtherAccount' | 'mismatchCount'>) => ReactNode
}

/**
 * The account gate on screen (RF-126, architecture 5.3.3): nothing of the app is mounted before this phone has said
 * whose information it holds. After that the screens stay mounted, under a cover while the answer is read again, so the
 * owner comes back to the same screen. The cover is app lock's (`WindowCover`), so it is also above full-screen modals
 * and dialogs; app lock's own comes first.
 */
export const AccountGateScreens = ({ gate, needHelpServices, closeOpenScreens, isRestartWaiting, onRestart, onClosingChange, children }: AccountGateScreensProps) => {
  const view = useAccountGateView(gate)
  const appLock = useOptionalAppLock()
  const isUnderAppLock = appLock ? appLock.snapshot.isLocked || appLock.snapshot.isCovered : false
  // Need help? opens inside the unreadable screen. An answer that comes meanwhile waits until it is closed.
  const [showsNeedHelp, setShowsNeedHelp] = useState(false)
  const [hasStarted, setHasStarted] = useState(false)
  const isStarted = hasStarted || (view.hasAnswer && !showsNeedHelp)
  if (isStarted !== hasStarted) setHasStarted(isStarted)

  // Someone else's information, or a wiped phone: the open screens close first, under the cover, and only then does the app
  // remount. Remounting the stack while two modals are open (Snap or say or Need help over the check-in) leaves
  // an empty one of them on screen on iOS, black and with no way out.
  const [closedCount, setClosedCount] = useState(view.mismatchCount)
  // Nothing is open before the start.
  if (!isStarted && closedCount !== view.mismatchCount) setClosedCount(view.mismatchCount)
  // Need help and the self-harm sheet stay until the person closes them.
  const isHeld = useSyncExternalStore(gate.onChange, gate.isHeld)
  const isRestarting = isStarted && isRestartWaiting && !isHeld
  const isClosing = isRestarting || (isStarted && closedCount !== view.mismatchCount)
  const closingSince = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (!isClosing) return undefined
    const finish = () => {
      closingSince.current = null
      setClosedCount(view.mismatchCount)
      if (isRestarting) onRestart()
    }
    if (closeOpenScreens()) closingSince.current = performance.now()
    // A second reason that comes meanwhile waits for the same screens.
    const waitMs = closingSince.current === null ? 0 : closingSince.current + closeScreensMs - performance.now()
    if (waitMs <= 0) {
      finish()
      return undefined
    }
    const timer = setTimeout(finish, waitMs)
    return () => clearTimeout(timer)
  }, [isClosing, isRestarting, view.mismatchCount, closeOpenScreens, onRestart])

  useLayoutEffect(() => {
    if (!isClosing) return undefined
    onClosingChange(true)
    return () => onClosingChange(false)
  }, [isClosing, onClosingChange])

  // The first read, and another each time the app comes back while it can't be opened.
  useEffect(() => {
    if (isStarted) return undefined
    void gate.refresh()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void gate.refresh()
    })
    return () => subscription.remove()
  }, [gate, isStarted])

  const layer = (() => {
    if (showsNeedHelp) return <NeedHelpScreen services={needHelpServices} onClose={() => setShowsNeedHelp(false)} showUnverified={__DEV__} isInsideCover />
    if (view.layer === 'checking' || (isClosing && view.layer === 'none')) return <AccountCheckingCover />
    if (view.layer === 'unreadable') {
      return <AccountUnreadableView isRetrying={view.isRetrying} onTryAgain={() => void gate.retry()} onNeedHelp={() => setShowsNeedHelp(true)} />
    }
    return null
  })()

  // Android Back: out of Need help, or out of the app; never to a screen underneath.
  const goBack = () => {
    if (showsNeedHelp) setShowsNeedHelp(false)
    else if (view.layer === 'unreadable') BackHandler.exitApp()
  }
  // Before the start there is no cover and no screen: Back leaves the app by itself.
  useEffect(() => {
    if (isStarted || !showsNeedHelp) return undefined
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setShowsNeedHelp(false)
      return true
    })
    return () => subscription.remove()
  }, [isStarted, showsNeedHelp])

  if (!isStarted) return <View style={styles.fill}>{layer}</View>
  const isCovered = layer !== null
  return (
    <>
      <View
        style={[styles.fill, isCovered && styles.covered]}
        accessibilityElementsHidden={isCovered}
        importantForAccessibility={isCovered ? 'no-hide-descendants' : 'auto'}
        testID="me.accountGate.content"
      >
        {children({ isOtherAccount: view.isOtherAccount && !isClosing, mismatchCount: closedCount })}
      </View>
      <WindowCover visible={isCovered && !isUnderAppLock} onRequestClose={goBack} testID="me.accountGate.cover">
        {layer}
      </WindowCover>
    </>
  )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  // Still mounted, but not drawn: nothing personal is there if the cover comes a moment late.
  covered: {
    opacity: 0,
  },
})
