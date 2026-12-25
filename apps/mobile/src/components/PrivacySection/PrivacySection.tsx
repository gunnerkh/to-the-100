import type { CrashReports } from '@tothe100/platform-crash-reports'
import { useCallback, useEffect, useRef, useState, type Ref, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, View, type LayoutChangeEvent, type ViewInstance } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import type { AiConsentGate } from '../../aiConsent'
import { noConnectStepReturn, type ConnectStepReturn } from '../../connectStepReturn'
import type { ExportMyData } from '../../exportFlow'
import { aiConsentPlaceholders, countryOptions, lineHeights, maxFontSizeMultiplier, radius, spacing, storeNameKeys, typography } from '../../consts'
import { connectHealthLabelKeys, type HealthLink } from '../../healthAccess'
import { newNotice, useAiReadingSetting, useHealthDataSetting, useOptionalAppLock, useThemeColors, type AppLockContextValue, type Notice } from '../../hooks'
import { CardRow, CardRowButton, CardRowLine } from '../CardRow'
import { ConfirmDialog } from '../ConfirmDialog'
import { appStoreUrl, AppText, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'
import { ExportRow } from './ExportRow'

export type PrivacySectionProps = {
  gate: AiConsentGate
  // Turning AI reading on opens the consent screen (snap-confirm 15.4); only "Agree and continue" turns it on.
  onTurnOnAiReading: () => void
  // Turning the health-data consent on opens its consent screen; it never turns AI reading back on.
  onTurnOnHealthData: () => void
  // "Your country" (RF-130): which health agreement counts.
  onOpenCountry: () => void
  // Above 0 and changed: the person comes back from the country screen, so its row gets focus.
  focusCountryRequest?: number
  // Whether this phone is connected to Apple Health or Health Connect; the row that connects it shows only while it isn't
  // (permissions 7.1). Null while health information is off.
  healthLink?: HealthLink | null
  onConnectHealth?: () => void
  // Me comes back into view after that step: focus goes to its row, else to the health row.
  connectStepReturn?: ConnectStepReturn
  // Changes when Me comes back into view, so the rows show what the consent screens stored.
  reloadKey: number
  // RF-196: the row shows only where reports can be sent (an address in a release build). Off opens the question.
  crashReports?: CrashReports
  onOpenCrashReports?: () => void
  // Above 0 and changed: the person comes back from the question, so its row gets focus.
  focusCrashReportsRequest?: number
  // F15: the two delete rows, last and in this order (other-screens, Me tab 5). Each opens its step 1 screen.
  onDeleteHealth: () => void
  onDeleteAccount: () => void
  // F15 Export my data (PD4): the row runs it (app lock, preparing, share sheet).
  exportMyData: ExportMyData
  // Above 0 and changed: bring the Export row into view and focus it (the delete screens' export link).
  focusExportRequest?: number
  // Scrolls Me so that this y (within the section's parent) is in view.
  onScrollTo?: (y: number) => void
  // False in a build without AI reading (MF-07, the take-home APK with no backend): no AI reading row, so no raw vendor
  // placeholders and no way to a consent for a vendor this build doesn't have. Default true.
  isAiAvailable?: boolean
}

type SettingRowProps = {
  label: string
  helper?: string
  state: 'on' | 'off' | 'paused'
  onPress: () => void
  ref?: Ref<ViewInstance>
  // Literal, so the e2e ID check sees it, as the endings are; the state text gets `.on`, `.off` or `.paused`.
  testID: 'me.privacy.aiReading' | 'me.privacy.healthData' | 'me.privacy.appLock' | 'me.privacy.crashReports'
}

const stateKeys = { on: 'me.privacy.on', off: 'me.privacy.off', paused: 'me.privacy.paused' } as const

// A row, not a Switch: turning a consent on must go through its consent screen, never flip by itself.
const SettingRow = ({ label, helper, state, onPress, testID, ref }: SettingRowProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <CardRowButton
      ref={ref}
      // Paused is neither on nor off, so it is read as a value.
      {...(state === 'paused'
        ? { accessibilityRole: 'button', accessibilityValue: { text: t(stateKeys.paused) } }
        : { accessibilityRole: 'switch', accessibilityState: { checked: state === 'on' } })}
      accessibilityLabel={label}
      accessibilityHint={helper}
      onPress={onPress}
      testID={testID}
    >
      <CardRowLine
        label={label}
        // The state in words, not only in colour.
        state={
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowState, { color: themeColors.accent }]} testID={state === 'paused' ? `${testID}.paused` : `${testID}.${state === 'on' ? 'on' : 'off'}`}>
            {t(stateKeys[state])}
          </Text>
        }
      />
      {helper ? (
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.helper, { color: themeColors.secondaryText }]}>
          {helper}
        </Text>
      ) : null}
    </CardRowButton>
  )
}

