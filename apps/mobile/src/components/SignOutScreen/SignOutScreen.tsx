import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Platform, StyleSheet, View, type ViewInstance } from 'react-native'
import { deletingLineDelayMs, spacing } from '../../consts'
import { useAndroidBack, useAnnounceOnShow, useBlockLinks, useDelayedFlag, useOnlyHereLines, useThemeColors } from '../../hooks'
import { createSignOutFlow, type SignInMethod, type SignOutFlowServices, type SignOutPhase } from '../../signOutFlow'
import type { OnlyHereLine } from '../../signOutOnlyHere'
import { AppText, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { SnapFrame } from '../SnapScreen/SnapFrame'
import { OnlyHereCard } from './OnlyHereCard'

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
  /** Sign out only: what is saved only on this phone (RF-210). Left out: no card (tests). Never changes. Starts no read once `signal` is aborted. */
  readOnlyHere?: (signal: AbortSignal) => Promise<readonly OnlyHereLine[]>
  /** Sign out only: leaves as Cancel does, onto Me's Export my data row. */
  onOpenExport?: () => void
}

type Line = { text: string; testID: string }

// Sign out (Me) and "This phone has information from another account" (other-screens, "Sign out and the account
// mismatch screen"; architecture 5.3.3). Both end in the same wipe; the screen shows the steps of `createSignOutFlow`.
// One primary button per state; no red, no warning icon, "Sign out anyway" and "Delete anyway" are never destructive.
export const SignOutScreen = ({ variant, onClose, onSignInEarlier, readSignInMethod, isSignedIn = true, onNeedHelp, readOnlyHere, onOpenExport, openSync, onWiped }: SignOutScreenProps) => {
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
  const onlyHere = useOnlyHereLines(isMismatch ? undefined : readOnlyHere)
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

  // ✕ and Android Back do the same; null: no ✕ and Back does nothing (mismatch ask, busy).
  const closeAction = ((): (() => void) | null => {
    if (isBusy) return null
    if (!isMismatch) return phase.kind === 'ask' ? onClose : phase.kind === 'unsynced' || phase.kind === 'erasePending' ? flow.back : onClose
    return phase.kind === 'ask' ? null : flow.back
  })()

  useAndroidBack(() => closeAction?.())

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
            {/* Not before the person can see what would be deleted. */}
            <PrimaryButton label={t('account.signOut.confirm')} onPress={() => void blockLinks(flow.check)} testID="me.signOut.confirm" isBusy={onlyHere === null} />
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
      default:
        return null
    }
  })()

  // The buttons come after the text here, so nobody signs out with part of the list below the edge.
  const asksToSignOut = !isMismatch && phase.kind === 'ask'
  const card = asksToSignOut && onlyHere && onlyHere.length > 0 && onOpenExport ? <OnlyHereCard lines={onlyHere} onOpenExport={onOpenExport} /> : null

  return (
    <SnapFrame title={title} hasPageTitle={!isMismatch} titleRef={titleRef} onClose={closeAction ?? undefined} testID={testID} footer={footer} largeTextStep={phase.kind} scrollsAtEverySize={asksToSignOut}>
      {isMismatch && onNeedHelp && !isBusy ? (
        <View style={styles.needHelp}>
          <TextLink label={t('help.link')} onPress={onNeedHelp} testID="me.accountMismatch.needHelp" />
        </View>
      ) : null}
      {/* Read by `useAnnounceOnShow` above. */}
      {statusLine ? <StatusMessage isSilent text={statusLine.text} testID={statusLine.testID} /> : null}
      {lines.map((line, index) => (
        <Fragment key={line.testID}>
          <AppText testID={line.testID}>{line.text}</AppText>
          {index === 0 ? card : null}
        </Fragment>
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
