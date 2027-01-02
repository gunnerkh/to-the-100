import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AiConsentGate, HealthSetting } from '../aiConsent'
import type { ConsentMarket } from '../consts'
import { newNotice, type Notice } from './useReadOnShow'

// 'paused': a "yes" that waits for the updated agreement; 'updateApp': the same, and this app is too old to show it.
export type HealthRowState = 'on' | 'off' | 'paused' | 'updateApp'

const rowStateOf = (state: HealthSetting['state']): HealthRowState =>
  state === 'granted' ? 'on' : state === 'askAgain' ? 'paused' : state === 'updateApp' ? 'updateApp' : 'off'

// The "Health information for your score" row in Me → Privacy and data (consent ruling 3). `isAiOn` decides whether
// the turn-off dialog adds "AI reading of photos and text will turn off too." `country`: the "Your country" row (RF-130).
export type HealthDataSetting =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; state: HealthRowState; country: ConsentMarket | null; isAiOn: boolean; isConfirmingOff: boolean; isSaving: boolean; saveErrorNotice: Notice | null }

export type HealthDataSettingControls = {
  setting: HealthDataSetting
  // On: opens the "Turn off use of your health information?" dialog; also when this app is too old for the agreement, whose
  // screen then has no "no" (family.md 12.3). Off and paused: `onTurnOn` (the consent screen).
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
    Promise.all([gate.healthSetting(), gate.status(), gate.readingState()]).then(
      ([{ state, country }, aiStatus, reading]) => {
        if (!isCurrent) return
        const rowState = rowStateOf(state)
        setSetting({ status: 'ready', state: rowState, country, isAiOn: reading === 'pausedUpdate' || aiStatus === 'granted' || aiStatus === 'changed', isConfirmingOff: false, isSaving: false, saveErrorNotice: null })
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
    if (setting.state === 'on' || setting.state === 'updateApp') setSetting({ ...setting, isConfirmingOff: true, saveErrorNotice: null })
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
        setSetting({ ...before, state: 'off', isAiOn: false, isConfirmingOff: false, isSaving: false, saveErrorNotice: null })
        onTurnedOff?.()
      },
      () => {
        if (isMounted.current) setSetting({ ...before, isSaving: false, saveErrorNotice: newNotice() })
      },
    )
  }, [gate, i18n, onTurnedOff, setting])

  const reload = useCallback(() => setAttempt((value) => value + 1), [])

  return { setting, press, confirmOff, cancelOff, reload }
}
