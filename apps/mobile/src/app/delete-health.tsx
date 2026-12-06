import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { DeleteHealthScreen } from '../components'
import { useAppLock, useOnboarding } from '../hooks'
import { openAppSync } from '../onboardingServices'
import { requestExportRowFocus } from '../exportRowFocus'
import { createAppDeleteHealthData, createAppHasHealthServerCopy } from '../privacyDeletionServices'

const appDeleteHealthData = createAppDeleteHealthData(openAppSync)
const appHasHealthServerCopy = createAppHasHealthServerCopy(openAppSync)

// Me → Privacy and data → "Delete my health information" (F15). Pushed, with its own Back arrow.
const DeleteHealthRoute = () => {
  const router = useRouter()
  const { healthConsent } = useOnboarding()
  const { confirmIdentity } = useAppLock()
  // A local read (no network). Until it answers nothing is drawn, so step 1 never shows the phone-only words to
  // someone whose server copy will be erased too (RF-08). If the read fails, the signed-in words: naming the server is safer than leaving it out.
  const [isSignedIn, setIsSignedIn] = useState<boolean | null>(null)
  useFocusEffect(
    useCallback(() => {
      let isActive = true
      appHasHealthServerCopy().then(
        (value) => {
          if (isActive) setIsSignedIn(value)
        },
        () => {
          if (isActive) setIsSignedIn(true)
        },
      )
      return () => {
        isActive = false
      }
    }, []),
  )
  const close = () => router.back()
  // W8 and Dr. Fatima H6: the export link leaves the way Cancel does, onto Me's Export my data row, focused.
  const openExport = () => {
    requestExportRowFocus()
    router.back()
  }
  if (isSignedIn === null) return null
  return (
    <DeleteHealthScreen
      deleteHealthData={appDeleteHealthData}
      confirmIdentity={confirmIdentity}
      isHealthOn={healthConsent === 'granted'}
      isSignedIn={isSignedIn}
      onClose={close}
      onOpenExport={openExport}
    />
  )
}

export default DeleteHealthRoute
