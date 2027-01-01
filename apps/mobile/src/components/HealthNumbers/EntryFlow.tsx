import { unitsByType, type HealthNumberType, type HealthNumberUnit, type HealthReading, type SafetyLine } from '@tothe100/core-health-numbers'
import type { TranslationKey } from '@tothe100/core-i18n'
import { healthSaveRefusalOf, type HealthNumberInput, type HealthNumberRecord, type HealthSaveRefusal, type TargetRangeRowAnswer } from '@tothe100/platform-storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AccessibilityInfo,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type TextInputInstance,
  type ViewInstance,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn, type FocusTarget } from '../../accessibilityFocus'
import type { HealthNumberId } from '../../areaDetail'
import { addDays } from '../../checkInAnswers'
import { largeTextFontScale, longTitleMaxFontSizeMultiplier, maxFontSizeMultiplier, spacing } from '../../consts'
import {
  checkStepOne,
  cleanNumberText,
  decimalSeparatorFor,
  emergencyNumberFor,
  firstMissingField,
  formatReadingValue,
  typeTestIds,
  typesByNumber,
  unitFor,
  unitIds,
  unitSettingsChange,
  unitSymbols,
  type BlockedMessage,
  type CheckedField,
  type EntryForm,
  type NeedField,
} from '../../healthNumberEntry'
import { newNotice, useMessageInView, useOnboarding, useThemeColors, type Notice } from '../../hooks'
import { localeFor } from '../../locale'
import { mediumDate } from '../AreaDetailScreen/areaFormat'
import { ConfirmDialog } from '../ConfirmDialog'
import { FieldScrollView } from '../FieldScrollView'
import { AppText, PrimaryButton, SecondaryButton, SingleChoice, StatusMessage, TextLink } from '../OnboardingParts'
import { BackButton } from '../TopBar'
import { ConfirmSheet } from './ConfirmSheet'
import { answerKeys, typeLabelKeys } from './consts'
import { healthNumbersToast } from './healthNumbersToast'
import { useCalendarDay, useLeaveOutSwitch } from './hooks'
import { LeaveOutSwitch } from './LeaveOutSwitch'
import type { HealthNumberEntryPreferences, HealthNumberEntryServices } from './types'
import { ValueBox } from './ValueBox'
import { WhenSheet } from './WhenSheet'

const titleKeys: Record<HealthNumberId, TranslationKey> = {
  bloodPressure: 'healthNumbers.entry.bp.title',
  bloodSugar: 'healthNumbers.entry.sugar.title',
  cholesterol: 'healthNumbers.entry.chol.title',
}

const needFieldKeys: Record<NeedField, TranslationKey> = {
  top: 'healthNumbers.needField.top',
  bottom: 'healthNumbers.needField.bottom',
  value: 'healthNumbers.needField.value',
  type: 'healthNumbers.needField.type',
  unit: 'healthNumbers.needField.unit',
  date: 'healthNumbers.needField.date',
}

const answerTestIds: Record<TargetRangeRowAnswer, string> = {
  yes: 'healthNumbers.add.target.yes',
  no: 'healthNumbers.add.target.no',
  not_sure: 'healthNumbers.add.target.notSure',
}

type EntryFlowProps = {
  number: HealthNumberId
  preferences: HealthNumberEntryPreferences
  services: HealthNumberEntryServices
  // False: nothing shows and what was typed is gone; the windows stay mounted, closed (AppModal).
  isOpen: boolean
  onClose: () => void
  // The health agreement refused a save here: the page closes, and the toast says why (RF-250).
  onRefused: (refusedAs: HealthSaveRefusal) => void
  // The saved reading to change (design 7). Without it, a new one.
  editing?: {
    reading: HealthNumberRecord
    // Rejects on a failed write.
    onDelete: () => Promise<void>
    // Closes the page for a reading that is gone, with what really happened. False: it is still saved. Rejects on a failed read.
    leaveIfGone: () => Promise<boolean>
  }
}

