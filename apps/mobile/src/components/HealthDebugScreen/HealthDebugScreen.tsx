import type { TranslationKey } from '@tothe100/core-i18n'
import { healthConnectInstallUrl } from '@tothe100/platform-health'
import type { HealthAdapter, HealthCoverageReport, HealthDataSource } from '@tothe100/platform-health'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { maxFontSizeMultiplier, minTapTarget, spacing, typography } from '../../consts'
import { useHealthCoverageReport, useThemeColors } from '../../hooks'
import {
  accessLineKeys,
  buildHealthSummaryText,
  formatLocalDateTime,
  nightLine,
  permissionLabelKey,
  platformLabelKey,
} from './healthDebugText'
import type { HealthSummaryMeta } from './healthDebugText'

export type HealthDebugScreenProps = {
  adapter: HealthAdapter
  timeZone: string
  meta: HealthSummaryMeta
}

type ThemeColors = ReturnType<typeof useThemeColors>

type ActionId = 'connect' | 'install' | 'openSettings' | 'share' | 'reload'

type Action = { id: ActionId; labelKey: TranslationKey; onPress: () => void }

type BodyTextProps = { children: ReactNode; secondary?: boolean }

const BodyText = ({ children, secondary = false }: BodyTextProps) => {
  const themeColors = useThemeColors()
  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[styles.body, { color: secondary ? themeColors.secondaryText : themeColors.text }]}
    >
      {children}
    </Text>
  )
}

type SectionProps = { title: string; children: ReactNode }

const Section = ({ title, children }: SectionProps) => {
  const themeColors = useThemeColors()
  return (
    <View style={styles.section}>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        style={[styles.sectionTitle, { color: themeColors.text }]}
      >
        {title}
      </Text>
      {children}
    </View>
  )
}

type ActionButtonProps = { label: string; onPress: () => void; isPrimary: boolean }

// One filled primary button per screen; every other action is outlined (design README).
const ActionButton = ({ label, onPress, isPrimary }: ActionButtonProps) => {
  const themeColors = useThemeColors()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderColor: themeColors.accent, opacity: pressed ? 0.7 : 1 },
        isPrimary && { backgroundColor: themeColors.accent },
      ]}
    >
      <Text
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        style={[styles.buttonLabel, { color: isPrimary ? themeColors.background : themeColors.accent }]}
      >
        {label}
      </Text>
    </Pressable>
  )
}

// The main action depends on what is blocking the test: no access, no Health Connect, or nothing (share).
const primaryActionId = (report: HealthCoverageReport): ActionId => {
  const { permission } = report
  if (permission.state === 'notInstalled') return 'install'
  if (permission.state === 'deniedOrUnknown') return permission.canRequest ? 'connect' : 'openSettings'
  return 'share'
}

const secondaryActionIds = (primary: ActionId): ActionId[] =>
  (['share', 'reload'] as const).filter((id) => id !== primary)

const sourceLines = (noneLabel: string, sources: readonly HealthDataSource[]) =>
  sources.length === 0 ? [noneLabel] : sources.map((source) => `${source.name} (${source.id})`)

type ReportViewProps = { report: HealthCoverageReport; actions: Record<ActionId, Action> }

const ReportView = ({ report, actions }: ReportViewProps) => {
  const { t } = useTranslation()
  const { permission, stepsCoverage, sleepCoverage } = report
  const primary = primaryActionId(report)
  const hintKey: TranslationKey | undefined =
    permission.state === 'notInstalled'
      ? 'debugHealth.hints.install'
      : permission.state === 'deniedOrUnknown'
        ? report.platform === 'ios'
          ? 'debugHealth.hints.iosPrivacy'
          : 'debugHealth.hints.settings'
        : undefined

  return (
    <>
      <Section title={t('debugHealth.sections.access')}>
        <BodyText>{t(permissionLabelKey(report.platform, permission))}</BodyText>
        {accessLineKeys(permission).map((key) => (
          <BodyText key={key}>{t(key)}</BodyText>
        ))}
        {hintKey ? <BodyText secondary>{t(hintKey)}</BodyText> : null}
      </Section>

      <View style={styles.actions}>
        <ActionButton isPrimary label={t(actions[primary].labelKey)} onPress={actions[primary].onPress} />
        {secondaryActionIds(primary).map((id) => (
          <ActionButton key={id} isPrimary={false} label={t(actions[id].labelKey)} onPress={actions[id].onPress} />
        ))}
      </View>

      <Section title={t('debugHealth.sections.steps', { days: stepsCoverage.totalDays })}>
        <BodyText>
          {t('debugHealth.coverage.daysWithSteps', {
            count: stepsCoverage.daysWithSteps,
            total: stepsCoverage.totalDays,
            percent: stepsCoverage.percentWithSteps,
          })}
        </BodyText>
        <BodyText>
          {t('debugHealth.coverage.daysAtLeast', {
            threshold: stepsCoverage.threshold,
            count: stepsCoverage.daysAtLeastThreshold,
            total: stepsCoverage.totalDays,
            percent: stepsCoverage.percentAtLeastThreshold,
          })}
        </BodyText>
        {[...report.days].reverse().map((day) => (
          <BodyText key={day.date} secondary>
            {day.steps === null
              ? t('debugHealth.day.nothing', { date: day.date })
              : t('debugHealth.day.steps', { date: day.date, steps: day.steps })}
          </BodyText>
        ))}
      </Section>

      <Section title={t('debugHealth.sections.sleep', { days: sleepCoverage.totalNights })}>
        <BodyText>
          {t('debugHealth.coverage.nightsWithSleep', {
            count: sleepCoverage.nightsWithSleep,
            total: sleepCoverage.totalNights,
            percent: sleepCoverage.percentWithSleep,
          })}
        </BodyText>
        {[...report.nights].reverse().map((night) => (
          <BodyText key={night.date} secondary>
            {nightLine(t, night)}
          </BodyText>
        ))}
      </Section>

      <Section title={t('debugHealth.sections.sources')}>
        <BodyText>{t('debugHealth.sources.steps')}</BodyText>
        {sourceLines(t('debugHealth.sources.none'), report.sources.steps).map((line) => (
          <BodyText key={`steps-${line}`} secondary>
            {line}
          </BodyText>
        ))}
        <BodyText>{t('debugHealth.sources.sleep')}</BodyText>
        {sourceLines(t('debugHealth.sources.none'), report.sources.sleep).map((line) => (
          <BodyText key={`sleep-${line}`} secondary>
            {line}
          </BodyText>
        ))}
      </Section>

      <Section title={t('debugHealth.sections.details')}>
        <BodyText>{t(platformLabelKey(report.platform))}</BodyText>
        <BodyText>{t('debugHealth.details.timeZone', { timeZone: report.timeZone })}</BodyText>
        <BodyText>{t('debugHealth.details.readAt', { time: formatLocalDateTime(report.generatedAt) })}</BodyText>
      </Section>
    </>
  )
}

