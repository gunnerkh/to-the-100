import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { consentCheckboxKeys, type ConsentMarket } from '../../consts'
import { ConsentCheckbox, HealthConsentDetails, HealthConsentPoints, PrimaryButton, SecondaryButton, StatusMessage } from '../OnboardingParts'
import { HealthConsentUpdateView } from './HealthConsentUpdateView'
import { SnapFrame } from './SnapFrame'

export type HealthConsentViewProps = {
  // The checkbox label and the stored version follow the market, as in onboarding.
  market: ConsentMarket
  // This app is too old for the text: "Update the app" is shown in its place, with ✕ only (RF-130).
  needsAppUpdate: boolean
  // While the decision is being stored; taps are ignored meanwhile.
  isSaving: boolean
  hasSaveError: boolean
  onAgree: () => void
  // "Not now": stores the health-data "no". A ticked box followed by "Not now" is still a "no".
  onDecline: () => void
  // ✕, swipe down or Android back: nothing is stored, the user goes back to where they were.
  onClose: () => void
}

// The health-data consent (onboarding screen 3's text and checkbox) asked before the AI reading consent when it is
// missing (decision 44), from Snap or say, the gallery, the Drinks card microphone and Me → Privacy and data. It
// stores the consent only; connecting Apple Health or Health Connect stays in onboarding. The box and the button sit
// in the sticky footer, so the box is always seen with the button (consent ruling 2). The button is never disabled:
// tapping it unticked shows "Tick the box to continue."
export const HealthConsentView = ({ market, needsAppUpdate, isSaving, hasSaveError, onAgree, onDecline, onClose }: HealthConsentViewProps) => {
  const { t } = useTranslation()
  // Never pre-ticked.
  const [isTicked, setIsTicked] = useState(false)
  const [showTickError, setShowTickError] = useState(false)

  const agree = () => {
    if (isSaving) return
    if (!isTicked) {
      setShowTickError(true)
      return
    }
    onAgree()
  }

  if (needsAppUpdate) return <HealthConsentUpdateView onClose={onClose} />

  return (
    <SnapFrame
      title={t('onboarding.consent.title')}
      onClose={onClose}
      testID="snap.healthConsent"
      footer={
        <>
          {hasSaveError ? <StatusMessage text={t('onboarding.consent.saveError')} testID="snap.healthConsent.saveError" /> : null}
          {showTickError ? <StatusMessage text={t('healthConsent.tickBoxError')} testID="snap.healthConsent.tickBoxError" /> : null}
          <ConsentCheckbox
            label={t(consentCheckboxKeys[market])}
            isChecked={isTicked}
            testID="snap.healthConsent.checkbox"
            onToggle={() => {
              setIsTicked((ticked) => !ticked)
              setShowTickError(false)
            }}
          />
          {/* The same words as the AI screen's button: "Agree and continue". */}
          <PrimaryButton label={t('healthConsent.agree')} onPress={agree} testID="snap.healthConsent.agree" />
          <SecondaryButton
            label={t('common.notNow')}
            onPress={() => {
              if (!isSaving) onDecline()
            }}
            testID="snap.healthConsent.decline"
          />
        </>
      }
    >
      <HealthConsentPoints />
      <HealthConsentDetails testID="snap.healthConsent.readMore" />
    </SnapFrame>
  )
}
