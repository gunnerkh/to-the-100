import { healthConnectInstallUrl } from '@tothe100/platform-health'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, Platform, View, type ViewInstance } from 'react-native'
import { focusNow } from '../../accessibilityFocus'
import { longTitleMaxFontSizeMultiplier } from '../../consts'
import { connectHealthLabelKeys } from '../../healthAccess'
import { useHealthConnection, useLeaveOnce, useOnboarding } from '../../hooks'
import { AppText, LoadingLine, PrimaryButton, SecondaryButton } from '../OnboardingParts'
import { SnapFrame } from '../SnapScreen/SnapFrame'

export type ConnectHealthScreenProps = {
  // ✕, "Not now", "Close" and Android Back: back to where the person was. Nothing about the agreement changes.
  onClose: () => void
}

// "Bring in your steps and sleep" (permissions 7.1, RF-154): connects Apple Health or Health Connect after setup. The
// phone's prompt opens only after a tap on Connect, and each result takes the text's place until a tap.
export const ConnectHealthScreen = ({ onClose }: ConnectHealthScreenProps) => {
  const { t } = useTranslation()
  const { services, healthLink } = useOnboarding()
  const adapter = services.healthAdapter
  const isIos = adapter.platform === 'ios'
  const healthApp = t(isIos ? 'pillar.source.appleHealth' : 'pillar.source.healthConnect')
  const { phase, connect } = useHealthConnection()
  const [isConnected, setIsConnected] = useState(false)
  const leave = useLeaveOnce()
  const close = () => leave(onClose)
  // Refused twice, then allowed in Health Connect: seen when the app comes back to the front.
  const state = isConnected || (phase === 'deniedAgain' && healthLink === 'connected') ? 'connected' : phase

  const tapConnect = async () => {
    const outcome = await connect()
    if (outcome === 'continue') setIsConnected(true)
    // Health information was turned off, or the data deleted, while the phone was asking: nothing to connect.
    else if (outcome === 'ended') close()
  }

  const title =
    state === 'notInstalled'
      ? t('onboarding.consent.installHealthConnect')
      : state === 'deniedAgain'
        ? t('permissions.hc.cancelledTwiceTitle')
        : t('me.connectHealth.title')
  const result =
    state === 'connected'
      ? t('me.connectHealth.connected', { healthApp })
      : state === 'denied'
        ? t('onboarding.consent.permissionDenied')
        : state === 'unsupported'
          ? t('onboarding.consent.unsupported')
          : null

  // A new title gets focus. A result under the same title is announced instead, and its text gets focus.
  const titleRef = useRef<ViewInstance | null>(null)
  const resultRef = useRef<ViewInstance | null>(null)
  const shownTitle = useRef<string | null>(null)
  useEffect(() => {
    const isNewTitle = shownTitle.current !== title
    shownTitle.current = title
    const text = isNewTitle ? title : result
    if (text === null) return
    focusNow(isNewTitle ? titleRef : resultRef)
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text)
  }, [title, result])

  const notNow = <SecondaryButton label={t('common.notNow')} onPress={close} testID="me.connectHealth.notNow" />
  const openHealthConnect = () => void adapter.openSettings().catch(() => undefined)

  const footer = (() => {
    switch (state) {
      case 'connected':
        return (
          <>
            <PrimaryButton label={t('common.close')} onPress={close} testID="me.connectHealth.done" />
            {/* From Android 14 Health Connect has no icon of its own. The Health app has one, so iPhone has only "Close". */}
            {isIos ? null : <SecondaryButton label={t('permissions.hc.open')} onPress={openHealthConnect} testID="me.connectHealth.openHealthConnect" />}
          </>
        )
      case 'denied':
      case 'unsupported':
        return <PrimaryButton label={t('common.close')} onPress={close} testID="me.connectHealth.done" />
      case 'deniedAgain':
        return (
          <>
            <PrimaryButton label={t('permissions.hc.open')} onPress={openHealthConnect} testID="me.connectHealth.openHealthConnect" />
            {notNow}
          </>
        )
      case 'notInstalled':
        return (
          <>
            <PrimaryButton
              label={t('onboarding.consent.openPlayStore')}
              onPress={() => void services.openUrl(healthConnectInstallUrl).catch(() => undefined)}
              testID="me.connectHealth.openPlayStore"
            />
            {notNow}
          </>
        )
      case 'idle':
      case 'connecting':
        return (
          <>
            {state === 'connecting' ? <LoadingLine testID="me.connectHealth.busy" /> : null}
            <PrimaryButton
              label={t(connectHealthLabelKeys[adapter.platform])}
              onPress={() => void tapConnect()}
              isBusy={state === 'connecting'}
              testID="me.connectHealth.connect"
            />
            {/* Never dimmed: the phone's prompt may never answer. */}
            {notNow}
          </>
        )
    }
  })()

  return (
    <SnapFrame
      title={title}
      hasPageTitle
      titleMaxScale={longTitleMaxFontSizeMultiplier}
      titleRef={titleRef}
      onClose={close}
      testID="me.connectHealth"
      largeTextStep={state === 'connecting' ? 'idle' : state}
      keepsCloseVisible
      footer={footer}
    >
      {result !== null ? (
        <View ref={resultRef} accessible accessibilityLiveRegion="polite" testID={`me.connectHealth.state.${state}`}>
          <AppText>{result}</AppText>
        </View>
      ) : null}
      {state === 'notInstalled' ? (
        <View testID="me.connectHealth.state.notInstalled">
          <AppText>{t('onboarding.consent.installBody')}</AppText>
        </View>
      ) : null}
      {state === 'deniedAgain' ? (
        <View testID="me.connectHealth.state.deniedAgain">
          <AppText>{t('permissions.hc.cancelledTwiceBody')}</AppText>
        </View>
      ) : null}
      {state === 'idle' || state === 'connecting' ? (
        <>
          <AppText testID="me.connectHealth.body">{t('me.connectHealth.body', { healthApp })}</AppText>
          <AppText testID="me.connectHealth.next">{t('me.connectHealth.next')}</AppText>
        </>
      ) : null}
    </SnapFrame>
  )
}
