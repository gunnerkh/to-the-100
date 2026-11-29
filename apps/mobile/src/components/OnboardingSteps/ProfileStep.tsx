import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { profileSteppers, spacing, type LabelledOption } from '../../consts'
import { useOnboarding, useOnboardingNavigation } from '../../hooks'
import type { ProfileAnswers, Sex } from '../../onboardingAnswers'
import { AppText, OnboardingScreen, PrimaryButton, SingleChoice, Stepper, ToggleRow } from '../OnboardingParts'

const sexOptions: readonly LabelledOption<Sex>[] = [
  { value: 'female', labelKey: 'onboarding.profile.sexFemale', id: 'female' },
  { value: 'male', labelKey: 'onboarding.profile.sexMale', id: 'male' },
  { value: 'unspecified', labelKey: 'onboarding.profile.sexNotSay', id: 'preferNotToSay' },
]

// Screen 4: confirm the profile. Fields start empty until Health pre-fill is built (platform-health
// reads only steps and sleep today); every field is a stepper or a choice, never a slider.
export const ProfileStep = () => {
  const { t, i18n } = useTranslation()
  const { answers, services, update } = useOnboarding()
  const { goNext } = useOnboardingNavigation('profile')
  const { profile } = answers
  const numberFormat = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 })
  const latestBirthYear = services.now().getFullYear() - profileSteppers.birthYear.maxAgeOffset

  const set = (change: Partial<ProfileAnswers>) =>
    update((current) => ({ ...current, profile: { ...current.profile, ...change } }))

  const weightText = (value: number) =>
    profile.hideWeight ? t('common.saved') : t('onboarding.profile.weightValue', { value: numberFormat.format(value) })

  return (
    <OnboardingScreen
      step="profile"
      testID="onboarding.profile"
      title={t('onboarding.profile.title')}
      footer={<PrimaryButton label={t('common.looksRight')} onPress={goNext} testID="onboarding.profile.continue" />}
    >
      <AppText>{t('onboarding.profile.note')}</AppText>
      <Stepper
        label={t('onboarding.profile.birthYear')}
        testID="onboarding.profile.birthYear"
        value={profile.birthYear}
        onChange={(birthYear) => set({ birthYear })}
        min={profileSteppers.birthYear.min}
        max={latestBirthYear}
        step={profileSteppers.birthYear.step}
        start={profileSteppers.birthYear.start}
        // Years are not grouped ("1965", not "1,965").
        format={String}
      />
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
        {profile.sex === 'unspecified' ? <AppText variant="secondary">{t('onboarding.profile.sexNotSayHint')}</AppText> : null}
      </View>
      <Stepper
        label={t('onboarding.profile.height')}
        testID="onboarding.profile.height"
        value={profile.heightCm}
        onChange={(heightCm) => set({ heightCm })}
        min={profileSteppers.heightCm.min}
        max={profileSteppers.heightCm.max}
        step={profileSteppers.heightCm.step}
        start={profileSteppers.heightCm.start}
        format={(value) => t('onboarding.profile.heightValue', { value: numberFormat.format(value) })}
      />
      <Stepper
        label={t('onboarding.profile.weight')}
        testID="onboarding.profile.weight"
        value={profile.weightKg}
        onChange={(weightKg) => set({ weightKg })}
        min={profileSteppers.weightKg.min}
        max={profileSteppers.weightKg.max}
        step={profileSteppers.weightKg.step}
        start={profileSteppers.weightKg.start}
        format={weightText}
      />
      <ToggleRow label={t('onboarding.profile.hideWeight')} value={profile.hideWeight} onChange={(hideWeight) => set({ hideWeight })}
        testID="onboarding.profile.hideWeight"
      />
      <SingleChoice
        question={t('onboarding.profile.wheelchair')}
        options={[
          { value: 'yes', label: t('common.yes'), testID: 'onboarding.profile.wheelchair.yes' },
          { value: 'no', label: t('common.no'), testID: 'onboarding.profile.wheelchair.no' },
        ]}
        selected={profile.wheelchair === null ? null : profile.wheelchair ? 'yes' : 'no'}
        onSelect={(choice) => set({ wheelchair: choice === 'yes' })}
        layout="chip"
      />
    </OnboardingScreen>
  )
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.item,
  },
})
