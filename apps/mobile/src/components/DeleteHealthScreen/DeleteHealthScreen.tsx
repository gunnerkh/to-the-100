import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Platform, StyleSheet, View, type ViewInstance } from 'react-native'
import { deleteHealthDeletedItems, deleteHealthKeptItems, deletingLineDelayMs, radius, spacing } from '../../consts'
import { createDeleteHealthFlow, type DeleteHealthData, type DeleteHealthPhase } from '../../deleteHealthFlow'
import { useAnnounceOnShow, useDelayedFlag, useThemeColors } from '../../hooks'
import { ConfirmDialog } from '../ConfirmDialog'
import { BulletList, DeletionFrame, ExportLine } from '../DeletionParts'
import { AppText, PrimaryButton, SecondaryButton } from '../OnboardingParts'

export type DeleteHealthScreenProps = {
  deleteHealthData: DeleteHealthData
  // Meal photo files left on the phone go with the health information (RF-158). False: one couldn't be deleted yet.
  clearPhotoFiles: () => boolean
  // The same for the app's copy of an export file (RF-183).
  clearExportFolder: () => Promise<boolean>
  // Whether any deletion may still have to be sent from this phone (RF-183). Asked only when a file is left.
  mayEraseWait: () => Promise<boolean>
  // App lock's check before deleting (`useAppLock().confirmIdentity`): true straight away while app lock is off.
  confirmIdentity: (reason: string) => Promise<boolean>
  // The health-data consent right now: on shows `restartLine` on step 1, off shows `doneOffLine` when done.
  isHealthOn: boolean
  // This phone's data belongs to an account, so the delete also erases the server copy: step 1 names the other phones
  // and our servers, the dialog the 30-day backups (compliance 3.3 item 8; Dr. Fatima on #233, RF-08).
  isSignedIn: boolean
  // Back, Cancel, Done and Not now: back to Me → Privacy and data.
  onClose: () => void
  // The export line's link on step 1 (W8): back to Me → Privacy and data, on the Export row (Dr. Fatima H6).
  onOpenExport: () => void
}

