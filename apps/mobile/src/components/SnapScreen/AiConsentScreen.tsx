import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AiConsentGate } from '../../aiConsent'
import { AiConsentView } from './AiConsentView'

export type AiConsentScreenProps = {
  gate: AiConsentGate
  // After a stored decision, or ✕ (nothing stored).
  onDone: () => void
}

// The AI reading consent on its own, from Me → Privacy and data → turn on (snap-confirm 15.4): the same screen as
// in Snap or say, with "Not now". Only "Agree and continue" turns AI reading on.
export const AiConsentScreen = ({ gate, onDone }: AiConsentScreenProps) => {
  const { i18n } = useTranslation()
  const [isChanged, setIsChanged] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [hasSaveError, setHasSaveError] = useState(false)

  useEffect(() => {
    let isCurrent = true
    gate.status().then(
      (status) => {
        if (isCurrent) setIsChanged(status === 'changed')
      },
      () => undefined,
    )
    return () => {
      isCurrent = false
    }
  }, [gate])

  const decide = (granted: boolean) => {
    setIsSaving(true)
    setHasSaveError(false)
    gate.decide(granted, i18n.language).then(onDone, () => {
      setIsSaving(false)
      // A "no" that could not be stored changes nothing: AI reading stays off either way.
      if (granted) setHasSaveError(true)
      else onDone()
    })
  }

  return (
    <AiConsentView
      isChanged={isChanged}
      decline="notNow"
      isSaving={isSaving}
      hasSaveError={hasSaveError}
      onAgree={() => decide(true)}
      onDecline={() => decide(false)}
      onClose={onDone}
    />
  )
}
