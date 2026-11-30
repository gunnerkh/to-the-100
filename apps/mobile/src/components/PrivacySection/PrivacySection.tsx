import { useCallback, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import type { AiConsentGate } from '../../aiConsent'
import { aiConsentPlaceholders, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useAiReadingSetting, useHealthDataSetting, useThemeColors } from '../../hooks'
import { AppText, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'

export type PrivacySectionProps = {
  gate: AiConsentGate
  // Turning AI reading on opens the consent screen (snap-confirm 15.4); only "Agree and continue" turns it on.
  onTurnOnAiReading: () => void
  // Turning the health-data consent on opens its consent screen; it never turns AI reading back on.
  onTurnOnHealthData: () => void
  // Changes when Me comes back into view, so the rows show what the consent screens stored.
  reloadKey: number
}

type SettingRowProps = {
  label: string
  helper: string
  isOn: boolean
  onPress: () => void
  // Literal, so the e2e ID check sees it; the state text gets `.on` or `.off`.
  testID: 'me.privacy.aiReading' | 'me.privacy.healthData'
}

// A row, not a Switch: turning a consent on must go through its consent screen, never flip by itself.
const SettingRow = ({ label, helper, isOn, onPress, testID }: SettingRowProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn }}
      accessibilityLabel={label}
      accessibilityHint={helper}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.row, { borderColor: themeColors.border, opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.rowTop}>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowLabel, { color: themeColors.text }]}>
          {label}
        </Text>
        {/* The state in words, not only in colour. */}
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowState, { color: themeColors.accent }]} testID={`${testID}.${isOn ? 'on' : 'off'}`}>
          {t(isOn ? 'me.privacy.on' : 'me.privacy.off')}
        </Text>
      </View>
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.helper, { color: themeColors.secondaryText }]}>
        {helper}
      </Text>
    </Pressable>
  )
}

// A small dialog, no red: turning a consent off is a normal choice (15.4).
const ConfirmDialog = ({ visible, onCancel, testID, children }: { visible: boolean; onCancel: () => void; testID: string; children: ReactNode }) => {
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

const LoadingRow = ({ testID }: { testID: string }) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <View style={styles.loading} testID={testID}>
      <ActivityIndicator color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
      <AppText>{t('common.loading')}</AppText>
    </View>
  )
}

// Me → Privacy and data (snap-confirm 15.4, consent ruling 3): the health-data consent and AI reading. Export,
// deletion and the other consents join them later.
export const PrivacySection = ({ gate, onTurnOnAiReading, onTurnOnHealthData, reloadKey }: PrivacySectionProps) => {
  const { t, i18n } = useTranslation()
  // Turning health off can turn AI reading off too: the AI row reads the table again afterwards.
  const [cascadeCount, setCascadeCount] = useState(0)
  const onHealthTurnedOff = useCallback(() => setCascadeCount((value) => value + 1), [])
  const health = useHealthDataSetting({ gate, onTurnOn: onTurnOnHealthData, onTurnedOff: onHealthTurnedOff, reloadKey })
  const ai = useAiReadingSetting({ gate, language: i18n.language, onTurnOn: onTurnOnAiReading, reloadKey: reloadKey + cascadeCount })
  const isLoading = health.setting.status === 'loading' || ai.setting.status === 'loading'
  const hasError = health.setting.status === 'error' || ai.setting.status === 'error'

  return (
    <View style={styles.section} testID="me.privacy">
      <AppText variant="question" testID="me.privacy.title">
        {t('me.privacy.title')}
      </AppText>
      {isLoading ? <LoadingRow testID="me.privacy.state.loading" /> : null}
      {hasError ? (
        <>
          <StatusMessage text={t('me.privacy.loadError')} testID="me.privacy.state.error" />
          <TextLink
            label={t('common.tryAgain')}
            onPress={() => {
              health.reload()
              ai.reload()
            }}
            testID="me.privacy.tryAgain"
          />
        </>
      ) : null}
      {health.setting.status === 'ready' && ai.setting.status === 'ready' ? (
        <>
          <SettingRow
            label={t('me.privacy.healthData')}
            helper={t('me.privacy.healthDataHelper')}
            isOn={health.setting.isOn}
            onPress={health.press}
            testID="me.privacy.healthData"
          />
          <SettingRow
            label={t('me.privacy.aiReading')}
            helper={t('me.privacy.aiReadingHelper', aiConsentPlaceholders)}
            isOn={ai.setting.isOn}
            onPress={ai.press}
            testID="me.privacy.aiReading"
          />
          <ConfirmDialog visible={health.setting.isConfirmingOff} onCancel={health.cancelOff} testID="me.healthOff">
            <AppText variant="question" testID="me.healthOff.title">
              {t('me.privacy.healthOff.title')}
            </AppText>
            <AppText testID="me.healthOff.body">{t('me.privacy.healthOff.body')}</AppText>
            {/* Its own paragraph, only while AI reading is on (consent ruling 3). */}
            {health.setting.isAiOn ? <AppText testID="me.healthOff.aiLine">{t('me.privacy.healthOff.aiLine')}</AppText> : null}
            {health.setting.hasSaveError ? <StatusMessage text={t('aiConsent.saveError')} testID="me.healthOff.saveError" /> : null}
            <PrimaryButton label={t('me.privacy.healthOff.confirm')} onPress={health.confirmOff} testID="me.healthOff.confirm" />
            <SecondaryButton label={t('me.privacy.healthOff.cancel')} onPress={health.cancelOff} testID="me.healthOff.cancel" />
          </ConfirmDialog>
          <ConfirmDialog visible={ai.setting.isConfirmingOff} onCancel={ai.cancelOff} testID="me.aiOff">
            <AppText variant="question" testID="me.aiOff.title">
              {t('me.privacy.aiOff.title')}
            </AppText>
            <AppText>{t('me.privacy.aiOff.body')}</AppText>
            {ai.setting.hasSaveError ? <StatusMessage text={t('aiConsent.saveError')} testID="me.aiOff.saveError" /> : null}
            <PrimaryButton label={t('me.privacy.aiOff.confirm')} onPress={ai.confirmOff} testID="me.aiOff.confirm" />
            <SecondaryButton label={t('me.privacy.aiOff.cancel')} onPress={ai.cancelOff} testID="me.aiOff.cancel" />
          </ConfirmDialog>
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
