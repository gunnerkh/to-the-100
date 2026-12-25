import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import type { FocusRef } from '../../accessibilityFocus'
import { useReadOnShow, useThemeColors, type QuitPlanStopAnswer } from '../../hooks'
import type { QuitProduct } from '../../quitPlan'
import { AppModal } from '../AppModal'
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
  const [isSaving, setIsSaving] = useState(false)
  // The sheet stays mounted: each opening starts clean, and an answer from an earlier one changes nothing here.
  const opening = useRef(0)
  const [wasVisible, setWasVisible] = useState(visible)
  if (visible !== wasVisible) {
    setWasVisible(visible)
    setSaveError(false)
    setIsSaving(false)
  }
  useEffect(() => {
    if (visible) opening.current += 1
  }, [visible])
  useReadOnShow(saveError ? t('quitPlan.setup.saveError') : null)

  const answer = async (choice: QuitPlanStopAnswer) => {
    if (isSaving) return
    const answeredIn = opening.current
    setIsSaving(true)
    setSaveError(false)
    try {
      await onAnswer(choice)
    } catch {
      if (opening.current === answeredIn) setSaveError(true)
    } finally {
      if (opening.current === answeredIn) setIsSaving(false)
    }
  }

  return (
    <AppModal visible={visible} onRequestClose={onKeep} returnFocusRef={returnFocusRef}>
      <View testID="quit.stop" style={[styles.sheet, { backgroundColor: themeColors.background, borderColor: themeColors.divider }]}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.close}>
            <TextLink label={t('common.close')} onPress={onKeep} testID="quit.stop.close" />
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
          {saveError ? (
            <View accessibilityLiveRegion="polite" testID="quit.stop.error">
              <AppText>{t('quitPlan.setup.saveError')}</AppText>
            </View>
          ) : null}
          <SecondaryButton label={t('quitPlan.stop.keep')} onPress={onKeep} testID="quit.stop.keep" />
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
