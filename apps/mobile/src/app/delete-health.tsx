import { useRouter } from 'expo-router'
import { DeleteHealthScreenLoader } from '../components'
import { useAppLock, useOnboarding } from '../hooks'
import { mayHealthEraseWait, openAppSync } from '../onboardingServices'
import { requestExportRowFocus } from '../exportRowFocus'
import { clearExportFolder } from '../exportServices'
import { clearPhotoFiles } from '../photoFiles'
import { createAppDeleteHealthData, createAppHasHealthServerCopy } from '../privacyDeletionServices'

const appDeleteHealthData = createAppDeleteHealthData(openAppSync)
const appHasHealthServerCopy = createAppHasHealthServerCopy(openAppSync)

// Me → Privacy and data → "Delete my health information" (F15). Pushed, with its own Back arrow. The loader reads
// whether there is a server copy before drawing step 1 (RF-08).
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
    <DeleteHealthScreenLoader
      hasServerCopy={appHasHealthServerCopy}
      deleteHealthData={appDeleteHealthData}
      clearPhotoFiles={clearPhotoFiles}
      clearExportFolder={clearExportFolder}
      mayEraseWait={mayHealthEraseWait}
      confirmIdentity={confirmIdentity}
      isHealthOn={healthConsent === 'granted'}
      onClose={close}
      onOpenExport={openExport}
    />
  )
}

export default DeleteHealthRoute
