import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AiConsentGate } from '../aiConsent'

// The "Health information for your score" row in Me → Privacy and data (consent ruling 3). `isAiOn` decides whether
// the turn-off dialog adds "AI reading of photos and text will turn off too."
export type HealthDataSetting =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; isOn: boolean; isAiOn: boolean; isConfirmingOff: boolean; isSaving: boolean; hasSaveError: boolean }

export type HealthDataSettingControls = {
  setting: HealthDataSetting
  // On: opens the "Turn off use of your health information?" dialog. Off: `onTurnOn` (the consent screen).
  press: () => void
  confirmOff: () => void
  cancelOff: () => void
  reload: () => void
}

export const useHealthDataSetting = ({
  gate,
  onTurnOn,
  onTurnedOff,
  reloadKey = 0,
}: {
  gate: AiConsentGate
  onTurnOn: () => void
  // After "Turn off" is stored, so the AI reading row reads the table again (it may have turned off too).
  onTurnedOff?: () => void
  reloadKey?: number
}): HealthDataSettingControls => {
  const { i18n } = useTranslation()
  const [setting, setSetting] = useState<HealthDataSetting>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const isMounted = useRef(true)

  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

  useEffect(() => {
    let isCurrent = true
    Promise.all([gate.hasHealthConsent(), gate.status()]).then(
      ([isOn, aiStatus]) => {
        if (isCurrent) setSetting({ status: 'ready', isOn, isAiOn: aiStatus !== 'needed', isConfirmingOff: false, isSaving: false, hasSaveError: false })
      },
      () => {
        if (isCurrent) setSetting({ status: 'error' })
      },
    )
    return () => {
      isCurrent = false
    }
  }, [attempt, gate, reloadKey])

  const press = useCallback(() => {
    if (setting.status !== 'ready' || setting.isSaving) return
    if (setting.isOn) setSetting({ ...setting, isConfirmingOff: true, hasSaveError: false })
    else onTurnOn()
  }, [onTurnOn, setting])

  const cancelOff = useCallback(() => {
    if (setting.status === 'ready' && !setting.isSaving) setSetting({ ...setting, isConfirmingOff: false })
  }, [setting])

  // "Turn off" stores health "no" and, when AI reading was on, AI "no" in one transaction, then syncs.
  const confirmOff = useCallback(() => {
    if (setting.status !== 'ready' || setting.isSaving) return
    const before = setting
    setSetting({ ...before, isSaving: true })
    gate.withdrawHealth(i18n.language).then(
      () => {
        if (!isMounted.current) return
        setSetting({ status: 'ready', isOn: false, isAiOn: false, isConfirmingOff: false, isSaving: false, hasSaveError: false })
        onTurnedOff?.()
      },
      () => {
        if (isMounted.current) setSetting({ ...before, isSaving: false, hasSaveError: true })
      },
    )
  }, [gate, i18n, onTurnedOff, setting])

  const reload = useCallback(() => setAttempt((value) => value + 1), [])

  return { setting, press, confirmOff, cancelOff, reload }
}
