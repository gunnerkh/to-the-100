import { healthSaveRefusalOf, type HealthSaveRefusal } from '@tothe100/platform-storage'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import type { FocusRef } from '../../accessibilityFocus'
import { newNotice, useReadOnShow, useThemeColors, type QuitPlanStopAnswer } from '../../hooks'
import { notSavedToast } from '../../notSavedToast'
import type { QuitProduct } from '../../quitPlan'
import { AppModal } from '../AppModal'
import { NotSavedLine, type RefusedSave } from '../NotSaved'
import { AppText, PrimaryButton, SecondaryButton, TextLink } from '../OnboardingParts'
import { ChoiceRow } from './ChoiceRow'

export type StopPlanSheetProps = {
  visible: boolean
  // Ahead and day 1: "Stop the plan" / "Keep my plan". Day 2 and on: the question (quit-plan 6.2).
  asksQuestion: boolean
  product: QuitProduct
  // The quit date, already formatted, for "Your quit date stays {date}."
  quitDate: string
  onAnswer: (answer: QuitPlanStopAnswer) => Promise<void>
  onKeep: () => void
  // "Stop my plan".
  returnFocusRef: FocusRef
}

// Stop your quit plan? (6.2). Close and the system back are "keep". Neither answer is judged: no change of tone. No
// slide (reduced motion), and the content scrolls at large text sizes with each button full width.
export const StopPlanSheet = ({ visible, asksQuestion, product, quitDate, onAnswer, onKeep, returnFocusRef }: StopPlanSheetProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [saveError, setSaveError] = useState(false)
  // Only for "Yes, keep my quit date": it saves a new answer, so it needs the agreement. Stopping never does (RF-250).
  const [refused, setRefused] = useState<RefusedSave | null>(null)
  // What the line says while it is there, for when the window goes by itself.
  const lineShown = useRef<HealthSaveRefusal | null>(null)
  // A ref: two taps in the same moment both see the old state. After a save it stays set until the next opening.
  const isSaving = useRef(false)
  // The sheet stays mounted: each opening starts clean, and an answer that comes after it closed changes and says nothing.
  const opening = useRef(0)
  const [wasVisible, setWasVisible] = useState(visible)
  if (visible !== wasVisible) {
    setWasVisible(visible)
    setSaveError(false)
    setRefused(null)
  }
  useEffect(() => {
    opening.current += 1
    isSaving.current = false
    // The plan was stopped elsewhere too, perhaps before the line was read.
    if (!visible && lineShown.current) notSavedToast.show(lineShown.current)
    lineShown.current = null
  }, [visible])
  const keep = () => {
    lineShown.current = null
    onKeep()
  }
  useReadOnShow(saveError ? t('quitPlan.setup.saveError') : null)

  const answer = async (choice: QuitPlanStopAnswer) => {
    if (isSaving.current) return
    const answeredIn = opening.current
    isSaving.current = true
    lineShown.current = null
    setSaveError(false)
    setRefused(null)
    try {
      await onAnswer(choice)
    } catch (error) {
      const refusedAs = choice === 'keepQuitDate' ? healthSaveRefusalOf(error) : null
      if (opening.current !== answeredIn) {
        // Closed while it was saved: the person would think the quit date is kept.
        if (refusedAs) notSavedToast.show(refusedAs)
        return
      }
      isSaving.current = false
      lineShown.current = refusedAs
      if (refusedAs) setRefused({ refusedAs, notice: newNotice() })
      else setSaveError(true)
    }
  }

  return (
    <AppModal visible={visible} onRequestClose={keep} returnFocusRef={returnFocusRef}>
      <View testID="quit.stop" style={[styles.sheet, { backgroundColor: themeColors.background, borderColor: themeColors.divider }]}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.close}>
            <TextLink label={t('common.close')} onPress={keep} testID="quit.stop.close" />
          </View>
          <AppText variant="question" accessibilityRole="header">
            {t('quitPlan.stop.title')}
          </AppText>
          {asksQuestion ? (
            <>
              <AppText>{t('quitPlan.stop.question', { product })}</AppText>
              <ChoiceRow
                role="button"
                label={t('quitPlan.stop.yes')}
                detail={t('quitPlan.stop.yesHelper', { date: quitDate })}
                onPress={() => void answer('keepQuitDate')}
                testID="quit.stop.answer.yes"
              />
              <ChoiceRow
                role="button"
                label={t('quitPlan.stop.no')}
                detail={t('quitPlan.stop.noHelper')}
                onPress={() => void answer('removeQuitDate')}
                testID="quit.stop.answer.no"
              />
            </>
          ) : (
            <>
              <AppText>{t('quitPlan.stop.body', { product })}</AppText>
              <PrimaryButton label={t('quitPlan.stop.confirm')} onPress={() => void answer('stop')} testID="quit.stop.confirm" />
            </>
          )}
          {refused ? <NotSavedLine refused={refused} /> : null}
          {saveError ? (
            <View accessibilityLiveRegion="polite" testID="quit.stop.error">
              <AppText>{t('quitPlan.setup.saveError')}</AppText>
            </View>
          ) : null}
          <SecondaryButton label={t('quitPlan.stop.keep')} onPress={keep} testID="quit.stop.keep" />
        </ScrollView>
      </View>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: '100%',
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    borderWidth: 1,
  },
  content: {
    padding: spacing.card,
    gap: spacing.item,
  },
  close: {
    alignItems: 'flex-end',
  },
})
