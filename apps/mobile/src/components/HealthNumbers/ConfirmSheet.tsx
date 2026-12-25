import type { SafetyLine } from '@tothe100/core-health-numbers'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { backdropColor, maxFontSizeMultiplier, radius, spacing, typography } from '../../consts'
import { useAnnounceOnShow, useThemeColors } from '../../hooks'
import { AppText, PrimaryButton, SecondaryButton } from '../OnboardingParts'

export type ConfirmSheetProps = {
  visible: boolean
  // "128/82" or "5,6", in the language's form, and the unit as entered.
  value: string
  unitSymbol: string
  lines: readonly SafetyLine[]
  emergencyNumber: string
  onYes: () => void
  // "Change it", Back, the close button or a swipe down: back to step 1 (design 4.7).
  onChange: () => void
  onCall: () => void
}

// "Please check this reading" (design 4.7, ruling 4): the only place a value changes what the app shows. Names no
// category, never changes the score or the answer, and stores nothing about having opened. One primary ("Yes, save
// it"); the call button is outline, right under the urgent line (ruling 11.6). The wording of the safety lines waits
// for the physician (ruling 10, open item 1).
export const ConfirmSheet = ({ visible, value, unitSymbol, lines, emergencyNumber, onYes, onChange, onCall }: ConfirmSheetProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const titleRef = useRef<ViewInstance | null>(null)
  const title = t('healthNumbers.check.confirmTitle')
  useAnnounceOnShow(titleRef, visible ? title : null, visible)

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onChange}>
      {/* At 200% the sheet can fill the screen: keep its title below the notch or status bar. */}
      <View style={[styles.backdrop, { paddingTop: insets.top }]}>
        <View
          accessibilityViewIsModal
          testID="healthNumbers.check.confirm"
          style={[styles.sheet, { backgroundColor: themeColors.background, borderColor: themeColors.divider }]}
        >
          <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.card }]}>
            <View style={styles.header}>
              <View ref={titleRef} accessible style={styles.title}>
                <AppText variant="title">{title}</AppText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('healthNumbers.check.confirmChange')}
                onPress={onChange}
                hitSlop={spacing.item}
                style={styles.close}
              >
                <Ionicons name="close" size={24} color={themeColors.text} accessibilityElementsHidden importantForAccessibility="no" />
              </Pressable>
            </View>
            <AppText>{t('healthNumbers.check.confirmBody', { value, unit: unitSymbol })}</AppText>
            {lines.includes('urgent') ? (
              <>
                <AppText testID="healthNumbers.check.confirm.line.urgent">{t('healthNumbers.safety.urgent', { emergencyNumber })}</AppText>
                <Pressable
                  accessibilityRole="button"
                  onPress={onCall}
                  testID="healthNumbers.check.confirm.button.call"
                  style={({ pressed }) => [styles.call, { borderColor: themeColors.accent, backgroundColor: themeColors.card, opacity: pressed ? 0.7 : 1 }]}
                >
                  <Ionicons name="call-outline" size={22} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
                  <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.callLabel, { color: themeColors.accent }]}>
                    {t('healthNumbers.safety.callButton', { emergencyNumber })}
                  </Text>
                </Pressable>
              </>
            ) : null}
            {lines.includes('remeasure') ? (
              <AppText testID="healthNumbers.check.confirm.line.remeasure">{t('healthNumbers.safety.remeasure')}</AppText>
            ) : null}
            <AppText testID="healthNumbers.check.confirm.line.doctor">{t('healthNumbers.safety.doctor')}</AppText>
            <PrimaryButton label={t('healthNumbers.check.confirmYes')} onPress={onYes} testID="healthNumbers.check.confirm.button.yes" />
            <SecondaryButton label={t('healthNumbers.check.confirmChange')} onPress={onChange} testID="healthNumbers.check.confirm.button.change" />
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: backdropColor,
  },
  sheet: {
    maxHeight: '100%',
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    borderWidth: 1,
  },
  content: {
    gap: spacing.card,
    padding: spacing.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.item,
  },
  title: {
    flex: 1,
  },
  close: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  call: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.item,
    borderWidth: 2,
    borderRadius: radius.button,
    paddingHorizontal: spacing.card,
  },
  callLabel: {
    fontSize: typography.body,
    fontWeight: '600',
  },
})