type AppLockRowProps = {
  appLock: AppLockContextValue
  reloadKey: number
}

// F15 app lock (other-screens "App lock", turning it on and off): a switch row that asks for the phone's own
// authentication once, both ways; cancelled means unchanged. Without a screen lock on the phone it stays off and
// `needsScreenLock` shows under it.
const AppLockRow = ({ appLock, reloadKey }: AppLockRowProps) => {
  const { t } = useTranslation()
  const [hasSaveError, setHasSaveError] = useState(false)
  const { setting, hasScreenLock } = appLock.snapshot
  const { checkScreenLock } = appLock
  // Checked again whenever Me comes back into view: the person may have just set up a screen lock.
  useEffect(() => {
    void checkScreenLock()
  }, [checkScreenLock, reloadKey])

  if (setting === 'loading') return null
  const isOn = setting === 'on'
  const press = async () => {
    setHasSaveError(false)
    const result = await appLock.setEnabled(!isOn, t('me.privacy.appLock.row'))
    if (result === 'saveError') setHasSaveError(true)
  }
  return (
    <CardRow>
      <SettingRow
        label={t('me.privacy.appLock.row')}
        helper={t('me.privacy.appLock.helper')}
        state={isOn ? 'on' : 'off'}
        onPress={() => void press()}
        testID="me.privacy.appLock"
      />
      {!isOn && hasScreenLock === false ? (
        <View accessibilityLiveRegion="polite" style={styles.message}>
          <AppText testID="me.privacy.appLock.needsScreenLock">{t('appLock.needsScreenLock')}</AppText>
        </View>
      ) : null}
      {hasSaveError ? (
        <View style={styles.message}>
          <StatusMessage text={t('common.saveError')} testID="me.privacy.appLock.saveError" />
        </View>
      ) : null}
    </CardRow>
  )
}

type CrashReportsRowProps = {
  crashReports: CrashReports
  onOpen: () => void
  reloadKey: number
  focusRequest: number
}

// RF-196: off opens the question; on turns it off at once, without asking.
const CrashReportsRow = ({ crashReports, onOpen, reloadKey, focusRequest }: CrashReportsRowProps) => {
  const { t } = useTranslation()
  const [isOn, setIsOn] = useState<boolean | null>(null)
  const [saveErrorNotice, setSaveErrorNotice] = useState<Notice | null>(null)
  const rowRef = useRef<ViewInstance>(null)
  useEffect(() => {
    let isActive = true
    crashReports.isOn().then(
      (value) => {
        if (isActive) setIsOn(value)
      },
      // The app start couldn't read it either, so nothing is sent.
      () => {
        if (isActive) setIsOn((current) => current ?? false)
      },
    )
    return () => {
      isActive = false
    }
  }, [crashReports, reloadKey])
  useEffect(() => {
    if (focusRequest === 0) return undefined
    const frame = focusOn(rowRef)
    return () => cancelAnimationFrame(frame)
  }, [focusRequest])

  if (isOn === null) return null
  const turnOff = async () => {
    try {
      await crashReports.turnOff()
      setIsOn(false)
      setSaveErrorNotice(null)
    } catch {
      setSaveErrorNotice(newNotice())
    }
  }
  return (
    <CardRow>
      <SettingRow
        ref={rowRef}
        label={t('me.privacy.crashReports.row')}
        state={isOn ? 'on' : 'off'}
        onPress={isOn ? () => void turnOff() : onOpen}
        testID="me.privacy.crashReports"
      />
      {saveErrorNotice ? (
        <View style={styles.message}>
          <StatusMessage text={t('common.saveError')} notice={saveErrorNotice} testID="me.privacy.crashReports.saveError" />
        </View>
      ) : null}
    </CardRow>
  )
}

