import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { enteredInUnit, shownInUnit } from '../enteredMeasure'
import type { NumberQuestion } from '../measureCheck'
import { emptyTypedMeasure, measureUnitFor, typedFrom, type MeasureUnit, type TypedMeasure } from '../measureUnits'
import type { ProfileAnswers } from '../onboardingAnswers'
import { canCalculateScore } from '../onboardingFlow'
import { checkProfileNumber, type ProfileNumber, type ProfileNumberCheck } from '../profileNumbers'
import { useOnboarding } from './useOnboarding'
import { newNotice, type Notice } from './useReadOnShow'
import { useUnits } from './useUnits'

// From the top of the page: the order of the questions and of the first line that gets the focus.
const fields: readonly ProfileNumber[] = ['birthYear', 'height', 'weight']
const answerKeys = { birthYear: 'birthYear', height: 'heightCm', weight: 'weightKg' } as const satisfies Record<ProfileNumber, keyof ProfileAnswers>

// `confirmed`: the number the person said yes to. Any other one is asked about again.
type OpenField = { typed: TypedMeasure; unit: MeasureUnit | null; confirmed: number | null }
type OpenFields = Partial<Record<ProfileNumber, OpenField>>
export type FieldLine = { text: string; notice: Notice; isFirst: boolean }
type Lines = Partial<Record<ProfileNumber, FieldLine>>

export type SetupNumbers = {
  typed: (field: ProfileNumber) => TypedMeasure
  unit: (field: ProfileNumber) => MeasureUnit | null
  line: (field: ProfileNumber) => FieldLine | null
  // The number in the field is the one that is saved.
  isSaved: (field: ProfileNumber) => boolean
  change: (field: ProfileNumber, typed: TypedMeasure) => void
  leave: (field: ProfileNumber) => void
  // Skip: what is typed goes.
  drop: () => void
  // "Looks right".
  submit: () => void
  question: (NumberQuestion & { id: ProfileNumber }) | null
  isAsking: boolean
  confirm: () => void
  sayNotAdult: () => void
  goBackToField: () => void
}

export type SetupNumbersOptions = {
  onDone: () => void
  onFocusField: (field: ProfileNumber) => void
}

/**
 * Birth year, height and weight on one page (profile 5.1). A number that needs no question is saved when its field is left;
 * the others only after "Looks right": refused ones first and together, then the questions, one at a time.
 * Without a health agreement the weight isn't asked, and what was typed is gone: nothing here checks or saves it (RF-248).
 */
