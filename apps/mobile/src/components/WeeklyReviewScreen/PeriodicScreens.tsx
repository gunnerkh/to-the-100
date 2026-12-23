import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TextInput, View } from 'react-native'
import {
  maxFontSizeMultiplier,
  minTapTarget,
  purposeAnswerOptions,
  purposeStatementKeys,
  radius,
  reviewClosePeopleOptions,
  spacing,
  typography,
  who5AnswerOptions,
  who5StatementKeys,
} from '../../consts'
import { useOptionalWeeklyReview, useThemeColors, useTypedNumber } from '../../hooks'
import { AppText, TextLink } from '../OnboardingParts'
import { AnswerList } from './AnswerList'

type ItemProps = {
  index: number
  value: number | null
  onSelect: (value: number) => void
}

// 6.1 WHO-5: one statement per screen, official answer order (5 down to 0). Statement 1 shows the official
// instruction, 2-5 the time frame. "Need help?" sits in the same place on every screen and never reacts to answers.
export const Who5Question = ({ index, value, onSelect, onNeedHelp }: ItemProps & { onNeedHelp: () => void }) => {
  const { t } = useTranslation()
  const statementKey = who5StatementKeys[index] ?? who5StatementKeys[0]
  return (
    <>
      <AppText variant="secondary">{t(index === 0 ? 'weeklyReview.who5.instruction' : 'weeklyReview.who5.timeFrame')}</AppText>
      <AppText variant="question" testID={`weeklyReview.who5.statement${index + 1}`}>
        {t(statementKey)}
      </AppText>
      <AnswerList
        options={who5AnswerOptions.map((option) => ({ value: option.value, label: t(option.labelKey), testID: `weeklyReview.who5.answer.${option.value}` }))}
        selected={value}
        onSelect={onSelect}
      />
      <TextLink role="link" label={t('help.link')} onPress={onNeedHelp} testID="weeklyReview.who5.needHelp" />
    </>
  )
}

// 7. Purpose: two statements, "How true is this for you?", stored 1-4 only when both are answered.
export const PurposeQuestion = ({ index, value, onSelect, showIntro }: ItemProps & { showIntro: boolean }) => {
  const { t } = useTranslation()
  const statementKey = purposeStatementKeys[index] ?? purposeStatementKeys[0]
  return (
    <>
      {showIntro ? <AppText variant="secondary">{t('weeklyReview.quarterly.intro')}</AppText> : null}
      <AppText variant="question" testID={`weeklyReview.purpose.statement${index + 1}`}>
        {t(statementKey)}
      </AppText>
      <AppText variant="secondary">{t('weeklyReview.quarterly.purposeHelper')}</AppText>
      <AnswerList
        options={purposeAnswerOptions.map((option) => ({ value: option.value, label: t(option.labelKey), testID: `weeklyReview.purpose.answer.${option.value}` }))}
        selected={value}
        onSelect={onSelect}
      />
    </>
  )
}

type SingleProps = { value: number | null; onSelect: (value: number) => void; showIntro: boolean }

// "How many people could you count on if you had a problem?" (Dr. Fatima F4). 0 is a valid answer: no follow-up.
export const ClosePeopleQuestion = ({ value, onSelect, showIntro }: SingleProps) => {
  const { t } = useTranslation()
  return (
    <>
      {showIntro ? <AppText variant="secondary">{t('weeklyReview.quarterly.intro')}</AppText> : null}
      <AppText variant="question">{t('weeklyReview.quarterly.closePeople')}</AppText>
      <AnswerList
        options={reviewClosePeopleOptions.map((option) => ({ value: option.value, label: t(option.labelKey), testID: `weeklyReview.closePeople.answer.${option.id}` }))}
        selected={value}
        onSelect={onSelect}
      />
    </>
  )
}

export const GroupsQuestion = ({ value, onSelect, showIntro }: SingleProps) => {
  const { t } = useTranslation()
  return (
    <>
      {showIntro ? <AppText variant="secondary">{t('weeklyReview.quarterly.intro')}</AppText> : null}
      <AppText variant="question">{t('weeklyReview.quarterly.groups')}</AppText>
      <AnswerList
        options={[
          { value: 1, label: t('common.yes'), testID: 'weeklyReview.groups.answer.yes' },
          { value: 0, label: t('common.no'), testID: 'weeklyReview.groups.answer.no' },
        ]}
        selected={value}
        onSelect={onSelect}
      />
    </>
  )
}

export type MeasureQuestionProps = {
  kind: 'weight' | 'waist'
  unitLabel: string
  // "Hide weight numbers" (6.2): dots while typing, only "Saved" after; no number anywhere.
  hideNumbers: boolean
  saved: boolean
  showIntro: boolean
  // Called with the typed number (in the shown unit) when the field is left.
  onCommit: (value: number, typedAtEraseCount?: number) => void
}

// 6.2 weight and 7 waist: a number pad, no last value, no comparison, no BMI.
export const MeasureQuestion = ({ kind, unitLabel, hideNumbers, saved, showIntro, onCommit }: MeasureQuestionProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [typed, setTyped] = useState('')
  const eraseCountNow = useOptionalWeeklyReview()?.eraseCountNow
  const [openedAtEraseCount] = useState(() => eraseCountNow?.())
  // The phone can still send `onBlur` while a skipped screen closes.
  const isDropped = useRef(false)
  const commit = () => {
    if (isDropped.current) return
    const number = Number(typed.replace(',', '.'))
    if (typed.trim() !== '' && Number.isFinite(number) && number > 0) onCommit(number, openedAtEraseCount)
  }
  const drop = () => {
    isDropped.current = true
  }
  useTypedNumber({ save: commit, drop })
  const title = t(kind === 'weight' ? 'weeklyReview.weight.title' : 'weeklyReview.waist.title')
  return (
    <>
      {showIntro ? <AppText variant="secondary">{t('weeklyReview.quarterly.intro')}</AppText> : null}
      <AppText variant="question">{title}</AppText>
      <View style={styles.fieldRow}>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          onBlur={commit}
          onSubmitEditing={commit}
          keyboardType="decimal-pad"
          secureTextEntry={hideNumbers}
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          accessibilityLabel={`${title}, ${unitLabel}`}
          testID={`weeklyReview.${kind}.field`}
          style={[styles.field, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.surface }]}
        />
        <AppText>{unitLabel}</AppText>
      </View>
      {saved && hideNumbers ? (
        <View accessibilityLiveRegion="polite">
          <AppText variant="secondary">{t('common.saved')}</AppText>
        </View>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  field: {
    flex: 1,
    minHeight: minTapTarget + 4,
    borderWidth: 1,
    borderRadius: radius.button,
    paddingHorizontal: spacing.card,
    fontSize: typography.sectionTitle,
  },
})