type LinkRowProps = {
  label: string
  helper?: string
  // The saved choice, under the label. A screen reader reads it as the row's value.
  value?: string
  onPress: () => void
  focusRequest?: number
  ref?: RefObject<ViewInstance | null>
  testID: 'me.privacy.connectHealth' | 'me.privacy.country' | 'me.privacy.deleteHealth' | 'me.privacy.deleteAccount'
}

// A plain row with a chevron, the same style as the setting rows. No red and no bin icon (other-screens, Delete my
// health information, entry row).
const LinkRow = ({ label, helper, value, onPress, focusRequest = 0, testID, ref }: LinkRowProps) => {
  const themeColors = useThemeColors()
  const ownRef = useRef<ViewInstance>(null)
  const rowRef = ref ?? ownRef
  useEffect(() => {
    if (focusRequest === 0) return undefined
    const frame = focusOn(rowRef)
    return () => cancelAnimationFrame(frame)
  }, [focusRequest, rowRef])
  const line = value ?? helper
  return (
    <CardRowButton
      ref={rowRef}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={helper}
      accessibilityValue={value ? { text: value } : undefined}
      onPress={onPress}
      testID={testID}
    >
      <CardRowLine label={label} end={<SmallIcon name="chevron-forward" size={24} color={themeColors.accent} />} />
      {line ? (
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.helper, { color: themeColors.secondaryText }]}>
          {line}
        </Text>
      ) : null}
    </CardRowButton>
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

