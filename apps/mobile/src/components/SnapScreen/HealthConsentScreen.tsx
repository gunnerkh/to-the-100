import { useState } from 'react'
import type { AiConsentGate } from '../../aiConsent'
import { HealthConsentView } from './HealthConsentView'

export type HealthConsentScreenProps = {
  gate: AiConsentGate
  // After a stored decision, or ✕ (nothing stored).
  onDone: () => void
}

// The health-data consent on its own, from Me → Privacy and data when it is off. Agreeing turns only the health-data
// consent on: AI reading stays off until the user agrees to it again (consent ruling 3).
export const HealthConsentScreen = ({ gate, onDone }: HealthConsentScreenProps) => {
  const [isSaving, setIsSaving] = useState(false)
  const [hasSaveError, setHasSaveError] = useState(false)

  const agree = () => {
    setIsSaving(true)
    setHasSaveError(false)
    gate.grantHealth().then(onDone, () => {
      setIsSaving(false)
      setHasSaveError(true)
    })
  }

  // A "no" that could not be stored changes nothing: the consent is off either way.
  const decline = () => {
    setIsSaving(true)
    gate.withdrawHealth().then(onDone, onDone)
  }

  return (
    <HealthConsentView
      market={gate.market}
      isSaving={isSaving}
      hasSaveError={hasSaveError}
      onAgree={agree}
      onDecline={decline}
      onClose={onDone}
    />
  )
}
