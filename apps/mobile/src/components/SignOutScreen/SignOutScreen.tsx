import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, BackHandler, Platform, StyleSheet, View, type ViewInstance } from 'react-native'
import { deletingLineDelayMs, spacing } from '../../consts'
import { useAnnounceOnShow, useBlockLinks, useDelayedFlag, useThemeColors } from '../../hooks'
import { createSignOutFlow, type SignInMethod, type SignOutFlowServices, type SignOutPhase } from '../../signOutFlow'
import { AppText, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { SnapFrame } from '../SnapScreen/SnapFrame'

export type SignOutScreenProps = SignOutFlowServices & {
  /** `signOut`: from Me. `accountMismatch`: another account signed in on a phone that holds information (5.3.3). */
  variant: 'signOut' | 'accountMismatch'
  /** Sign out only: ✕, Cancel or Back on the first step (and Cancel after `failed`): back to Me, nothing changed. */
  onClose: () => void
  /** Mismatch only: leave the new account's session, keep the information, sign in again with the earlier account. */
  onSignInEarlier?: () => void
  /** Mismatch only: how the earlier account signed in, for the method hint; null or left out: no hint. */
  readSignInMethod?: () => Promise<SignInMethod | null>
  /** Mismatch only: false when nobody is signed in now, which has its own words (RF-126). */
  isSignedIn?: boolean
  /** Mismatch only: opens Need help?, the only way to it while the app's other screens are closed. */
  onNeedHelp?: () => void
}

type Line = { text: string; testID: string }

// Sign out (Me) and "This phone has information from another account" (other-screens, "Sign out and the account
// mismatch screen"; architecture 5.3.3). Both end in the same wipe; the screen shows the steps of `createSignOutFlow`.
// One primary button per state; no red, no warning icon, "Sign out anyway" and "Delete anyway" are never destructive.
export const SignOutScreen = ({ variant, onClose, onSignInEarlier, readSignInMethod, isSignedIn = true, onNeedHelp, openSync, onWiped }: SignOutScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<SignOutPhase>({ kind: 'ask' })
  const [signInMethod, setSignInMethod] = useState<SignInMethod | null>(null)
  // Signing the new account out must not change the words before the sign-in screen opens.
  const [wasSignedInAtTap, setWasSignedInAtTap] = useState<boolean | null>(null)
  const saysSignedOut = !(wasSignedInAtTap ?? isSignedIn)
  const signInEarlier = () => {
    setWasSignedInAtTap(isSignedIn)
    onSignInEarlier?.()
  }
  const titleRef = useRef<ViewInstance | null>(null)
  const isMismatch = variant === 'accountMismatch'
  const flow = useMemo(
    () => createSignOutFlow({ openSync, onWiped, wipeMode: isMismatch ? 'keepSession' : 'signOut' }, setPhase),
    [openSync, onWiped, isMismatch],
  )
  const blockLinks = useBlockLinks()
  const testID = isMismatch ? 'me.accountMismatch' : 'me.signOut'
  const isBusy = phase.kind === 'checking' || phase.kind === 'working'
  const showsBusyLine = useDelayedFlag(isBusy, deletingLineDelayMs)
  const healthApp = t(Platform.OS === 'ios' ? 'pillar.source.appleHealth' : 'pillar.source.healthConnect')

  // The method hint only when the phone kept the method; a failed read shows nothing (no gap, no placeholder).
  useEffect(() => {
    if (!isMismatch || !readSignInMethod) return undefined
    let isActive = true
    readSignInMethod()
      .then((method) => {
        if (isActive) setSignInMethod(method)
      })
      .catch(() => undefined)
    return () => {
      isActive = false
    }
  }, [isMismatch, readSignInMethod])

  // ✕ and Android Back do the same; null: no ✕ and Back does nothing (mismatch ask, busy, wipe-failed).
  const closeAction = ((): (() => void) | null => {
    if (isBusy || phase.kind === 'wipeFailed') return null
    if (!isMismatch) return phase.kind === 'ask' ? onClose : phase.kind === 'unsynced' || phase.kind === 'erasePending' ? flow.back : onClose
    return phase.kind === 'ask' ? null : flow.back
  })()

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeAction?.()
      return true
    })
    return () => subscription.remove()
  }, [closeAction])

  const title = ((): string => {
    if (phase.kind === 'confirmDelete') return t('account.mismatch.deleteTitle')
    if (phase.kind === 'erasePending') return t('account.erasePending.title')
    if (phase.kind === 'unsynced') {
      if (phase.pending > 0) return isMismatch ? t('account.mismatch.unsyncedTitle') : t('account.unsynced.title')
      return isMismatch ? t('account.mismatch.stuckTitle') : t('account.unsynced.stuckTitle')
    }
    if (isMismatch && saysSignedOut) return t('account.mismatch.titleSignedOut')
    return isMismatch ? t('account.mismatch.title') : t('account.signOut.title')
  })()

  const statusLine = ((): Line | null => {
    if (phase.kind === 'failed') return { text: t(isMismatch ? 'account.mismatch.failed' : 'account.signOut.failed'), testID: `${testID}.failed` }
    if (phase.kind === 'wipeFailed') {
      return { text: t(isMismatch ? 'account.mismatch.wipeFailed' : 'account.signOut.wipeFailed'), testID: `${testID}.wipeFailed` }
    }
    return null
  })()

  // Focus on the title on every state change; the failed lines are announced instead of the title.
  useAnnounceOnShow(titleRef, statusLine?.text ?? title, phase)

  const lines = ((): Line[] => {
    switch (phase.kind) {
      case 'ask':
        if (isMismatch) {
          return [
            { text: t(saysSignedOut ? 'account.mismatch.bodySignedOut' : 'account.mismatch.body'), testID: `${testID}.body` },
            ...(signInMethod ? [{ text: t('account.mismatch.methodHint', { method: signInMethod }), testID: 'me.accountMismatch.methodHint' }] : []),
          ]
        }
        return [
          { text: t('account.signOut.body'), testID: `${testID}.body` },
          { text: t('account.signOut.settingsLine'), testID: 'me.signOut.settingsLine' },
          { text: t('account.signOut.healthAppLine', { healthApp }), testID: 'me.signOut.healthAppLine' },
        ]
      case 'confirmDelete':
        return [{ text: t(saysSignedOut ? 'account.mismatch.deleteBodySignedOut' : 'account.mismatch.deleteBody'), testID: `${testID}.body` }]
      case 'erasePending':
        return [{ text: t('account.erasePending.body'), testID: 'me.signOut.erasePending.body' }]
      case 'unsynced':
        // `body` counts `pending`, the stuck line counts `stuck` (5.3.3 decided 4 Dec, item 2). The held line (RF-89,
        // #273) is a flag: onboarding copies held because the health-data consent is off. Sign-out only, last.
        return [
          ...(phase.pending > 0
            ? [{ text: t(isMismatch ? 'account.mismatch.unsyncedBody' : 'account.unsynced.body', { count: phase.pending }), testID: `${testID}.body` }]
            : []),
          ...(phase.stuck > 0
            ? [{ text: t(isMismatch ? 'account.mismatch.stuckLine' : 'account.unsynced.stuckLine', { count: phase.stuck }), testID: `${testID}.stuckLine` }]
            : []),
          ...(phase.heldOnPhone && !isMismatch ? [{ text: t('account.unsynced.heldLine'), testID: 'me.signOut.heldLine' }] : []),
        ]
      default:
        return []
    }
  })()

  const busyLine = ((): string | null => {
    if (phase.kind === 'checking') return t(isMismatch ? 'account.mismatch.checking' : 'account.signOut.checking')
    if (phase.kind === 'working') return t(isMismatch ? 'account.mismatch.working' : 'account.signOut.working')
    return null
  })()

  const footer = (() => {
    switch (phase.kind) {
      case 'ask':
        return isMismatch ? (
          <>
            <PrimaryButton label={t('account.mismatch.signInEarlier')} onPress={signInEarlier} testID="me.accountMismatch.signInEarlier" />
            <SecondaryButton label={t('account.mismatch.deleteData')} onPress={flow.askToDelete} testID="me.accountMismatch.deleteData" />
          </>
        ) : (
          <>
            <PrimaryButton label={t('account.signOut.confirm')} onPress={() => void blockLinks(flow.check)} testID="me.signOut.confirm" />
            <SecondaryButton label={t('account.signOut.cancel')} onPress={onClose} testID="me.signOut.cancel" />
          </>
        )
      case 'confirmDelete':
        return (
          <>
            <PrimaryButton label={t('account.mismatch.deleteConfirm')} onPress={() => void blockLinks(flow.check)} testID="me.accountMismatch.deleteConfirm" />
            <SecondaryButton label={t('account.signOut.cancel')} onPress={flow.back} testID="me.accountMismatch.deleteCancel" />
          </>
        )
      case 'erasePending':
        // Same buttons as the unsynced warning: Try again runs the pass (and the erase) again.
        return (
          <>
            <PrimaryButton label={t('account.unsynced.retry')} onPress={() => void blockLinks(flow.check)} testID="me.signOut.erasePending.retry" />
            <SecondaryButton
              label={t('account.unsynced.confirm')}
              onPress={() => void blockLinks(flow.signOutWithErasePending)}
              testID="me.signOut.erasePending.anyway"
            />
            <SecondaryButton label={t('account.unsynced.cancel')} onPress={flow.back} testID="me.signOut.erasePending.cancel" />
          </>
        )
      case 'unsynced':
        return isMismatch ? (
          // A retry can't push to the earlier account while the new one is signed in: signing in with it is the way.
          <>
            <PrimaryButton label={t('account.mismatch.signInEarlier')} onPress={signInEarlier} testID="me.accountMismatch.unsyncedSignIn" />
            <SecondaryButton label={t('account.mismatch.deleteUnsyncedConfirm')} onPress={() => void blockLinks(flow.wipe)} testID="me.accountMismatch.anyway" />
            <SecondaryButton label={t('account.unsynced.cancel')} onPress={flow.back} testID="me.accountMismatch.unsyncedCancel" />
          </>
        ) : phase.pending > 0 ? (
          <>
            <PrimaryButton label={t('account.unsynced.retry')} onPress={() => void blockLinks(flow.check)} testID="me.signOut.retry" />
            <SecondaryButton label={t('account.unsynced.confirm')} onPress={() => void blockLinks(flow.wipe)} testID="me.signOut.anyway" />
            <SecondaryButton label={t('account.unsynced.cancel')} onPress={flow.back} testID="me.signOut.unsyncedCancel" />
          </>
        ) : (
          // Stuck or held only: retrying can't help, so no Try again; "Sign out anyway" is the primary, in its normal style.
          <>
            <PrimaryButton label={t('account.unsynced.confirm')} onPress={() => void blockLinks(flow.wipe)} testID="me.signOut.anyway" />
            <SecondaryButton label={t('account.unsynced.cancel')} onPress={flow.back} testID="me.signOut.unsyncedCancel" />
          </>
        )
      case 'failed':
        return (
          <>
            <PrimaryButton label={t('account.signOut.retry')} onPress={() => void blockLinks(flow.check)} testID={`${testID}.failedRetry`} />
            <SecondaryButton label={t('account.signOut.cancel')} onPress={isMismatch ? flow.back : onClose} testID={`${testID}.failedCancel`} />
          </>
        )
      case 'wipeFailed':
        // Try again finishes the wipe that started (same mode), never the check: the database is half deleted.
        return <PrimaryButton label={t('account.signOut.retry')} onPress={() => void blockLinks(flow.wipe)} testID={`${testID}.wipeFailedRetry`} />
      default:
        return null
    }
  })()

  return (
    <SnapFrame title={title} titleRef={titleRef} onClose={closeAction ?? undefined} testID={testID} footer={footer} largeTextStep={isMismatch ? phase.kind : undefined}>
      {isMismatch && onNeedHelp && !isBusy ? (
        <View style={styles.needHelp}>
          <TextLink label={t('help.link')} onPress={onNeedHelp} testID="me.accountMismatch.needHelp" />
        </View>
      ) : null}
      {statusLine ? <StatusMessage text={statusLine.text} testID={statusLine.testID} /> : null}
      {lines.map((line) => (
        <AppText key={line.testID} testID={line.testID}>
          {line.text}
        </AppText>
      ))}
      {isBusy ? (
        // The line is the spinner's label, shown after 300 ms so a fast pass doesn't flash, announced once (polite).
        <View style={styles.busy} accessibilityLiveRegion="polite">
          {showsBusyLine && busyLine ? (
            <>
              <ActivityIndicator color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
              <AppText>{busyLine}</AppText>
            </>
          ) : null}
        </View>
      ) : null}
    </SnapFrame>
  )
}

const styles = StyleSheet.create({
  needHelp: {
    alignItems: 'flex-start',
  },
  busy: {
    marginTop: spacing.section,
    alignItems: 'center',
    gap: spacing.item,
  },
})
