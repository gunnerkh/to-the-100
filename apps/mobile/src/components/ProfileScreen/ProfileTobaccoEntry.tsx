import { healthSaveRefusalOf, type HealthSaveRefusal } from '@tothe100/platform-storage'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { useCheckIn, useEntrySave, useOnboarding, useQuitPlan } from '../../hooks'
import { emptyTobacco, type TobaccoAnswers } from '../../onboardingAnswers'
import { isTobaccoAnswered } from '../../onboardingFlow'
import { tobaccoAnswersFrom } from '../../tobaccoEdit'
import { EntryFrame } from '../AreasToAddScreen/EntryFrame'
import { AppText, PrimaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { SmokeAtHomeQuestion, TobaccoPerDayQuestion, TobaccoProductsQuestion, TobaccoQuestions, type TobaccoQuestionProps } from '../OnboardingSteps'

export type ProfileTobaccoEntryProps = {
  onSaved: () => void
  // The agreement refused the save: the page closes, and the toast says why.
  onRefused: (refusedAs: HealthSaveRefusal) => void
  onBack: () => void
  onOpenPlan: () => void
}

// The tobacco answer in Me (profile 7.2, 7.3): the setup question, or with a quit plan running only what can change without
// touching the plan. `/add/tobacco` shows it too, for an answer that is too old to count (RF-285). Nothing here comments on
// the change.
export const ProfileTobaccoEntry = ({ onSaved, onRefused, onBack, onOpenPlan }: ProfileTobaccoEntryProps) => {
  const { t } = useTranslation()
  const { tobacco: onThisPhone } = useOnboarding().answers
  const { row, today, saveFirstAnswer, editAnswer } = useQuitPlan()
  const { setupDay } = useCheckIn()
  const { run, message, show, clear } = useEntrySave()
  // What the person changed belongs to the answer it was changed from: when another phone's plan or answer comes in, the
  // screen shows that one. Its day too: "When did you stop?" is filled in again once the same answer was given again there.
  const rowKey = row ? JSON.stringify([row.status, row.quitDate, row.products, row.smokingAtHome, row.stoppedAgo, row.answeredOn]) : ''
  const [edited, setEdited] = useState<{ rowKey: string; shown: TobaccoAnswers; tobacco: TobaccoAnswers } | null>(null)
  // An edit keeps what the page showed when it began. On a new day "When did you stop?" can be worked out differently, and
  // that is not a change the person made: the exact quit date would be lost.
  const pageIn = (current: typeof edited) => {
    if (current?.rowKey === rowKey) return current
    const saved = row ? tobaccoAnswersFrom(row, onThisPhone, today, setupDay) : emptyTobacco
    return { rowKey, shown: saved, tobacco: saved }
  }
  const { shown, tobacco } = pageIn(edited)

  const saveAnswer = () => {
    clear()
    run(async () => {
      if (!isTobaccoAnswered(tobacco)) {
        show(t('profile.tobacco.needAnswer'))
        return
      }
      try {
        if (await (row ? editAnswer({ row, shown, answers: tobacco, setupDay }) : saveFirstAnswer(tobacco))) onSaved()
        else show(t('common.saveError'))
      } catch (error) {
        const refusedAs = healthSaveRefusalOf(error)
        if (refusedAs) onRefused(refusedAs)
        else show(t('common.saveError'))
      }
    })
  }

  const questionProps: TobaccoQuestionProps = {
    tobacco,
    onChange: (change) => {
      setEdited((current) => {
        const page = pageIn(current)
        return { ...page, tobacco: change(page.tobacco) }
      })
      clear()
    },
    testIDPrefix: 'me.tobacco',
  }

  return (
    <EntryFrame
      testID="me.tobacco"
      backTestID="me.tobacco.back"
      onBack={onBack}
      footer={
        <>
          {message ? <StatusMessage text={message.text} notice={message.notice} testID="me.tobacco.error" /> : null}
          <PrimaryButton label={t('common.save')} onPress={saveAnswer} testID="me.tobacco.save" />
        </>
      }
    >
      {row?.status === 'quitting' ? (
        <PlanQuestions onOpenPlan={onOpenPlan} {...questionProps} />
      ) : (
        <>
          <AppText variant="title">{t('onboarding.tobacco.title')}</AppText>
          <TobaccoQuestions hasQuitOffer={false} {...questionProps} />
        </>
      )}
    </EntryFrame>
  )
}

const PlanQuestions = ({ onOpenPlan, ...questionProps }: TobaccoQuestionProps & { onOpenPlan: () => void }) => {
  const { t } = useTranslation()
  const isAfterQuitDate = useQuitPlan().phase?.kind === 'dayN'
  return (
    <>
      <AppText variant="title">{t('profile.tobacco.row')}</AppText>
      <View style={styles.group}>
        <AppText>{t('profile.tobacco.planRunning')}</AppText>
        <TextLink isFlush label={t('pillar.smokeFree.openQuit')} onPress={onOpenPlan} testID="me.tobacco.openPlan" />
      </View>
      <View style={styles.group}>
        <TobaccoProductsQuestion question={t('profile.tobacco.quitting')} {...questionProps} />
        {/* Always there from the day after the quit date, never as an answer to a tap (ruling 5.1). */}
        {isAfterQuitDate ? (
          <AppText variant="secondary" testID="me.tobacco.newDate">
            {t('profile.tobacco.newDate')}
          </AppText>
        ) : null}
      </View>
      {isAfterQuitDate ? null : <TobaccoPerDayQuestion {...questionProps} />}
      <SmokeAtHomeQuestion {...questionProps} />
    </>
  )
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.item,
  },
})
