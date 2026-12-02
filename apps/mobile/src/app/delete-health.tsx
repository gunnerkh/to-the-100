import { useRouter } from 'expo-router'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { DeleteHealthScreen } from '../components'
import { createAppExportMyData } from '../exportServices'
import { useAppLock, useOnboarding } from '../hooks'
import { openAppSync } from '../onboardingServices'
import { createAppDeleteHealthData } from '../privacyDeletionServices'

const appDeleteHealthData = createAppDeleteHealthData(openAppSync)

const openExportSources = async () => (await openAppSync()).exportSources()

// Me → Privacy and data → "Delete my health information" (F15). Pushed, with its own Back arrow.
const DeleteHealthRoute = () => {
  const router = useRouter()
  const { t } = useTranslation()
  const { healthConsent } = useOnboarding()
  const { confirmIdentity } = useAppLock()
  // The prompt's reason is the line the person tapped.
  const exportMyData = useMemo(
    () => createAppExportMyData(openExportSources, () => confirmIdentity(t('me.privacy.deleteAccount.exportLine'))),
    [confirmIdentity, t],
  )
  return (
    <DeleteHealthScreen
      deleteHealthData={appDeleteHealthData}
      confirmIdentity={confirmIdentity}
      isHealthOn={healthConsent === 'granted'}
      onClose={() => router.back()}
      exportMyData={exportMyData}
    />
  )
}

export default DeleteHealthRoute
