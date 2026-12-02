import { useRouter } from 'expo-router'
import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform } from 'react-native'
import { createFakeDeleteAccountOnServer, currentAccountDeleteFake, fakeContextFor } from '../accountDeleteFake'
import { DeleteAccountScreen } from '../components'
import { createAppExportMyData } from '../exportServices'
import { useAppLock } from '../hooks'
import { appSeedFlags, isDebugSeedEnabled } from '../debugSeed'
import { openAppSync, resetAppServices } from '../onboardingServices'
import { createAppDeleteAccountContext, createAppDeleteAccountOnServer, createAppWipePhone } from '../privacyDeletionServices'

const appDeleteAccountOnServer = createAppDeleteAccountOnServer(openAppSync)
const appWipePhone = createAppWipePhone(openAppSync)
const appLoadContext = createAppDeleteAccountContext(openAppSync)
const openExportSources = async () => (await openAppSync()).exportSources()

// The server answer and the words for this screen: the real ones, or in a development build bundled with
// EXPO_PUBLIC_E2E_SEED=1 the ones the account-delete-fake link set (accountDeleteFake.ts). The phone wipe is always real.
const servicesForThisVisit = () => {
  const fake = isDebugSeedEnabled(appSeedFlags()) ? currentAccountDeleteFake() : null
  if (!fake) return { deleteAccountOnServer: appDeleteAccountOnServer, loadContext: appLoadContext }
  const context = fakeContextFor(fake, Platform.OS === 'ios' ? 'apple' : 'google')
  return { deleteAccountOnServer: createFakeDeleteAccountOnServer(fake.scenario), loadContext: async () => context }
}

// Me → Privacy and data → "Delete my account" (F15). After the done state's Done the app starts again at onboarding
// screen 1, as after a sign-out: the root layout remounts its providers on the reset (architecture 5.3.3).
const DeleteAccountRoute = () => {
  const router = useRouter()
  const services = useMemo(servicesForThisVisit, [])
  const { t } = useTranslation()
  const { confirmIdentity } = useAppLock()
  // The prompt's reason is the line the person tapped.
  const exportMyData = useMemo(
    () => createAppExportMyData(openExportSources, () => confirmIdentity(t('me.privacy.deleteAccount.exportLine'))),
    [confirmIdentity, t],
  )
  const onDeleted = useCallback(() => {
    router.dismissAll()
    router.replace('/')
    resetAppServices()
  }, [router])
  return (
    <DeleteAccountScreen
      deleteAccountOnServer={services.deleteAccountOnServer}
      loadContext={services.loadContext}
      wipePhone={appWipePhone}
      confirmIdentity={confirmIdentity}
      onDeleted={onDeleted}
      onClose={() => router.back()}
      exportMyData={exportMyData}
    />
  )
}

export default DeleteAccountRoute
