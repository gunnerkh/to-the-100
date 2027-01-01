import { healthSaveRefusalOf, type HealthSaveRefusal, type ImportedReadingRecord, type TargetRangeRowAnswer } from '@tothe100/platform-storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, BackHandler, ScrollView, StyleSheet, Text, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn, type FocusTarget } from '../../accessibilityFocus'
import { dateKey } from '../../checkInAnswers'
import { maxFontSizeMultiplier, spacing } from '../../consts'
import { emergencyNumberFor } from '../../healthNumberEntry'
import { newNotice, useOnboarding, useThemeColors, type LeaveInFront, type Notice } from '../../hooks'
import { appOpenReading } from '../../openReading'
import type { PastReadingsStore, ReadingFate } from '../../pastReadings'
import { spokenLines } from '../../spokenLines'
import { ConfirmDialog } from '../ConfirmDialog'
import { AppText, PrimaryButton, SecondaryButton, SingleChoice, StatusMessage } from '../OnboardingParts'
import { BackButton } from '../TopBar'
import { answerKeys } from './consts'
import { healthNumbersToast } from './healthNumbersToast'
import { useCalendarDay, useImportedText, useReadingText } from './hooks'
import { replacedReadings } from './replacedReadings'
import type { HealthNumberEntryServices } from './types'

export type ImportedReadingPageProps = {
  // As last read. It stays when the row is gone.
  reading: ImportedReadingRecord
  // The row is gone, or all health information is.
  isGone: boolean
  // The erase count of the read that found the reading (RF-131).
  healthEraseCount: number | undefined
  hasConsent: boolean
  openStore: () => Promise<PastReadingsStore>
  services: HealthNumberEntryServices
  leave: LeaveInFront['leave']
  // The health agreement refused the answer: the page closes, and the toast says why (RF-250).
  onRefused: (refusedAs: HealthSaveRefusal) => void
  onClose: () => void
  onHome: () => void
}

type Fate = ReadingFate | { kind: 'erased' }

const answerTestIds: Record<TargetRangeRowAnswer, string> = {
  yes: 'healthNumbers.imported.yes',
  no: 'healthNumbers.imported.no',
  not_sure: 'healthNumbers.imported.notSure',
}

