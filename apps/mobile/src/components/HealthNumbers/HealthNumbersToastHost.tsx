import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { notSavedToast } from '../../notSavedToast'
import { Toast } from '../HomeScreen'
import { healthNumbersToast } from './healthNumbersToast'

// `home.toast.healthNumbers` (design 12): shown on the screen the entry returned to, at least 4 seconds, announced.
export const HealthNumbersToastHost = () => {
  const { t } = useTranslation()
  const key = useSyncExternalStore(healthNumbersToast.subscribe, healthNumbersToast.current)
  const count = useSyncExternalStore(healthNumbersToast.subscribe, healthNumbersToast.count)
  const bottom = useSyncExternalStore(healthNumbersToast.subscribe, healthNumbersToast.bottom)
  // The host is mounted anew for another account (the root layout's key): nothing of the one before shows there.
  useLayoutEffect(() => {
    healthNumbersToast.dismiss()
    return healthNumbersToast.dismiss
  }, [])
  // It would cover this one for up to 10 seconds.
  useEffect(() => {
    if (key) notSavedToast.dismiss()
  }, [count, key])
  if (!key) return null
  return <Toast key={count} text={t(key)} onHide={healthNumbersToast.dismiss} bottom={bottom ?? undefined} testID="home.toast.healthNumbers" />
}
