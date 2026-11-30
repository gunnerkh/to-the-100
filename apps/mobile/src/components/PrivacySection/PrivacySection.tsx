import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import type { AiConsentGate } from '../../aiConsent'
import { aiConsentPlaceholders, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useAiReadingSetting, useThemeColors } from '../../hooks'
import { AppText, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'

export type PrivacySectionProps = {
  gate: AiConsentGate
  // Turning AI reading on opens the consent screen (snap-confirm 15.4); only "Agree and continue" turns it on.
  onTurnOnAiReading: () => void
  // Changes when Me comes back into view, so the row shows what the consent screen stored.
  reloadKey: number
}

// Me → Privacy and data (snap-confirm 15.4). For now only the AI reading row; export, deletion and the other
// consents join it later.
export const PrivacySection = ({ gate, onTurnOnAiReading, reloadKey }: PrivacySectionProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const { setting, press, confirmOff, cancelOff, reload } = useAiReadingSetting({
    gate,
    language: i18n.language,
    onTurnOn: onTurnOnAiReading,
    reloadKey,
  })

  return (
    <View style={styles.section} testID="me.privacy">
      <AppText variant="question" testID="me.privacy.title">
        {t('me.privacy.title')}
      </AppText>
      {setting.status === 'loading' ? (
        <View style={styles.loading} testID="me.privacy.state.loading">
          <ActivityIndicator color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
          <AppText>{t('common.loading')}</AppText>
        </View>
      ) : null}
      {setting.status === 'error' ? (
        <>
          <StatusMessage text={t('me.privacy.loadError')} testID="me.privacy.state.error" />
          <TextLink label={t('common.tryAgain')} onPress={reload} testID="me.privacy.tryAgain" />
        </>
      ) : null}
      {setting.status === 'ready' ? (
        <>
          {/* A row, not a Switch: turning it on must go through the consent screen, never flip by itself. */}
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: setting.isOn }}
            accessibilityLabel={t('me.privacy.aiReading')}
            accessibilityHint={t('me.privacy.aiReadingHelper', aiConsentPlaceholders)}
            onPress={press}
            testID="me.privacy.aiReading"
            style={({ pressed }) => [styles.row, { borderColor: themeColors.border, opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={styles.rowTop}>
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowLabel, { color: themeColors.text }]}>
                {t('me.privacy.aiReading')}
              </Text>
              {/* The state in words, not only in colour. */}
              <Text
                maxFontSizeMultiplier={maxFontSizeMultiplier}
                style={[styles.rowState, { color: themeColors.accent }]}
                testID={setting.isOn ? 'me.privacy.aiReading.on' : 'me.privacy.aiReading.off'}
              >
                {t(setting.isOn ? 'me.privacy.on' : 'me.privacy.off')}
              </Text>
            </View>
            <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.helper, { color: themeColors.secondaryText }]}>
              {t('me.privacy.aiReadingHelper', aiConsentPlaceholders)}
            </Text>
          </Pressable>
          <Modal visible={setting.isConfirmingOff} transparent animationType="none" onRequestClose={cancelOff}>
            <View style={styles.backdrop}>
              <View
                accessibilityViewIsModal
                style={[styles.dialog, { backgroundColor: themeColors.background, borderColor: themeColors.border }]}
                testID="me.aiOff"
              >
                <AppText variant="question" testID="me.aiOff.title">
                  {t('me.privacy.aiOff.title')}
                </AppText>
                <AppText>{t('me.privacy.aiOff.body')}</AppText>
                {setting.hasSaveError ? <StatusMessage text={t('aiConsent.saveError')} testID="me.aiOff.saveError" /> : null}
                {/* No red: turning it off is a normal choice (15.4). */}
                <PrimaryButton label={t('me.privacy.aiOff.confirm')} onPress={confirmOff} testID="me.aiOff.confirm" />
                <SecondaryButton label={t('me.privacy.aiOff.cancel')} onPress={cancelOff} testID="me.aiOff.cancel" />
              </View>
            </View>
          </Modal>
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    marginTop: spacing.section,
    gap: spacing.item,
  },
  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  row: {
    minHeight: minTapTarget,
    gap: spacing.item / 2,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
    borderWidth: 1,
    borderRadius: radius.card,
  },
  rowTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.item,
  },
  rowLabel: {
    flex: 1,
    minWidth: 160,
    fontSize: typography.body,
    lineHeight: typography.body * 1.4,
  },
  rowState: {
    fontSize: typography.body,
    fontWeight: '600',
  },
  helper: {
    fontSize: typography.secondary,
    lineHeight: typography.secondary * 1.4,
  },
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
