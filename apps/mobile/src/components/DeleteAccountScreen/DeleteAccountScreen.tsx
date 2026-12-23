import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Linking, Platform, StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native'
import { deletingLineDelayMs, largeTextFontScale, spacing, storeSubscriptionUrls } from '../../consts'
import {
  createDeleteAccountFlow,
  deletedItemsFor,
  phoneOnlyContext,
  purchaseStoreOf,
  showsStoreLink,
  type DeleteAccountContext,
  type DeleteAccountPhase,
  type DeleteAccountServices,
  type SignedInAccount,
  type StoreId,
} from '../../deleteAccountFlow'
import { useAnnounceOnShow, useBlockLinks, useDelayedFlag, useIsOffline, useThemeColors, type EmailSignIn } from '../../hooks'
import { ConfirmDialog } from '../ConfirmDialog'
import { BulletList, DeletionFrame, ExportLine } from '../DeletionParts'
import { AppText, PrimaryButton, SecondaryButton, TextLink } from '../OnboardingParts'
import { EmailSignInForm } from '../OnboardingSteps'

export type DeleteAccountScreenProps = Omit<DeleteAccountServices, 'confirmIdentity'> & {
  // App lock's check before deleting (`useAppLock().confirmIdentity`): true straight away while app lock is off.
  confirmIdentity: (reason: string) => Promise<boolean>
  // Signed in or phone only, and the store plan the phone knows of. Read once, before step 1 (other-screens 3).
  loadContext: () => Promise<DeleteAccountContext>
  // Done on the done state: the app starts again at onboarding screen 1.
  onDeleted: () => void
  // Back, Cancel and Not now: back to Me → Privacy and data with nothing changed.
  onClose: () => void
  // The export line's link on step 1 (W8): back to Me → Privacy and data, on the Export row (Dr. Fatima H6).
  onOpenExport: () => void
  // Hosted only (architecture 5.4.2): the receipt states. Without them the phone-only screen is unchanged.
  // "Sign in" on the sign-in-needed state: the email code form, then which account signed in.
  signIn?: { emailSignIn: EmailSignIn | null; signedInAccount: () => Promise<SignedInAccount> } | null
  // After "Keep my account": back to Privacy and data, which shows `keptToast`.
  onKept?: () => void
  // "Keep my account" found the account already deleted, and the phone was wiped: Welcome with `deletedNotice`.
  onDeletedElsewhere?: () => void
  // Every showing of the unknown state: the still-pending reminder counts any showing that day (DR-F6).
  onUnknownShown?: () => void
  // The still-pending reminder opened this screen: an empty marker view for the end-to-end flows.
  openedFromReminder?: boolean
  // `support.email` from config, and the web deletion page once it exists (cap state, other-screens 3).
  supportEmail?: string
  deletionPageUrl?: string | null
}

type EndState = Extract<DeleteAccountPhase['kind'], 'offline' | 'failed' | 'wipeFailed'>

const endTextKeys = {
  offline: { title: 'me.privacy.deleteAccount.offlineTitle', body: 'me.privacy.deleteAccount.offlineBody' },
  failed: { title: 'me.privacy.deleteAccount.failedTitle', body: 'me.privacy.deleteAccount.failedBody' },
  wipeFailed: { title: 'me.privacy.deleteAccount.wipeFailedTitle', body: 'me.privacy.deleteAccount.wipeFailedBody' },
} as const

const storeNameKeys = { apple: 'me.privacy.deleteAccount.storeApple', google: 'me.privacy.deleteAccount.storeGoogle' } as const

const phoneStore: StoreId = Platform.OS === 'ios' ? 'apple' : 'google'

