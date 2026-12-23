import { StorageError } from '@tothe100/platform-storage'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AiConsentGate } from '../../aiConsent'
import { aiConsentUsesCheckbox } from '../../consts'
import { useHealthText, useLeaveOnce } from '../../hooks'
import { AiConsentView } from './AiConsentView'
import { HealthConsentView } from './HealthConsentView'

export type AiConsentScreenProps = {
  gate: AiConsentGate
  // After a stored decision, or ✕ (nothing stored).
  onDone: () => void
}

// 'checking' until the health-data consent is read; then the health-data screen first when it is missing.
type Step = 'checking' | 'health' | 'ai'

// The AI reading consent on its own, from Me → Privacy and data → turn on (snap-confirm 15.4): the same screen as
// in Snap or say, with "Not now". Only "Agree and continue" turns AI reading on. Decision 44: without the health-data
// consent, that screen comes first; declining it closes without an AI screen or AI row.
export const AiConsentScreen = ({ gate, onDone }: AiConsentScreenProps) => {
  const { i18n } = useTranslation()
  const [step, setStep] = useState<Step>('checking')
  const { text, reload } = useHealthText(gate)
  const [isChanged, setIsChanged] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [hasSaveError, setHasSaveError] = useState(false)
  const leave = useLeaveOnce()
  const close = () => leave(onDone)

  useEffect(() => {
    let isCurrent = true
    // A storage error is never taken as consent: the health-data screen is shown and agreeing writes it again.
    gate.hasHealthConsent().then(
      (hasHealth) => {
        if (isCurrent) setStep(hasHealth ? 'ai' : 'health')
      },
      () => {
        if (isCurrent) setStep('health')
      },
    )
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
    gate.decide(granted, i18n.language).then(close, (error: unknown) => {
      setIsSaving(false)
      // The health-data consent was turned off meanwhile: ask for it first.
      if (error instanceof StorageError && error.code === 'healthConsentRequired') {
        setStep('health')
        reload()
      }
      // A "no" that could not be stored changes nothing: AI reading stays off either way.
      else if (granted) setHasSaveError(true)
      else close()
    })
  }

  if (step === 'checking' || text === null) return null
  const { market, needsAppUpdate, isCountryChanged, isTextChanged } = text

  const agreeToHealth = () => {
    setIsSaving(true)
    setHasSaveError(false)
    gate.answerHealth({ granted: true, market, language: i18n.language }).then(
      () => {
        setIsSaving(false)
        setStep('ai')
      },
      () => {
        setIsSaving(false)
        setHasSaveError(true)
        // Another market may have been saved meanwhile: its text is shown then, with an empty box.
        reload()
      },
    )
  }

  if (step === 'health') {
    return (
      <HealthConsentView
        key={market}
        market={market}
        needsAppUpdate={needsAppUpdate}
        isCountryChanged={isCountryChanged}
        isTextChanged={isTextChanged}
        isSaving={isSaving}
        hasSaveError={hasSaveError}
        onAgree={agreeToHealth}
        onDecline={() => {
          setIsSaving(true)
          gate.answerHealth({ granted: false, market, language: i18n.language }).then(close, close)
        }}
        onClose={close}
      />
    )
  }

  return (
    <AiConsentView
      isChanged={isChanged}
      usesCheckbox={aiConsentUsesCheckbox(market)}
      decline="notNow"
      isSaving={isSaving}
      hasSaveError={hasSaveError}
      onAgree={() => decide(true)}
      onDecline={() => decide(false)}
      onClose={close}
    />
  )
}
