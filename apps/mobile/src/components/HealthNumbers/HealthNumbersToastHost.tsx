import { useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Toast } from '../HomeScreen'
import { healthNumbersToast } from './healthNumbersToast'

// `home.toast.healthNumbers` (design 12): shown on the screen the entry returned to, at least 4 seconds, announced.
export const HealthNumbersToastHost = () => {
  const { t } = useTranslation()
  const key = useSyncExternalStore(healthNumbersToast.subscribe, healthNumbersToast.current)
  if (!key) return null
  return <Toast text={t(key)} onHide={healthNumbersToast.dismiss} testID="home.toast.healthNumbers" />
}
