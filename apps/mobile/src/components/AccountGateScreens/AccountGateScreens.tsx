import { useEffect, useState, type ReactNode } from 'react'
import { AppState, BackHandler, Modal, StyleSheet, View } from 'react-native'
import type { AccountGate } from '../../accountGate'
import type { AccountGateView } from '../../accountGateView'
import { useAccountGateView, useOptionalAppLock } from '../../hooks'
import { NeedHelpScreen, type NeedHelpServices } from '../NeedHelpScreen'
import { AccountCheckingCover } from './AccountCheckingCover'
import { AccountUnreadableView } from './AccountUnreadableView'

export type AccountGateScreensProps = {
  gate: AccountGate
  needHelpServices: NeedHelpServices
  /** The app: its stores and its routes. Not called before the first answer. */
  children: (view: Pick<AccountGateView, 'isOtherAccount' | 'mismatchCount'>) => ReactNode
}

/**
 * The account gate on screen (RF-126, architecture 5.3.3): nothing of the app is mounted before this phone has said
 * whose information it holds. After that the screens stay mounted, under a cover while the answer is read again, so the
 * owner comes back to the same screen. The cover is a `Modal`, as app lock's, so it is also above full-screen modals and
 * dialogs; app lock's own comes first.
 */
export const AccountGateScreens = ({ gate, needHelpServices, children }: AccountGateScreensProps) => {
  const view = useAccountGateView(gate)
  const appLock = useOptionalAppLock()
  const isUnderAppLock = appLock ? appLock.snapshot.isLocked || appLock.snapshot.isCovered : false
  // Need help? opens inside the unreadable screen. An answer that comes meanwhile waits until it is closed.
  const [showsNeedHelp, setShowsNeedHelp] = useState(false)
  const [hasStarted, setHasStarted] = useState(false)
  const isStarted = hasStarted || (view.hasAnswer && !showsNeedHelp)
  if (isStarted !== hasStarted) setHasStarted(isStarted)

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
    if (showsNeedHelp) return <NeedHelpScreen services={needHelpServices} onClose={() => setShowsNeedHelp(false)} showUnverified={__DEV__} />
    if (view.layer === 'checking') return <AccountCheckingCover />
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
  // Before the start there is no `Modal` and no screen: Back leaves the app by itself.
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
        style={styles.fill}
        accessibilityElementsHidden={isCovered}
        importantForAccessibility={isCovered ? 'no-hide-descendants' : 'auto'}
        testID="me.accountGate.content"
      >
        {children(view)}
      </View>
      <Modal visible={isCovered && !isUnderAppLock} animationType="none" statusBarTranslucent onRequestClose={goBack} testID="me.accountGate.cover">
        {layer}
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
})
