import Ionicons from '@expo/vector-icons/Ionicons'
import type { HealthSaveRefusal } from '@tothe100/platform-storage'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import { useThemeColors, useWasInFront, type Notice } from '../../hooks'
import { notSavedKeys } from '../../notSaved'
import { AppText, TextLink } from '../OnboardingParts'

export type LogNotSavedMessageProps = {
  notice: Notice
  // The health agreement refused the log: the text says why (RF-250).
  refusedAs: HealthSaveRefusal | null
  onClose: () => void
  // Its height, for a toast that shows above it.
  onHeight?: (height: number) => void
  testID: string
  // Literal, so the e2e ID check sees it by name.
  closeTestID: string
}

// "What you just logged wasn't saved." at the bottom of Home or the check-in (snap-confirm 7.3). Unlike a toast it stays
// until "Close", and it waits while another screen is on top, so it is never missed and never read over Need help.
export const LogNotSavedMessage = ({ notice, refusedAs, onClose, onHeight, testID, closeTestID }: LogNotSavedMessageProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const isShown = useWasInFront()
  const text = t(refusedAs ? notSavedKeys[refusedAs] : 'snap.notSaved')

  // On both phones, and no live region: Android would read it again when it moves from the check-in to Home.
  useEffect(() => {
    if (!isShown || notice.wasRead) return
    notice.wasRead = true
    AccessibilityInfo.announceForAccessibility(text)
  }, [isShown, notice, text])

  if (!isShown) return null
  return (
    <View
      onLayout={(event) => onHeight?.(event.nativeEvent.layout.height)}
      testID={testID}
      style={[styles.message, { backgroundColor: themeColors.surface, borderColor: themeColors.divider }]}
    >
      <View style={styles.row}>
        <Ionicons name="information-circle" size={24} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
        <View style={styles.text}>
          <AppText>{text}</AppText>
        </View>
      </View>
      <View style={styles.close}>
        <TextLink label={t('common.close')} onPress={onClose} testID={closeTestID} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  message: {
    marginHorizontal: spacing.screenPadding,
    marginVertical: spacing.item,
    paddingTop: spacing.card,
    paddingHorizontal: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.item,
  },
  text: {
    flex: 1,
  },
  close: {
    alignSelf: 'flex-end',
  },
})
