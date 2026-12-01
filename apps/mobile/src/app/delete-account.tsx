import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { DeleteAccountScreen } from '../components'
import { openAppSync, resetAppServices } from '../onboardingServices'
import { createAppDeleteAccountOnServer, createAppWipePhone } from '../privacyDeletionServices'

const appDeleteAccountOnServer = createAppDeleteAccountOnServer(openAppSync)
const appWipePhone = createAppWipePhone(openAppSync)

// Me → Privacy and data → "Delete my account" (F15). After the wipe the app starts again at onboarding screen 1, as
// after a sign-out: the root layout remounts its providers on the reset (architecture 5.3.3).
const DeleteAccountRoute = () => {
  const router = useRouter()
  const onDeleted = useCallback(() => {
    router.dismissAll()
    router.replace('/')
    resetAppServices()
  }, [router])
  return (
    <DeleteAccountScreen
      deleteAccountOnServer={appDeleteAccountOnServer}
      wipePhone={appWipePhone}
      onDeleted={onDeleted}
      onClose={() => router.back()}
    />
  )
}

export default DeleteAccountRoute
