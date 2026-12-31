import { useFocusEffect } from 'expo-router'
import { useCallback, useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { AppState, Keyboard, StyleSheet, View, type TextInputInstance } from 'react-native'
import type { FocusTarget } from '../../accessibilityFocus'
import { longTitleMaxFontSizeMultiplier, spacing, type LabelledOption } from '../../consts'
import { useOnboarding, useOnboardingNavigation, useSetupNumbers, type SetupNumbers } from '../../hooks'
import type { ProfileAnswers, Sex } from '../../onboardingAnswers'
import { canCalculateScore, skipProfile } from '../../onboardingFlow'
import { cleanYearText, type ProfileNumber } from '../../profileNumbers'
import { MeasureField, MeasureInput } from '../MeasureField'
import { AppText, OnboardingScreen, PrimaryButton, SingleChoice, StatusMessage, ToggleRow } from '../OnboardingParts'
import { EntryUnitChoice } from '../UnitChoice'
import { NumberCheckDialog } from '../ValueCheckDialog'

const sexOptions: readonly LabelledOption<Sex>[] = [
  { value: 'female', labelKey: 'onboarding.profile.sexFemale', id: 'female' },
  { value: 'male', labelKey: 'onboarding.profile.sexMale', id: 'male' },
  { value: 'unspecified', labelKey: 'onboarding.profile.sexNotSay', id: 'preferNotToSay' },
]

const labelKeys = {
  birthYear: 'onboarding.profile.birthYear',
  height: 'onboarding.profile.height',
  weight: 'onboarding.profile.weight',
} as const satisfies Record<ProfileNumber, string>

type NumberFieldProps = {
  field: ProfileNumber
  numbers: SetupNumbers
  isHidden?: boolean
  fieldRef: RefObject<TextInputInstance | null>
}

// A label, its number field, the line about the number and the unit choice.
const NumberField = ({ field, numbers, isHidden = false, fieldRef }: NumberFieldProps) => {
  const { t } = useTranslation()
  const typed = numbers.typed(field)
  const unit = numbers.unit(field)
  const line = numbers.line(field)
  const testID = `onboarding.profile.${field}`
  const shared = { ref: fieldRef, label: t(labelKeys[field]), isHidden, isOutlined: line !== null, onLeave: () => numbers.leave(field), testID: `${testID}.field` }
  return (
    <View style={styles.group} testID={`${testID}.group`}>
      <AppText>{t(labelKeys[field])}</AppText>
      {unit === null ? (
        <MeasureField {...shared} isWhole value={typed.main} onChangeText={(text) => numbers.change(field, { main: cleanYearText(text), inches: '' })} />
      ) : (
        <MeasureInput {...shared} typed={typed} unit={unit} onChange={(next) => numbers.change(field, next)} />
      )}
      {line ? <StatusMessage text={line.text} notice={line.notice} isSilent={!line.isFirst} isLive={line.isFirst} testID={`${testID}.error`} /> : null}
      {isHidden && numbers.isSaved(field) ? (
        <View accessibilityLiveRegion="polite" testID={`${testID}.saved`}>
          <AppText variant="secondary">{t('common.saved')}</AppText>
        </View>
      ) : null}
      {field === 'birthYear' ? null : <EntryUnitChoice kind={field} />}
    </View>
  )
}

// Screen 4: confirm the profile (profile 5.1). Fields start empty until Health pre-fill is built (platform-health reads
// only steps and sleep today), and every one may stay empty. Without a health agreement it asks no weight and no
// wheelchair use (RF-248).
export const ProfileStep = () => {
  const { t } = useTranslation()
  const { answers, healthConsent, update, updateHealthAnswer } = useOnboarding()
  const isHealthOn = canCalculateScore(healthConsent)
  const { goNext } = useOnboardingNavigation('profile')
  const { profile } = answers
  const birthYearRef = useRef<TextInputInstance | null>(null)
  const heightRef = useRef<TextInputInstance | null>(null)
  const weightRef = useRef<TextInputInstance | null>(null)
  const fieldRefs = { birthYear: birthYearRef, height: heightRef, weight: weightRef }
  // Where the screen reader goes when the window closes: nowhere once the next page opens.
  const afterWindowRef = useRef<FocusTarget | undefined>(undefined)

  const numbers = useSetupNumbers({
    onDone: () => {
      afterWindowRef.current = undefined
      goNext()
    },
    onFocusField: (field) => {
      afterWindowRef.current = fieldRefs[field].current
      // A frame later: an open window closes first.
      requestAnimationFrame(() => fieldRefs[field].current?.focus())
    },
  })

  // A field can keep the focus when the person goes on: a tap on an answer leaves the keyboard open, and Back, the swipe
  // back and leaving the app don't always take the focus away first.
  const leaveAll = useRef(() => undefined as void)
  leaveAll.current = () => (['birthYear', 'height', 'weight'] as const).forEach(numbers.leave)
  const profileNow = useRef(profile)
  profileNow.current = profile
  // For Skip: the answers when the page opened, or was come back to.
  const opened = useRef(profile)
  useFocusEffect(
    useCallback(() => {
      opened.current = profileNow.current
      const subscription = AppState.addEventListener('change', (state) => {
        if (state !== 'active') leaveAll.current()
      })
      return () => {
        subscription.remove()
        leaveAll.current()
      }
    }, []),
  )

  const set = (change: Partial<ProfileAnswers>, save = update) => {
    leaveAll.current()
    save((current) => ({ ...current, profile: { ...current.profile, ...change } }))
  }

  const pressLooksRight = () => {
    Keyboard.dismiss()
    numbers.submit()
  }
  const pressSkip = () => {
    numbers.drop()
    const openedWith = opened.current
    update((current) => skipProfile(current, isHealthOn, openedWith))
    goNext()
  }

  return (
    <>
      <OnboardingScreen
        step="profile"
        testID="onboarding.profile"
        title={t('onboarding.profile.title')}
        titleMaxScale={longTitleMaxFontSizeMultiplier}
        onSkip={pressSkip}
        footer={<PrimaryButton label={t('common.looksRight')} onPress={pressLooksRight} testID="onboarding.profile.continue" />}
      >
        <AppText>{t(isHealthOn ? 'onboarding.profile.note' : 'onboarding.profile.noteWithoutAgreement')}</AppText>
        <NumberField field="birthYear" numbers={numbers} fieldRef={birthYearRef} />
        <View style={styles.group}>
          <SingleChoice
            question={t('onboarding.profile.sex')}
            options={sexOptions.map((option) => ({
              value: option.value,
              label: t(option.labelKey),
              testID: `onboarding.profile.sex.${option.id}`,
            }))}
            selected={profile.sex}
            onSelect={(sex) => set({ sex })}
          />
          {isHealthOn && profile.sex === 'unspecified' ? <AppText variant="secondary">{t('onboarding.profile.sexNotSayHint')}</AppText> : null}
        </View>
        <NumberField field="height" numbers={numbers} fieldRef={heightRef} />
        {isHealthOn ? (
          <>
            <NumberField field="weight" numbers={numbers} isHidden={profile.hideWeight} fieldRef={weightRef} />
            <ToggleRow label={t('onboarding.profile.hideWeight')} value={profile.hideWeight} onChange={(hideWeight) => set({ hideWeight })}
              testID="onboarding.profile.hideWeight.switch"
            />
            <SingleChoice
              question={t('onboarding.profile.wheelchair')}
              options={[
                { value: 'yes', label: t('common.yes'), testID: 'onboarding.profile.wheelchair.yes' },
                { value: 'no', label: t('common.no'), testID: 'onboarding.profile.wheelchair.no' },
              ]}
              selected={profile.wheelchair === null ? null : profile.wheelchair ? 'yes' : 'no'}
              onSelect={(choice) => set({ wheelchair: choice === 'yes' }, updateHealthAnswer)}
              layout="chip"
            />
          </>
        ) : null}
      </OnboardingScreen>
      <NumberCheckDialog
        visible={numbers.isAsking}
        question={numbers.question}
        onConfirm={numbers.confirm}
        onNotAdult={numbers.sayNotAdult}
        onChange={numbers.goBackToField}
        returnFocusRef={afterWindowRef}
      />
    </>
  )
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.item,
  },
})
