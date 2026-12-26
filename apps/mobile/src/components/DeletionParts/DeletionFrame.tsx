import type { ReactNode } from 'react'
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { useAndroidBack, useThemeColors } from '../../hooks'
import { FieldScrollView } from '../FieldScrollView'
import { BackButton } from '../TopBar'

export type DeletionFrameProps = {
  // Null while a delete runs (other-screens, "Working": Back disabled).
  onBack: (() => void) | null
  // Literal, so the e2e ID check sees it.
  backTestID: 'me.deleteHealth.back' | 'me.deleteAccount.back'
  // A sign-in is running. As with null: Back stays, disabled, and Android back does nothing.
  isBusy?: boolean
  children: ReactNode
  // Sticky footer, primary first; it grows at 200% text while the body scrolls.
  footer?: ReactNode
  // The step 2 dialog. The frame stays from one state to the next, and so does the dialog.
  dialog: ReactNode
  testID: 'me.deleteHealth' | 'me.deleteAccount'
}

// The pushed screen of both F15 delete flows: Back top left, a scrolling body and a sticky footer. It ends above the
// keyboard, as `OnboardingFrame` does (RF-167).
export const DeletionFrame = ({ onBack, isBusy = false, backTestID, children, footer, dialog, testID }: DeletionFrameProps) => {
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()

  useAndroidBack(() => {
    if (!isBusy) onBack?.()
  })

  return (
    <KeyboardAvoidingView behavior="padding" testID={testID} style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <BackButton onBack={() => onBack?.()} isBusy={isBusy || onBack === null} testID={backTestID} />
      </View>
      <FieldScrollView contentContainerStyle={styles.content} testID={`${testID}.scroll`}>{children}</FieldScrollView>
      {footer ? (
        <View style={[styles.footer, { borderColor: themeColors.divider, paddingBottom: Math.max(insets.bottom, spacing.card) }]}>{footer}</View>
      ) : null}
      {dialog}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    paddingHorizontal: spacing.screenPadding,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
    paddingBottom: spacing.section,
    gap: spacing.item,
  },
  footer: {
    gap: spacing.item,
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.card,
    borderTopWidth: 1,
  },
})
