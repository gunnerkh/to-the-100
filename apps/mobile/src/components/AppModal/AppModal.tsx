import type { ReactNode } from 'react'
import { Modal, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { focusNow, type FocusRef } from '../../accessibilityFocus'
import { backdropColor } from '../../consts'

export type AppModalProps = {
  visible: boolean
  // Android Back.
  onRequestClose: () => void
  // The control that opened it: screen reader focus goes back there once iOS has closed it. Android does this by itself.
  returnFocusRef?: FocusRef
  // Where the window stands on the backdrop, and the room around it.
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

/**
 * Every window over a screen. Keep it mounted and switch `visible`: on iOS 26.4 a window that was removed while it was
 * visible came back on screen with an empty accessibility tree for the whole app, so VoiceOver had nothing to read. That
 * means never `{isOpen ? <AppModal … /> : null}`, and no early return above it while it is open.
 * No slide, so nothing to reduce for reduced motion.
 */
export const AppModal = ({ visible, onRequestClose, returnFocusRef, style, children }: AppModalProps) => (
  <Modal
    visible={visible}
    transparent
    animationType="none"
    onRequestClose={onRequestClose}
    onDismiss={returnFocusRef ? () => focusNow(returnFocusRef) : undefined}
  >
    <View accessibilityViewIsModal style={[styles.backdrop, style]}>
      {children}
    </View>
  </Modal>
)

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: backdropColor,
  },
})
