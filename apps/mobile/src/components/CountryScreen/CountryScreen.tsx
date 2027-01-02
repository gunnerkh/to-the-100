import { Fragment, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { AiConsentGate } from '../../aiConsent'
import { countryOptions, deletingLineDelayMs, spacing, type ConsentMarket } from '../../consts'
import { useCountryChange, useDelayedFlag, useLeaveOnce, useThemeColors } from '../../hooks'
import { ConfirmDialog } from '../ConfirmDialog'
import { AnswerButton, AppText, LoadingLine, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { HealthConsentScreen } from '../SnapScreen'
import { TopBar } from '../TopBar'

export type CountryScreenProps = {
  gate: AiConsentGate
  // A "yes" to the new country's agreement was stored and counts.
  onAgreed: () => void
  // Back to Me: after Back, a change with nothing to answer, or the new country's agreement answered with "no" or closed.
  onDone: () => void
}

// Me → Privacy and data → "Your country" (RF-130; other-screens "Your country"): which health agreement counts. A tap
// saves at once, or asks first when the score would be paused until the new agreement is answered. That agreement takes
// this screen's place, so Back from it leads to Me, not to the list.
export const CountryScreen = ({ gate, onAgreed, onDone }: CountryScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const leave = useLeaveOnce()
  // The country whose tap opened the dialog gets the focus back, but not once this screen is leaving: then its row in Me does.
  const [tapped, setTapped] = useState<ConsentMarket | null>(null)
  const tappedRef = useRef<ViewInstance | null>(null)
  const close = () => {
    tappedRef.current = null
    leave(onDone)
  }
  const [isAsking, setIsAsking] = useState(false)
  const { setting, pick, confirm, cancel, reload } = useCountryChange({ gate, onSaved: close, onAskAgain: () => setIsAsking(true) })

  // The read is local and usually instant: no spinner that only flashes.
  const showsLoading = useDelayedFlag(setting.status === 'loading', deletingLineDelayMs)

  const isReady = setting.status === 'ready'
  return (
    <>
      {isAsking ? (
        <HealthConsentScreen gate={gate} onAgreed={() => leave(onAgreed)} onDone={close} />
      ) : (
        <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
          <ScrollView testID="me.country" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
            <TopBar onBack={close} testID="me.country.back">
              <AppText variant="title" testID="me.country.title">
                {t('me.privacy.country.row')}
              </AppText>
            </TopBar>
            <AppText testID="me.country.body">{t('me.privacy.country.body')}</AppText>
            {showsLoading ? <LoadingLine testID="me.country.state.loading" /> : null}
            {setting.status === 'error' ? (
              <>
                <StatusMessage text={t('me.privacy.loadError')} testID="me.country.state.error" />
                <TextLink label={t('common.tryAgain')} onPress={reload} testID="me.country.tryAgain" />
              </>
            ) : null}
            {isReady ? (
              <View accessibilityRole="radiogroup" accessibilityLabel={t('me.privacy.country.row')} style={styles.options}>
                {countryOptions.map(({ market, labelKey, testID }) => (
                  <Fragment key={market}>
                    <AnswerButton
                      ref={tapped === market ? tappedRef : undefined}
                      label={t(labelKey)}
                      isSelected={setting.country === market}
                      onPress={() => {
                        setTapped(market)
                        pick(market)
                      }}
                      testID={testID}
                    />
                    {setting.failed === market ? <StatusMessage text={t('common.saveError')} notice={setting.notice} testID="me.country.saveError" /> : null}
                  </Fragment>
                ))}
              </View>
            ) : null}
          </ScrollView>
        </View>
      )}
      {/* Outside both, so it stays mounted when the agreement takes the list's place (AppModal). */}
      <ConfirmDialog visible={!isAsking && isReady && setting.confirming !== null} onCancel={cancel} returnFocusRef={tappedRef} testID="me.countryDialog">
        <AppText variant="question" testID="me.countryDialog.title">
          {t('me.privacy.country.confirmTitle')}
        </AppText>
        <AppText testID="me.countryDialog.body">{t('me.privacy.country.confirmBody')}</AppText>
        {isReady && setting.turnsAiOff ? <AppText testID="me.countryDialog.aiReading">{t('me.privacy.country.confirmAiReading')}</AppText> : null}
        {isReady && setting.hasConfirmError ? <StatusMessage text={t('common.saveError')} notice={setting.notice} testID="me.countryDialog.saveError" /> : null}
        <PrimaryButton label={t('me.privacy.country.change')} onPress={confirm} testID="me.countryDialog.confirm" />
        <SecondaryButton label={t('me.privacy.country.cancel')} onPress={cancel} testID="me.countryDialog.cancel" />
      </ConfirmDialog>
    </>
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
  options: {
    gap: spacing.item,
  },
})
