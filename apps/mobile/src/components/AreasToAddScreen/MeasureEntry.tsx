import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Keyboard, type ViewInstance } from 'react-native'
import type { MeasureKind } from '../../consts'
import { enteredInUnit, metricOfEntered, shownInUnit, type EnteredMeasure } from '../../enteredMeasure'
import { useAreasToAdd, useEntrySave, useOnboarding, useUnits, useWeeklyReview } from '../../hooks'
import { emptyTypedMeasure, hasNumber, measureText, measureUnitFor, typedFrom, unitLabelKeys } from '../../measureUnits'
import { healthNumbersToast } from '../HealthNumbers'
import { MeasureInput } from '../MeasureField'
import { AppText } from '../OnboardingParts'
import { EntryUnitChoice } from '../UnitChoice'
import { ValueCheckDialog } from '../ValueCheckDialog'
import { EntryFooter, EntryStatus } from './EntryFooter'
import { EntryFrame } from './EntryFrame'
import type { EntryProps } from './types'

const titleKeys = { height: 'onboarding.profile.height', weight: 'weeklyReview.weight.title', waist: 'weeklyReview.waist.title' } as const
const refusedKeys = { height: 'valueCheck.heightRefused', weight: 'valueCheck.weightRefused', waist: 'valueCheck.waistRefused' } as const

export type MeasureEntryProps = EntryProps & {
  kind: MeasureKind
  // Without the agreement nothing shows. The window stays mounted, closed (AppModal).
  isShown: boolean
}

// One height, weight or waist, in the units in use (profile 5). Save: an empty field, then a refused number, then "Is this
// right?", then saved.
export const MeasureEntry = ({ kind, isShown, onSaved, onRefused, onBack }: MeasureEntryProps) => {
  const { t, i18n } = useTranslation()
  const { save } = useAreasToAdd()
  const { answers } = useOnboarding()
  const { eraseCountNow } = useWeeklyReview()
  const { run, message, show, clear } = useEntrySave()
  const { heightCm, hideWeight } = answers.profile
  const isHidden = hideWeight && kind !== 'height'
  // A weight is always a new one. The height is a fact to correct.
  const savedMetric = kind === 'height' ? heightCm : null
  const unit = measureUnitFor(kind, useUnits())
  // Null until the person types: until then the field shows the saved number, converted when the unit changes. A typed
  // weight or waist keeps its digits, a typed height is converted too (language-and-units.md 3, rule 5).
  const [edited, setEdited] = useState<EnteredMeasure | null>(null)
  const untouched = savedMetric === null ? emptyTypedMeasure : typedFrom(savedMetric, unit, i18n.language)
  const typed = edited === null ? untouched : shownInUnit(edited, unit, i18n.language)
  const [isRefused, setRefused] = useState(false)
  const [asked, setAsked] = useState<number | null>(null)
  const [isAsking, setAsking] = useState(false)
  // A number typed before a health erase is dropped, one typed after it is saved.
  const typedAtEraseCount = useRef(eraseCountNow())
  const saveRef = useRef<ViewInstance | null>(null)
  const [seenUnit, setSeenUnit] = useState(unit)
  // Another unit: what the line under the field says is no longer about this number.
  if (seenUnit !== unit) {
    setSeenUnit(unit)
    if (edited) setEdited(enteredInUnit(kind, edited, unit))
    setRefused(false)
    clear()
  }

  // The screen goes with its window: the focus must not come back here.
  const leaveSaved = () => {
    saveRef.current = null
    if (isHidden) healthNumbersToast.show('common.saved')
    onSaved()
  }

  const saveNumber = (value: number, isConfirmed: boolean) =>
    run(async () => {
      const result = await save.measure(kind, value, { isConfirmed, typedAtEraseCount: typedAtEraseCount.current }).catch((error: unknown) => {
        const refusedAs = healthSaveRefusalOf(error)
        if (!refusedAs) return 'failed' as const
        // As after a save: the page goes with its window.
        saveRef.current = null
        onRefused(refusedAs)
        return null
      })
      if (result === null) return
      setRefused(result === 'refused')
      if (result === 'saved') leaveSaved()
      else if (result === 'ask') {
        Keyboard.dismiss()
        setAsked(value)
        setAsking(true)
      } else show(result === 'refused' ? t(refusedKeys[kind], { unit: t(unitLabelKeys[unit]) }) : t('common.saveError'))
    })

  const pressSave = () => {
    clear()
    if (!hasNumber(typed, unit)) show(t('profile.needValue'))
    // Not typed: the saved number itself, not what it was rounded to for the screen.
    else saveNumber(edited === null && savedMetric !== null ? savedMetric : metricOfEntered(edited ?? { typed, unit }), false)
  }

  const confirm = () => {
    setAsking(false)
    if (asked !== null) saveNumber(asked, true)
  }

  return (
    <>
      {isShown ? (
        <EntryFrame testID={`area.add.${kind}`} onBack={onBack} footer={<EntryFooter onSave={pressSave} message={null} saveRef={saveRef} />}>
          <AppText variant="title">{t(titleKeys[kind])}</AppText>
          <MeasureInput
            label={t(titleKeys[kind])}
            unit={unit}
            typed={typed}
            onChange={(next) => {
              setEdited({ typed: next, unit })
              typedAtEraseCount.current = eraseCountNow()
              setRefused(false)
              clear()
            }}
            isHidden={isHidden}
            isOutlined={isRefused}
            autoFocus
            testID="area.add.field"
          />
          <EntryStatus message={message} />
          <EntryUnitChoice kind={kind} />
        </EntryFrame>
      ) : null}
      <ValueCheckDialog
        visible={isShown && isAsking}
        shownValue={asked === null || isHidden ? null : measureText(t, typed, unit, i18n.language)}
        onConfirm={confirm}
        onChange={() => setAsking(false)}
        returnFocusRef={saveRef}
      />
    </>
  )
}
