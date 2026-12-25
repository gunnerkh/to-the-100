import { useCallback, useEffect, useRef, useState } from 'react'
import type { AiConsentGate } from '../aiConsent'
import type { ConsentMarket } from '../consts'
import { newNotice, type Notice } from './useReadOnShow'

// The country for the health agreement (Me → Your country, RF-130). `country`: null when none was chosen.
// `confirming`: the dialog is open for this one. `failed`: this one was picked without a dialog and couldn't be saved.
// `notice`: the last failed save.
export type CountrySetting =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; country: ConsentMarket | null; confirming: ConsentMarket | null; failed: ConsentMarket | null; hasConfirmError: boolean; notice: Notice | null }

export type CountryChangeControls = {
  setting: CountrySetting
  pick: (market: ConsentMarket) => void
  confirm: () => void
  cancel: () => void
  reload: () => void
}

export const useCountryChange = ({
  gate,
  onSaved,
  onAskAgain,
}: {
  gate: AiConsentGate
  // Saved, with nothing to answer.
  onSaved: () => void
  // Saved, and the new country's agreement waits for an answer.
  onAskAgain: () => void
}): CountryChangeControls => {
  const [setting, setSetting] = useState<CountrySetting>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const isSaving = useRef(false)

  useEffect(() => {
    let isCurrent = true
    gate.healthSetting().then(
      ({ country }) => {
        if (isCurrent) setSetting({ status: 'ready', country, confirming: null, failed: null, hasConfirmError: false, notice: null })
      },
      () => {
        if (isCurrent) setSetting({ status: 'error' })
      },
    )
    return () => {
      isCurrent = false
    }
  }, [attempt, gate])

  const change = async (market: ConsentMarket, isConfirmed: boolean) => {
    if (setting.status !== 'ready' || isSaving.current) return
    isSaving.current = true
    try {
      const result = await gate.changeCountry({ market, isConfirmed })
      if (result === 'needsConfirm') setSetting({ ...setting, confirming: market, failed: null, hasConfirmError: false, notice: null })
      else if (result === 'askAgain') onAskAgain()
      else onSaved()
    } catch {
      setSetting(isConfirmed ? { ...setting, hasConfirmError: true, notice: newNotice() } : { ...setting, failed: market, notice: newNotice() })
    } finally {
      isSaving.current = false
    }
  }

  return {
    setting,
    pick: (market) => {
      if (setting.status === 'ready' && market !== setting.country) void change(market, false)
    },
    confirm: () => {
      if (setting.status === 'ready' && setting.confirming) void change(setting.confirming, true)
    },
    cancel: () => {
      if (setting.status === 'ready' && !isSaving.current) setSetting({ ...setting, confirming: null, hasConfirmError: false, notice: null })
    },
    reload: useCallback(() => {
      setSetting({ status: 'loading' })
      setAttempt((value) => value + 1)
    }, []),
  }
}
