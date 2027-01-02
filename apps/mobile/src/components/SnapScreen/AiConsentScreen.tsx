import { StorageError } from '@tothe100/platform-storage'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { askAgainReasonOf, type AiConsentGate, type FailedHealthAnswer } from '../../aiConsent'
import { aiConsentUsesCheckbox, type ConsentMarket } from '../../consts'
import type { PauseReason } from '../../healthConsent'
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
  const [aiReason, setAiReason] = useState<PauseReason | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [hasSaveError, setHasSaveError] = useState(false)
  const [failedHealthAnswer, setFailedHealthAnswer] = useState<FailedHealthAnswer>(null)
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
        if (isCurrent) setAiReason(askAgainReasonOf(status))
      },
      () => undefined,
    )
    return () => {
      isCurrent = false
    }
  }, [gate])

  const decide = (granted: boolean, market: ConsentMarket) => {
    setIsSaving(true)
    setHasSaveError(false)
    gate.decide(granted, i18n.language, market).then(close, (error: unknown) => {
      setIsSaving(false)
      // The health-data consent was turned off meanwhile: ask for it first.
      if (error instanceof StorageError && error.code === 'healthConsentRequired') {
        setStep('health')
        setFailedHealthAnswer(null)
      }
      // Also after a "no": another phone may still use an old "yes" (Dr. Fatima, 23 Dec 2026).
      else setHasSaveError(true)
      // Another country may have been saved meanwhile: its text is shown then, with an empty box and the reason as it is now.
      reload()
      gate.status().then((status) => setAiReason(askAgainReasonOf(status)), () => undefined)
    })
  }

  if (step === 'checking' || text === null) return null
  const { market, needsAppUpdate, reason } = text

  // A "no" that could not be stored keeps the screen open too: an old "yes" may only be paused (RF-130).
  const answerHealth = async (granted: boolean) => {
    setIsSaving(true)
    setFailedHealthAnswer(null)
    try {
      await gate.answerHealth({ granted, market, language: i18n.language })
    } catch {
      setIsSaving(false)
      setFailedHealthAnswer(granted ? 'yes' : 'no')
      // Another market may have been saved meanwhile: its text is shown then, with an empty box.
      reload()
      return
    }
    if (!granted) {
      close()
      return
    }
    // An AI "yes" kept while health was paused counts again now, so there is nothing left to ask.
    const status = await gate.status().catch(() => 'needed' as const)
    if (status === 'granted') {
      close()
      return
    }
    setAiReason(askAgainReasonOf(status))
    setIsSaving(false)
    setStep('ai')
  }

  if (step === 'health') {
    return (
      <HealthConsentView
        key={market}
        market={market}
        needsAppUpdate={needsAppUpdate}
        reason={reason}
        isSaving={isSaving}
        failedAnswer={failedHealthAnswer}
        onAgree={() => void answerHealth(true)}
        onDecline={() => void answerHealth(false)}
        onClose={close}
      />
    )
  }

  return (
    <AiConsentView
      key={market}
      reason={aiReason}
      usesCheckbox={aiConsentUsesCheckbox(market)}
      decline="notNow"
      isSaving={isSaving}
      hasSaveError={hasSaveError}
      onAgree={() => decide(true, market)}
      onDecline={() => decide(false, market)}
      onClose={close}
    />
  )
}
