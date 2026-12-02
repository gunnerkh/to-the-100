import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Linking, Platform, StyleSheet, View, type ViewInstance } from 'react-native'
import { deletingLineDelayMs, spacing, storeSubscriptionUrls } from '../../consts'
import {
  createDeleteAccountFlow,
  deletedItemsFor,
  phoneOnlyContext,
  purchaseStoreOf,
  showsStoreLink,
  type DeleteAccountContext,
  type DeleteAccountPhase,
  type DeleteAccountServices,
  type StoreId,
} from '../../deleteAccountFlow'
import { useAnnounceOnShow, useDelayedFlag, useThemeColors } from '../../hooks'
import { ConfirmDialog } from '../ConfirmDialog'
import { BulletList, DeletionFrame, ExportLine } from '../DeletionParts'
import { AppText, PrimaryButton, SecondaryButton, TextLink } from '../OnboardingParts'

export type DeleteAccountScreenProps = Omit<DeleteAccountServices, 'confirmIdentity'> & {
  // App lock's check before deleting (`useAppLock().confirmIdentity`): true straight away while app lock is off.
  confirmIdentity: (reason: string) => Promise<boolean>
  // Signed in or phone only, and the store plan the phone knows of. Read once, before step 1 (other-screens 3).
  loadContext: () => Promise<DeleteAccountContext>
  // Done on the done state: the app starts again at onboarding screen 1.
  onDeleted: () => void
  // Back, Cancel and Not now: back to Me → Privacy and data with nothing changed.
  onClose: () => void
  // The export line's link on step 1 (W8): back to Me → Privacy and data, where the Export row is (Dr. Fatima H6).
  // Null hides the line: until the Export row and its notice ship, builds outside the team don't show it (R1).
  onOpenExport: (() => void) | null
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
}: DeleteAccountScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<DeleteAccountPhase>({ kind: 'review' })
  const [context, setContext] = useState<DeleteAccountContext | null>(null)
  const flow = useMemo(
    () =>
      createDeleteAccountFlow(
        { deleteAccountOnServer, wipePhone, confirmIdentity: () => confirmIdentity(t('me.privacy.deleteAccount.confirmTitle')) },
        setPhase,
      ),
    [deleteAccountOnServer, wipePhone, confirmIdentity, t],
  )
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
        if (isActive) setContext(loaded)
      })
    return () => {
      isActive = false
    }
  }, [loadContext])

  // Unknown and done get focus and are announced on every show, a repeated unknown included (other-screens 3).
  const announced = phase.kind === 'unknown' ? t('me.privacy.deleteAccount.unknownTitle') : phase.kind === 'done' ? t('me.privacy.deleteAccount.doneTitle') : null
  useAnnounceOnShow(titleRef, announced, phase)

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
            <PrimaryButton label={t('me.privacy.deleteAccount.retry')} onPress={() => void flow.confirm()} testID={`me.deleteAccount.${end}.retry`} />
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

  if (phase.kind === 'unknown') {
    // The request went out but no answer came back (checklist A14): it may be deleted, so neither "nothing was
    // changed" nor "deleted" is true. Try again asks the server again without step 2; "already deleted" then goes on
    // to the wipe. The flow never shows offline or failed after this.
    return (
      <DeletionFrame
        onBack={onClose}
        backTestID="me.deleteAccount.back"
        testID="me.deleteAccount"
        footer={
          <>
            <PrimaryButton label={t('me.privacy.deleteAccount.retry')} onPress={() => void flow.confirm()} testID="me.deleteAccount.unknown.retry" />
            <SecondaryButton label={t('me.privacy.deleteAccount.notNow')} onPress={onClose} testID="me.deleteAccount.unknown.notNow" />
          </>
        }
      >
        <View accessibilityLiveRegion="polite" style={styles.state} testID="me.deleteAccount.state.unknown">
          <View ref={titleRef} accessible accessibilityRole="header">
            <AppText variant="title" testID="me.deleteAccount.unknown.title">
              {t('me.privacy.deleteAccount.unknownTitle')}
            </AppText>
          </View>
          <AppText testID="me.deleteAccount.unknown.body">{t('me.privacy.deleteAccount.unknownBody')}</AppText>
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
      {onOpenExport ? <ExportLine onPress={onOpenExport} testID="me.deleteAccount.exportLine" /> : null}
      <AppText testID="me.deleteAccount.undoLine">{t('me.privacy.deleteAccount.undoLine')}</AppText>
      <ConfirmDialog visible={phase.kind === 'confirm'} onCancel={flow.keep} testID="me.deleteAccountConfirm">
        <AppText variant="question" testID="me.deleteAccountConfirm.title">
          {t('me.privacy.deleteAccount.confirmTitle')}
        </AppText>
        <AppText testID="me.deleteAccountConfirm.body">
          {t(context.isSignedIn ? 'me.privacy.deleteAccount.confirmBodySignedIn' : 'me.privacy.deleteAccount.confirmBody')}
        </AppText>
        <PrimaryButton label={t('me.privacy.deleteAccount.confirm')} onPress={() => void flow.confirm()} testID="me.deleteAccountConfirm.confirm" />
        <SecondaryButton label={t('me.privacy.deleteAccount.keep')} onPress={flow.keep} testID="me.deleteAccountConfirm.keep" />
      </ConfirmDialog>
    </DeletionFrame>
  )
}

const styles = StyleSheet.create({
  state: {
    gap: spacing.item,
  },
})