// A blood pressure from the health app (docs/design/health-numbers.md 7.1). One page: only the answer can be changed. It says
// the same thing at every number, and nothing here looks at the number (rulings-2026-12-27.md 8.1).
export const ImportedReadingPage = ({ reading, isGone, healthEraseCount, hasConsent, openStore, services, leave, onRefused, onClose, onHome }: ImportedReadingPageProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { services: onboardingServices } = useOnboarding()
  // By the phone's calendar date, not the check-in day. It moves on while the page is open.
  const today = useCalendarDay(onboardingServices.now)
  const readingText = useReadingText()
  const { when, source, status } = useImportedText()(reading)
  // What was tapped here. Without a tap the stored answer shows, also one that comes from another phone meanwhile.
  const [chosen, setChosen] = useState<TargetRangeRowAnswer | null>(null)
  const [isDiscardOpen, setDiscardOpen] = useState(false)
  const [isDeleteOpen, setDeleteOpen] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [deleteError, setDeleteError] = useState<Notice | null>(null)
  // This page's own delete makes the row go too.
  const [isDeleting, setDeleting] = useState(false)
  const isBusy = useRef(false)
  const titleRef = useRef<FocusTarget>(null)
  const backRef = useRef<ViewInstance | null>(null)
  const deleteRef = useRef<ViewInstance | null>(null)

  const { id, numbers, measuredAt } = reading
  const answer = chosen ?? reading.inTargetRange
  const isChanged = answer !== reading.inTargetRange
  const isOpen = hasConsent && (!isGone || isDeleting)
  const text = numbers ? readingText({ numberType: 'blood_pressure', unit: 'mmHg', ...numbers }) : null

  useEffect(() => {
    const frame = focusOn(titleRef)
    return () => cancelAnimationFrame(frame)
  }, [])

  const isAnswerWaiting = reading.inTargetRange === null && numbers !== null
  useEffect(() => {
    if (!isAnswerWaiting) return undefined
    appOpenReading.opened(id)
    return () => appOpenReading.closed(id)
  }, [id, isAnswerWaiting])

  const findFate = useCallback(async (): Promise<Fate> => {
    const store = await openStore()
    if ((await store.readHealthEraseCount?.()) !== healthEraseCount) return { kind: 'erased' }
    return store.fateOf(reading)
  }, [healthEraseCount, openStore, reading])

  // Closes the page for a reading that is gone. False: it is still saved. Rejects when that can't be read.
  const leaveIfGone = useCallback(async ({ isKnownGone }: { isKnownGone: boolean }): Promise<boolean> => {
    const fate = await findFate().catch((error: unknown): Fate => {
      if (!isKnownGone) throw error
      // Gone, but not known why: no message is the one that is never wrong.
      return { kind: 'replaced', by: null }
    })
    if (fate.kind === 'saved') return false
    // A window that closes with the page must not pull the focus back here.
    backRef.current = null
    deleteRef.current = null
    setDiscardOpen(false)
    setDeleteOpen(false)
    // A frame later: an open window closes first (AppModal).
    requestAnimationFrame(() =>
      leave(() => {
        if (fate.kind === 'erased') {
          onHome()
          return
        }
        if (fate.kind === 'deleted') healthNumbersToast.show('healthNumbers.edit.gone')
        else if (fate.by !== null) replacedReadings.note(id, fate.by)
        onClose()
      }),
    )
    return true
  }, [findFate, id, leave, onClose, onHome])

  useEffect(() => {
    if (isGone && hasConsent && !isDeleting) void leaveIfGone({ isKnownGone: true })
  }, [hasConsent, isDeleting, isGone, leaveIfGone])

  const save = async () => {
    if (!answer || isBusy.current) return
    isBusy.current = true
    setSaveError(false)
    try {
      if (!isChanged) {
        // Nothing is written, so what another phone changed meanwhile stays. But "Reading saved." is only true while it is there.
        if (await leaveIfGone({ isKnownGone: isGone })) return
      } else if (!(await services.answerImported(id, answer))) {
        if (await leaveIfGone({ isKnownGone: true })) return
        throw new Error('The answer was not saved')
      }
    } catch (error) {
      const refusedAs = healthSaveRefusalOf(error)
      if (refusedAs) {
        onRefused(refusedAs)
        return
      }
      isBusy.current = false
      setSaveError(true)
      AccessibilityInfo.announceForAccessibility(t('healthNumbers.saveError'))
      return
    }
    leave(() => {
      healthNumbersToast.show('healthNumbers.entry.saved')
      onClose()
    })
  }

  const remove = async () => {
    if (isBusy.current) return
    isBusy.current = true
    setDeleteError(null)
    setDeleting(true)
    try {
      if (!(await services.deleteReading(id))) {
        // Replaced or deleted a moment ago: "Reading deleted." wouldn't be true.
        if (await leaveIfGone({ isKnownGone: true })) return
        throw new Error('The reading was not deleted')
      }
    } catch {
      isBusy.current = false
      setDeleting(false)
      setDeleteError(newNotice())
      return
    }
    backRef.current = null
    deleteRef.current = null
    setDeleteOpen(false)
    // A frame later: the window closes first (AppModal).
    requestAnimationFrame(() =>
      leave(() => {
        healthNumbersToast.show('healthNumbers.deletedToast')
        onClose()
      }),
    )
  }

  const back = useCallback(() => {
    // While the answer is being saved nothing can be discarded any more; the page closes by itself.
    if (isBusy.current || isDiscardOpen || isDeleteOpen) return
    if (isChanged) setDiscardOpen(true)
    else leave(onClose)
  }, [isChanged, isDeleteOpen, isDiscardOpen, leave, onClose])
  // Android Back does the same as the Back button; the edge swipe is off for this route.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back()
      return true
    })
    return () => subscription.remove()
  }, [back])

  const discard = () => {
    backRef.current = null
    setDiscardOpen(false)
    requestAnimationFrame(() => leave(onClose))
  }
  // Not while it is being deleted: a failure has to find the window open.
  const keepReading = () => {
    if (!isBusy.current) setDeleteOpen(false)
  }
  const openDelete = () => {
    if (isBusy.current) return
    setDeleteError(null)
    setDeleteOpen(true)
  }

  const question = (
    <View style={styles.group}>
      <SingleChoice<TargetRangeRowAnswer>
        question={t('pillar.healthNumbers.targetRange')}
        options={(['yes', 'no', 'not_sure'] as const).map((value) => ({ value, label: t(answerKeys[value]), testID: answerTestIds[value] }))}
        selected={answer}
        onSelect={(value) => {
          // Another answer now would look saved, and only the first one is.
          if (isBusy.current) return
          setChosen(value)
          setSaveError(false)
        }}
      />
      {saveError ? (
        <View accessible accessibilityLiveRegion="polite" testID="healthNumbers.imported.state.saveError">
          <AppText>{t('healthNumbers.saveError')}</AppText>
        </View>
      ) : null}
      <PrimaryButton
        label={t('common.save')}
        onPress={() => void save()}
        disabled={answer === null}
        accessibilityHint={answer === null ? t('healthNumbers.needAnswer') : undefined}
        testID="healthNumbers.imported.save"
      />
      {answer === null ? (
        <View testID="healthNumbers.imported.state.needAnswer" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <AppText variant="secondary">{t('healthNumbers.needAnswer')}</AppText>
        </View>
      ) : null}
    </View>
  )

  return (
    <>
      {isOpen ? (
        <View testID="healthNumbers.imported" style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
          <ScrollView testID="healthNumbers.imported.scroll" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
            <View style={styles.reading}>
              <View style={styles.header}>
                <View style={styles.backRow}>
                  <BackButton ref={backRef} onBack={back} testID="healthNumbers.imported.back" />
                </View>
                <AppText variant="title" ref={(view) => void (titleRef.current = view)} testID="healthNumbers.imported.title">
                  {t('healthNumbers.entry.bp.title')}
                </AppText>
              </View>
              {text ? (
                <>
                  <View accessible accessibilityLabel={spokenLines([text.spoken, when, source])} testID="healthNumbers.imported.reading">
                    {/* The unit may go to a second line: at 200% both don't fit on one. */}
                    <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.value, { color: themeColors.text }]}>
                      {text.shown.replace('\u00A0', ' ')}
                    </Text>
                    <AppText variant="secondary">{when}</AppText>
                    <AppText variant="secondary">{source}</AppText>
                  </View>
                  <View style={styles.lines}>
                    {dateKey(new Date(measuredAt)) === today ? (
                      <AppText testID="healthNumbers.imported.line.urgent">
                        {t('healthNumbers.safety.urgent', { emergencyNumber: emergencyNumberFor(onboardingServices.region) })}
                      </AppText>
                    ) : null}
                    <AppText testID="healthNumbers.imported.line.notChecked">{t('healthNumbers.imported.notChecked')}</AppText>
                    <AppText testID="healthNumbers.imported.line.doctor">{t('healthNumbers.safety.doctor')}</AppText>
                  </View>
                </>
              ) : (
                <>
                  <AppText testID="healthNumbers.imported.numbersElsewhere">{t('healthNumbers.list.numbersElsewhere')}</AppText>
                  <View accessible accessibilityLabel={spokenLines([when, source, status])} testID="healthNumbers.imported.reading">
                    <AppText variant="secondary">{when}</AppText>
                    <AppText variant="secondary">{source}</AppText>
                    <AppText variant="secondary">{status}</AppText>
                  </View>
                </>
              )}
            </View>
            {/* Nobody answers for a reading they can't see (ruling 6.1). */}
            {text ? question : null}
            <SecondaryButton ref={deleteRef} label={t('healthNumbers.edit.delete')} onPress={openDelete} testID="healthNumbers.imported.button.delete" />
          </ScrollView>
        </View>
      ) : null}

      <ConfirmDialog visible={isDiscardOpen && isOpen} onCancel={() => setDiscardOpen(false)} returnFocusRef={backRef} testID="healthNumbers.discard">
        <AppText variant="question">{t('healthNumbers.edit.discardTitle')}</AppText>
        <PrimaryButton label={t('healthNumbers.discard.keep')} onPress={() => setDiscardOpen(false)} testID="healthNumbers.discard.button.keep" />
        <SecondaryButton label={t('healthNumbers.discard.confirm')} onPress={discard} testID="healthNumbers.discard.button.confirm" />
      </ConfirmDialog>
      <ConfirmDialog visible={isDeleteOpen && isOpen} onCancel={keepReading} returnFocusRef={deleteRef} testID="healthNumbers.delete">
        <AppText variant="question">{t('healthNumbers.delete.title')}</AppText>
        <AppText>{t('healthNumbers.delete.bodyHealthApp')}</AppText>
        {deleteError ? <StatusMessage text={t('profile.weights.deleteError')} notice={deleteError} testID="healthNumbers.delete.state.error" /> : null}
        <PrimaryButton label={t('healthNumbers.delete.keep')} onPress={keepReading} testID="healthNumbers.delete.button.keep" />
        <SecondaryButton label={t('healthNumbers.delete.confirm')} onPress={() => void remove()} testID="healthNumbers.delete.button.confirm" />
      </ConfirmDialog>
    </>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
    gap: spacing.section,
  },
  reading: {
    gap: spacing.card,
  },
  header: {
    gap: spacing.item,
  },
  backRow: {
    flexDirection: 'row',
  },
  // Not a heading: the title is.
  value: {
    fontSize: 28,
    lineHeight: 36,
  },
  lines: {
    gap: spacing.item,
  },
  group: {
    gap: spacing.item,
  },
})
