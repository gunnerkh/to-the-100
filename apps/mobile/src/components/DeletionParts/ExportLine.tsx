import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import type { ExportMyData, ExportPhase } from '../../exportFlow'
import { useThemeColors } from '../../hooks'
import { AppText, TextLink } from '../OnboardingParts'

export type ExportLineProps = {
  exportMyData: ExportMyData
  // Literal, so the e2e ID check sees it; the parts get `.preparing` and `.tryAgain`.
  testID: 'me.deleteHealth.exportLine' | 'me.deleteAccount.exportLine'
}

// "To keep a copy, export your data first." on step 1 of both deletes (W8): a link, not a step. It runs Export my data
// right here (app lock's prompt first when it is on, then the share sheet) and leaves the person on step 1.
// TODO(Sulaman): the whole line is the link until a key holds the link words alone (Halimat: "export your data").
export const ExportLine = ({ exportMyData, testID }: ExportLineProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<ExportPhase>({ kind: 'idle' })
  const label = t('me.privacy.deleteAccount.exportLine')
  const start = () => void exportMyData(setPhase)

  return (
    <View style={styles.line}>
      <TextLink label={label} onPress={start} role="link" testID={testID} />
      {/* TODO(Sulaman): "Preparing…" and the line that the file isn't protected once it leaves the app (PD4) need
          Halimat's copy; until then the shared "Loading…" text. */}
      {phase.kind === 'preparing' ? (
        <View accessibilityLiveRegion="polite" style={styles.status} testID={`${testID}.preparing`}>
          <ActivityIndicator color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
          <AppText>{t('common.loading')}</AppText>
        </View>
      ) : null}
      {/* Nothing was shared and no file is left; the link above still works too. */}
      {phase.kind === 'failed' ? <TextLink label={t('common.tryAgain')} onPress={start} testID={`${testID}.tryAgain`} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  line: {
    gap: spacing.item / 2,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
})
