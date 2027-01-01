import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { AppState, BackHandler, StyleSheet, View } from 'react-native'
import type { AccountGate } from '../../accountGate'
import type { AccountGateLayer, AccountGateView } from '../../accountGateView'
import { checkingLineDelayMs, closeScreensMs } from '../../consts'
import { ScreensCoveredContext, useAccountGateView, useDelayedFlag, useOptionalAppLock } from '../../hooks'
import { canStartOver } from '../../failedStart'
import type { NeedHelpServices } from '../../needHelpServiceTypes'
import type { StartNeedHelp } from '../../startNeedHelp'
import type { WipeSnapshot } from '../../wipeState'
import { NeedHelpScreen } from '../NeedHelpScreen'
import { WindowCover } from '../WindowCover'
import { AccountCheckingCover } from './AccountCheckingCover'
import { AccountUnreadableView } from './AccountUnreadableView'
import { KeyMissingView, type KeyMissingStep } from './KeyMissingView'
import { NeedsUpdateView, PhoneFullView } from './StartFaultViews'
import { WipeFailedView } from './WipeFailedView'

type ShownLayer = AccountGateLayer | 'wipeFailed'

export type AccountGateScreensProps = {
  gate: AccountGate
  needHelpServices: NeedHelpServices
  /** Need help links that come before the first answer. */
  startNeedHelp: StartNeedHelp
  /** Closes the screens open above the first one; answers whether there were any. */
  closeOpenScreens: () => boolean
  /** The phone was wiped and the app starts again: `onRestart` is called once the open screens are closed, or at once before the start. */
  isRestartWaiting: boolean
  onRestart: (hasScreens: boolean) => void
  /** A failed wipe covers everything until the app starts again, whatever the gate says (RF-145). */
  wipe: Pick<WipeSnapshot, 'failedMode' | 'isRetrying' | 'mayEraseWait'>
  onRetryWipe: () => void
  /** The person confirmed "Delete and start again" (RF-191, MOB-006). */
  onStartOver: () => void
  /** A build where people can sign in. */
  hasAccounts: boolean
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
export const AccountGateScreens = ({ gate, needHelpServices, startNeedHelp, closeOpenScreens, isRestartWaiting, onRestart, wipe, onRetryWipe, onStartOver, hasAccounts, onClosingChange, children }: AccountGateScreensProps) => {
  const view = useAccountGateView(gate)
  const appLock = useOptionalAppLock()
  const isUnderAppLock = appLock ? appLock.snapshot.isLocked || appLock.snapshot.isCovered : false
  // Need help? opens inside the cover. An answer that comes meanwhile waits until it is closed.
  const [needHelpFrom, setNeedHelpFrom] = useState<ShownLayer | 'link' | null>(null)
  const showsNeedHelp = needHelpFrom !== null
  // Closed again over the screen it was opened from: focus returns to its link.
  const [returnedTo, setReturnedTo] = useState<ShownLayer | null>(null)
  const [hasStarted, setHasStarted] = useState(false)
  // After a wipe that failed at the start, the app is mounted once everything is reset: Welcome reads its message once.
  const isStarted = hasStarted || (view.hasAnswer && !showsNeedHelp && wipe.failedMode === null)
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
      if (isRestarting) onRestart(true)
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

  useEffect(() => {
    if (!isStarted && isRestartWaiting) onRestart(false)
  }, [isStarted, isRestartWaiting, onRestart])

  // The first read, and another each time the app comes back while it can't be opened.
  useEffect(() => {
    if (isStarted) return undefined
    void gate.refresh()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void gate.refresh()
    })
    return () => subscription.remove()
  }, [gate, isStarted])

  // Before the first answer there is no screen to open a link on; while Need help is open here, it is already open.
  useLayoutEffect(() => {
    if (isStarted && !showsNeedHelp) return undefined
    const open = () => {
      if (startNeedHelp.take()) setNeedHelpFrom((from) => from ?? 'link')
    }
    const stop = startNeedHelp.onAsk(open)
    open()
    return stop
  }, [isStarted, showsNeedHelp, startNeedHelp])

  const failedWipe = isHeld || isRestarting ? null : wipe.failedMode
  const shownLayer: ShownLayer = failedWipe ? 'wipeFailed' : isClosing && view.layer === 'none' ? 'checking' : view.layer
  // Counted here, not in the cover: Need help over it does not start the second again.
  const isSlow = useDelayedFlag(shownLayer === 'checking', checkingLineDelayMs)
  if (returnedTo !== null && (returnedTo !== shownLayer || isUnderAppLock)) setReturnedTo(null)
  const [keyMissingStep, setKeyMissingStep] = useState<KeyMissingStep>('shown')
  // Need help? comes back to the first step.
  if (keyMissingStep !== 'shown' && (!canStartOver(failedWipe) || showsNeedHelp)) setKeyMissingStep('shown')
  const isConfirmingStartOver = keyMissingStep === 'confirm' && !wipe.isRetrying && !isUnderAppLock
  const openNeedHelp = () => setNeedHelpFrom(shownLayer)
  const closeNeedHelp = useCallback(() => {
    setReturnedTo(needHelpFrom === 'link' ? null : needHelpFrom)
    setNeedHelpFrom(null)
  }, [needHelpFrom])

  const layer = (() => {
    if (showsNeedHelp) return <NeedHelpScreen services={needHelpServices} onClose={closeNeedHelp} showUnverified={__DEV__} isInsideCover />
    if (failedWipe === 'unknown') {
      return <AccountUnreadableView isRetrying={wipe.isRetrying} onTryAgain={onRetryWipe} onNeedHelp={openNeedHelp} isBackFromNeedHelp={returnedTo === 'wipeFailed'} />
    }
    if (canStartOver(failedWipe)) {
      return <KeyMissingView reason={failedWipe} isRetrying={wipe.isRetrying} onTryAgain={onRetryWipe} onStartOver={onStartOver} step={keyMissingStep} onStep={setKeyMissingStep} hasAccounts={hasAccounts} onNeedHelp={openNeedHelp} isBackFromNeedHelp={returnedTo === 'wipeFailed'} />
    }
    if (failedWipe === 'needsUpdate' || failedWipe === 'phoneFull') {
      const FaultView = failedWipe === 'needsUpdate' ? NeedsUpdateView : PhoneFullView
      return <FaultView isRetrying={wipe.isRetrying} onTryAgain={onRetryWipe} onNeedHelp={openNeedHelp} isBackFromNeedHelp={returnedTo === 'wipeFailed'} />
    }
    if (failedWipe) {
      return <WipeFailedView mode={failedWipe} mayEraseWait={wipe.mayEraseWait} isRetrying={wipe.isRetrying} onTryAgain={onRetryWipe} onNeedHelp={openNeedHelp} isBackFromNeedHelp={returnedTo === 'wipeFailed'} />
    }
    if (shownLayer === 'checking') return <AccountCheckingCover isSlow={isSlow} isBackFromNeedHelp={returnedTo === 'checking'} onNeedHelp={openNeedHelp} />
    if (shownLayer === 'unreadable') {
      return <AccountUnreadableView isRetrying={view.isRetrying} onTryAgain={() => void gate.retry()} onNeedHelp={openNeedHelp} isBackFromNeedHelp={returnedTo === 'unreadable'} />
    }
    return null
  })()

  // Android Back: out of Need help, from "Delete and start again" to the step before it, or out of the app; never to a screen underneath.
  const goBack = () => {
    if (showsNeedHelp) closeNeedHelp()
    else if (isConfirmingStartOver) setKeyMissingStep('cancelled')
    else if (shownLayer === 'unreadable' || shownLayer === 'wipeFailed') BackHandler.exitApp()
  }
  // Before the start there is no cover and no screen: Back leaves the app by itself.
  useEffect(() => {
    if (isStarted || !(showsNeedHelp || isConfirmingStartOver)) return undefined
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showsNeedHelp) closeNeedHelp()
      else setKeyMissingStep('cancelled')
      return true
    })
    return () => subscription.remove()
  }, [isStarted, showsNeedHelp, isConfirmingStartOver, closeNeedHelp])

  // Not under app lock's own screen: drawn after the unlock, so focus goes to it then.
  if (!isStarted) return <View style={styles.fill}>{isUnderAppLock ? null : layer}</View>
  const isCovered = layer !== null
  return (
    <>
      <View
        style={[styles.fill, isCovered && styles.covered]}
        accessibilityElementsHidden={isCovered}
        importantForAccessibility={isCovered ? 'no-hide-descendants' : 'auto'}
        testID="me.accountGate.content"
      >
        <ScreensCoveredContext.Provider value={isCovered || isUnderAppLock}>
          {children({ isOtherAccount: view.isOtherAccount && !isClosing, mismatchCount: closedCount })}
        </ScreensCoveredContext.Provider>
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