// Me → Privacy and data → "Delete my health information" (F15, decision 51; other-screens "Delete my health
// information"). Step 1 is this screen, step 2 the dialog; working, done and failed replace the content here.
// Turning health off never comes here: that keeps the data.
export const DeleteHealthScreen = ({ deleteHealthData, clearPhotoFiles, clearExportFolder, mayEraseWait, confirmIdentity, isHealthOn, isSignedIn, onClose, onOpenExport }: DeleteHealthScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<DeleteHealthPhase>({ kind: 'review' })
  // The prompt's reason is the dialog's own question.
  const flow = useMemo(
    () => createDeleteHealthFlow(deleteHealthData, clearPhotoFiles, clearExportFolder, mayEraseWait, setPhase, () => confirmIdentity(t('me.privacy.deleteHealth.confirmTitle'))),
    [deleteHealthData, clearPhotoFiles, clearExportFolder, mayEraseWait, confirmIdentity, t],
  )
  const isWorking = phase.kind === 'working'
  const showsWorkingLine = useDelayedFlag(isWorking, deletingLineDelayMs)
  const healthApp = t(Platform.OS === 'ios' ? 'pillar.source.appleHealth' : 'pillar.source.healthConnect')
  // RF-35: the live region alone is Android-only. The done and failed titles get focus and are announced on iOS too,
  // again after a "Try again" that fails the same way (as delete account does).
  const titleRef = useRef<ViewInstance | null>(null)
  // Only on step 1: after "Delete" the next state's title takes the focus.
  const continueRef = useRef<ViewInstance | null>(null)
  const announcedTitle =
    phase.kind === 'done' ? t('me.privacy.deleteHealth.doneTitle') : phase.kind === 'failed' ? t('me.privacy.deleteHealth.failedTitle') : null
  useAnnounceOnShow(titleRef, announcedTitle, phase)

  // Step 2. On every state's frame, so it stays mounted while the screen under it changes (AppModal).
  const dialog = (
    <ConfirmDialog visible={phase.kind === 'confirm'} onCancel={flow.keep} returnFocusRef={continueRef} testID="me.deleteHealthConfirm">
      <AppText variant="question" testID="me.deleteHealthConfirm.title">
        {t('me.privacy.deleteHealth.confirmTitle')}
      </AppText>
      <AppText testID="me.deleteHealthConfirm.body">{t(isSignedIn ? 'me.privacy.deleteHealth.confirmBodySignedIn' : 'me.privacy.deleteHealth.confirmBody')}</AppText>
      <PrimaryButton label={t('me.privacy.deleteHealth.confirm')} onPress={() => void flow.confirm()} testID="me.deleteHealthConfirm.confirm" />
      <SecondaryButton label={t('me.privacy.deleteHealth.keep')} onPress={flow.keep} testID="me.deleteHealthConfirm.keep" />
    </ConfirmDialog>
  )

  if (phase.kind === 'done') {
    // After a line about a file that is still here, "deleted from this phone" would not be true (Dr. Fatima, RF-183).
    const serverPendingKey = phase.isExportLeft || phase.isPhotoLeft ? 'doneServerPendingFileLeft' : 'doneServerPending'
    return (
      <DeletionFrame
        dialog={dialog}
        onBack={onClose}
        backTestID="me.deleteHealth.back"
        testID="me.deleteHealth"
        footer={<PrimaryButton label={t('me.privacy.deleteHealth.done')} onPress={onClose} testID="me.deleteHealth.done.close" />}
      >
        {/* Announced when it appears: no toast, it goes too fast for many readers. */}
        <View accessibilityLiveRegion="polite" style={styles.state} testID="me.deleteHealth.state.done">
          <View ref={titleRef} accessible accessibilityRole="header">
            <AppText variant="title" testID="me.deleteHealth.done.title">
              {t('me.privacy.deleteHealth.doneTitle')}
            </AppText>
          </View>
          {phase.isExportLeft ? <AppText testID="me.deleteHealth.done.exportLeft">{t(phase.mayEraseWait ? 'me.privacy.deleteHealth.doneExportLeftServerPending' : 'me.privacy.deleteHealth.doneExportLeft')}</AppText> : null}
          {phase.isPhotoLeft ? <AppText testID="me.deleteHealth.done.photoLeft">{t(phase.mayEraseWait ? 'me.privacy.deleteHealth.donePhotoLeftServerPending' : 'me.privacy.deleteHealth.donePhotoLeft')}</AppText> : null}
          {/* Offline or the server call failed: the phone's copy is gone, the server's goes on the next sync (E2). */}
          {phase.server === 'pending' ? (
            <AppText testID="me.deleteHealth.done.serverPending">{t(`me.privacy.deleteHealth.${serverPendingKey}`)}</AppText>
          ) : null}
          <AppText testID="me.deleteHealth.done.body">{t('me.privacy.deleteHealth.doneBody')}</AppText>
          {isHealthOn ? null : <AppText testID="me.deleteHealth.done.offLine">{t('me.privacy.deleteHealth.doneOffLine')}</AppText>}
        </View>
      </DeletionFrame>
    )
  }

  if (phase.kind === 'failed') {
    return (
      <DeletionFrame
        dialog={dialog}
        onBack={onClose}
        backTestID="me.deleteHealth.back"
        testID="me.deleteHealth"
        footer={
          <>
            {/* Straight away, without step 2 again. */}
            <PrimaryButton label={t('me.privacy.deleteHealth.retry')} onPress={() => void flow.confirm()} testID="me.deleteHealth.failed.retry" />
            <SecondaryButton label={t('me.privacy.deleteHealth.notNow')} onPress={onClose} testID="me.deleteHealth.failed.notNow" />
          </>
        }
      >
        {/* No red, no warning icon, no "error" word. */}
        <View accessibilityLiveRegion="polite" style={styles.state} testID="me.deleteHealth.state.failed">
          <View ref={titleRef} accessible accessibilityRole="header">
            <AppText variant="title" testID="me.deleteHealth.failed.title">
              {t('me.privacy.deleteHealth.failedTitle')}
            </AppText>
          </View>
          <AppText testID="me.deleteHealth.failed.body">{t('me.privacy.deleteHealth.failedBody')}</AppText>
        </View>
      </DeletionFrame>
    )
  }

  if (isWorking) {
    return (
      <DeletionFrame dialog={dialog} onBack={null} backTestID="me.deleteHealth.back" testID="me.deleteHealth">
        <View accessibilityLiveRegion="polite" style={styles.state} testID="me.deleteHealth.state.working">
          {showsWorkingLine ? (
            <>
              <ActivityIndicator color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
              <AppText>{t('me.privacy.deleteHealth.working')}</AppText>
            </>
          ) : null}
        </View>
      </DeletionFrame>
    )
  }

  // Step 1, with the step 2 dialog over it.
  return (
    <DeletionFrame
      dialog={dialog}
      onBack={onClose}
      backTestID="me.deleteHealth.back"
      testID="me.deleteHealth"
      footer={
        <>
          <PrimaryButton label={t('me.privacy.deleteHealth.continue')} onPress={flow.askToConfirm} ref={continueRef} testID="me.deleteHealth.continue" />
          <SecondaryButton label={t('me.privacy.deleteHealth.cancel')} onPress={onClose} testID="me.deleteHealth.cancel" />
        </>
      }
    >
      <AppText variant="title" testID="me.deleteHealth.title">
        {t('me.privacy.deleteHealth.title')}
      </AppText>
      <AppText testID="me.deleteHealth.intro">{t(isSignedIn ? 'me.privacy.deleteHealth.introSignedIn' : 'me.privacy.deleteHealth.intro')}</AppText>
      {/* Someone giving an old phone away must notice it (RF-162). Grouped, so both sentences are read as one. */}
      {isSignedIn ? (
        <View accessible style={[styles.note, { backgroundColor: themeColors.surface }]} testID="me.deleteHealth.otherPhones">
          <AppText>{t('me.privacy.deleteHealth.otherPhonesSignedIn')}</AppText>
        </View>
      ) : null}
      <AppText variant="question">{t('me.privacy.deleteHealth.deletedTitle')}</AppText>
      <BulletList items={deleteHealthDeletedItems.map((item) => t(`me.privacy.deleteHealth.deleted.${item}`, { healthApp }))} testID="me.deleteHealth.deletedList" />
      <AppText variant="question">{t('me.privacy.deleteHealth.keptTitle')}</AppText>
      <BulletList items={deleteHealthKeptItems.map((item) => t(`me.privacy.deleteHealth.kept.${item}`, { healthApp }))} testID="me.deleteHealth.keptList" />
      {/* Decision 53: past days are never copied back after a delete, so the score starts again "from now on". */}
      {isHealthOn ? <AppText testID="me.deleteHealth.restartLine">{t('me.privacy.deleteHealth.restartLine', { healthApp })}</AppText> : null}
      {/* W8: a link, not a step. */}
      <ExportLine onPress={onOpenExport} screen="deleteHealth" />
      <AppText testID="me.deleteHealth.undoLine">{t('me.privacy.deleteHealth.undoLine')}</AppText>
    </DeletionFrame>
  )
}

const styles = StyleSheet.create({
  // With the screen's own gap, 16 pt above and below.
  note: {
    marginVertical: spacing.card - spacing.item,
    padding: spacing.card,
    borderRadius: radius.answer,
  },
  state: {
    gap: spacing.item,
  },
})
