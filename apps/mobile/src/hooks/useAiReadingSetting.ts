import { useCallback, useEffect, useRef, useState } from 'react'
import type { AiConsentGate, AiReadingState } from '../aiConsent'
import { newNotice, type Notice } from './useReadOnShow'

// The "AI reading of photos and text" row in Me → Privacy and data (snap-confirm 15.4). On only while the latest
// decision is a grant at the current text's major; an older grant shows as Off (turning on asks again). Paused: RF-170.
export type AiReadingSetting =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; state: AiReadingState; isConfirmingOff: boolean; isSaving: boolean; saveErrorNotice: Notice | null }

export type AiReadingSettingControls = {
  setting: AiReadingSetting
  // On: opens the "Turn off AI reading?" dialog. Off and paused: `onTurnOn` (the consent screen; never flips silently).
  press: () => void
  confirmOff: () => void
  cancelOff: () => void
  reload: () => void
}

export const useAiReadingSetting = ({
  gate,
  language,
  onTurnOn,
  reloadKey = 0,
}: {
  gate: AiConsentGate
  language: string
  onTurnOn: () => void
  // Changes when the screen comes back into view (after the consent screen), so the row reads the table again.
  reloadKey?: number
}): AiReadingSettingControls => {
  const [setting, setSetting] = useState<AiReadingSetting>({ status: 'loading' })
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
    gate.readingState().then(
      (state) => {
        if (isCurrent) setSetting({ status: 'ready', state, isConfirmingOff: false, isSaving: false, saveErrorNotice: null })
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
    if (setting.state === 'on') setSetting({ ...setting, isConfirmingOff: true, saveErrorNotice: null })
    else onTurnOn()
  }, [onTurnOn, setting])

  const cancelOff = useCallback(() => {
    if (setting.status === 'ready' && !setting.isSaving) setSetting({ ...setting, isConfirmingOff: false })
  }, [setting])

  // "Turn off" stores `granted = false` at once, on the phone, and asks sync to push it (15.4).
  const confirmOff = useCallback(() => {
    if (setting.status !== 'ready' || setting.isSaving) return
    const before = setting
    setSetting({ ...before, isSaving: true })
    gate.decide(false, language, null).then(
      () => {
        if (isMounted.current) setSetting({ status: 'ready', state: 'off', isConfirmingOff: false, isSaving: false, saveErrorNotice: null })
      },
      () => {
        if (isMounted.current) setSetting({ ...before, isSaving: false, saveErrorNotice: newNotice() })
      },
    )
  }, [gate, language, setting])

  const reload = useCallback(() => setAttempt((value) => value + 1), [])

  return { setting, press, confirmOff, cancelOff, reload }
}
