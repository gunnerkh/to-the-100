import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { useEntrySave, useOnboarding, useQuitPlan } from '../../hooks'
import { emptyTobacco, type TobaccoAnswers } from '../../onboardingAnswers'
import { isTobaccoAnswered } from '../../onboardingFlow'
import { tobaccoAnswersFrom } from '../../tobaccoEdit'
import { EntryFrame } from '../AreasToAddScreen'
import { AppText, PrimaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { SmokeAtHomeQuestion, TobaccoPerDayQuestion, TobaccoProductsQuestion, TobaccoQuestions, type TobaccoQuestionProps } from '../OnboardingSteps'

export type ProfileTobaccoEntryProps = {
  onSaved: () => void
  onBack: () => void
  onOpenPlan: () => void
}

// The tobacco answer in Me (profile 7.2, 7.3): the setup question, or with a quit plan running only what can change without
// touching the plan. Nothing here comments on the change.
export const ProfileTobaccoEntry = ({ onSaved, onBack, onOpenPlan }: ProfileTobaccoEntryProps) => {
  const { t } = useTranslation()
  const { tobacco: onThisPhone } = useOnboarding().answers
  const { row, today, saveFirstAnswer, editAnswer } = useQuitPlan()
  const { run, message, show, clear } = useEntrySave()
  const shown = row ? tobaccoAnswersFrom(row, onThisPhone, today) : emptyTobacco
  // What the person changed belongs to the answer it was changed from: when another phone's plan or answer comes in, the
  // screen shows that one.
  const rowKey = row ? JSON.stringify([row.status, row.quitDate, row.products, row.smokingAtHome, row.stoppedAgo]) : ''
  const [edited, setEdited] = useState<{ rowKey: string; tobacco: TobaccoAnswers } | null>(null)
  const answersIn = (current: typeof edited) => (current?.rowKey === rowKey ? current.tobacco : shown)
  const tobacco = answersIn(edited)

  const saveAnswer = () => {
    clear()
    run(async () => {
      if (!isTobaccoAnswered(tobacco)) {
        show(t('profile.tobacco.needAnswer'))
        return
      }
      if (await (row ? editAnswer({ row, shown, answers: tobacco }) : saveFirstAnswer(tobacco))) onSaved()
      else show(t('common.saveError'))
    })
  }

  const questionProps: TobaccoQuestionProps = {
    tobacco,
    onChange: (change) => {
      setEdited((current) => ({ rowKey, tobacco: change(answersIn(current)) }))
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
        <TextLink label={t('pillar.smokeFree.openQuit')} onPress={onOpenPlan} testID="me.tobacco.openPlan" />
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
