import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal, ScrollView, StyleSheet, View } from 'react-native'
import { backdropColor, radius, spacing } from '../../consts'
import { useReadOnShow, useThemeColors, type QuitPlanStopAnswer } from '../../hooks'
import type { QuitProduct } from '../../quitPlan'
import { AppText, PrimaryButton, SecondaryButton, TextLink } from '../OnboardingParts'
import { ChoiceRow } from './ChoiceRow'

export type StopPlanSheetProps = {
  // Ahead and day 1: "Stop the plan" / "Keep my plan". Day 2 and on: the question (quit-plan 6.2).
  asksQuestion: boolean
  product: QuitProduct
  // The quit date, already formatted, for "Your quit date stays {date}."
  quitDate: string
  onAnswer: (answer: QuitPlanStopAnswer) => Promise<void>
  onKeep: () => void
}

// Stop your quit plan? (6.2). Close and the system back are "keep". Neither answer is judged: no change of tone. No
// slide (reduced motion), and the content scrolls at large text sizes with each button full width.
export const StopPlanSheet = ({ asksQuestion, product, quitDate, onAnswer, onKeep }: StopPlanSheetProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [saveError, setSaveError] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  useReadOnShow(saveError ? t('quitPlan.setup.saveError') : null)

  const answer = async (choice: QuitPlanStopAnswer) => {
    if (isSaving) return
    setIsSaving(true)
    setSaveError(false)
    try {
      await onAnswer(choice)
    } catch {
      setSaveError(true)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal transparent visible animationType="none" onRequestClose={onKeep}>
      <View style={styles.backdrop}>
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
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: backdropColor,
  },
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