export const useSetupNumbers = ({ onDone, onFocusField }: SetupNumbersOptions): SetupNumbers => {
  const { t, i18n } = useTranslation()
  const { answers, answersHealthEraseCount, healthConsent, services, setupHealthClearCount, update, updateHealthAnswer } = useOnboarding()
  const isHealthOn = canCalculateScore(healthConsent)
  const units = useUnits()
  const { profile } = answers
  const [open, setOpen] = useState<OpenFields>({})
  // Read and written in the same tap, before the next render.
  const openNow = useRef<OpenFields>({})
  const [lines, setLines] = useState<Lines>({})
  const [question, setQuestion] = useState<SetupNumbers['question']>(null)
  const [isAsking, setAsking] = useState(false)

  const setField = (field: ProfileNumber, value: OpenField | undefined) => {
    openNow.current = { ...openNow.current, [field]: value }
    setOpen(openNow.current)
  }

  const unit = (field: ProfileNumber): MeasureUnit | null => (field === 'birthYear' ? null : measureUnitFor(field, units))

  const savedText = (field: ProfileNumber): TypedMeasure => {
    const saved = profile[answerKeys[field]]
    const shownUnit = unit(field)
    if (saved === null) return emptyTypedMeasure
    return shownUnit === null ? { main: String(saved), inches: '' } : typedFrom(saved, shownUnit, i18n.language)
  }

  const save = (field: ProfileNumber, value: number | null) => {
    if (profile[answerKeys[field]] === value) return
    const store = field === 'weight' ? updateHealthAnswer : update
    store((current) => ({ ...current, profile: { ...current.profile, [answerKeys[field]]: value } }))
  }

  // Null for a number the person hasn't touched on this page: it is saved already.
  const checkOf = (field: ProfileNumber): ProfileNumberCheck | null => {
    const entry = openNow.current[field]
    if (!entry) return null
    const isHidden = field === 'weight' && profile.hideWeight
    const check = checkProfileNumber(field, { typed: entry.typed, typedUnit: entry.unit, unit: unit(field), isHidden, now: services.now(), t, language: i18n.language })
    return check.outcome === 'ask' && check.value === entry.confirmed ? { outcome: 'save', value: check.value } : check
  }

  const leave = (field: ProfileNumber) => {
    const check = checkOf(field)
    if (check?.outcome === 'save') save(field, check.value)
    if (check?.outcome === 'empty') save(field, null)
  }

  const submit = () => {
    fields.forEach(leave)
    const checks = fields.map((field) => ({ field, check: checkOf(field) }))
    const refused = checks.flatMap(({ field, check }) => (check?.outcome === 'refused' ? [{ field, text: check.line }] : []))
    const notice = newNotice()
    setLines(Object.fromEntries(refused.map(({ field, text }, index) => [field, { text, notice, isFirst: index === 0 }])))
    if (refused[0]) {
      setAsking(false)
      onFocusField(refused[0].field)
      return
    }
    const asked = checks.flatMap(({ field, check }) => (check?.outcome === 'ask' ? [{ ...check.question, id: field }] : []))
    // The birth year is on top, so the age comes first by itself.
    if (asked[0]) {
      setQuestion(asked[0])
      setAsking(true)
      return
    }
    setAsking(false)
    onDone()
  }

  const confirm = () => {
    if (!question) return
    const check = checkOf(question.id)
    const entry = openNow.current[question.id]
    if (entry && check?.outcome === 'ask') setField(question.id, { ...entry, confirmed: check.value })
    submit()
  }

  const goBackToField = () => {
    setAsking(false)
    if (question) onFocusField(question.id)
  }

  const drop = useCallback(() => {
    openNow.current = {}
    setOpen({})
    setLines({})
  }, [])

  // A number typed before the health information was deleted goes with it (RF-168).
  const typedAtEraseCount = useRef(answersHealthEraseCount)
  useEffect(() => {
    const before = typedAtEraseCount.current
    typedAtEraseCount.current = answersHealthEraseCount
    if (before !== undefined && before !== answersHealthEraseCount) drop()
  }, [answersHealthEraseCount, drop])

  // The weight goes with the agreement: what is typed, its line and its question.
  const isWeightQuestion = question?.id === 'weight'
  const dropWeight = useCallback(() => {
    openNow.current = { ...openNow.current, weight: undefined }
    setOpen(openNow.current)
    setLines((shown) => ({ ...shown, weight: undefined }))
    if (isWeightQuestion) setAsking(false)
  }, [isWeightQuestion])
  useEffect(() => {
    if (!isHealthOn) dropWeight()
  }, [dropWeight, isHealthOn])
  // Also when a "no" and a "yes" arrive together, and the agreement never looks off here.
  const typedAtClearCount = useRef(setupHealthClearCount)
  useEffect(() => {
    if (typedAtClearCount.current === setupHealthClearCount) return
    typedAtClearCount.current = setupHealthClearCount
    dropWeight()
  }, [dropWeight, setupHealthClearCount])

  const inShownUnit = (field: ProfileNumber, entry: OpenField): OpenField => {
    const shownUnit = unit(field)
    if (field === 'birthYear' || shownUnit === null || entry.unit === null) return entry
    return { ...entry, ...enteredInUnit(field, { typed: entry.typed, unit: entry.unit }, shownUnit) }
  }
  const changeUnit = (field: ProfileNumber) => {
    const entry = openNow.current[field]
    if (entry) setField(field, inShownUnit(field, entry))
  }
  const typedText = (field: ProfileNumber): TypedMeasure => {
    const entry = open[field]
    const shownUnit = unit(field)
    if (!entry) return savedText(field)
    const { typed, unit: typedUnit } = inShownUnit(field, entry)
    return shownUnit === null || typedUnit === null ? typed : shownInUnit({ typed, unit: typedUnit }, shownUnit, i18n.language)
  }

  const latest = useRef({ leave, changeUnit })
  latest.current = { leave, changeUnit }
  // A typed weight is now in the other unit; a typed height stays the height it was (language-and-units.md 3, rule 5).
  const { weight: weightUnit, length: lengthUnit } = units
  const seenUnits = useRef({ weightUnit, lengthUnit })
  useEffect(() => {
    const before = seenUnits.current
    seenUnits.current = { weightUnit, lengthUnit }
    const changed: ProfileNumber | null = before.weightUnit !== weightUnit ? 'weight' : before.lengthUnit !== lengthUnit ? 'height' : null
    if (changed === null) return
    setLines((shown) => ({ ...shown, [changed]: undefined }))
    latest.current.changeUnit(changed)
    latest.current.leave(changed)
  }, [weightUnit, lengthUnit])

  return {
    typed: typedText,
    unit,
    line: (field) => lines[field] ?? null,
    isSaved: (field) => {
      const saved = profile[answerKeys[field]]
      if (saved === null) return false
      const check = checkOf(field)
      return check === null || (check.outcome === 'save' && check.value === saved)
    },
    change: (field, typed) => {
      setField(field, { typed, unit: unit(field), confirmed: null })
      setLines((shown) => ({ ...shown, [field]: undefined }))
    },
    leave,
    drop,
    submit,
    question,
    isAsking,
    confirm,
    sayNotAdult: () => {
      setLines({ birthYear: { text: t('ageCheck.adultsOnly'), notice: newNotice(), isFirst: true } })
      goBackToField()
    },
    goBackToField,
  }
}
