import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { createSignOutFlow, type SignOutFlowServices, type SignOutPhase } from '../../signOutFlow'
import { AppText, PrimaryButton, SecondaryButton, StatusMessage } from '../OnboardingParts'
import { SnapFrame } from '../SnapScreen/SnapFrame'

export type SignOutScreenProps = SignOutFlowServices & {
  /** `signOut`: from Me. `accountMismatch`: another account signed in on a phone that holds data (architecture 5.3.3). */
  variant: 'signOut' | 'accountMismatch'
  /** ✕ or Cancel on the first step: nothing changes. */
  onClose: () => void
  /** Mismatch only: leave the new account's session, keep the data, sign in again with the earlier account. */
  onSignInEarlier?: () => void
}

// Sign out (Me) and "This phone has data from another account". Both end in the same wipe; the screen only shows the
// steps of `createSignOutFlow`. Gunduz's minimal version: Halimat's design and final text replace the layout and copy.
export const SignOutScreen = ({ variant, onClose, onSignInEarlier, openSync, onWiped }: SignOutScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<SignOutPhase>({ kind: 'ask' })
  const isMismatch = variant === 'accountMismatch'
  const flow = useMemo(
    () => createSignOutFlow({ openSync, onWiped, wipeMode: isMismatch ? 'keepSession' : 'signOut' }, setPhase),
    [openSync, onWiped, isMismatch],
  )
  const testID = isMismatch ? 'me.accountMismatch' : 'me.signOut'
  const isBusy = phase.kind === 'checking' || phase.kind === 'working'

  const title = (() => {
    if (phase.kind === 'unsynced') return t('account.unsynced.title')
    if (phase.kind === 'confirmDelete') return t('account.mismatch.deleteTitle')
    return isMismatch ? t('account.mismatch.title') : t('account.signOut.title')
  })()

  const body = (() => {
    switch (phase.kind) {
      case 'ask':
        return isMismatch ? t('account.mismatch.body') : t('account.signOut.body')
      case 'confirmDelete':
        return t('account.mismatch.deleteBody')
      case 'unsynced':
        return t('account.unsynced.body', { count: phase.count })
      case 'checking':
        return t('account.signOut.checking')
      case 'working':
        return t('account.signOut.working')
      case 'failed':
        return null
    }
  })()

  const footer = (() => {
    switch (phase.kind) {
      case 'ask':
        return isMismatch ? (
          <>
            <PrimaryButton label={t('account.mismatch.signInEarlier')} onPress={() => onSignInEarlier?.()} testID="me.accountMismatch.signInEarlier" />
            <SecondaryButton label={t('account.mismatch.deleteData')} onPress={flow.askToDelete} testID="me.accountMismatch.deleteData" />
          </>
        ) : (
          <>
            <PrimaryButton label={t('account.signOut.confirm')} onPress={() => void flow.check()} testID="me.signOut.confirm" />
            <SecondaryButton label={t('account.signOut.cancel')} onPress={onClose} testID="me.signOut.cancel" />
          </>
        )
      case 'confirmDelete':
        return (
          <>
            <PrimaryButton label={t('account.mismatch.deleteConfirm')} onPress={() => void flow.check()} testID="me.accountMismatch.deleteConfirm" />
            <SecondaryButton label={t('account.signOut.cancel')} onPress={flow.back} testID="me.accountMismatch.deleteCancel" />
          </>
        )
      case 'unsynced':
        return (
          <>
            <PrimaryButton label={t('account.unsynced.retry')} onPress={() => void flow.check()} testID={`${testID}.retry`} />
            <SecondaryButton
              label={isMismatch ? t('account.mismatch.deleteUnsyncedConfirm') : t('account.unsynced.confirm')}
              onPress={() => void flow.wipe()}
              testID={`${testID}.anyway`}
            />
            <SecondaryButton label={t('account.unsynced.cancel')} onPress={flow.back} testID={`${testID}.unsyncedCancel`} />
          </>
        )
      case 'failed':
        return <PrimaryButton label={t('account.signOut.retry')} onPress={() => void flow.check()} testID={`${testID}.failedRetry`} />
      default:
        return null
    }
  })()

  return (
    <SnapFrame title={title} onClose={isBusy ? undefined : onClose} testID={testID} footer={footer}>
      {phase.kind === 'failed' ? <StatusMessage text={t('account.signOut.failed')} testID={`${testID}.failed`} /> : null}
      {body ? <AppText testID={`${testID}.body`}>{body}</AppText> : null}
      {isBusy ? (
        <View style={styles.busy}>
          <ActivityIndicator color={themeColors.accent} accessibilityLabel={body ?? undefined} />
        </View>
      ) : null}
    </SnapFrame>
  )
}

const styles = StyleSheet.create({
  busy: {
    marginTop: spacing.section,
    alignItems: 'center',
  },
})
