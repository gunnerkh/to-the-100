import { useContext, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import type { FocusRef } from '../../accessibilityFocus'
import { dialogTitleMaxFontSizeMultiplier, radius, spacing } from '../../consts'
import { HeadingLimitContext } from '../../headingLimit'
import { useThemeColors } from '../../hooks'
import { AppModal } from '../AppModal'
import { DialogScroll } from './DialogScroll'

export type ConfirmDialogProps = {
  visible: boolean
  // Android back and closing the dialog: the same as its secondary button.
  onCancel: () => void
  // The control that opened it (AppModal). Empty once the confirm has led to another screen, whose own rule then holds.
  returnFocusRef?: FocusRef
  testID: string
  children: ReactNode
}

// A small dialog, no red: turning a consent off or confirming a delete is a normal choice (snap-confirm 15.4,
// other-screens "Delete my health information" step 2). Everything in it scrolls, buttons last, once it is taller than the
// screen (200% text on a small phone, RF-130), and then a strip shows that there is more (RF-171).
export const ConfirmDialog = ({ visible, onCancel, returnFocusRef, testID, children }: ConfirmDialogProps) => {
  const themeColors = useThemeColors()
  const insets = useContext(SafeAreaInsetsContext)
  const room = {
    paddingTop: Math.max(insets?.top ?? 0, spacing.screenPadding),
    paddingBottom: Math.max(insets?.bottom ?? 0, spacing.screenPadding),
  }
  return (
    <AppModal visible={visible} onRequestClose={onCancel} returnFocusRef={returnFocusRef} style={[styles.backdrop, room]}>
      <View style={[styles.dialog, { backgroundColor: themeColors.background, borderColor: themeColors.divider }]} testID={testID}>
        <HeadingLimitContext.Provider value={dialogTitleMaxFontSizeMultiplier}>
          <DialogScroll testID={testID}>{children}</DialogScroll>
        </HeadingLimitContext.Provider>
      </View>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    justifyContent: 'center',
    paddingHorizontal: spacing.screenPadding,
  },
  // Shrinks to the room there is; what is inside then scrolls.
  dialog: {
    flexShrink: 1,
    borderRadius: radius.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
})
