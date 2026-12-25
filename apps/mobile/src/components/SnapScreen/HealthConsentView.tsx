import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewInstance } from 'react-native'
import type { FailedHealthAnswer } from '../../aiConsent'
import { consentCheckboxKeys, type ConsentMarket } from '../../consts'
import type { PauseReason } from '../../healthConsent'
import { useAgreementMessages, useAnnounceOnShow } from '../../hooks'
import { AppText, ConsentCheckbox, HealthConsentDetails, HealthConsentPoints, PrimaryButton, SecondaryButton, StatusMessage, StatusMessageRoom } from '../OnboardingParts'
import { HealthConsentUpdateView } from './HealthConsentUpdateView'
import { SnapFrame } from './SnapFrame'

export type HealthConsentViewProps = {
  // The checkbox label and the stored version follow the market, as in onboarding.
  market: ConsentMarket
  // This app is too old for the text: "Update the app" is shown in its place, with ✕ only (RF-130).
  needsAppUpdate: boolean
  // Why it is asked again, null when it is not: the screen says so (RF-156). After a change of country it also says what
  // "Continue without agreeing" does (RF-130).
  reason: PauseReason | null
  // While the decision is being stored; taps are ignored meanwhile.
  isSaving: boolean
  failedAnswer: FailedHealthAnswer
  onAgree: () => void
  // "Continue without agreeing": stores the health-data "no", also with the box ticked.
  onDecline: () => void
  // ✕, swipe down or Android back: nothing is stored, the user goes back to where they were.
  onClose: () => void
}

const messageKeys = { tickBox: 'healthConsent.tickBoxError', yes: 'onboarding.consent.saveError', no: 'common.saveError' } as const

// The health-data consent (onboarding screen 3's text and checkbox) asked before the AI reading consent when it is
// missing (decision 44), from Snap or say, the gallery, the Drinks card microphone and Me → Privacy and data. It
// stores the consent only; connecting Apple Health or Health Connect stays in onboarding. The box and the button sit
// in the sticky footer, so the box is always seen with the button (consent ruling 2). From 150% text, and at every size
// after a change of country, they scroll with the text instead, and only ✕ stays (Dr. Fatima, 23 Dec 2026). Only the
// "Tick the box" line comes between the box and the button. The button is never disabled: tapping it unticked shows
// "Tick the box to continue."
export const HealthConsentView = ({ market, needsAppUpdate, reason, isSaving, failedAnswer, onAgree, onDecline, onClose }: HealthConsentViewProps) => {
  const { t } = useTranslation()
  const isCountryChanged = reason === 'countryChanged'
  // Never pre-ticked.
  const [isTicked, setIsTicked] = useState(false)
  const messages = useAgreementMessages(failedAnswer)
  const title = t('onboarding.consent.title')
  const titleRef = useRef<ViewInstance | null>(null)
  // It replaces the country screen, so a screen reader is taken to its title.
  useAnnounceOnShow(titleRef, isCountryChanged && !needsAppUpdate ? title : null, isCountryChanged)

  const agree = () => {
    if (isSaving) return
    if (!isTicked) {
      messages.showTickBox()
      return
    }
    messages.onAnswer()
    onAgree()
  }

  if (needsAppUpdate) return <HealthConsentUpdateView onClose={onClose} />

  return (
    <SnapFrame
      title={title}
      hasPageTitle
      titleRef={isCountryChanged ? titleRef : undefined}
      onClose={onClose}
      testID="snap.healthConsent"
      largeTextStep="healthConsent"
      scrollsAtEverySize={isCountryChanged}
      keepsCloseVisible
      footerMessage={messages.isTickBoxShown ? 'tickBox' : messages.shownFailure}
      hasFooterMessageRoom={messages.room !== null}
      footer={
        <>
          <ConsentCheckbox
            label={t(consentCheckboxKeys[market])}
            isChecked={isTicked}
            testID="snap.healthConsent.checkbox"
            onToggle={() => {
              setIsTicked((ticked) => !ticked)
              messages.onBoxTap()
            }}
          />
          {messages.isTickBoxShown ? <StatusMessage key="tickBox" text={t(messageKeys.tickBox)} notice={messages.tickBoxNotice} testID="snap.healthConsent.tickBoxError" /> : null}
          {messages.room === 'tickBox' ? <StatusMessageRoom key="tickBoxRoom" text={t(messageKeys.tickBox)} /> : null}
          {/* The same words as the AI screen's button: "Agree and continue". */}
          <PrimaryButton label={t('healthConsent.agree')} onPress={agree} testID="snap.healthConsent.agree" />
          {messages.shownFailure ? (
            <StatusMessage key="saveError" text={t(messageKeys[messages.shownFailure])} testID="snap.healthConsent.saveError" />
          ) : null}
          {messages.room === 'yes' || messages.room === 'no' ? <StatusMessageRoom key="saveErrorRoom" text={t(messageKeys[messages.room])} /> : null}
          <SecondaryButton
            label={t('onboarding.consent.notNow')}
            onPress={() => {
              if (isSaving) return
              messages.onAnswer()
              onDecline()
            }}
            testID="snap.healthConsent.decline"
          />
        </>
      }
    >
      {isCountryChanged ? (
        <>
          <AppText testID="snap.healthConsent.countryChanged">{t('healthConsent.countryChanged')}</AppText>
          <AppText testID="snap.healthConsent.countryDeclineNote">{t('healthConsent.countryDeclineNote')}</AppText>
        </>
      ) : null}
      {/* A new major version adds its own "What's new:" sentence directly under this line (family.md 12.3), and also on
          onboarding screen 3 (ConsentStep.tsx). */}
      {reason === 'textChanged' ? <AppText testID="snap.healthConsent.changed">{t('healthConsent.changed')}</AppText> : null}
      <HealthConsentPoints />
      <HealthConsentDetails testID="snap.healthConsent.readMore" />
    </SnapFrame>
  )
}
