import type { TranslationKey } from '@tothe100/core-i18n'
import { unitsByType, type HealthNumberType, type HealthNumberUnit, type HealthReading, type SafetyLine } from '@tothe100/core-health-numbers'
import { defaultHealthNumberSettings, type TargetRangeRowAnswer } from '@tothe100/platform-storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AccessibilityInfo,
  ActivityIndicator,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type TextInputInstance,
  type ViewInstance,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { HealthNumberId } from '../../areaDetail'
import { addDays, dateKey } from '../../checkInAnswers'
import { largeTextFontScale, maxFontSizeMultiplier, spacing } from '../../consts'
import {
  checkStepOne,
  cleanNumberText,
  decimalSeparatorFor,
  emergencyNumberFor,
  firstMissingField,
  formatReadingValue,
  healthNumberIds,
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
import { useOnboarding, useThemeColors } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
import { ConfirmDialog } from '../ConfirmDialog'
import { FieldScrollView } from '../FieldScrollView'
import { AppText, PrimaryButton, SecondaryButton, SingleChoice, TextLink } from '../OnboardingParts'
import { OnboardingStorageErrorView } from '../OnboardingProvider'
import { BackButton, TopBar } from '../TopBar'
import { ConfirmSheet } from './ConfirmSheet'
import { healthNumbersToast } from './healthNumbersToast'
import type { HealthNumberEntryPreferences, HealthNumberEntryServices } from './types'
import { ValueBox } from './ValueBox'
import { WhenSheet, type WhenChoice } from './WhenSheet'

export type HealthNumberEntryScreenProps = {
  // The number from the link; null opens the chooser (design 4.1).
  number: HealthNumberId | null
  services: HealthNumberEntryServices
  // After saving, or Back with nothing typed or after "Discard": to where the entry was opened from (design 3).
  onClose: () => void
  // Health information off (decision 51), or setup not finished: closes to Home at once, with no message, discarding
  // input (E10).
  onHome: () => void
}

const titleKeys: Record<HealthNumberId, TranslationKey> = {
  bloodPressure: 'healthNumbers.entry.bp.title',
  bloodSugar: 'healthNumbers.entry.sugar.title',
  cholesterol: 'healthNumbers.entry.chol.title',
}

const typeLabelKeys: Record<HealthNumberType, TranslationKey> = {
  blood_pressure: 'healthNumbers.entry.bp.title',
  hba1c: 'healthNumbers.entry.sugar.hba1c',
  fasting_glucose: 'healthNumbers.entry.sugar.fasting',
  ldl_cholesterol: 'healthNumbers.entry.chol.ldl',
  non_hdl_cholesterol: 'healthNumbers.entry.chol.nonHdl',
}

const needFieldKeys: Record<NeedField, TranslationKey> = {
  top: 'healthNumbers.needField.top',
  bottom: 'healthNumbers.needField.bottom',
  value: 'healthNumbers.needField.value',
  type: 'healthNumbers.needField.type',
  unit: 'healthNumbers.needField.unit',
  date: 'healthNumbers.needField.date',
}

const answerKeys: Record<TargetRangeRowAnswer, TranslationKey> = { yes: 'common.yes', no: 'common.no', not_sure: 'common.notSure' }
const answerTestIds: Record<TargetRangeRowAnswer, string> = {
  yes: 'healthNumbers.add.target.yes',
  no: 'healthNumbers.add.target.no',
  not_sure: 'healthNumbers.add.target.notSure',
}

const defaultPreferences: HealthNumberEntryPreferences = { settings: defaultHealthNumberSettings, lastTypes: {} }

// Add a reading by number pad (docs/design/health-numbers.md 4 and 5; F7 part 1). Two steps: the reading, then the
// target question; the confirm sheet only for a confirm-band value. Nothing is saved until "Save reading".
export const HealthNumberEntryScreen = (props: HealthNumberEntryScreenProps) => {
  const { status, completed } = useOnboarding()
  const { onHome } = props
  // RF-205: a link can start the app here. Home sends someone in the middle of setup back to their step.
  const isSetupUnfinished = status === 'ready' && !completed
  useEffect(() => {
    if (isSetupUnfinished) onHome()
  }, [isSetupUnfinished, onHome])

  // Until the answers are read, the agreement looks like "not given".
  if (status === 'loading') return <Loading />
  if (status === 'error') return <OnboardingStorageErrorView />
  if (isSetupUnfinished) return null
  return <LoadedEntryScreen {...props} />
}

const LoadedEntryScreen = ({ number: linkedNumber, services, onClose, onHome }: HealthNumberEntryScreenProps) => {
  const { healthConsent } = useOnboarding()
  const hasConsent = canCalculateScore(healthConsent)
  const [number, setNumber] = useState<HealthNumberId | null>(linkedNumber)
  const [preferences, setPreferences] = useState<HealthNumberEntryPreferences | null>(null)

  // E10: at open (a deep link) or while open.
  useEffect(() => {
    if (hasConsent) return undefined
    // A frame later: an open window closes first, and is not removed together with the screen (AppModal).
    const frame = requestAnimationFrame(onHome)
    return () => cancelAnimationFrame(frame)
  }, [hasConsent, onHome])

  useEffect(() => {
    let isActive = true
    // A failed read is not a reason to stop someone typing a reading: the market defaults are used instead.
    services.loadPreferences().then(
      (loaded) => isActive && setPreferences(loaded),
      () => isActive && setPreferences(defaultPreferences),
    )
    return () => {
      isActive = false
    }
  }, [services])

  // What the person measured before is health information too.
  if (!hasConsent && preferences !== null && preferences !== defaultPreferences) setPreferences(defaultPreferences)

  if (!hasConsent && (number === null || preferences === null)) return null
  if (number === null) return <Chooser onChoose={setNumber} onBack={onClose} />
  if (preferences === null) return <Loading />
  return <EntryFlow key={number} number={number} preferences={preferences} services={services} hasConsent={hasConsent} onClose={onClose} />
}

const Loading = () => {
  const themeColors = useThemeColors()
  return (
    <View testID="healthNumbers.add" style={[styles.screen, styles.centered, { backgroundColor: themeColors.background }]}>
      <ActivityIndicator color={themeColors.accent} />
    </View>
  )
}

// 4.1: one button per number, fixed order, no primary. "Scan a lab report" comes with the lab photo (F7 part 3).
const Chooser = ({ onChoose, onBack }: { onChoose: (number: HealthNumberId) => void; onBack: () => void }) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  return (
    <View testID="healthNumbers.add" style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={onBack} testID="healthNumbers.add.back">
          <AppText variant="title" testID="healthNumbers.add.title">
            {t('pillar.healthNumbers.addReading')}
          </AppText>
        </TopBar>
        {healthNumberIds.map((id) => (
          <SecondaryButton key={id} label={t(`pillar.healthNumbers.${id}.name`)} onPress={() => onChoose(id)} testID={`healthNumbers.add.choose.${id}`} />
        ))}
      </ScrollView>
    </View>
  )
}

