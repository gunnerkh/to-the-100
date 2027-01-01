import { useLayoutEffect, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { notSavedToastDurationMs, notSavedToastReadDelayMs } from '../../consts'
import { notSavedKeys } from '../../notSaved'
import { notSavedToast } from '../../notSavedToast'
import { healthNumbersToast } from '../HealthNumbers/healthNumbersToast'
import { ToastView } from '../HomeScreen'

// Above every screen, so it shows on the page under the one that closed (design README 7.1).
export const NotSavedToastHost = () => {
  const { t } = useTranslation()
  const refusedAs = useSyncExternalStore(notSavedToast.subscribe, notSavedToast.current)
  const count = useSyncExternalStore(notSavedToast.subscribe, notSavedToast.count)
  // Where a page with a button at the bottom puts "Reading saved." too.
  const bottom = useSyncExternalStore(healthNumbersToast.subscribe, healthNumbersToast.bottom)
  // The host is mounted anew for another account (the root layout's key): nothing of the one before shows there.
  useLayoutEffect(() => {
    notSavedToast.dismiss()
    return notSavedToast.dismiss
  }, [])
  if (!refusedAs) return null
  return (
    <ToastView
      key={count}
      text={t(notSavedKeys[refusedAs])}
      icon="information-circle"
      durationMs={notSavedToastDurationMs}
      readAfterMs={notSavedToastReadDelayMs}
      onHide={notSavedToast.dismiss}
      bottom={bottom ?? undefined}
      testID="notSaved.toast"
    />
  )
}