type StatusViewProps = { children: ReactNode }

const StatusView = ({ children }: StatusViewProps) => (
  <View accessibilityLiveRegion="polite" style={styles.section}>
    {children}
  </View>
)

const useScreenStyles = (themeColors: ThemeColors) => {
  const insets = useSafeAreaInsets()
  return {
    // The top inset is outside the scroll view: the status-bar strip stays solid and clear (design README 2, MF-22).
    container: { flex: 1, backgroundColor: themeColors.background, paddingTop: insets.top },
    content: [styles.content, { paddingTop: spacing.screenPadding, paddingBottom: insets.bottom + spacing.section }],
  }
}

// Development-only screen for the device test sheet (docs/qa/device-test-sheet.md, cases T1-T11).
export const HealthDebugScreen = ({ adapter, timeZone, meta }: HealthDebugScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const screenStyles = useScreenStyles(themeColors)
  const { state, reload, requestAccess } = useHealthCoverageReport(adapter, timeZone)

  const share = (report: HealthCoverageReport) => {
    void Share.share({ title: t('debugHealth.export.title'), message: buildHealthSummaryText(t, report, meta) })
  }

  const actionsFor = (report: HealthCoverageReport): Record<ActionId, Action> => ({
    connect: { id: 'connect', labelKey: 'debugHealth.buttons.connect', onPress: () => void requestAccess() },
    install: { id: 'install', labelKey: 'debugHealth.buttons.install', onPress: () => void Linking.openURL(healthConnectInstallUrl) },
    openSettings: { id: 'openSettings', labelKey: 'debugHealth.buttons.openSettings', onPress: () => void adapter.openSettings() },
    share: { id: 'share', labelKey: 'debugHealth.buttons.share', onPress: () => share(report) },
    reload: { id: 'reload', labelKey: 'debugHealth.buttons.reload', onPress: () => void reload() },
  })

  return (
    <View style={screenStyles.container}>
      <ScrollView testID="debugHealth.screen" contentContainerStyle={screenStyles.content}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[styles.title, { color: themeColors.text }]}
        >
          {t('debugHealth.title')}
        </Text>
        <BodyText secondary>{t('debugHealth.intro')}</BodyText>

        {state.status === 'loading' ? (
          <StatusView>
            <ActivityIndicator color={themeColors.accent} />
            <BodyText>{t('debugHealth.loading')}</BodyText>
          </StatusView>
        ) : null}

        {state.status === 'error' ? (
          <StatusView>
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={maxFontSizeMultiplier}
              style={[styles.sectionTitle, { color: themeColors.text }]}
            >
              {t('debugHealth.errorTitle')}
            </Text>
            <BodyText>{t('debugHealth.errorBody')}</BodyText>
            <View style={styles.actions}>
              <ActionButton isPrimary label={t('debugHealth.buttons.retry')} onPress={() => void reload()} />
            </View>
          </StatusView>
        ) : null}

        {state.status === 'ready' ? <ReportView report={state.report} actions={actionsFor(state.report)} /> : null}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.item,
  },
  title: {
    fontSize: typography.screenTitle,
    fontWeight: '700',
  },
  section: {
    marginTop: spacing.section,
    gap: spacing.item,
  },
  sectionTitle: {
    fontSize: typography.sectionTitle,
    fontWeight: '600',
  },
  body: {
    fontSize: typography.body,
    lineHeight: typography.body * 1.4,
  },
  actions: {
    marginTop: spacing.section,
    gap: spacing.item,
  },
  button: {
    minHeight: minTapTarget,
    borderRadius: 12,
    borderWidth: 2,
    paddingHorizontal: spacing.screenPadding,
    paddingVertical: spacing.item,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: {
    fontSize: typography.body,
    fontWeight: '600',
    textAlign: 'center',
  },
})
