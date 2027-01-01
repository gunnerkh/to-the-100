import type { TranslationKey } from '@tothe100/core-i18n'
import { currentScoringConfig, type PillarId } from '@tothe100/core-scoring'
import { useRef, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View, type ViewInstance } from 'react-native'
import type { AreaAction, CheckInHelper, HealthNumberId, NextStep } from '../../areaDetail'
import type { AreaLink } from '../../areaLink'
import type { EntryQuestion } from '../../areasToAdd'
import { clockTimeLabel, dayStartTimeLabel } from '../../checkInAnswers'
import type { FocusIdea } from '../../consts'
import { radius, spacing } from '../../consts'
import { connectHealthLabelKeys, healthScreenFor } from '../../healthAccess'
import { useOnboarding, useThemeColors, type ActionError } from '../../hooks'
import { ActionErrorMessage } from '../ActionErrorMessage'
import { AppText, PrimaryButton, TextLink } from '../OnboardingParts'
import type { OpenAreaLink, OpenHealthScreen } from './types'

const actionLabelKeys: Record<AreaAction, TranslationKey> = {
  checkIn: 'home.startCheckIn',
  checkSettings: 'home.checkSettings',
  addNow: 'pillar.detail.addNow',
  addReading: 'pillar.healthNumbers.addReading',
  startQuit: 'pillar.smokeFree.startQuit',
  openQuit: 'pillar.smokeFree.openQuit',
}

const actionTestIDs: Record<AreaAction, string> = {
  checkIn: 'area.detail.nextStep.startCheckIn',
  checkSettings: 'area.detail.nextStep.checkSettings',
  addNow: 'area.detail.nextStep.addNow',
  addReading: 'area.detail.nextStep.addReading',
  startQuit: 'area.detail.nextStep.startQuit',
  openQuit: 'area.detail.nextStep.openQuit',
}

export type ActionTarget = { number?: HealthNumberId; question?: EntryQuestion }

// Null: no button or link shows here for the action; the texts around it stay. "Check settings" depends on the phone:
// `healthScreenFor`.
export const linkForAction = (action: AreaAction, { number, question }: ActionTarget = {}): AreaLink | null => {
  switch (action) {
    case 'checkIn':
      return { to: 'checkIn' }
    case 'startQuit':
      return { to: 'quitSetup' }
    case 'openQuit':
      return { to: 'quitPlan' }
    case 'addReading':
      return { to: 'healthNumberEntry', number: number ?? null }
    case 'addNow':
      return question ? { to: 'addQuestion', question } : null
    case 'checkSettings':
      return null
  }
}

const titleKeyFor = (kind: NextStep['kind']): TranslationKey => {
  if (kind === 'scoreOff') return 'pillar.detail.scoreOffTitle'
  if (kind === 'scorePaused') return 'pillar.detail.scorePausedTitle'
  return 'pillar.detail.nextStepTitle'
}

export type NextStepCardProps = {
  step: NextStep
  pillar: PillarId
  area: string
  // From localeFor: the day-start {time} follows the phone's region ("04:00" on a GB phone, "4:00 AM" on a US one; RF-108).
  locale: string
  onOpen: OpenAreaLink
  onOpenHealth: OpenHealthScreen
  onMakeFocus: (idea: FocusIdea) => void
  // "Make it my focus": focus comes back here from the sheet it can open.
  makeFocusRef?: Ref<ViewInstance>
  errorMessage?: ActionError['message']
}

