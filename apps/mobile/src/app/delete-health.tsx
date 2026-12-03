import { useRouter } from 'expo-router'
import { DeleteHealthScreen } from '../components'
import { useAppLock, useOnboarding } from '../hooks'
import { openAppSync } from '../onboardingServices'
import { requestExportRowFocus } from '../exportRowFocus'
import { createAppDeleteHealthData } from '../privacyDeletionServices'

const appDeleteHealthData = createAppDeleteHealthData(openAppSync)

// Me → Privacy and data → "Delete my health information" (F15). Pushed, with its own Back arrow.
const DeleteHealthRoute = () => {
  const router = useRouter()
  const { healthConsent } = useOnboarding()
  const { confirmIdentity } = useAppLock()
  const close = () => router.back()
  // W8 and Dr. Fatima H6: the export link leaves the way Cancel does, onto Me's Export my data row, focused.
  const openExport = () => {
    requestExportRowFocus()
    router.back()
  }
  return (
    <DeleteHealthScreen
      deleteHealthData={appDeleteHealthData}
      confirmIdentity={confirmIdentity}
      isHealthOn={healthConsent === 'granted'}
      onClose={close}
      onOpenExport={openExport}
    />
  )
}

export default DeleteHealthRoute
