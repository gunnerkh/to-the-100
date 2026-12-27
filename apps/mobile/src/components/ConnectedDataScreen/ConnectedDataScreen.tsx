import { healthConnectInstallUrl } from '@tothe100/platform-health'
import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View, type Text, type ViewInstance } from 'react-native'
import { focusOn, type FocusRef } from '../../accessibilityFocus'
import { noteConnectStepShown } from '../../connectStepReturn'
import { deletingLineDelayMs, spacing } from '../../consts'
import { connectHealthLabelKeys } from '../../healthAccess'
import { useConnectedData, useDelayedFlag, useLeaveInFront, useOnboarding } from '../../hooks'
import { keepChooseDataWhole } from '../../japaneseBreaks'
import { MenuRow } from '../CardRow'
import { AppText, DividedCard, LoadingLine, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { ConnectedItemRow } from './ConnectedItemRow'
import { ConnectedPage } from './ConnectedPage'

export type ConnectedDataScreenProps = {
  onBack: () => void
  // The step of permissions 7.1.
  onConnect: () => void
  // iPhone: the steps in the Health app.
  onHelp: () => void
}

const testIDs = { screen: 'connectedData.screen', back: 'connectedData.back', title: 'connectedData.title' }

// Me → Connected data (docs/design/connected-data.md): what arrives from Apple Health or Health Connect, and where to turn
// an item off. No switches here, and nothing says "off" on iPhone: Apple doesn't tell us.
export const ConnectedDataScreen = ({ onBack, onConnect, onHelp }: ConnectedDataScreenProps) => {
  const { t } = useTranslation()
  const { services } = useOnboarding()
  const { platform, openSettings } = services.healthAdapter
  const isIos = platform === 'ios'
  const healthApp = t(isIos ? 'pillar.source.appleHealth' : 'pillar.source.healthConnect')
  const { view, tryAgain } = useConnectedData()
  const showsLoading = useDelayedFlag(view.kind === 'loading', deletingLineDelayMs)
  const { leave, openOnTop } = useLeaveInFront()
  const titleRef = useRef<ComponentRef<typeof Text>>(null)
  const helpRef = useRef<ViewInstance>(null)
  const connectRef = useRef<ViewInstance>(null)
  // What opened the screen on top: it gets the focus back, or the title when it is gone.
  const opened = useRef<FocusRef>(titleRef)

  useFocusEffect(
    useCallback(() => {
      // The screen under this one gives focus back to the link that opened it, as after the Connect step.
      noteConnectStepShown('link')
      const frame = focusOn(opened.current, titleRef)
      opened.current = titleRef
      return () => cancelAnimationFrame(frame)
    }, []),
  )

  const isHealthOff = view.kind === 'healthOff'
  useEffect(() => {
    if (isHealthOff) leave(onBack)
  }, [isHealthOff, leave, onBack])

  const openFrom = (ref: FocusRef, open: () => void) => {
    opened.current = ref
    openOnTop(open)
  }

  const saved = <SavedText />

  const content = (() => {
    switch (view.kind) {
      case 'healthOff':
        return null
      case 'loading':
        return showsLoading ? <LoadingLine testID="connectedData.state.loading" /> : null
      case 'error':
        return (
          <View>
            <StatusMessage text={t('me.privacy.loadError')} testID="connectedData.state.error" />
            <TextLink
              label={t('common.tryAgain')}
              onPress={() => {
                // The link goes away.
                focusOn(titleRef)
                tryAgain()
              }}
              testID="connectedData.tryAgain"
            />
          </View>
        )
      case 'unsupported':
        return <AppText testID="connectedData.state.unsupported">{t('onboarding.consent.unsupported')}</AppText>
      case 'notInstalled':
        return (
          <>
            <AppText variant="question" testID="connectedData.state.notInstalled">
              {t('onboarding.consent.installHealthConnect')}
            </AppText>
            <AppText>{t('onboarding.consent.installBody')}</AppText>
            <View style={styles.button}>
              <PrimaryButton
                label={t('onboarding.consent.openPlayStore')}
                onPress={() => void services.openUrl(healthConnectInstallUrl).catch(() => undefined)}
                testID="connectedData.openPlayStore"
              />
            </View>
          </>
        )
      case 'notConnected':
        return (
          <>
            <AppText testID="connectedData.state.notConnected">{t('me.connectHealth.body', { healthApp })}</AppText>
            <AppText>{t('me.connectHealth.next')}</AppText>
            <View style={styles.button}>
              <PrimaryButton ref={connectRef} label={t(connectHealthLabelKeys[platform])} onPress={() => openFrom(connectRef, onConnect)} testID="connectedData.connect" />
            </View>
            {view.wasConnected ? saved : null}
          </>
        )
      case 'ready':
        return (
          <>
            <DividedCard>
              {view.rows.map((row) => (
                <ConnectedItemRow key={row.item.id} {...row} healthApp={healthApp} today={view.today} />
              ))}
            </DividedCard>
            {isIos ? (
              <DividedCard>
                <MenuRow
                  ref={helpRef}
                  label={t('connectedData.help')}
                  drawnLabel={keepChooseDataWhole(t('connectedData.help'))}
                  onPress={() => openFrom(helpRef, onHelp)}
                  testID="connectedData.help"
                />
              </DividedCard>
            ) : (
              <SecondaryButton label={t('permissions.hc.open')} onPress={() => void openSettings().catch(() => undefined)} testID="connectedData.openHealthConnect" />
            )}
            {saved}
          </>
        )
    }
  })()

  return (
    <ConnectedPage title={t('settings.connectedData')} titleRef={titleRef} onBack={() => leave(onBack)} testIDs={testIDs}>
      {content}
    </ConnectedPage>
  )
}

// What happens to saved data. The second paragraph's "it" is the first one's last sentence: they always stand together.
const SavedText = () => {
  const { t } = useTranslation()
  const deletePath = t('connectedData.savedDelete')
  return (
    <View testID="connectedData.saved" style={styles.saved}>
      <AppText variant="secondary">{t('connectedData.savedStays')}</AppText>
      <AppText variant="secondary" accessibilityLabel={deletePath.replaceAll(/ ?→ ?/g, t('settings.notifications.pathArrowA11y'))}>
        {deletePath}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  // 24 above it, as drawn.
  button: {
    marginTop: spacing.section - spacing.cardGap,
  },
  saved: {
    gap: spacing.item,
  },
})
