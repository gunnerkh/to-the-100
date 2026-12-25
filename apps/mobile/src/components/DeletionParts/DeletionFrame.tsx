import Ionicons from '@expo/vector-icons/Ionicons'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { KeyboardAvoidingView, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { minTapTarget, spacing } from '../../consts'
import { useAndroidBack, useThemeColors } from '../../hooks'
import { FieldScrollView } from '../FieldScrollView'

export type DeletionFrameProps = {
  // Null while a delete runs: no back arrow, and Android back does nothing (other-screens, "Working": Back disabled).
  onBack: (() => void) | null
  // Literal, so the e2e ID check sees it.
  backTestID: 'me.deleteHealth.back' | 'me.deleteAccount.back'
  // A sign-in is running: the arrow stays, in the secondary text colour, and neither it nor Android back does anything.
  isBusy?: boolean
  children: ReactNode
  // Sticky footer, primary first; it grows at 200% text while the body scrolls.
  footer?: ReactNode
  // The step 2 dialog. The frame stays from one state to the next, and so does the dialog.
  dialog: ReactNode
  testID: 'me.deleteHealth' | 'me.deleteAccount'
}

// The pushed screen of both F15 delete flows: back arrow top left, a scrolling body and a sticky footer. It ends above the
// keyboard, as `OnboardingFrame` does (RF-167).
export const DeletionFrame = ({ onBack, isBusy = false, backTestID, children, footer, dialog, testID }: DeletionFrameProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()

  useAndroidBack(() => {
    if (!isBusy) onBack?.()
  })

  return (
    <KeyboardAvoidingView behavior="padding" testID={testID} style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            accessibilityState={isBusy ? { disabled: true, busy: true } : undefined}
            disabled={isBusy}
            onPress={onBack}
            testID={backTestID}
            style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="arrow-back" size={26} color={isBusy ? themeColors.secondaryText : themeColors.accent} />
          </Pressable>
        ) : null}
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
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.screenPadding,
  },
  iconButton: {
    minWidth: minTapTarget,
    minHeight: minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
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
