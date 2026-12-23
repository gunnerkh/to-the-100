import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AiConsentGate } from '../../aiConsent'
import { useHealthText } from '../../hooks'
import { HealthConsentView } from './HealthConsentView'

export type HealthConsentScreenProps = {
  gate: AiConsentGate
  // A "yes" was stored and counts. Never for a "no" or ✕, also when ✕ is tapped while the "yes" is being saved.
  onAgreed: () => void
  // After "Not now", or ✕ (nothing stored).
  onDone: () => void
}

// The health-data consent on its own, from Me → Privacy and data when it is off. Agreeing turns only the health-data
// consent on: AI reading stays off until the user agrees to it again (consent ruling 3).
export const HealthConsentScreen = ({ gate, onAgreed, onDone }: HealthConsentScreenProps) => {
  const { i18n } = useTranslation()
  const { text, reload } = useHealthText(gate)
  const [isSaving, setIsSaving] = useState(false)
  const [hasSaveError, setHasSaveError] = useState(false)
  // ✕ works while an answer is being saved. The answer is kept, but it must not move the app on once the screen is left.
  const isClosed = useRef(false)
  useEffect(() => {
    isClosed.current = false
    return () => {
      isClosed.current = true
    }
  }, [])

  if (text === null) return null
  const { market, needsAppUpdate } = text

  const agree = async () => {
    setIsSaving(true)
    setHasSaveError(false)
    try {
      await gate.answerHealth({ granted: true, market, language: i18n.language })
      const isOn = await gate.hasHealthConsent()
      if (isClosed.current) return
      if (isOn) {
        onAgreed()
        return
      }
      // Stored, but a newer version or another country arrived in the same moment: shown now.
      setIsSaving(false)
      reload()
    } catch {
      if (isClosed.current) return
      setIsSaving(false)
      setHasSaveError(true)
      // Another market may have been saved meanwhile: its text is shown then, with an empty box.
      reload()
    }
  }

  // A "no" that could not be stored changes nothing: the consent is off either way.
  const decline = () => {
    setIsSaving(true)
    const leave = () => {
      if (!isClosed.current) onDone()
    }
    gate.answerHealth({ granted: false, market, language: i18n.language }).then(leave, leave)
  }

  const close = () => {
    isClosed.current = true
    onDone()
  }

  return (
    <HealthConsentView
      key={market}
      market={market}
      needsAppUpdate={needsAppUpdate}
      isSaving={isSaving}
      hasSaveError={hasSaveError}
      onAgree={() => void agree()}
      onDecline={decline}
      onClose={close}
    />
  )
}
