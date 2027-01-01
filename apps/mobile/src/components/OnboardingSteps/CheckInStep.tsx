import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { drinksStepperMax, drinksStepperStart, moodFaceOptions, spacing } from '../../consts'
import { useOnboarding, useOnboardingNavigation } from '../../hooks'
import type { CheckInAnswers } from '../../onboardingAnswers'
import { asksDrinksToday } from '../../onboardingFlow'
import { AppText, OnboardingScreen, PrimaryButton, SingleChoice, Stepper } from '../OnboardingParts'

type DrinksChoice = 'none' | '1' | '2' | 'threeOrMore'

const drinksChoiceFor = (drinks: number | null): DrinksChoice | null => {
  if (drinks === null) return null
  if (drinks === 0) return 'none'
  if (drinks === 1) return '1'
  if (drinks === 2) return '2'
  return 'threeOrMore'
}

const drinksFor: Record<DrinksChoice, number> = { none: 0, '1': 1, '2': 2, threeOrMore: drinksStepperStart }

// Screen 8, part 1: the first check-in. Drinkers (from screen 6) also see the drinks question.
// TODO(Halimat): custom face drawings; until then each face is a labelled answer button.
export const CheckInStep = () => {
  const { t, i18n } = useTranslation()
  const { answers, updateHealthAnswer } = useOnboarding()
  const { goNext } = useOnboardingNavigation('checkIn')
  const { checkIn } = answers
  const numberFormat = new Intl.NumberFormat(i18n.language)
  const drinksChoice = drinksChoiceFor(checkIn.drinksToday)

  const set = (change: Partial<CheckInAnswers>) =>
    updateHealthAnswer((current) => ({ ...current, checkIn: { ...current.checkIn, ...change } }))

  return (
    <OnboardingScreen
      step="checkIn"
      testID="onboarding.checkIn"
      footer={<PrimaryButton label={t('common.continue')} onPress={goNext} testID="onboarding.checkIn.continue" />}
    >
      <SingleChoice
        question={t('term.mood.question')}
        options={moodFaceOptions.map((option) => ({
          value: option.value,
          label: t(option.labelKey),
          testID: `onboarding.checkIn.mood.${option.id}`,
          // Design README 5: "Very low, 1 of 5".
          accessibilityLabel: t('onboarding.checkIn.faceA11yLabel', {
            mood: t(option.labelKey),
            position: option.value,
            total: moodFaceOptions.length,
          }),
        }))}
        selected={checkIn.mood}
        onSelect={(mood) => set({ mood })}
      />
      {asksDrinksToday(answers) ? (
        <View style={styles.drinks} testID="onboarding.checkIn.drinks">
          <SingleChoice
            question={t('checkIn.drinks.title')}
            options={[
              { value: 'none', label: t('checkIn.drinks.none'), testID: 'onboarding.checkIn.drinks.none' },
              { value: '1', label: numberFormat.format(1), testID: 'onboarding.checkIn.drinks.1' },
              { value: '2', label: numberFormat.format(2), testID: 'onboarding.checkIn.drinks.2' },
              { value: 'threeOrMore', label: t('checkIn.drinks.threeOrMore'), testID: 'onboarding.checkIn.drinks.3plus' },
            ]}
            selected={drinksChoice}
            onSelect={(choice: DrinksChoice) => set({ drinksToday: drinksFor[choice] })}
            layout="chip"
          />
          <AppText variant="secondary">{t('checkIn.drinks.helper')}</AppText>
          {drinksChoice === 'threeOrMore' ? (
            <Stepper
              label={t('checkIn.drinks.countLabel')}
              testID="onboarding.checkIn.drinks.count"
              value={checkIn.drinksToday}
              onChange={(drinksToday) => set({ drinksToday })}
              min={drinksStepperStart}
              max={drinksStepperMax}
              step={1}
              start={drinksStepperStart}
              format={(value) => numberFormat.format(value)}
            />
          ) : null}
        </View>
      ) : null}
    </OnboardingScreen>
  )
}

const styles = StyleSheet.create({
  drinks: {
    gap: spacing.card,
  },
})
