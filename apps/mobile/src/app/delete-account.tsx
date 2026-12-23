import { expoSecureKeyStore } from '@tothe100/platform-storage'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { Platform } from 'react-native'
import { createFakeDeleteAccountOnServer, currentAccountDeleteFake, fakeContextFor } from '../accountDeleteFake'
import { DeleteAccountScreen } from '../components'
import { deletionPageUrl, supportEmail } from '../consts'
import { useAppLock } from '../hooks'
import { appSeedFlags, isDebugSeedEnabled } from '../debugSeed'
import { recordPendingReminderShown } from '../deletionReceipts'
import { requestExportRowFocus } from '../exportRowFocus'
import { appBackend, createAppEmailSignIn, markDeletedNotice, openAppSync, requestAppRestart } from '../onboardingServices'
import { requestKeptToast } from '../pendingDeleteReminder'
import {
  createAppDeleteAccountContext,
  createAppDeleteAccountOnServer,
  createAppIsDeletionSettled,
  createAppKeepAccount,
  createAppSignedInAccount,
  createAppWipePhone,
} from '../privacyDeletionServices'

const appDeleteAccountOnServer = createAppDeleteAccountOnServer(openAppSync)
const appWipePhone = createAppWipePhone(openAppSync)
const appLoadContext = createAppDeleteAccountContext(openAppSync)
const appKeepAccount = createAppKeepAccount(openAppSync)
const appIsDeletionSettled = createAppIsDeletionSettled(openAppSync)
const appSignedInAccount = createAppSignedInAccount(openAppSync)
const recordUnknownShown = () => void recordPendingReminderShown(expoSecureKeyStore, new Date())

// The server answer and the words for this screen: the real ones, or in a development build bundled with
// EXPO_PUBLIC_E2E_SEED=1 the ones the account-delete-fake link set (accountDeleteFake.ts). The phone wipe is always real.
// The receipt states (Keep my account, sign in again) exist only with a backend: the phone-only build has none.
const servicesForThisVisit = () => {
  const fake = isDebugSeedEnabled(appSeedFlags()) ? currentAccountDeleteFake() : null
  const auth = appBackend()?.auth ?? null
  if (!fake) {
    return {
      deleteAccountOnServer: appDeleteAccountOnServer,
      loadContext: appLoadContext,
      keepAccount: auth ? appKeepAccount : undefined,
      isDeletionSettled: auth ? appIsDeletionSettled : undefined,
      signIn: auth ? { emailSignIn: createAppEmailSignIn(), signedInAccount: appSignedInAccount } : null,
    }
  }
  const context = fakeContextFor(fake, Platform.OS === 'ios' ? 'apple' : 'google')
  return { deleteAccountOnServer: createFakeDeleteAccountOnServer(fake.scenario), loadContext: async () => context, keepAccount: undefined, isDeletionSettled: undefined, signIn: null }
}

// Me → Privacy and data → "Delete my account" (F15). After the done state's Done the app starts again at onboarding
// screen 1, as after a sign-out: the root layout remounts its providers on the reset (architecture 5.3.3).
const DeleteAccountRoute = () => {
  const router = useRouter()
  const { from } = useLocalSearchParams<{ from?: string }>()
  const services = useMemo(servicesForThisVisit, [])
  const { confirmIdentity } = useAppLock()
  // Keep my account found the account already gone and wiped the phone: Welcome says once that it is deleted.
  const onDeletedElsewhere = useCallback(() => {
    void markDeletedNotice()
      .catch(() => undefined)
      .then(requestAppRestart)
  }, [])
  // W8 and Dr. Fatima H6: the export link leaves the way Cancel does, onto Me's Export my data row, focused.
  const openExport = () => {
    requestExportRowFocus()
    router.back()
  }
  const [isKept, setIsKept] = useState(false)
  // Need help may be on top: this screen closes when it is in front again.
  useFocusEffect(
    useCallback(() => {
      if (!isKept) return
      requestKeptToast()
      router.back()
    }, [isKept, router]),
  )
  return (
    <DeleteAccountScreen
      deleteAccountOnServer={services.deleteAccountOnServer}
      loadContext={services.loadContext}
      wipePhone={appWipePhone}
      confirmIdentity={confirmIdentity}
      onDeleted={requestAppRestart}
      onClose={() => router.back()}
      onOpenExport={openExport}
      keepAccount={services.keepAccount}
      isDeletionSettled={services.isDeletionSettled}
      signIn={services.signIn}
      onKept={() => setIsKept(true)}
      onDeletedElsewhere={onDeletedElsewhere}
      onUnknownShown={recordUnknownShown}
      openedFromReminder={from === 'reminder'}
      supportEmail={supportEmail}
      deletionPageUrl={deletionPageUrl}
    />
  )
}

export default DeleteAccountRoute
