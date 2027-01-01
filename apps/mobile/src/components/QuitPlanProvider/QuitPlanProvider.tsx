import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { TranslationKey } from '@tothe100/core-i18n'
import { QuitPlanContext, useOptionalQuitPlan, useQuitPlanState, type QuitPlanToast } from '../../hooks'
import { notSavedToast } from '../../notSavedToast'
import type { QuitPlanStore } from '../../quitPlanStore'
import { Toast } from '../HomeScreen'

export type QuitPlanProviderProps = {
  openStore: () => Promise<QuitPlanStore>
  children: ReactNode
}

// Must sit inside OnboardingProvider and outside CheckInProvider: the score reads the plan before it is built.
export const QuitPlanProvider = ({ openStore, children }: QuitPlanProviderProps) => {
  const value = useQuitPlanState(openStore)
  return <QuitPlanContext.Provider value={value}>{children}</QuitPlanContext.Provider>
}

const toastKeys: Record<QuitPlanToast, TranslationKey> = {
  set: 'quitPlan.setup.savedToast',
  changed: 'quitPlan.change.savedToast',
  stopped: 'quitPlan.stop.toast',
  kept: 'quitPlan.stop.keptToast',
}

// The shared toast host (quit-plan 10, `quit.toast`): above every screen, so the toast stays while the setup closes
// to area detail or the plan screen. Never shown for the anniversary end (decision 61).
export const QuitPlanToastHost = () => {
  const { t } = useTranslation()
  const quitPlan = useOptionalQuitPlan()
  const toast = quitPlan?.toast
  // It would cover this one for up to 10 seconds.
  useEffect(() => {
    if (toast) notSavedToast.dismiss()
  }, [toast])
  if (!toast) return null
  return <Toast text={t(toastKeys[toast])} onHide={quitPlan.dismissToast} testID="quit.toast" />
}
