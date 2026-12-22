import { useEffect, type ReactNode } from 'react'
import { Keyboard, Modal, Platform, StyleSheet, View } from 'react-native'
import { FullWindowOverlay } from 'react-native-screens'

export type WindowCoverProps = {
  visible: boolean
  /** Android Back. */
  onRequestClose: () => void
  children: ReactNode
  testID?: string
}

/**
 * A cover over everything the app shows: the stack's full-screen modals (check-in, Snap or say) and open dialogs too.
 * App lock and the account gate use it. On iOS it is a view on the window, not a `Modal`: iOS doesn't open a second
 * modal from the root while a check-in or a dialog is open, so a `Modal` there never appeared (RF-133).
 * On iOS nothing opened from inside a cover may use a `Modal`, a share sheet or another system sheet: it opens under
 * the cover. Links to other apps (`Linking.openURL`) are fine.
 */
export const WindowCover = ({ visible, onRequestClose, children, testID }: WindowCoverProps) => {
  // A `Modal` closes the keyboard by itself; a view on the window would leave it open under the cover.
  useEffect(() => {
    if (visible) Keyboard.dismiss()
  }, [visible])

  if (Platform.OS !== 'ios') {
    return (
      <Modal visible={visible} animationType="none" statusBarTranslucent onRequestClose={onRequestClose} testID={testID}>
        {children}
      </Modal>
    )
  }
  if (!visible) return null
  return (
    <FullWindowOverlay>
      <View style={styles.fill} accessibilityViewIsModal testID={testID}>
        {children}
      </View>
    </FullWindowOverlay>
  )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
})
