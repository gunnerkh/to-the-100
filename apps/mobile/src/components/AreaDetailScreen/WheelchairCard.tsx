import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import { useEntrySave, useOnboarding, useThemeColors } from '../../hooks'
import { notSavedToast } from '../../notSavedToast'
import { AnswerButton, AppText, StatusMessage, TextLink } from '../OnboardingParts'
import type { OpenAreaLink } from './types'

export type WheelchairCardProps = {
  // Never `false`: steps count then.
  wheelchair: boolean | null
  onOpen: OpenAreaLink
}

const testID = 'area.detail.wheelchair'

// In place of Your next step while steps don't count for this person (pillar-detail 4.5).
export const WheelchairCard = ({ wheelchair, onOpen }: WheelchairCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  if (wheelchair === null) return <WheelchairQuestion />
  return (
    <View testID={testID} style={[styles.card, { backgroundColor: themeColors.card }]}>
      <AppText>{t('pillar.activity.wheelchair.notMeasured')}</AppText>
      <TextLink isFlush label={t('pillar.activity.wheelchair.change')} accessibilityLabel={t('pillar.activity.wheelchair.changeA11y')} onPress={() => onOpen({ to: 'wheelchairQuestion' })} testID={`${testID}.change`} />
    </View>
  )
}

// Nothing is picked before a tap, and nothing presses for an answer (Dr. Fatima, 31 Dec 2026).
const WheelchairQuestion = () => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { editProfile } = useOnboarding()
  const { run, message, show, clear } = useEntrySave()
  const question = t('onboarding.profile.wheelchair')

  const answer = (wheelchair: boolean) => {
    clear()
    run(async () => {
      try {
        if (!(await editProfile({ wheelchair }))) show(t('common.saveError'))
      } catch (error) {
        // The card goes when the score is off, so the reason is a toast.
        const refusedAs = healthSaveRefusalOf(error)
        if (refusedAs) notSavedToast.show(refusedAs)
        else show(t('common.saveError'))
      }
    })
  }

  return (
    <View testID={testID} style={[styles.card, { backgroundColor: themeColors.card }]}>
      <AppText variant="question">{question}</AppText>
      <AppText>{t('pillar.activity.wheelchair.line')}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={question} testID={`${testID}.answers`} style={styles.answers}>
        <AnswerButton label={t('common.yes')} isSelected={false} onPress={() => answer(true)} testID={`${testID}.answer.yes`} />
        <AnswerButton label={t('common.no')} isSelected={false} onPress={() => answer(false)} testID={`${testID}.answer.no`} />
      </View>
      {message ? <StatusMessage text={message.text} notice={message.notice} testID={`${testID}.error`} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  answers: {
    gap: spacing.item,
  },
})
