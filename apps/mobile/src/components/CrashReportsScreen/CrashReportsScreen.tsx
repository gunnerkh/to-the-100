import type { CrashReports } from '@tothe100/platform-crash-reports'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { newNotice, useLeaveOnce, useThemeColors, type Notice } from '../../hooks'
import { AppText, PrimaryButton, SecondaryButton, StatusMessage } from '../OnboardingParts'
import { TopBar } from '../TopBar'

export type CrashReportsScreenProps = {
  crashReports: Pick<CrashReports, 'turnOn'>
  // Back to Me, after either answer.
  onDone: () => void
}

// Me → Privacy and data → "Crash reports" while off (RF-196): Dr. Fatima's text with a yes and a no. "No" and Back save
// nothing, so nothing about crash reports is kept before a yes.
export const CrashReportsScreen = ({ crashReports, onDone }: CrashReportsScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const leave = useLeaveOnce()
  const close = () => leave(onDone)
  const [isSaving, setIsSaving] = useState(false)
  const [saveErrorNotice, setSaveErrorNotice] = useState<Notice | null>(null)

  const agree = async () => {
    if (isSaving) return
    setIsSaving(true)
    try {
      await crashReports.turnOn()
      close()
    } catch {
      setSaveErrorNotice(newNotice())
    }
    setIsSaving(false)
  }

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="me.crashReports" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={close} testID="me.crashReports.back">
          <AppText variant="title" testID="me.crashReports.title">
            {t('me.privacy.crashReports.title')}
          </AppText>
        </TopBar>
        <AppText testID="me.crashReports.body">{t('me.privacy.crashReports.body')}</AppText>
        {saveErrorNotice ? <StatusMessage text={t('common.saveError')} notice={saveErrorNotice} testID="me.crashReports.saveError" /> : null}
        <PrimaryButton label={t('common.yes')} onPress={() => void agree()} testID="me.crashReports.yes" />
        <SecondaryButton label={t('common.no')} onPress={close} testID="me.crashReports.no" />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
    gap: spacing.section,
  },
})