// Slot D (section 5): the first card on the screen, and the only place a primary button can be.
export const NextStepCard = ({ step, pillar, area, locale, onOpen, onOpenHealth, onMakeFocus, makeFocusRef, errorMessage = null }: NextStepCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { healthLink, services } = useOnboarding()
  const healthRef = useRef<ViewInstance>(null)

  const button = (action: AreaAction, target: ActionTarget = {}, label?: string) => {
    if (action === 'checkSettings') {
      const to = healthScreenFor(healthLink)
      if (!to) return null
      const isConnect = to === 'connectHealth'
      return (
        <View style={styles.button}>
          <PrimaryButton
            ref={healthRef}
            label={t(isConnect ? connectHealthLabelKeys[services.healthAdapter.platform] : actionLabelKeys.checkSettings)}
            onPress={() => onOpenHealth(to, healthRef)}
            testID={isConnect ? 'area.detail.nextStep.connectHealth' : actionTestIDs.checkSettings}
          />
        </View>
      )
    }
    const link = linkForAction(action, target)
    if (!link) return null
    return (
      <View style={styles.button}>
        <PrimaryButton
          label={t(actionLabelKeys[action])}
          accessibilityLabel={label}
          onPress={() => onOpen(link)}
          testID={actionTestIDs[action]}
        />
      </View>
    )
  }

  const checkInHelper = (helper: CheckInHelper) => {
    if (helper === 'doneToday') return <AppText variant="secondary">{t('pillar.detail.buildingDoneToday')}</AppText>
    if (helper !== 'later') return null
    const time = clockTimeLabel(locale, currentScoringConfig.checkIn.morningUntil)
    return <AppText variant="secondary">{t(pillar === 'alcohol' ? 'pillar.alcohol.buildingLater' : 'pillar.food.buildingLater', { time })}</AppText>
  }

  const body = (() => {
    switch (step.kind) {
      case 'scoreOff':
        return (
          <>
            <AppText>{t('pillar.detail.scoreOffBody')}</AppText>
            <TextLink isFlush label={t('pillar.detail.scoreOffTurnOn')} onPress={() => onOpen({ to: 'scoreConsent' })} testID="area.detail.nextStep.turnOn" />
          </>
        )
      case 'scorePaused':
        return (
          <>
            <AppText>{t('pillar.detail.scorePausedBody')}</AppText>
            <TextLink isFlush label={t('pillar.detail.scorePausedSeeWhy')} onPress={() => onOpen({ to: 'scoreConsent' })} testID="area.detail.nextStep.seeWhy" />
          </>
        )
      case 'add': {
        const number = step.number ? t(`pillar.healthNumbers.${step.number}.name`) : null
        const params = step.number && step.number !== 'bloodPressure' ? { number: t(`pillar.healthNumbers.${step.number}.nameInSentence`) } : {}
        return (
          <>
            <AppText>{t(step.lineKey, params)}</AppText>
            {step.action !== 'addReading' ? <AppText variant="secondary">{t('pillar.detail.addHelper')}</AppText> : null}
            {checkInHelper(step.helper ?? null)}
            {step.action ? button(step.action, step, number ? t('pillar.healthNumbers.addReadingA11y', { number }) : undefined) : null}
          </>
        )
      }
      case 'building':
        return (
          <>
            <AppText>
              {t('pillar.detail.buildingLine', {
                progress: t('pillar.detail.progress', { ...step.progress }),
                area,
                need: step.progress.need,
                unit: step.progress.unit,
              })}
            </AppText>
            {step.helper === 'auto' ? (
              <AppText variant="secondary">{t('pillar.detail.buildingAuto')}</AppText>
            ) : step.helper === 'weekly' ? (
              <AppText variant="secondary">{t('pillar.detail.buildingWeekly')}</AppText>
            ) : (
              checkInHelper(step.helper)
            )}
            {step.action ? button(step.action, step) : null}
          </>
        )
      case 'saved':
        return (
          <View testID="area.detail.nextStep.saved">
            <AppText>{t(step.lineKey)}</AppText>
          </View>
        )
      case 'focus':
        return (
          <View testID="area.detail.nextStep.isFocus" style={styles.lines}>
            <AppText variant="secondary">{t('home.focus.titleNone')}</AppText>
            <AppText>{t(step.actionKey)}</AppText>
            <AppText variant="secondary">{t('home.focus.days', { done: step.daysDone, target: step.target })}</AppText>
            <TextLink isFlush label={t('pillar.detail.seeFocus')} onPress={() => onOpen({ to: 'focusDetail' })} testID="area.detail.nextStep.seeFocus" />
          </View>
        )
      // No link: "See your focus" is for this week's.
      case 'nextFocus':
        return (
          <View testID="area.detail.nextStep.nextFocus" style={styles.lines}>
            <AppText variant="secondary">{t('weeklyReview.focus.title')}</AppText>
            <AppText>{t(step.actionKey)}</AppText>
            <AppText variant="secondary">{t('home.focus.startsTomorrow')}</AppText>
          </View>
        )
      // Nothing to add beside it, even with a part missing: that part has its own link under "What counts" (5, rule 2).
      case 'allPoints':
        return (
          <View testID="area.detail.nextStep.allPoints">
            <AppText>{t('pillar.detail.allPoints', { points: step.points })}</AppText>
          </View>
        )
      case 'idea': {
        const action = t(step.idea.labelKey)
        return (
          <>
            <AppText>{action}</AppText>
            <View style={styles.button}>
              <PrimaryButton
                ref={makeFocusRef}
                label={t('common.makeItMyFocus')}
                accessibilityLabel={t('pillar.detail.makeFocusA11y', { action })}
                onPress={() => onMakeFocus(step.idea)}
                testID="area.detail.nextStep.makeFocus"
              />
            </View>
            <ActionErrorMessage message={errorMessage} testID="area.detail.nextStep.error" />
          </>
        )
      }
      case 'info':
        return (
          <>
            <AppText>{t(step.lineKey, { time: dayStartTimeLabel(locale), ...step.params })}</AppText>
            {step.action ? button(step.action) : null}
          </>
        )
      case 'nothing':
        return <AppText>{t('pillar.detail.nothingToChange')}</AppText>
    }
  })()

  return (
    <View testID="area.detail.nextStep" style={[styles.card, { backgroundColor: themeColors.card }]}>
      <AppText variant="question">
        {t(titleKeyFor(step.kind))}
      </AppText>
      {body}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  // 14 between the text and the button, as drawn.
  button: {
    marginTop: 14 - spacing.item,
  },
  lines: {
    gap: spacing.item,
  },
})
