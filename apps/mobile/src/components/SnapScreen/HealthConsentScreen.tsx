import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AiConsentGate } from '../../aiConsent'
import { useHealthText, useLeaveOnce } from '../../hooks'
import { HealthConsentView } from './HealthConsentView'

export type HealthConsentScreenProps = {
  gate: AiConsentGate
  // A "yes" was stored and counts. Never for a "no" or ✕, also when ✕ is tapped while the "yes" is being saved.
  onAgreed: () => void
  // After "Continue without agreeing", or ✕ (nothing stored).
  onDone: () => void
}

// The health-data consent on its own, from Me → Privacy and data when it is off or waits for an answer. Agreeing turns only the health-data
// consent on: AI reading stays off until the user agrees to it again (consent ruling 3).
export const HealthConsentScreen = ({ gate, onAgreed, onDone }: HealthConsentScreenProps) => {
  const { i18n } = useTranslation()
  const { text, reload } = useHealthText(gate)
  const [isSaving, setIsSaving] = useState(false)
  const [hasSaveError, setHasSaveError] = useState(false)
  const leave = useLeaveOnce()

  if (text === null) return null
  const { market, needsAppUpdate, isCountryChanged, isTextChanged } = text

  const agree = async () => {
    setIsSaving(true)
    setHasSaveError(false)
    try {
      await gate.answerHealth({ granted: true, market, language: i18n.language })
      const isOn = await gate.hasHealthConsent()
      if (isOn) {
        leave(onAgreed)
        return
      }
      // Stored, but a newer version or another country arrived in the same moment: shown now.
      setIsSaving(false)
      reload()
    } catch {
      setIsSaving(false)
      setHasSaveError(true)
      // Another market may have been saved meanwhile: its text is shown then, with an empty box.
      reload()
    }
  }

  // A "no" that could not be stored changes nothing: the consent is off either way.
  const decline = () => {
    setIsSaving(true)
    const close = () => leave(onDone)
    gate.answerHealth({ granted: false, market, language: i18n.language }).then(close, close)
  }

  return (
    <HealthConsentView
      key={market}
      market={market}
      needsAppUpdate={needsAppUpdate}
      isCountryChanged={isCountryChanged}
      isTextChanged={isTextChanged}
      isSaving={isSaving}
      hasSaveError={hasSaveError}
      onAgree={() => void agree()}
      onDecline={decline}
      onClose={() => leave(onDone)}
    />
  )
}
