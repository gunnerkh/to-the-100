import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TextInput, View } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, reasonOptions, spacing, typography } from '../../consts'
import { useOnboarding, useOnboardingNavigation, useThemeColors } from '../../hooks'
import { signInPath, toggleItem } from '../../onboardingFlow'
import { AppText, MultiChoice, OnboardingScreen, PrimaryButton, TextLink } from '../OnboardingParts'

// Screen 1: welcome and "your why". Not scored; no Skip because Continue works with nothing chosen.
export const WelcomeStep = () => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { answers, update } = useOnboarding()
  const router = useRouter()
  const { goNext } = useOnboardingNavigation('welcome')

  return (
    <OnboardingScreen
      step="welcome"
      testID="onboarding.welcome"
      footer={
        <>
          <PrimaryButton label={t('common.continue')} onPress={goNext} testID="onboarding.welcome.continue" />
          {/* Opens sign-in, outside the numbered steps (Kataoka, 29 Nov). */}
          <TextLink label={t('onboarding.welcome.signInLink')} onPress={() => router.push(signInPath)} testID="onboarding.welcome.haveAccount" />
        </>
      }
    >
      <AppText variant="secondary">{t('app.name')}</AppText>
      <AppText variant="title">{t('onboarding.welcome.title')}</AppText>
      <AppText>{t('onboarding.welcome.body')}</AppText>
      <MultiChoice
        question={t('onboarding.why.question')}
        options={reasonOptions.map((option) => ({
          value: option.value,
          label: t(option.labelKey),
          testID: `onboarding.welcome.why.${option.id}`,
        }))}
        selected={answers.reasons}
        onToggle={(reason) => update((current) => ({ ...current, reasons: toggleItem(current.reasons, reason) }))}
      />
      {answers.reasons.includes('other') ? (
        <View style={styles.field}>
          <AppText>{t('onboarding.why.otherInputLabel')}</AppText>
          <TextInput
            accessibilityLabel={t('onboarding.why.otherInputLabel')}
            testID="onboarding.welcome.why.otherText"
            value={answers.reasonOther}
            onChangeText={(text) => update((current) => ({ ...current, reasonOther: text }))}
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            multiline
            style={[styles.input, { color: themeColors.text, borderColor: themeColors.border }]}
          />
        </View>
      ) : null}
    </OnboardingScreen>
  )
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.item,
  },
  input: {
    minHeight: minTapTarget * 2,
    borderWidth: 1,
    borderRadius: radius.button,
    padding: spacing.card,
    fontSize: typography.body,
    textAlignVertical: 'top',
  },
})
