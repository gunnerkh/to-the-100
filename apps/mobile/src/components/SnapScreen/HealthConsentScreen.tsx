import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AiConsentGate } from '../../aiConsent'
import type { ConsentMarket } from '../../consts'
import { HealthConsentView } from './HealthConsentView'

export type HealthConsentScreenProps = {
  gate: AiConsentGate
  // After a stored decision, or ✕ (nothing stored).
  onDone: () => void
}

// The health-data consent on its own, from Me → Privacy and data when it is off. Agreeing turns only the health-data
// consent on: AI reading stays off until the user agrees to it again (consent ruling 3).
export const HealthConsentScreen = ({ gate, onDone }: HealthConsentScreenProps) => {
  const { i18n } = useTranslation()
  const [market, setMarket] = useState<ConsentMarket | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [hasSaveError, setHasSaveError] = useState(false)

  useEffect(() => {
    let isCurrent = true
    void gate.market().then((read) => {
      if (isCurrent) setMarket(read)
    })
    return () => {
      isCurrent = false
    }
  }, [gate])

  if (market === null) return null

  const agree = () => {
    setIsSaving(true)
    setHasSaveError(false)
    gate.answerHealth({ granted: true, market, language: i18n.language }).then(onDone, () => {
      setIsSaving(false)
      setHasSaveError(true)
      // Another market may have been saved meanwhile: its text is shown then, with an empty box.
      void gate.market().then(setMarket)
    })
  }

  // A "no" that could not be stored changes nothing: the consent is off either way.
  const decline = () => {
    setIsSaving(true)
    gate.answerHealth({ granted: false, market, language: i18n.language }).then(onDone, onDone)
  }

  return (
    <HealthConsentView
      key={market}
      market={market}
      isSaving={isSaving}
      hasSaveError={hasSaveError}
      onAgree={agree}
      onDecline={decline}
      onClose={onDone}
    />
  )
}
