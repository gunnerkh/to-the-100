import type { TranslationKey } from '@tothe100/core-i18n'
import { useRef, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View, type ViewInstance } from 'react-native'
import type { AreaAction, HealthNumberId, NextStep } from '../../areaDetail'
import { dayStartTimeLabel } from '../../checkInAnswers'
import type { FocusIdea } from '../../consts'
import { radius, spacing } from '../../consts'
import { connectHealthLabelKeys } from '../../healthAccess'
import { useOnboarding, useThemeColors } from '../../hooks'
import { AppText, PrimaryButton, TextLink } from '../OnboardingParts'
import type { AreaLink, OpenAreaLink, OpenConnectStep } from './types'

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

// Null: the screen behind the action is not built yet (Areas to add, Connected data), so no button or link shows. The
// texts around it stay.
export const linkForAction = (action: AreaAction, number: HealthNumberId | null = null): AreaLink | null => {
  switch (action) {
    case 'checkIn':
      return { to: 'checkIn' }
    case 'startQuit':
      return { to: 'quitSetup' }
    case 'openQuit':
      return { to: 'quitPlan' }
    case 'addReading':
      return { to: 'healthNumberEntry', number }
    case 'addNow':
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
  area: string
  // From localeFor: the day-start {time} follows the phone's region ("04:00" on a GB phone, "4:00 AM" on a US one; RF-108).
  locale: string
  onOpen: OpenAreaLink
  onConnectHealth: OpenConnectStep
  onMakeFocus: (idea: FocusIdea) => void
  // "Make it my focus": focus comes back here from the sheet it can open.
  makeFocusRef?: Ref<ViewInstance>
}

// Slot D (section 5): the first card on the screen, and the only place a primary button can be.
export const NextStepCard = ({ step, area, locale, onOpen, onConnectHealth, onMakeFocus, makeFocusRef }: NextStepCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { healthLink, services } = useOnboarding()
  const connectRef = useRef<ViewInstance>(null)

  const button = (action: AreaAction, label?: string, number: HealthNumberId | null = null) => {
    if (action === 'checkSettings' && healthLink === 'notConnected') {
      return (
        <View style={styles.button}>
          <PrimaryButton
            ref={connectRef}
            label={t(connectHealthLabelKeys[services.healthAdapter.platform])}
            onPress={() => onConnectHealth(connectRef)}
            testID="area.detail.nextStep.connectHealth"
          />
        </View>
      )
    }
    const link = linkForAction(action, number)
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

  // All points of what counts so far, and a part is still missing: a text link, not the primary button.
  const addPartLink = (action: AreaAction) => {
    if (action === 'checkSettings' && healthLink === 'notConnected') {
      return (
        <TextLink
          ref={connectRef}
          isFlush
          label={t(connectHealthLabelKeys[services.healthAdapter.platform])}
          onPress={() => onConnectHealth(connectRef)}
          testID="area.detail.nextStep.connectHealth"
        />
      )
    }
    const link = linkForAction(action)
    if (!link) return null
    return <TextLink isFlush label={t('pillar.detail.addNow')} onPress={() => onOpen(link)} testID="area.detail.nextStep.addNow" />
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
            {button(step.action, number ? t('pillar.healthNumbers.addReadingA11y', { number }) : undefined, step.number ?? null)}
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
            {step.helper === 'doneToday' ? <AppText variant="secondary">{t('pillar.detail.buildingDoneToday')}</AppText> : null}
            {step.helper === 'auto' ? <AppText variant="secondary">{t('pillar.detail.buildingAuto')}</AppText> : null}
            {step.action ? button(step.action) : null}
          </>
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
      case 'allPoints':
        return (
          <View testID="area.detail.nextStep.allPoints" style={styles.lines}>
            <AppText>{t('pillar.detail.allPoints', { points: step.points })}</AppText>
            {step.addPart ? addPartLink(step.addPart) : null}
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
      <AppText variant="question">{t(titleKeyFor(step.kind))}</AppText>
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
