import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Keyboard, StyleSheet, View, type ViewInstance } from 'react-native'
import { spacing } from '../../consts'
import { enteredInUnit, shownInUnit } from '../../enteredMeasure'
import { useEntrySave, useOnboarding, useUnits } from '../../hooks'
import type { NumberQuestion } from '../../measureCheck'
import { emptyTypedMeasure, measureUnitFor, typedFrom, type MeasureUnit, type TypedMeasure } from '../../measureUnits'
import type { SaveProfile } from '../../profileFields'
import { checkProfileNumber, cleanYearText } from '../../profileNumbers'
import { EntryFrame } from '../AreasToAddScreen'
import { MeasureField, MeasureInput } from '../MeasureField'
import { AppText, PrimaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { EntryUnitChoice } from '../UnitChoice'
import { NumberCheckDialog } from '../ValueCheckDialog'

export type ProfileNumberEntryProps = {
  field: 'birthYear' | 'height'
  save: SaveProfile
  onSaved: () => void
  onBack: () => void
}

const labelKeys = { birthYear: 'onboarding.profile.birthYear', height: 'onboarding.profile.height' } as const

// Birth year or height in Me (profile 5). Save: an empty field, then a refused number, then the question, then saved.
export const ProfileNumberEntry = ({ field, save, onSaved, onBack }: ProfileNumberEntryProps) => {
  const { t, i18n } = useTranslation()
  const { answers, services } = useOnboarding()
  const units = useUnits()
  const { run, message, show, clear } = useEntrySave()
  const unit = field === 'height' ? measureUnitFor('height', units) : null
  const saved = field === 'height' ? answers.profile.heightCm : answers.profile.birthYear
  // Null until the person types: the saved number then follows the unit, and so does a typed height that is possible
  // (language-and-units.md 3, rule 5).
  const [edited, setEdited] = useState<{ typed: TypedMeasure; unit: MeasureUnit | null } | null>(null)
  const savedText = (value: number) => (unit === null ? { main: String(value), inches: '' } : typedFrom(value, unit, i18n.language))
  const editedText = ({ typed: text, unit: typedUnit }: NonNullable<typeof edited>) =>
    unit === null || typedUnit === null ? text : shownInUnit({ typed: text, unit: typedUnit }, unit, i18n.language)
  const untouched = saved === null ? emptyTypedMeasure : savedText(saved)
  const typed = edited === null ? untouched : editedText(edited)
  const [isRefused, setRefused] = useState(false)
  const [question, setQuestion] = useState<(NumberQuestion & { id: string }) | null>(null)
  const [isAsking, setAsking] = useState(false)
  const asked = useRef<number | null>(null)
  const saveRef = useRef<ViewInstance | null>(null)
  const testID = `profile.edit.${field}`

  const forgetLine = () => {
    setRefused(false)
    clear()
  }
  const [seenUnit, setSeenUnit] = useState(unit)
  if (seenUnit !== unit) {
    setSeenUnit(unit)
    if (edited?.unit && unit) setEdited(enteredInUnit('height', { ...edited, unit: edited.unit }, unit))
    forgetLine()
  }

  const store = (value: number | null) =>
    run(async () => {
      if (await save(field === 'height' ? { heightCm: value } : { birthYear: value })) {
        // The screen goes with its window: the focus must not come back here.
        saveRef.current = null
        onSaved()
      } else show(t('common.saveError'))
    })

  const pressSave = () => {
    forgetLine()
    // Not touched: it is saved already.
    if (edited === null && saved !== null) {
      onSaved()
      return
    }
    const check = checkProfileNumber(field, { typed: edited?.typed ?? typed, typedUnit: edited?.unit ?? unit, unit, isHidden: false, now: services.now(), t, language: i18n.language })
    if (check.outcome === 'empty') show(t('profile.needValue'))
    if (check.outcome === 'refused') {
      setRefused(true)
      show(check.line)
    }
    if (check.outcome === 'save') store(check.value)
    if (check.outcome === 'ask') {
      Keyboard.dismiss()
      asked.current = check.value
      setQuestion({ ...check.question, id: field })
      setAsking(true)
    }
  }

  const confirm = () => {
    setAsking(false)
    store(asked.current)
  }
  const sayNotAdult = () => {
    setAsking(false)
    setRefused(true)
    show(t('ageCheck.adultsOnly'))
  }
  const change = (next: TypedMeasure) => {
    setEdited({ typed: next, unit })
    forgetLine()
  }
  const shared = { label: t(labelKeys[field]), isHidden: false, isOutlined: isRefused, autoFocus: true, testID: `${testID}.field` }

  return (
    <>
      <EntryFrame
        testID={testID}
        backTestID={`profile.edit.${field}.back`}
        onBack={onBack}
        footer={<PrimaryButton ref={saveRef} label={t('common.save')} onPress={pressSave} testID={`${testID}.save`} />}
      >
        <AppText variant="title">{t(labelKeys[field])}</AppText>
        <View style={styles.group}>
          {unit === null ? (
            <MeasureField {...shared} isWhole value={typed.main} onChangeText={(text) => change({ main: cleanYearText(text), inches: '' })} />
          ) : (
            <MeasureInput {...shared} typed={typed} unit={unit} onChange={change} />
          )}
          {message ? <StatusMessage text={message.text} notice={message.notice} testID={`${testID}.error`} /> : null}
          {saved === null ? null : <TextLink isFlush label={t('common.clear')} onPress={() => store(null)} testID={`${testID}.clear`} />}
        </View>
        {field === 'height' ? <EntryUnitChoice kind="height" /> : null}
      </EntryFrame>
      <NumberCheckDialog
        visible={isAsking}
        question={question}
        onConfirm={confirm}
        onNotAdult={sayNotAdult}
        onChange={() => setAsking(false)}
        returnFocusRef={saveRef}
      />
    </>
  )
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.item,
  },
})
