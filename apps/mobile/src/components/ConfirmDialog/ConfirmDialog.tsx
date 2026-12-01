import type { ReactNode } from 'react'
import { Modal, StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'

export type ConfirmDialogProps = {
  visible: boolean
  // Android back and closing the dialog: the same as its secondary button.
  onCancel: () => void
  testID: string
  children: ReactNode
}

// A small dialog, no red: turning a consent off or confirming a delete is a normal choice (snap-confirm 15.4,
// other-screens "Delete my health information" step 2).
export const ConfirmDialog = ({ visible, onCancel, testID, children }: ConfirmDialogProps) => {
  const themeColors = useThemeColors()
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: themeColors.background, borderColor: themeColors.border }]} testID={testID}>
          {children}
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.screenPadding,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  dialog: {
    gap: spacing.item,
    padding: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
  },
})