// Me → Privacy and data → "Delete my account" (F15; other-screens 3; Hirao's F15 plan 6). Step 1 lists what's
// deleted and what stays, step 2 is the dialog; server first, then the phone wipe, then the done state, whose Done
// starts the app again at onboarding screen 1. Phone-only and signed-in builds use different words (G2, G3).
export const DeleteAccountScreen = ({
  deleteAccountOnServer,
  wipePhone,
  confirmIdentity,
  loadContext,
  onDeleted,
  onClose,
  onOpenExport,
  keepAccount,
  isDeletionSettled,
  signIn,
  onKept,
  onDeletedElsewhere,
  onUnknownShown,
  openedFromReminder = false,
  supportEmail = '',
  deletionPageUrl = null,
}: DeleteAccountScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  const isOffline = useIsOffline()
  const [phase, setPhase] = useState<DeleteAccountPhase>({ kind: 'review' })
  const [context, setContext] = useState<DeleteAccountContext | null>(null)
  const [isKeeping, setIsKeeping] = useState(false)
  const [isSigningIn, setIsSigningIn] = useState(false)
  const [isSignInBusy, setIsSignInBusy] = useState(false)
  // Keep my account only for a settled pending delete, asked again each time the unknown state shows (the receipt ages).
  const [isKeepOffered, setIsKeepOffered] = useState(false)
  const flow = useMemo(
    () =>
      createDeleteAccountFlow(
        { deleteAccountOnServer, wipePhone, keepAccount, confirmIdentity: () => confirmIdentity(t('me.privacy.deleteAccount.confirmTitle')) },
        setPhase,
      ),
    [deleteAccountOnServer, wipePhone, keepAccount, confirmIdentity, t],
  )
  const blockLinks = useBlockLinks()
  // One request at a time (RF-148): a delete and "Keep my account" never run together. A ref, because a second tap can
  // come before the buttons are drawn as disabled, and while the device asks who it is.
  const isSending = useRef(false)
  const send = async (work: () => Promise<void>) => {
    if (isSending.current) return
    isSending.current = true
    try {
      await blockLinks(work)
    } finally {
      isSending.current = false
    }
  }
  const confirm = () => void send(flow.confirm)
  const leaveUnknown = () => {
    if (!isSending.current) onClose()
  }
  const flowRef = useRef(flow)
  flowRef.current = flow
  const titleRef = useRef<ViewInstance | null>(null)
  const isWorking = phase.kind === 'working'
  const showsWorkingLine = useDelayedFlag(isWorking, deletingLineDelayMs)
  const healthApp = t(Platform.OS === 'ios' ? 'pillar.source.appleHealth' : 'pillar.source.healthConnect')

  useEffect(() => {
    let isActive = true
    loadContext()
      // Unreadable: the phone-only words, which claim nothing about servers or a plan's store (G2).
      .catch(() => phoneOnlyContext)
      .then((loaded) => {
        if (!isActive) return
        // A pending delete (a stored receipt) opens at unknown: it may already be deleted (5.4.2 section 3).
        if (loaded.hasPendingDelete) flowRef.current.startPending()
        setContext(loaded)
      })
    return () => {
      isActive = false
    }
  }, [loadContext])

  // Each showing of the unknown state counts as that day's reminder, recorded when shown (DR-F6).
  useEffect(() => {
    if (phase.kind === 'unknown') onUnknownShown?.()
  }, [phase, onUnknownShown])

  const isUnknown = phase.kind === 'unknown'
  useEffect(() => {
    if (!isUnknown || !keepAccount || !isDeletionSettled) {
      setIsKeepOffered(false)
      return
    }
    let isActive = true
    isDeletionSettled().then(
      (settled) => {
        if (isActive) setIsKeepOffered(settled)
      },
      () => {
        if (isActive) setIsKeepOffered(false)
      },
    )
    return () => {
      isActive = false
    }
  }, [isUnknown, phase, keepAccount, isDeletionSettled])

  // These states get focus and are announced on every show, a repeated unknown included (other-screens 3).
  const announcedKeys: Partial<Record<DeleteAccountPhase['kind'], 'unknownTitle' | 'doneTitle' | 'failedTitle'>> = {
    unknown: 'unknownTitle',
    done: 'doneTitle',
    signInNeeded: 'failedTitle',
    cap: 'failedTitle',
  }
  const announcedKey = isSigningIn ? undefined : announcedKeys[phase.kind]
  useAnnounceOnShow(titleRef, announcedKey ? t(`me.privacy.deleteAccount.${announcedKey}`) : null, phase)

  // It wipes the phone if the account is already gone, and "kept" closes the top screen: no link may open one (RF-140).
  const keep = () =>
    send(async () => {
      setIsKeeping(true)
      const outcome = await flow.keepAccount()
      // After "kept" and "deleted" this screen closes; until it is gone, "Try again" must not delete the kept account.
      if (outcome === 'unknown') setIsKeeping(false)
      if (outcome === 'kept') onKept?.()
      if (outcome === 'deleted') onDeletedElsewhere?.()
    })

  const finishSignIn = async () => {
    setIsSigningIn(false)
    if (!signIn) return
    const account = await signIn.signedInAccount().catch((): SignedInAccount => 'otherAccount')
    // Another account: nothing is deleted for either; the account-mismatch rule takes over, this screen closes.
    if (account === 'otherAccount') {
      onClose()
      return
    }
    await send(() => flow.signedIn(account))
  }

  const openMail = () => {
    // Only the address and the subject: no body, no account id, no device or health information (other-screens 3).
    const subject = encodeURIComponent(t('me.privacy.deleteAccount.emailSubject'))
    // No mail app: nothing opens; the address stays on screen to copy.
    void Linking.openURL(`mailto:${supportEmail}?subject=${subject}`).catch(() => undefined)
  }

  const thisStore = t(storeNameKeys[phoneStore])
  const storeLink = (testID: 'me.deleteAccount.storeLink' | 'me.deleteAccount.done.storeLink') => (
    <TextLink
      role="link"
      label={t('me.privacy.deleteAccount.manageSubscription', { store: thisStore })}
      onPress={() => void Linking.openURL(phoneStore === 'apple' ? storeSubscriptionUrls.ios : storeSubscriptionUrls.android).catch(() => undefined)}
      testID={testID}
    />
  )

  if (context === null) {
    return (
      <DeletionFrame onBack={onClose} backTestID="me.deleteAccount.back" testID="me.deleteAccount">
        <View style={styles.state} testID="me.deleteAccount.state.loading">
          <ActivityIndicator color={themeColors.accent} accessibilityLabel={t('common.loading')} />
        </View>
      </DeletionFrame>
    )
  }

  const purchaseStore = purchaseStoreOf(context)
  const purchaseStoreName = purchaseStore ? t(storeNameKeys[purchaseStore]) : null
  const showsLink = showsStoreLink(context, phoneStore)

  if (phase.kind === 'done') {
    // Back and Android back do the same as Done: the data is gone, there is nothing to go back to.
    return (
      <DeletionFrame
        onBack={onDeleted}
        backTestID="me.deleteAccount.back"
        testID="me.deleteAccount"
        footer={<PrimaryButton label={t('me.privacy.deleteAccount.done')} onPress={onDeleted} testID="me.deleteAccount.done.close" />}
      >
        <View accessibilityLiveRegion="polite" style={styles.state} testID="me.deleteAccount.state.done">
          <View ref={titleRef} accessible accessibilityRole="header">
            <AppText variant="title" testID="me.deleteAccount.done.title">
              {t('me.privacy.deleteAccount.doneTitle')}
            </AppText>
          </View>
          <AppText testID="me.deleteAccount.done.body">
            {t(context.isSignedIn ? 'me.privacy.deleteAccount.doneBodySignedIn' : 'me.privacy.deleteAccount.doneBody')}
          </AppText>
          {/* Only when the phone knew of an active plan and its store before deleting (same rule as storeNotice). */}
          {purchaseStoreName ? (
            <>
              <AppText testID="me.deleteAccount.done.planLine">{t('me.privacy.deleteAccount.donePlanLine', { store: purchaseStoreName })}</AppText>
              {showsLink ? storeLink('me.deleteAccount.done.storeLink') : null}
            </>
          ) : null}
        </View>
      </DeletionFrame>
    )
  }

  if (phase.kind === 'offline' || phase.kind === 'failed' || phase.kind === 'wipeFailed') {
    const end: EndState = phase.kind
    // After the account is deleted there is no way back to Me: only "Try again" finishes the phone wipe.
    const canLeave = end !== 'wipeFailed'
    return (
      <DeletionFrame
        onBack={canLeave ? onClose : null}
        backTestID="me.deleteAccount.back"
        testID="me.deleteAccount"
        footer={
          <>
            <PrimaryButton label={t('me.privacy.deleteAccount.retry')} onPress={confirm} testID={`me.deleteAccount.${end}.retry`} />
            {canLeave ? (
              <SecondaryButton label={t('me.privacy.deleteAccount.notNow')} onPress={onClose} testID={`me.deleteAccount.${end}.notNow`} />
            ) : null}
          </>
        }
      >
        <View accessibilityLiveRegion="polite" style={styles.state} testID={`me.deleteAccount.state.${end}`}>
          <AppText variant="title" testID={`me.deleteAccount.${end}.title`}>
            {t(endTextKeys[end].title)}
          </AppText>
          <AppText testID={`me.deleteAccount.${end}.body`}>{t(endTextKeys[end].body)}</AppText>
        </View>
      </DeletionFrame>
    )
  }

  if (phase.kind === 'signInNeeded' && isSigningIn && signIn?.emailSignIn) {
    // The sign-in this account uses, over this screen. App lock isn't asked again (asked before step 2).
    // TODO(Sulaman): Apple and Google here too, once those sign-ins exist (platform-auth README).
    return (
      <DeletionFrame
        onBack={() => setIsSigningIn(false)}
        isBusy={isSignInBusy}
        backTestID="me.deleteAccount.back"
        testID="me.deleteAccount"
        footer={<TextLink label={t('me.privacy.deleteAccount.cancel')} onPress={() => setIsSigningIn(false)} testID="me.deleteAccount.signInNeeded.cancel" isBusy={isSignInBusy} />}
      >
        <EmailSignInForm
          emailSignIn={signIn.emailSignIn}
          onSignedIn={() => void finishSignIn()}
          onOtherAccount={() => void finishSignIn()}
          onBusyChange={setIsSignInBusy}
          testID="me.deleteAccount.signInNeeded.email"
        />
      </DeletionFrame>
    )
  }

  if (phase.kind === 'signInNeeded') {
    // Hosted only: Try again got a 401 after the server confirmed the account exists and nothing ran. Plain words: no
    // "session", "token" or "expired" (W3, W9). No Try again: a 401 never loops back to unknown.
    return (
      <DeletionFrame
        onBack={onClose}
        backTestID="me.deleteAccount.back"
        testID="me.deleteAccount"
        footer={
          <>
            <PrimaryButton
              label={t('me.privacy.deleteAccount.signIn')}
              onPress={() => setIsSigningIn(signIn?.emailSignIn != null)}
              testID="me.deleteAccount.signInNeeded.signIn"
            />
            <SecondaryButton label={t('me.privacy.deleteAccount.notNow')} onPress={onClose} testID="me.deleteAccount.signInNeeded.notNow" />
          </>
        }
      >
        <View accessibilityLiveRegion="polite" style={styles.state} testID="me.deleteAccount.state.signInNeeded">
          <View ref={titleRef} accessible accessibilityRole="header">
            <AppText variant="title" testID="me.deleteAccount.signInNeeded.title">
              {t('me.privacy.deleteAccount.failedTitle')}
            </AppText>
          </View>
          <AppText testID="me.deleteAccount.signInNeeded.body">{t('me.privacy.deleteAccount.signInAgainBody')}</AppText>
        </View>
      </DeletionFrame>
    )
  }

  if (phase.kind === 'cap') {
    // Hosted only: the server refused another deletion receipt (20 per account). Nothing ran, and a retry would be
    // refused the same way, so there is no Try again: the support address (selectable) is the other way to delete.
    const openWebDelete = () => {
      if (deletionPageUrl && !isOffline) void Linking.openURL(deletionPageUrl).catch(() => undefined)
    }
    return (
      <DeletionFrame
        onBack={onClose}
        backTestID="me.deleteAccount.back"
        testID="me.deleteAccount"
        footer={
          deletionPageUrl ? (
            <>
              <PrimaryButton
                label={t('me.privacy.deleteAccount.openWebDelete')}
                accessibilityHint={isOffline ? t('help.chat.offline') : undefined}
                onPress={openWebDelete}
                testID="me.deleteAccount.cap.openWebDelete"
              />
              {isOffline ? <AppText variant="secondary">{t('help.chat.offline')}</AppText> : null}
              <SecondaryButton label={t('me.privacy.deleteAccount.emailUs')} onPress={openMail} testID="me.deleteAccount.cap.emailUs" />
              <TextLink label={t('me.privacy.deleteAccount.notNow')} onPress={onClose} testID="me.deleteAccount.cap.notNow" />
            </>
          ) : (
            <>
              <PrimaryButton label={t('me.privacy.deleteAccount.emailUs')} onPress={openMail} testID="me.deleteAccount.cap.emailUs" />
              <SecondaryButton label={t('me.privacy.deleteAccount.notNow')} onPress={onClose} testID="me.deleteAccount.cap.notNow" />
            </>
          )
        }
      >
        <View accessibilityLiveRegion="polite" style={styles.state} testID="me.deleteAccount.state.cap">
          <View ref={titleRef} accessible accessibilityRole="header">
            <AppText variant="title" testID="me.deleteAccount.cap.title">
              {t('me.privacy.deleteAccount.failedTitle')}
            </AppText>
          </View>
          <AppText selectable testID="me.deleteAccount.cap.body">
            {t(deletionPageUrl ? 'me.privacy.deleteAccount.capBodyWeb' : 'me.privacy.deleteAccount.capBody', { supportEmail })}
          </AppText>
        </View>
      </DeletionFrame>
    )
  }

  if (phase.kind === 'unknown') {
    // The request went out but no answer came back (checklist A14): it may be deleted, so neither "nothing was
    // changed" nor "deleted" is true. Try again asks the server again without step 2; "already deleted" then goes on
    // to the wipe. The flow never shows offline or failed after this. Hosted: "Try again" and "Keep my account" with
    // equal weight (both outline, neither primary), side by side, stacked from 150% text; "Not now" a text button.
    const isStacked = fontScale >= largeTextFontScale
    return (
      <DeletionFrame
        onBack={leaveUnknown}
        isBusy={isKeeping}
        backTestID="me.deleteAccount.back"
        testID="me.deleteAccount"
        footer={
          keepAccount && isKeepOffered ? (
            <>
              <View style={[styles.equalButtons, isStacked ? styles.stacked : null]}>
                <View style={isStacked ? null : styles.equalButton}>
                  <SecondaryButton
                    label={t('me.privacy.deleteAccount.retry')}
                    onPress={confirm}
                    isBusy={isKeeping}
                    testID="me.deleteAccount.unknown.retry"
                  />
                </View>
                <View style={isStacked ? null : styles.equalButton}>
                  <SecondaryButton
                    label={t('me.privacy.deleteAccount.keepAccount')}
                    onPress={() => void keep()}
                    isBusy={isKeeping}
                    testID="me.deleteAccount.unknown.keepAccount"
                  />
                </View>
              </View>
              <TextLink label={t('me.privacy.deleteAccount.notNow')} onPress={leaveUnknown} isBusy={isKeeping} testID="me.deleteAccount.unknown.notNow" />
            </>
          ) : (
            <>
              <PrimaryButton label={t('me.privacy.deleteAccount.retry')} onPress={confirm} testID="me.deleteAccount.unknown.retry" />
              <SecondaryButton label={t('me.privacy.deleteAccount.notNow')} onPress={leaveUnknown} testID="me.deleteAccount.unknown.notNow" />
            </>
          )
        }
      >
        <View accessibilityLiveRegion="polite" style={styles.state} testID="me.deleteAccount.state.unknown">
          {openedFromReminder ? <View testID="me.deleteAccount.unknown.fromReminder" /> : null}
          <View ref={titleRef} accessible accessibilityRole="header">
            <AppText variant="title" testID="me.deleteAccount.unknown.title">
              {t('me.privacy.deleteAccount.unknownTitle')}
            </AppText>
          </View>
          <AppText testID="me.deleteAccount.unknown.body">{t('me.privacy.deleteAccount.unknownBody')}</AppText>
          {/* Keep my account couldn't reach the server: nothing changed, the delete is still pending (DR-F5). */}
          {phase.keepUnanswered ? (
            <AppText testID="me.deleteAccount.unknown.offlineLine">{t('me.privacy.deleteAccount.offlineTitle')}</AppText>
          ) : null}
        </View>
      </DeletionFrame>
    )
  }

  if (isWorking) {
    return (
      <DeletionFrame onBack={null} backTestID="me.deleteAccount.back" testID="me.deleteAccount">
        <View accessibilityLiveRegion="polite" style={styles.state} testID="me.deleteAccount.state.working">
          {showsWorkingLine ? (
            <>
              <ActivityIndicator color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
              <AppText>{t('me.privacy.deleteAccount.working')}</AppText>
            </>
          ) : null}
        </View>
      </DeletionFrame>
    )
  }

  // Step 1, with the step 2 dialog over it. Screen reader order follows the design: title, intro, store notice, link,
  // "What's deleted", items, "What stays", items, undo line, then the footer.
  return (
    <DeletionFrame
      onBack={onClose}
      backTestID="me.deleteAccount.back"
      testID="me.deleteAccount"
      footer={
        <>
          {/* The normal primary style, never the destructive one (W4): only step 2's "Delete account" may be. */}
          <PrimaryButton label={t('me.privacy.deleteAccount.continue')} onPress={flow.askToConfirm} testID="me.deleteAccount.continue" />
          <SecondaryButton label={t('me.privacy.deleteAccount.cancel')} onPress={onClose} testID="me.deleteAccount.cancel" />
        </>
      }
    >
      <AppText variant="title" testID="me.deleteAccount.title">
        {t('me.privacy.deleteAccount.title')}
      </AppText>
      <AppText testID="me.deleteAccount.intro">
        {t(context.isSignedIn ? 'me.privacy.deleteAccount.introSignedIn' : 'me.privacy.deleteAccount.intro')}
      </AppText>
      {/* Straight after the intro, so it is on the first screen at 200% text. One of the two always shows (W7). */}
      <AppText testID="me.deleteAccount.storeNotice">
        {purchaseStoreName
          ? t('me.privacy.deleteAccount.storeNotice', { store: purchaseStoreName })
          : t('me.privacy.deleteAccount.storeNoticeAnyStore')}
      </AppText>
      {showsLink ? storeLink('me.deleteAccount.storeLink') : null}
      {/* TODO(Sulaman): `familyPayerLine` (`me.deleteAccount.familyLine`) once Family exists (A8). */}
      <AppText variant="question" accessibilityRole="header">
        {t('me.privacy.deleteAccount.deletedTitle')}
      </AppText>
      <BulletList items={deletedItemsFor(context).map((item) => t(`me.privacy.deleteAccount.deleted.${item}`))} testID="me.deleteAccount.deletedList" />
      <AppText variant="question" accessibilityRole="header">
        {t('me.privacy.deleteAccount.keptTitle')}
      </AppText>
      <BulletList
        items={[
          { text: t('me.privacy.deleteAccount.keptHealthApp', { healthApp }), testID: 'me.deleteAccount.healthAppLine' },
          t('me.privacy.deleteAccount.keptPaidPlan'),
        ]}
        testID="me.deleteAccount.keptList"
      />
      <ExportLine onPress={onOpenExport} screen="deleteAccount" />
      <AppText testID="me.deleteAccount.undoLine">{t('me.privacy.deleteAccount.undoLine')}</AppText>
      <ConfirmDialog visible={phase.kind === 'confirm'} onCancel={flow.keep} testID="me.deleteAccountConfirm">
        <AppText variant="question" testID="me.deleteAccountConfirm.title">
          {t('me.privacy.deleteAccount.confirmTitle')}
        </AppText>
        <AppText testID="me.deleteAccountConfirm.body">
          {t(context.isSignedIn ? 'me.privacy.deleteAccount.confirmBodySignedIn' : 'me.privacy.deleteAccount.confirmBody')}
        </AppText>
        <PrimaryButton label={t('me.privacy.deleteAccount.confirm')} onPress={confirm} testID="me.deleteAccountConfirm.confirm" />
        <SecondaryButton label={t('me.privacy.deleteAccount.keep')} onPress={flow.keep} testID="me.deleteAccountConfirm.keep" />
      </ConfirmDialog>
    </DeletionFrame>
  )
}

const styles = StyleSheet.create({
  state: {
    gap: spacing.item,
  },
  equalButtons: {
    flexDirection: 'row',
    gap: spacing.item,
  },
  stacked: {
    flexDirection: 'column',
  },
  equalButton: {
    flex: 1,
  },
})