type Blocked = { message: BlockedMessage; fields: readonly CheckedField[] }
type Checked = { reading: HealthReading; confirmLines: readonly SafetyLine[] | null }

// The two steps of a reading, new (design 4) or saved (design 7), with their windows. Nothing is saved until "Save reading".
export const EntryFlow = ({ number, preferences, services, isOpen, onClose, onRefused, editing }: EntryFlowProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  // 4.4: the BP boxes sit side by side with "/" between them at default text, stacked from 150%.
  const isStacked = fontScale >= largeTextFontScale
  const { services: onboardingServices, consentMarket: market } = useOnboarding()
  const language = i18n.language
  const separator = decimalSeparatorFor(language)
  // For the date of the reading (Q-H2). It moves on while the page is open.
  const today = useCalendarDay(onboardingServices.now)

  const emptyForm = (): EntryForm => {
    const type = number === 'bloodPressure' ? 'blood_pressure' : (preferences.lastTypes[number] ?? null)
    return { number, type, value: '', valueSecondary: '', unit: type ? unitFor(type, market, preferences.settings) : null, measuredOn: today }
  }
  const savedForm = ({ value, valueSecondary, unit, numberType, measuredOn }: HealthNumberRecord): EntryForm => {
    const text = (part: number) => formatReadingValue({ value: part, valueSecondary: null, unit }, language)
    return { number, type: numberType, value: text(value), valueSecondary: valueSecondary === null ? '' : text(valueSecondary), unit, measuredOn }
  }
  const [startForm] = useState(() => (editing ? savedForm(editing.reading) : emptyForm()))
  const startAnswer = editing?.reading.inTargetRange ?? null
  const [form, setForm] = useState(startForm)
  const [step, setStep] = useState<1 | 2>(1)
  const [blocked, setBlocked] = useState<Blocked | null>(null)
  const [checked, setChecked] = useState<Checked | null>(null)
  const [answer, setAnswer] = useState(startAnswer)
  const [isWhenOpen, setWhenOpen] = useState(false)
  const [isDayChosen, setDayChosen] = useState(false)
  const [isConfirmOpen, setConfirmOpen] = useState(false)
  const [isDiscardOpen, setDiscardOpen] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [isDeleteOpen, setDeleteOpen] = useState(false)
  const [deleteError, setDeleteError] = useState<Notice | null>(null)
  const [wasOpen, setWasOpen] = useState(isOpen)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    setForm(isOpen && editing ? startForm : emptyForm())
    setStep(1)
    setBlocked(null)
    setChecked(null)
    setAnswer(isOpen ? startAnswer : null)
    setWhenOpen(false)
    setDayChosen(false)
    setConfirmOpen(false)
    setDiscardOpen(false)
    setSaveError(false)
    setDeleteOpen(false)
    setDeleteError(null)
  }
  const isSaving = useRef(false)
  const topRef = useRef<TextInputInstance | null>(null)
  const bottomRef = useRef<TextInputInstance | null>(null)
  const valueRef = useRef<TextInputInstance | null>(null)
  const backRef = useRef<ViewInstance | null>(null)
  const whenRef = useRef<ViewInstance | null>(null)
  const saveRef = useRef<ViewInstance | null>(null)
  const deleteRef = useRef<ViewInstance | null>(null)
  const { scrollRef, place: messagePlace } = useMessageInView()
  // The title of step 1, or the question of step 2.
  const headingRef = useRef<FocusTarget>(null)
  const setHeading = (view: FocusTarget) => void (headingRef.current = view)
  const isStepMoved = useRef(false)
  // "Next" and Back start at the top: at 200% the question was above the screen (Halimat, 27 Dec 2026).
  useEffect(() => {
    if (!isStepMoved.current) return undefined
    isStepMoved.current = false
    scrollRef.current?.scrollTo({ y: 0, animated: false })
    const frame = focusOn(headingRef)
    return () => cancelAnimationFrame(frame)
  }, [scrollRef, step])
  const goToStep = useCallback((nextStep: 1 | 2) => {
    isStepMoved.current = true
    setStep(nextStep)
  }, [])
  // This screen is leaving: a window that closes with it must not pull the focus back here.
  const dropFocusTargets = () => {
    backRef.current = null
    saveRef.current = null
    deleteRef.current = null
    whenRef.current = null
  }
  const leave = () => {
    dropFocusTargets()
    onClose()
  }
  // A window can be opened while the switch is saved.
  const leaveRefusedSwitch = (refusedAs: HealthSaveRefusal) => {
    setWhenOpen(false)
    setConfirmOpen(false)
    setDiscardOpen(false)
    setDeleteOpen(false)
    dropFocusTargets()
    // A frame later: the window closes first (AppModal).
    requestAnimationFrame(() => onRefused(refusedAs))
  }
  const leaveOutChoice = useLeaveOutSwitch(services.leaveOutBloodSugar, leaveRefusedSwitch, preferences.settings.bloodSugarLeftOut)

  const missing = firstMissingField(form)
  const hasInput = editing
    ? answer !== startAnswer || (Object.keys(startForm) as (keyof EntryForm)[]).some((field) => form[field] !== startForm[field])
    : form.value.trim() !== '' || form.valueSecondary.trim() !== ''
  // Over midnight a typed, chosen or saved reading keeps its date, and only the word for it changes. An untouched page
  // follows the day.
  if (!editing && !hasInput && !isDayChosen && form.measuredOn !== today) setForm({ ...form, measuredOn: today })
  const yesterday = addDays(today, -1)
  const dayText = (day: string) => {
    if (day === today) return t('common.today')
    if (day === yesterday) return t('common.yesterday')
    return mediumDate(day, localeFor(language, onboardingServices.region))
  }
  const whenText = t('healthNumbers.when.value', { when: form.measuredOn ? dayText(form.measuredOn) : '' })
  // 4.3: the pad opens on the first visit to step 1. A saved reading has no empty box, and after Back neither has a new one.
  const opensPad = !editing && checked === null
  const numberName = t(`pillar.healthNumbers.${number}.nameInSentence`)

  const update = (change: Partial<EntryForm>) => {
    setForm((current) => ({ ...current, ...change }))
    setBlocked(null)
  }

  const focusField = (field: CheckedField) => {
    const ref = field === 'bottom' ? bottomRef : field === 'top' ? topRef : valueRef
    ref.current?.focus()
  }

  const chooseType = (type: HealthNumberType) => {
    const unit = form.unit && unitsByType[type].includes(form.unit) ? form.unit : unitFor(type, market, preferences.settings)
    update({ type, unit })
    // 4.3: the pad opens on the value only once the type is chosen, so it doesn't cover the chips.
    if (form.value.trim() === '') setTimeout(() => valueRef.current?.focus(), 0)
  }

  const next = () => {
    const result = checkStepOne(form, today)
    if (!result) return
    if (!result.ok) {
      setBlocked({ message: result.message, fields: result.fields })
      AccessibilityInfo.announceForAccessibility(blockedText(result.message))
      // A future date names no box: the message is announced and focus stays where it is.
      const [firstField] = result.fields
      if (firstField === undefined) return
      focusField(firstField)
      return
    }
    Keyboard.dismiss()
    setChecked({ reading: result.reading, confirmLines: result.confirmLines })
    goToStep(2)
  }

  const blockedText = (message: BlockedMessage) => {
    if (message.kind === 'bpOrder') return t('healthNumbers.check.bpOrder')
    if (message.kind === 'futureDate') return t('healthNumbers.check.futureDate')
    const line = t('healthNumbers.check.blocked', { number: numberName })
    return message.suggestedUnit ? `${line} ${t('healthNumbers.check.unit', { unit: unitSymbols[message.suggestedUnit] })}` : line
  }

  const save = async () => {
    if (!checked || !answer || isSaving.current) return
    isSaving.current = true
    setConfirmOpen(false)
    const { reading } = checked
    const input: HealthNumberInput = {
      numberType: reading.type,
      value: reading.value,
      valueSecondary: reading.valueSecondary,
      unit: reading.unit,
      measuredOn: reading.measuredOn,
      inTargetRange: answer,
      // A changed reading from a lab report stays one (Q-H4).
      source: editing?.reading.source ?? 'manual',
    }
    try {
      if (!editing) await services.saveReading(input)
      // Nothing changed: nothing is written, so what another phone changed meanwhile stays. But "Reading saved." is only true
      // while it is there.
      else if (!hasInput || !(await services.changeReading(editing.reading.id, input))) {
        if (await editing.leaveIfGone()) {
          dropFocusTargets()
          return
        }
        if (hasInput) throw new Error('The change was not saved')
      }
    } catch (error) {
      const refusedAs = healthSaveRefusalOf(error)
      if (refusedAs) {
        dropFocusTargets()
        onRefused(refusedAs)
        return
      }
      isSaving.current = false
      setSaveError(true)
      AccessibilityInfo.announceForAccessibility(t('healthNumbers.saveError'))
      return
    }
    // An old reading in another unit doesn't change the default; a corrected unit does.
    const isUnitChosen = editing?.reading.unit !== reading.unit
    const change = isUnitChosen ? unitSettingsChange(reading.type, reading.unit, preferences.settings) : null
    // The reading is saved; a unit that isn't remembered only means the default next time.
    if (change) void services.rememberUnit(change).catch(() => undefined)
    healthNumbersToast.show('healthNumbers.entry.saved')
    leave()
  }

  const remove = async () => {
    if (!editing || isSaving.current) return
    isSaving.current = true
    setDeleteError(null)
    try {
      await editing.onDelete()
    } catch {
      isSaving.current = false
      setDeleteError(newNotice())
      return
    }
    setDeleteOpen(false)
    healthNumbersToast.show('healthNumbers.deletedToast')
    dropFocusTargets()
    // A frame later: the window closes first (AppModal).
    requestAnimationFrame(onClose)
  }

  const pressSave = () => {
    if (!checked || !answer) return
    if (checked.confirmLines) setConfirmOpen(true)
    else void save()
  }

  // 4.7 "Change it": back to step 1 with focus on the value; the target answer is kept.
  const changeIt = () => {
    setConfirmOpen(false)
    setStep(1)
    setTimeout(() => focusField(number === 'bloodPressure' ? 'top' : 'value'), 0)
  }

  const back = useCallback(() => {
    // While it is being saved nothing can be changed or discarded any more; the page closes by itself.
    if (isSaving.current || isConfirmOpen || isWhenOpen || isDiscardOpen || isDeleteOpen) return
    if (step === 2) {
      goToStep(1)
      return
    }
    if (hasInput) setDiscardOpen(true)
    else onClose()
  }, [goToStep, hasInput, isConfirmOpen, isDeleteOpen, isDiscardOpen, isWhenOpen, onClose, step])

  // Android Back does the same as the Back button (E8); the edge swipe is off for this route.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back()
      return true
    })
    return () => subscription.remove()
  }, [back])

  // Not while it is being deleted: a failure has to find the window open.
  const keepReading = () => {
    if (!isSaving.current) setDeleteOpen(false)
  }
  const openDelete = () => {
    Keyboard.dismiss()
    setDeleteError(null)
    setDeleteOpen(true)
  }

  const stepLine = t('healthNumbers.step', { step, count: 2 })
  const keyboardFor = (unit: HealthNumberUnit | null) => (unit === 'percent' || unit === 'mmol/L' ? 'decimal-pad' : 'number-pad')
  const typeChoices = typesByNumber[number].map((type) => ({
    value: type,
    label: t(typeLabelKeys[type]),
    testID: `healthNumbers.add.type.${typeTestIds[type]}`,
  }))

  const stepOneTitle = editing ? (
    <View>
      <AppText variant="title" maxScale={longTitleMaxFontSizeMultiplier} ref={setHeading} testID="healthNumbers.edit.title">
        {t('healthNumbers.edit.title')}
      </AppText>
      <AppText variant="secondary">{t(titleKeys[number])}</AppText>
    </View>
  ) : (
    <AppText variant="title" ref={setHeading} testID="healthNumbers.add.title">
      {t(titleKeys[number])}
    </AppText>
  )

  const stepOne = (
    <>
      {number === 'bloodPressure' ? null : (
        <View style={styles.group}>
          <SingleChoice<HealthNumberType>
            question={t(number === 'bloodSugar' ? 'healthNumbers.entry.sugar.which' : 'healthNumbers.entry.chol.which')}
            options={typeChoices}
            selected={form.type}
            onSelect={chooseType}
          />
          <AppText variant="secondary">{t(number === 'bloodSugar' ? 'healthNumbers.entry.sugar.helper' : 'healthNumbers.entry.chol.helper')}</AppText>
        </View>
      )}

      {number === 'bloodPressure' ? (
        <View style={isStacked ? styles.boxesStacked : styles.boxesInRow}>
          <ValueBox
            ref={topRef}
            label={t('healthNumbers.entry.bp.top')}
            value={form.value}
            unitSymbol={unitSymbols.mmHg}
            unitA11y={t('healthNumbers.unitA11y.mmHg')}
            keyboardType="number-pad"
            isOutlined={blocked?.fields.includes('top') ?? false}
            onChangeText={(text) => update({ value: cleanNumberText(text, 'mmHg', separator) })}
            returnKeyType="next"
            onSubmitEditing={() => bottomRef.current?.focus()}
            onNextField={() => bottomRef.current?.focus()}
            isInRow={!isStacked}
            autoFocus={opensPad}
            testID="healthNumbers.add.top"
          />
          {isStacked ? null : (
            <Text
              maxFontSizeMultiplier={maxFontSizeMultiplier}
              style={[styles.slash, { color: themeColors.secondaryText }]}
              importantForAccessibility="no"
              accessibilityElementsHidden
              testID="healthNumbers.add.slash"
            >
              /
            </Text>
          )}
          <ValueBox
            ref={bottomRef}
            label={t('healthNumbers.entry.bp.bottom')}
            value={form.valueSecondary}
            unitSymbol={unitSymbols.mmHg}
            unitA11y={t('healthNumbers.unitA11y.mmHg')}
            keyboardType="number-pad"
            isOutlined={blocked?.fields.includes('bottom') ?? false}
            onChangeText={(text) => update({ valueSecondary: cleanNumberText(text, 'mmHg', separator) })}
            returnKeyType="done"
            isInRow={!isStacked}
            testID="healthNumbers.add.bottom"
          />
        </View>
      ) : form.type ? (
        <>
          <View style={styles.group}>
            <ValueBox
              ref={valueRef}
              label={t(typeLabelKeys[form.type])}
              value={form.value}
              unitSymbol={form.unit ? unitSymbols[form.unit] : ''}
              unitA11y={form.unit ? t(`healthNumbers.unitA11y.${unitIds[form.unit]}`) : ''}
              keyboardType={keyboardFor(form.unit)}
              isOutlined={blocked?.fields.includes('value') ?? false}
              onChangeText={(text) => update({ value: cleanNumberText(text, form.unit, separator) })}
              returnKeyType="done"
              // 4.3: a remembered test type opens the pad on the value at once.
              autoFocus={opensPad && preferences.lastTypes[number] != null}
              testID="healthNumbers.add.value"
            />
          </View>
          <SingleChoice<HealthNumberUnit>
            question={t('healthNumbers.entry.unit')}
            layout="chip"
            options={unitsByType[form.type].map((unit) => ({
              value: unit,
              label: unitSymbols[unit],
              accessibilityLabel: t(`healthNumbers.unitA11y.${unitIds[unit]}`),
              testID: `healthNumbers.add.unit.${unitIds[unit]}`,
            }))}
            selected={form.unit}
            // 4.5: switching keeps the typed digits and never converts them.
            onSelect={(unit) => update({ unit })}
          />
        </>
      ) : null}

      <View style={styles.group}>
        <AppText variant="question">{t('healthNumbers.entry.date')}</AppText>
        <TextLink
          ref={whenRef}
          isFlush
          label={whenText}
          accessibilityLabel={`${t('healthNumbers.entry.date')}: ${whenText}`}
          onPress={() => {
            Keyboard.dismiss()
            setWhenOpen(true)
          }}
          testID="healthNumbers.add.when"
        />
      </View>

      {blocked ? (
        <View accessible accessibilityLiveRegion="polite" testID="healthNumbers.add.state.blocked" style={styles.group}>
          <AppText>{blockedText(blocked.message)}</AppText>
        </View>
      ) : null}
      {blocked?.message.kind === 'blocked' && blocked.message.suggestedUnit ? (
        <SecondaryButton
          label={t('healthNumbers.check.unitButton', { unit: unitSymbols[blocked.message.suggestedUnit] })}
          onPress={() => update({ unit: blocked.message.kind === 'blocked' ? blocked.message.suggestedUnit : form.unit })}
          testID="healthNumbers.check.button.unit"
        />
      ) : null}

      <View style={styles.group}>
        <PrimaryButton
          label={t('common.next')}
          onPress={next}
          disabled={missing !== null || blocked !== null}
          accessibilityHint={missing ? t(needFieldKeys[missing]) : blocked ? blockedText(blocked.message) : undefined}
          testID="healthNumbers.add.next"
        />
        {missing ? (
          <View testID="healthNumbers.add.state.needField" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <AppText variant="secondary">{t(needFieldKeys[missing])}</AppText>
          </View>
        ) : null}
      </View>
      {editing ? <SecondaryButton ref={deleteRef} label={t('healthNumbers.edit.delete')} onPress={openDelete} testID="healthNumbers.edit.button.delete" /> : null}
      {number === 'bloodSugar' && !editing ? (
        <LeaveOutSwitch choice={leaveOutChoice} messagePlace={messagePlace} />
      ) : null}
    </>
  )

  const readingLine = checked
    ? `${formatReadingValue(checked.reading, language)}\u00A0${unitSymbols[checked.reading.unit]} · ${dayText(checked.reading.measuredOn)}`
    : ''

  const stepTwo = (
    <View testID="healthNumbers.add.target" style={styles.group}>
      <SingleChoice<TargetRangeRowAnswer>
        question={t('pillar.healthNumbers.targetRange')}
        questionRef={setHeading}
        options={(['yes', 'no', 'not_sure'] as const).map((value) => ({ value, label: t(answerKeys[value]), testID: answerTestIds[value] }))}
        selected={answer}
        onSelect={(value) => {
          if (isSaving.current) return
          setAnswer(value)
          setSaveError(false)
        }}
      />
      <AppText variant="secondary">{readingLine}</AppText>
      {saveError ? (
        <View accessible accessibilityLiveRegion="polite" testID="healthNumbers.add.state.saveError">
          <AppText>{t('healthNumbers.saveError')}</AppText>
        </View>
      ) : null}
      <PrimaryButton
        ref={saveRef}
        label={t('healthNumbers.entry.save')}
        onPress={pressSave}
        disabled={answer === null}
        accessibilityHint={answer === null ? t('healthNumbers.needAnswer') : undefined}
        testID="healthNumbers.add.save"
      />
      {answer === null ? (
        <View testID="healthNumbers.add.target.state.needAnswer" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <AppText variant="secondary">{t('healthNumbers.needAnswer')}</AppText>
        </View>
      ) : null}
    </View>
  )

  return (
    <>
      {isOpen ? (
        <KeyboardAvoidingView
          testID={editing ? 'healthNumbers.edit' : 'healthNumbers.add'}
          behavior="padding"
          style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}
        >
          <FieldScrollView
            scrollRef={scrollRef}
            keyboardDismissMode="on-drag"
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}
          >
            <View style={styles.header}>
              <View style={styles.topBar}>
                <BackButton ref={backRef} onBack={back} testID="healthNumbers.add.back" />
                <AppText variant="secondary" testID="healthNumbers.add.step">
                  {stepLine}
                </AppText>
              </View>
              {step === 1 ? stepOneTitle : stepTwo}
            </View>
            {step === 1 ? stepOne : null}
          </FieldScrollView>
        </KeyboardAvoidingView>
      ) : null}

      <WhenSheet
        visible={isWhenOpen}
        today={today}
        day={form.measuredOn}
        savedDay={editing?.reading.measuredOn}
        language={language}
        region={onboardingServices.region}
        onChoose={(day) => {
          setDayChosen(true)
          update({ measuredOn: day })
        }}
        onDone={() => setWhenOpen(false)}
        returnFocusRef={whenRef}
      />
      <ConfirmSheet
        visible={isConfirmOpen && checked !== null}
        value={checked ? formatReadingValue(checked.reading, language) : ''}
        unitSymbol={checked ? unitSymbols[checked.reading.unit] : ''}
        lines={checked?.confirmLines ?? ['doctor']}
        emergencyNumber={emergencyNumberFor(onboardingServices.region)}
        onYes={() => void save()}
        onChange={changeIt}
        returnFocusRef={step === 2 ? saveRef : number === 'bloodPressure' ? topRef : valueRef}
        onCall={() => void services.openDialler(emergencyNumberFor(onboardingServices.region)).catch(() => undefined)}
      />
      <ConfirmDialog visible={isDiscardOpen} onCancel={() => setDiscardOpen(false)} returnFocusRef={backRef} testID="healthNumbers.discard">
        <AppText variant="question">{t(editing ? 'healthNumbers.edit.discardTitle' : 'healthNumbers.discard.title')}</AppText>
        <PrimaryButton label={t('healthNumbers.discard.keep')} onPress={() => setDiscardOpen(false)} testID="healthNumbers.discard.button.keep" />
        <SecondaryButton
          label={t('healthNumbers.discard.confirm')}
          onPress={() => {
            setDiscardOpen(false)
            leave()
          }}
          testID="healthNumbers.discard.button.confirm"
        />
      </ConfirmDialog>
      <ConfirmDialog visible={isDeleteOpen && editing !== undefined} onCancel={keepReading} returnFocusRef={deleteRef} testID="healthNumbers.delete">
        <AppText variant="question">{t('healthNumbers.delete.title')}</AppText>
        <AppText>{t('healthNumbers.delete.body')}</AppText>
        {deleteError ? <StatusMessage text={t('profile.weights.deleteError')} notice={deleteError} testID="healthNumbers.delete.state.error" /> : null}
        <PrimaryButton label={t('healthNumbers.delete.keep')} onPress={keepReading} testID="healthNumbers.delete.button.keep" />
        <SecondaryButton label={t('healthNumbers.delete.confirm')} onPress={() => void remove()} testID="healthNumbers.delete.button.confirm" />
      </ConfirmDialog>
    </>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
    gap: spacing.section,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.item,
  },
  header: {
    gap: spacing.item,
  },
  group: {
    gap: spacing.item,
  },
  // More space than between a label and its own box (Halimat, 27 Dec).
  boxesStacked: {
    gap: spacing.card,
  },
  boxesInRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.item,
  },
  // Centred on the 64 pt boxes, not on the labels above them.
  slash: {
    fontSize: 28,
    lineHeight: 64,
  },
})
