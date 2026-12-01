import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Linking, Platform, StyleSheet, View } from 'react-native'
import { deletingLineDelayMs, spacing, storeSubscriptionUrls } from '../../consts'
import { createDeleteAccountFlow, type DeleteAccountPhase, type DeleteAccountServices } from '../../deleteAccountFlow'
import { useDelayedFlag, useThemeColors } from '../../hooks'
import { ConfirmDialog } from '../ConfirmDialog'
import { DeletionFrame } from '../DeletionParts'
import { AppText, PrimaryButton, SecondaryButton, TextLink } from '../OnboardingParts'

export type DeleteAccountScreenProps = DeleteAccountServices & {
  // Back, Cancel and Not now: back to Me → Privacy and data with nothing changed.
  onClose: () => void
}

type EndState = Extract<DeleteAccountPhase['kind'], 'offline' | 'failed' | 'wipeFailed'>

const endTextKeys = {
  offline: { title: 'me.privacy.deleteAccount.offlineTitle', body: 'me.privacy.deleteAccount.offlineBody' },
  failed: { title: 'me.privacy.deleteAccount.failedTitle', body: 'me.privacy.deleteAccount.failedBody' },
  wipeFailed: { title: 'me.privacy.deleteAccount.wipeFailedTitle', body: 'me.privacy.deleteAccount.wipeFailedBody' },
} as const

// Me → Privacy and data → "Delete my account" (F15; other-screens Me tab: "Delete everything?" then confirm; Hirao's
// F15 plan 6). Server first, then the phone wipe; on success the app starts again at onboarding screen 1, so there is
// no done state here.
export const DeleteAccountScreen = ({ deleteAccountOnServer, wipePhone, onDeleted, onClose }: DeleteAccountScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<DeleteAccountPhase>({ kind: 'review' })
  const flow = useMemo(
    () => createDeleteAccountFlow({ deleteAccountOnServer, wipePhone, onDeleted }, setPhase),
    [deleteAccountOnServer, wipePhone, onDeleted],
  )
  const isWorking = phase.kind === 'working'
  const showsWorkingLine = useDelayedFlag(isWorking, deletingLineDelayMs)
  const healthApp = t(Platform.OS === 'ios' ? 'pillar.source.appleHealth' : 'pillar.source.healthConnect')
  const store = t(Platform.OS === 'ios' ? 'me.privacy.deleteAccount.storeApple' : 'me.privacy.deleteAccount.storeGoogle')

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
    // changed" nor "deleted" is true. Try again asks the server again; "already deleted" then goes on to the wipe.
    // TODO(Seima): show `unknownTitle` ("We couldn't check if your account was deleted.") and its body here once the
    // keys are in core-i18n (Halimat's other-screens 3, PR #115).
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
        <View accessibilityLiveRegion="polite" style={styles.state} testID="me.deleteAccount.state.unknown" />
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

  // Step 1, with the step 2 dialog over it.
  return (
    <DeletionFrame
      onBack={onClose}
      backTestID="me.deleteAccount.back"
      testID="me.deleteAccount"
      footer={
        <>
          <PrimaryButton label={t('me.privacy.deleteAccount.continue')} onPress={flow.askToConfirm} testID="me.deleteAccount.continue" />
          <SecondaryButton label={t('me.privacy.deleteAccount.cancel')} onPress={onClose} testID="me.deleteAccount.cancel" />
        </>
      }
    >
      <AppText variant="title" testID="me.deleteAccount.title">
        {t('me.privacy.deleteAccount.title')}
      </AppText>
      <AppText testID="me.deleteAccount.intro">{t('me.privacy.deleteAccount.intro')}</AppText>
      {/* E7: deleting doesn't cancel a store subscription; the link opens the store's own settings. */}
      <AppText testID="me.deleteAccount.storeNotice">{t('me.privacy.deleteAccount.storeNotice', { store })}</AppText>
      <TextLink
        role="link"
        label={t('me.privacy.deleteAccount.manageSubscription', { store })}
        onPress={() => void Linking.openURL(Platform.OS === 'ios' ? storeSubscriptionUrls.ios : storeSubscriptionUrls.android).catch(() => undefined)}
        testID="me.deleteAccount.storeLink"
      />
      <AppText testID="me.deleteAccount.healthAppLine">{t('me.privacy.deleteAccount.keptHealthApp', { healthApp })}</AppText>
      <AppText testID="me.deleteAccount.undoLine">{t('me.privacy.deleteAccount.undoLine')}</AppText>
      <ConfirmDialog visible={phase.kind === 'confirm'} onCancel={flow.keep} testID="me.deleteAccountConfirm">
        <AppText variant="question" testID="me.deleteAccountConfirm.title">
          {t('me.privacy.deleteAccount.confirmTitle')}
        </AppText>
        <AppText testID="me.deleteAccountConfirm.body">{t('me.privacy.deleteAccount.confirmBody')}</AppText>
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