type EntryFlowProps = {
  number: HealthNumberId
  preferences: HealthNumberEntryPreferences
  services: HealthNumberEntryServices
  // Without it nothing shows and what was typed is gone; the windows stay mounted, closed (AppModal).
  hasConsent: boolean
  onClose: () => void
}

type Blocked = { message: BlockedMessage; fields: readonly CheckedField[] }
type Checked = { reading: HealthReading; confirmLines: readonly SafetyLine[] | null }

const EntryFlow = ({ number, preferences, services, hasConsent, onClose }: EntryFlowProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  // 4.4: the BP boxes sit side by side with "/" between them at default text, stacked from 150%.
  const isStacked = fontScale >= largeTextFontScale
  const { services: onboardingServices, consentMarket: market } = useOnboarding()
  const language = i18n.language
  const separator = decimalSeparatorFor(language)
  // The calendar date of the reading (Q-H2), not the 04:00 check-in day. Read once: the screen is short-lived.
  const [today] = useState(() => dateKey(onboardingServices.now()))

  const emptyForm = (): EntryForm => {
    const type = number === 'bloodPressure' ? 'blood_pressure' : (preferences.lastTypes[number] ?? null)
    return { number, type, value: '', valueSecondary: '', unit: type ? unitFor(type, market, preferences.settings) : null, measuredOn: today }
  }
  const [form, setForm] = useState(emptyForm)
  const [step, setStep] = useState<1 | 2>(1)
  const [blocked, setBlocked] = useState<Blocked | null>(null)
  const [checked, setChecked] = useState<Checked | null>(null)
  const [answer, setAnswer] = useState<TargetRangeRowAnswer | null>(null)
  const [isWhenOpen, setWhenOpen] = useState(false)
  const [isConfirmOpen, setConfirmOpen] = useState(false)
  const [isDiscardOpen, setDiscardOpen] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [hadConsent, setHadConsent] = useState(hasConsent)
  if (hasConsent !== hadConsent) {
    setHadConsent(hasConsent)
    setForm(emptyForm())
    setStep(1)
    setBlocked(null)
    setChecked(null)
    setAnswer(null)
    setWhenOpen(false)
    setConfirmOpen(false)
    setDiscardOpen(false)
    setSaveError(false)
  }
  const isSaving = useRef(false)
  const topRef = useRef<TextInputInstance | null>(null)
  const bottomRef = useRef<TextInputInstance | null>(null)
  const valueRef = useRef<TextInputInstance | null>(null)
  const backRef = useRef<ViewInstance | null>(null)
  const whenRef = useRef<ViewInstance | null>(null)
  const saveRef = useRef<ViewInstance | null>(null)
  // This screen is leaving: a window that closes with it must not pull the focus back here.
  const leave = () => {
    backRef.current = null
    saveRef.current = null
    onClose()
  }

  const missing = firstMissingField(form)
  const hasInput = form.value.trim() !== '' || form.valueSecondary.trim() !== ''
  const when: WhenChoice = form.measuredOn === addDays(today, -1) ? 'yesterday' : 'today'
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
    setStep(2)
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
    try {
      await services.saveReading({
        numberType: reading.type,
        value: reading.value,
        valueSecondary: reading.valueSecondary,
        unit: reading.unit,
        measuredOn: reading.measuredOn,
        inTargetRange: answer,
        source: 'manual',
      })
    } catch {
      isSaving.current = false
      setSaveError(true)
      AccessibilityInfo.announceForAccessibility(t('healthNumbers.saveError'))
      return
    }
    const change = unitSettingsChange(reading.type, reading.unit, preferences.settings)
    // The reading is saved; a unit that isn't remembered only means the default next time.
    if (change) void services.rememberUnit(change).catch(() => undefined)
    healthNumbersToast.show('healthNumbers.entry.saved')
    leave()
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
    if (isConfirmOpen || isWhenOpen || isDiscardOpen) return
    if (step === 2) {
      setStep(1)
      return
    }
    if (hasInput) setDiscardOpen(true)
    else onClose()
  }, [hasInput, isConfirmOpen, isDiscardOpen, isWhenOpen, onClose, step])

  // Android Back does the same as the Back button (E8); the edge swipe is off for this route.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back()
      return true
    })
    return () => subscription.remove()
  }, [back])

  const stepLine = t('healthNumbers.step', { step, count: 2 })
  const keyboardFor = (unit: HealthNumberUnit | null) => (unit === 'percent' || unit === 'mmol/L' ? 'decimal-pad' : 'number-pad')
  const typeChoices = typesByNumber[number].map((type) => ({
    value: type,
    label: t(typeLabelKeys[type]),
    testID: `healthNumbers.add.type.${typeTestIds[type]}`,
  }))

  const stepOneTitle = (
    <AppText variant="title" testID="healthNumbers.add.title">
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
        <View style={isStacked ? styles.group : styles.boxesInRow}>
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
            autoFocus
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
              autoFocus={preferences.lastTypes[number] != null}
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
          label={t('healthNumbers.when.value', { when: t(when === 'today' ? 'common.today' : 'common.yesterday') })}
          accessibilityLabel={`${t('healthNumbers.entry.date')}: ${t('healthNumbers.when.value', { when: t(when === 'today' ? 'common.today' : 'common.yesterday') })}`}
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
    </>
  )

  const readingLine = checked
    ? `${formatReadingValue(checked.reading, language)} ${unitSymbols[checked.reading.unit]} · ${t(when === 'today' ? 'common.today' : 'common.yesterday')}`
    : ''

  const stepTwo = (
    <View testID="healthNumbers.add.target" style={styles.group}>
      <SingleChoice<TargetRangeRowAnswer>
        question={t('pillar.healthNumbers.targetRange')}
        options={(['yes', 'no', 'not_sure'] as const).map((value) => ({ value, label: t(answerKeys[value]), testID: answerTestIds[value] }))}
        selected={answer}
        onSelect={(value) => {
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
      {hasConsent ? (
        <KeyboardAvoidingView
          testID="healthNumbers.add"
          behavior="padding"
          style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}
        >
          <FieldScrollView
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
        choice={when}
        onChoose={(choice) => update({ measuredOn: choice === 'yesterday' ? addDays(today, -1) : today })}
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
        <AppText variant="question">{t('healthNumbers.discard.title')}</AppText>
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
    </>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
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