// Me → Privacy and data (snap-confirm 15.4, consent ruling 3, F15): the health-data consent, AI reading, app lock,
// Export my data and the two delete rows. The other consents join them later.
export const PrivacySection = ({
  gate,
  onTurnOnAiReading,
  onTurnOnHealthData,
  onOpenCountry,
  focusCountryRequest = 0,
  healthLink = null,
  onConnectHealth = () => undefined,
  connectStepReturn = noConnectStepReturn,
  reloadKey,
  crashReports,
  onOpenCrashReports = () => undefined,
  focusCrashReportsRequest = 0,
  onDeleteHealth,
  onDeleteAccount,
  exportMyData,
  focusExportRequest = 0,
  onScrollTo,
  isAiAvailable = true,
}: PrivacySectionProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const appLock = useOptionalAppLock()
  // Turning health off can turn AI reading off too: the AI row reads the table again afterwards.
  const [cascadeCount, setCascadeCount] = useState(0)
  const onHealthTurnedOff = useCallback(() => setCascadeCount((value) => value + 1), [])
  const health = useHealthDataSetting({ gate, onTurnOn: onTurnOnHealthData, onTurnedOff: onHealthTurnedOff, reloadKey })
  const ai = useAiReadingSetting({ gate, language: i18n.language, onTurnOn: onTurnOnAiReading, reloadKey: reloadKey + cascadeCount })
  const isLoading = health.setting.status === 'loading' || ai.setting.status === 'loading'
  const hasError = health.setting.status === 'error' || ai.setting.status === 'error'
  const savedMarket = health.setting.status === 'ready' ? health.setting.country : null
  const country = countryOptions.find(({ market }) => market === savedMarket)
  const storeUrl = appStoreUrl()
  const healthRowRef = useRef<ViewInstance>(null)
  const aiRowRef = useRef<ViewInstance>(null)
  const connectRowRef = useRef<ViewInstance>(null)
  useEffect(() => {
    if (connectStepReturn.count === 0) return undefined
    const frame = connectStepReturn.openedFrom === 'link' ? focusOn(connectRowRef, healthRowRef) : focusOn(healthRowRef)
    return () => cancelAnimationFrame(frame)
  }, [connectStepReturn])
  // Where the section starts in Me's scroll view, so the Export row can be scrolled into view.
  const sectionTop = useRef(0)
  const onLayout = (event: LayoutChangeEvent) => {
    sectionTop.current = event.nativeEvent.layout.y
  }
  // And the card within the section.
  const cardTop = useRef(0)
  const onCardLayout = (event: LayoutChangeEvent) => {
    cardTop.current = event.nativeEvent.layout.y
  }

  const healthSetting = health.setting.status === 'ready' ? health.setting : null
  const aiSetting = ai.setting.status === 'ready' ? ai.setting : null

  return (
    <View style={styles.section} testID="me.privacy" onLayout={onLayout}>
      <View style={styles.title}>
        <AppText variant="question" testID="me.privacy.title">
          {t('me.privacy.title')}
        </AppText>
      </View>
      <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="me.privacy.rows" onLayout={onCardLayout}>
        {isLoading ? (
          <CardRow isFirst>
            <LoadingRow testID="me.privacy.state.loading" />
          </CardRow>
        ) : null}
        {hasError ? (
          <CardRow isFirst={!isLoading}>
            <View style={styles.loadError}>
              <StatusMessage text={t('me.privacy.loadError')} testID="me.privacy.state.error" />
              <TextLink
                isFlush
                label={t('common.tryAgain')}
                onPress={() => {
                  health.reload()
                  ai.reload()
                }}
                testID="me.privacy.tryAgain"
              />
            </View>
          </CardRow>
        ) : null}
        {health.setting.status === 'ready' && ai.setting.status === 'ready' ? (
          <>
            <CardRow isFirst>
              <SettingRow
                label={t('me.privacy.healthData')}
                helper={t('me.privacy.healthDataHelper')}
                state={health.setting.state === 'updateApp' ? 'paused' : health.setting.state}
                onPress={health.press}
                ref={healthRowRef}
                testID="me.privacy.healthData"
              />
              {health.setting.state === 'updateApp' ? (
                <View style={styles.message}>
                  <AppText testID="me.privacy.healthData.pausedLine">{t('me.privacy.healthPausedUpdate')}</AppText>
                  {/* Team builds have no store page: the line stands alone. */}
                  {storeUrl ? (
                    <TextLink
                      isFlush
                      role="link"
                      label={t('healthConsent.updateApp.open', { store: t(storeNameKeys[Platform.OS === 'ios' ? 'ios' : 'android']) })}
                      onPress={() => void Linking.openURL(storeUrl).catch(() => undefined)}
                      testID="me.privacy.healthData.openStore"
                    />
                  ) : null}
                </View>
              ) : null}
              {health.setting.state === 'paused' ? (
                <View style={styles.message}>
                  <AppText testID="me.privacy.healthData.pausedLine">{t('me.privacy.healthPaused')}</AppText>
                  <TextLink isFlush label={t('me.privacy.country.readAgreement')} onPress={onTurnOnHealthData} testID="me.privacy.healthData.readAgreement" />
                </View>
              ) : null}
            </CardRow>
            {health.setting.state === 'on' && healthLink === 'notConnected' ? (
              <CardRow>
                <LinkRow
                  label={t(connectHealthLabelKeys[Platform.OS === 'ios' ? 'ios' : 'android'])}
                  helper={t('me.privacy.connectHealthHelper')}
                  onPress={onConnectHealth}
                  ref={connectRowRef}
                  testID="me.privacy.connectHealth"
                />
              </CardRow>
            ) : null}
            {isAiAvailable ? (
              <CardRow>
                <SettingRow
                  ref={aiRowRef}
                  label={t('me.privacy.aiReading')}
                  helper={t('me.privacy.aiReadingHelper', aiConsentPlaceholders)}
                  state={ai.setting.isOn ? 'on' : 'off'}
                  onPress={ai.press}
                  testID="me.privacy.aiReading"
                />
              </CardRow>
            ) : null}
            <CardRow>
              <LinkRow
                label={t('me.privacy.country.row')}
                value={country ? t(country.labelKey) : undefined}
                onPress={onOpenCountry}
                focusRequest={focusCountryRequest}
                testID="me.privacy.country"
              />
            </CardRow>
          </>
        ) : null}
        {/* App lock is a phone setting, not a consent: it doesn't wait for the consent rows. */}
        {appLock ? <AppLockRow appLock={appLock} reloadKey={reloadKey} /> : null}
        {crashReports?.isAvailable ? (
          <CrashReportsRow crashReports={crashReports} onOpen={onOpenCrashReports} reloadKey={reloadKey} focusRequest={focusCrashReportsRequest} />
        ) : null}
        {/* Export and the delete rows don't depend on the consent rows loading: they work with health on or off (E13).
            Export comes after "Phone permissions" (not built yet) and before the delete rows (Me tab item 5). */}
        <ExportRow
          exportMyData={exportMyData}
          reloadKey={reloadKey}
          focusRequest={focusExportRequest}
          onScrollTo={(yInCard) => onScrollTo?.(sectionTop.current + cardTop.current + yInCard)}
        />
        <CardRow>
          <LinkRow
            label={t('me.privacy.deleteHealth.row')}
            helper={t('me.privacy.deleteHealth.rowHelper')}
            onPress={onDeleteHealth}
            testID="me.privacy.deleteHealth"
          />
        </CardRow>
        <CardRow>
          <LinkRow label={t('me.privacy.deleteAccount.row')} onPress={onDeleteAccount} testID="me.privacy.deleteAccount" />
        </CardRow>
      </View>
      {/* Outside the rows, so they stay mounted when the rows are read again (AppModal). */}
      <ConfirmDialog visible={healthSetting?.isConfirmingOff ?? false} onCancel={health.cancelOff} returnFocusRef={healthRowRef} testID="me.healthOff">
        <AppText variant="question" testID="me.healthOff.title">
          {t('me.privacy.healthOff.title')}
        </AppText>
        {/* Gate G1: both delete rows are built, so the body says the saved data can be deleted in Me. */}
        <AppText testID="me.healthOff.body">
          {t('me.privacy.healthOff.bodyWithDelete', { healthApp: t(Platform.OS === 'ios' ? 'pillar.source.appleHealth' : 'pillar.source.healthConnect') })}
        </AppText>
        {/* Its own paragraph, only while AI reading is on (consent ruling 3). */}
        {healthSetting?.isAiOn ? <AppText testID="me.healthOff.aiLine">{t('me.privacy.healthOff.aiLine')}</AppText> : null}
        {healthSetting?.saveErrorNotice ? <StatusMessage text={t('common.saveError')} notice={healthSetting.saveErrorNotice} testID="me.healthOff.saveError" /> : null}
        <PrimaryButton label={t('me.privacy.healthOff.confirm')} onPress={health.confirmOff} testID="me.healthOff.confirm" />
        <SecondaryButton label={t('me.privacy.healthOff.cancel')} onPress={health.cancelOff} testID="me.healthOff.cancel" />
      </ConfirmDialog>
      <ConfirmDialog visible={aiSetting?.isConfirmingOff ?? false} onCancel={ai.cancelOff} returnFocusRef={aiRowRef} testID="me.aiOff">
        <AppText variant="question" testID="me.aiOff.title">
          {t('me.privacy.aiOff.title')}
        </AppText>
        <AppText>{t('me.privacy.aiOff.body')}</AppText>
        {aiSetting?.saveErrorNotice ? <StatusMessage text={t('aiConsent.saveError')} notice={aiSetting.saveErrorNotice} testID="me.aiOff.saveError" /> : null}
        <PrimaryButton label={t('me.privacy.aiOff.confirm')} onPress={ai.confirmOff} testID="me.aiOff.confirm" />
        <SecondaryButton label={t('me.privacy.aiOff.cancel')} onPress={ai.cancelOff} testID="me.aiOff.cancel" />
      </ConfirmDialog>
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    marginTop: spacing.section,
    gap: 10,
  },
  title: {
    marginHorizontal: 4,
  },
  card: {
    borderRadius: radius.card,
    paddingHorizontal: spacing.card,
    paddingVertical: 4,
  },
  loading: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingVertical: spacing.item,
  },
  // Under its row.
  message: {
    paddingBottom: spacing.item,
  },
  // In place of a row.
  loadError: {
    paddingVertical: spacing.item,
  },
  rowState: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
    fontWeight: '600',
  },
  helper: {
    fontSize: typography.secondary,
    lineHeight: lineHeights.secondary,
  },
})
