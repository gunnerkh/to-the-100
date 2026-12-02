import { useRouter } from 'expo-router'
import { DeleteHealthScreen } from '../components'
import { useAppLock, useOnboarding } from '../hooks'
import { openAppSync } from '../onboardingServices'
import { createAppDeleteHealthData } from '../privacyDeletionServices'

const appDeleteHealthData = createAppDeleteHealthData(openAppSync)

// W8 and Dr. Fatima H6: the export line leaves this screen the way Cancel does, back to Me → Privacy and data.
// R1: shown only in development builds (`__DEV__`) until the Export row and its "not protected" notice ship; preview
// and production builds hide it. TODO(Sulaman): focus the Export row on arrival once it exists (keys from #148).
const showsExportLine = __DEV__

// Me → Privacy and data → "Delete my health information" (F15). Pushed, with its own Back arrow.
const DeleteHealthRoute = () => {
  const router = useRouter()
  const { healthConsent } = useOnboarding()
  const { confirmIdentity } = useAppLock()
  const close = () => router.back()
  return (
    <DeleteHealthScreen
      deleteHealthData={appDeleteHealthData}
      confirmIdentity={confirmIdentity}
      isHealthOn={healthConsent === 'granted'}
      onClose={close}
      onOpenExport={showsExportLine ? close : null}
    />
  )
}

export default DeleteHealthRoute
