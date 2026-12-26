import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { View, type Text } from 'react-native'
import { purposeAnswerOptions, purposeStatementKeys, reviewClosePeopleOptions, who5AnswerOptions, who5StatementKeys } from '../../consts'
import { useOptionalWeeklyReview, useTypedNumber, useUnits, type EntryMessage } from '../../hooks'
import { emptyTypedMeasure, measureUnitFor, metricOf, type TypedMeasure } from '../../measureUnits'
import { MeasureInput } from '../MeasureField'
import { AppText, StatusMessage, TextLink, type QuestionVariant } from '../OnboardingParts'
import { EntryUnitChoice } from '../UnitChoice'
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

// The same questions stand on their own in Areas to add.
type PlaceProps = { questionVariant?: QuestionVariant; testIDPrefix?: string }

type PurposeQuestionProps = ItemProps & PlaceProps & { showIntro: boolean; questionRef?: RefObject<ComponentRef<typeof Text> | null> }

// 7. Purpose: two statements, "How true is this for you?", stored 1-4 only when both are answered.
export const PurposeQuestion = ({ index, value, onSelect, showIntro, questionRef, questionVariant = 'question', testIDPrefix = 'weeklyReview.purpose' }: PurposeQuestionProps) => {
  const { t } = useTranslation()
  const statementKey = purposeStatementKeys[index] ?? purposeStatementKeys[0]
  return (
    <>
      {showIntro ? <AppText variant="secondary">{t('weeklyReview.quarterly.intro')}</AppText> : null}
      <AppText variant={questionVariant} ref={questionRef} testID={`${testIDPrefix}.statement${index + 1}`}>
        {t(statementKey)}
      </AppText>
      <AppText variant="secondary">{t('weeklyReview.quarterly.purposeHelper')}</AppText>
      <AnswerList
        options={purposeAnswerOptions.map((option) => ({ value: option.value, label: t(option.labelKey), testID: `${testIDPrefix}.answer.${option.value}` }))}
        selected={value}
        onSelect={onSelect}
      />
    </>
  )
}

type SingleProps = PlaceProps & { value: number | null; onSelect: (value: number) => void; showIntro: boolean }

// "How many people could you count on if you had a problem?" (Dr. Fatima F4). 0 is a valid answer: no follow-up.
export const ClosePeopleQuestion = ({ value, onSelect, showIntro, questionVariant = 'question', testIDPrefix = 'weeklyReview.closePeople' }: SingleProps) => {
  const { t } = useTranslation()
  return (
    <>
      {showIntro ? <AppText variant="secondary">{t('weeklyReview.quarterly.intro')}</AppText> : null}
      <AppText variant={questionVariant}>{t('weeklyReview.quarterly.closePeople')}</AppText>
      <AnswerList
        options={reviewClosePeopleOptions.map((option) => ({ value: option.value, label: t(option.labelKey), testID: `${testIDPrefix}.answer.${option.id}` }))}
        selected={value}
        onSelect={onSelect}
      />
    </>
  )
}

export const GroupsQuestion = ({ value, onSelect, showIntro, questionVariant = 'question', testIDPrefix = 'weeklyReview.groups' }: SingleProps) => {
  const { t } = useTranslation()
  return (
    <>
      {showIntro ? <AppText variant="secondary">{t('weeklyReview.quarterly.intro')}</AppText> : null}
      <AppText variant={questionVariant}>{t('weeklyReview.quarterly.groups')}</AppText>
      <AnswerList
        options={[
          { value: 1, label: t('common.yes'), testID: `${testIDPrefix}.answer.yes` },
          { value: 0, label: t('common.no'), testID: `${testIDPrefix}.answer.no` },
        ]}
        selected={value}
        onSelect={onSelect}
      />
    </>
  )
}

export type CommittedMeasure = {
  typed: TypedMeasure
  // In kg or cm.
  metric: number
  typedAtEraseCount?: number
  // The same number in another unit: it replaces the one just saved, so it isn't compared with that.
  isUnitCorrection: boolean
}

export type MeasureQuestionProps = {
  kind: 'weight' | 'waist'
  // "Hide weight numbers" (6.2): dots while typing, only "Saved" after; no number anywhere.
  hideNumbers: boolean
  saved: boolean
  showIntro: boolean
  // Called when the field is left, and again when the unit of a saved number changes.
  onCommit: (number: CommittedMeasure) => void
  // Why Continue stayed here: the number can't be right.
  refusal: EntryMessage | null
  onEdit: () => void
}

// 6.2 weight and 7 waist: a number pad, no last value, no comparison, no BMI.
export const MeasureQuestion = ({ kind, hideNumbers, saved, showIntro, onCommit, refusal, onEdit }: MeasureQuestionProps) => {
  const { t } = useTranslation()
  const unit = measureUnitFor(kind, useUnits())
  const [typed, setTyped] = useState<TypedMeasure>(emptyTypedMeasure)
  const eraseCountNow = useOptionalWeeklyReview()?.eraseCountNow
  // A number typed before a health erase is dropped, one typed after it is saved.
  const typedAtEraseCount = useRef<number | undefined>(undefined)
  // The phone can still send `onBlur` while a skipped screen closes.
  const isDropped = useRef(false)
  const commit = (isUnitCorrection = false) => {
    if (isDropped.current) return
    // Only an empty field passes: 0 or a lone "." is refused by the check, with its message.
    if (typed.main !== '') onCommit({ typed, metric: metricOf(typed, unit), typedAtEraseCount: typedAtEraseCount.current, isUnitCorrection })
  }
  const drop = () => {
    isDropped.current = true
  }
  useTypedNumber({ save: () => commit(), drop })
  // The typed number stays, in the new unit (language-and-units.md 3, rule 5).
  const changeUnit = () => {
    onEdit()
    if (saved) commit(true)
  }
  const latestChangeUnit = useRef(changeUnit)
  latestChangeUnit.current = changeUnit
  const seenUnit = useRef(unit)
  useEffect(() => {
    if (seenUnit.current === unit) return
    seenUnit.current = unit
    latestChangeUnit.current()
  }, [unit])
  const title = t(kind === 'weight' ? 'weeklyReview.weight.title' : 'weeklyReview.waist.title')
  return (
    <>
      {showIntro ? <AppText variant="secondary">{t('weeklyReview.quarterly.intro')}</AppText> : null}
      <AppText variant="question">{title}</AppText>
      <MeasureInput
        label={title}
        unit={unit}
        typed={typed}
        onChange={(next) => {
          setTyped(next)
          typedAtEraseCount.current = eraseCountNow?.()
          onEdit()
        }}
        onLeave={() => commit()}
        isHidden={hideNumbers}
        isOutlined={refusal !== null}
        testID={`weeklyReview.${kind}.field`}
      />
      {refusal ? <StatusMessage text={refusal.text} notice={refusal.notice} testID={`weeklyReview.${kind}.refused`} /> : null}
      {saved && hideNumbers ? (
        <View accessibilityLiveRegion="polite">
          <AppText variant="secondary">{t('common.saved')}</AppText>
        </View>
      ) : null}
      <EntryUnitChoice kind={kind} />
    </>
  )
}
