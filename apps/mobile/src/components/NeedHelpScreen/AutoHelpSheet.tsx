import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { AccessibilityInfo, BackHandler, findNodeHandle, StyleSheet, View } from 'react-native'
import { NeedHelpScreen } from './NeedHelpScreen'
import type { AutoHelpKind, NeedHelpServices } from './types'

// Anything screen-reader focus can go back to: a text field or a button.
export type ReturnFocusTarget = Parameters<typeof findNodeHandle>[0]

export type AutoHelpSheetProps = {
  services: NeedHelpServices
  isOpen: boolean
  // "Back to my log", ✕ and Android Back: the sheet closes and the log underneath is exactly as it was.
  onBackToLog: () => void
  // 'answer' over a free-text answer such as onboarding "Something else" (need-help.md 4.3.1). Default 'log'.
  kind?: AutoHelpKind
  // Where screen-reader focus goes back to when the sheet closes, such as the text field (need-help.md 4.3.1, C6).
  returnFocusRef?: RefObject<ReturnFocusTarget>
  children: ReactNode
}

// The automatic Need help sheet (need-help.md 4.3): full height, over the screen the person was on, which stays
// mounted so nothing they typed or logged is lost. It records nothing about opening (4.4).
export const AutoHelpSheet = ({ services, isOpen, onBackToLog, kind = 'log', returnFocusRef, children }: AutoHelpSheetProps) => {
  const wasOpen = useRef(isOpen)
  useEffect(() => {
    const hasClosed = wasOpen.current && !isOpen
    wasOpen.current = isOpen
    if (!hasClosed || !returnFocusRef) return undefined
    // The content is un-hidden in this same commit; iOS can drop focus set on a view it still treats as hidden, so
    // focus moves one frame later (RF-88).
    const frame = requestAnimationFrame(() => {
      const node = returnFocusRef.current ? findNodeHandle(returnFocusRef.current) : null
      if (node) AccessibilityInfo.setAccessibilityFocus(node)
    })
    return () => cancelAnimationFrame(frame)
  }, [isOpen, returnFocusRef])

  useEffect(() => {
    if (!isOpen) return undefined
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBackToLog()
      return true
    })
    return () => subscription.remove()
  }, [isOpen, onBackToLog])

  return (
    <View style={styles.fill}>
      <View style={styles.fill} accessibilityElementsHidden={isOpen} importantForAccessibility={isOpen ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {isOpen ? (
        <View style={StyleSheet.absoluteFill}>
          <NeedHelpScreen services={services} onClose={onBackToLog} showUnverified={__DEV__} onBackToLog={onBackToLog} autoKind={kind} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
})
