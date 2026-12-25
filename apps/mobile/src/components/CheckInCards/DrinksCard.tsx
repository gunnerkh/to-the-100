import Ionicons from '@expo/vector-icons/Ionicons'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { clearPatch, isCardAnswered } from '../../checkInAnswers'
import { checkInDrinksStepper, largestTextFontScale, minTapTarget, spacing } from '../../consts'
import { useMealLogs, useThemeColors } from '../../hooks'
import { displayDrinkCount } from '../../snapDrinks'
import { AppText, Disclosure, SingleChoice, Stepper } from '../OnboardingParts'
import { CheckInCard } from './CheckInCard'
import type { CardProps } from './types'

type DrinksChoice = 'none' | '1' | '2' | 'threeOrMore'

const drinksChoiceFor = (drinks: number | null): DrinksChoice | null => {
  if (drinks === null) return null
  if (drinks === 0) return 'none'
  if (drinks === 1) return '1'
  if (drinks === 2) return '2'
  return 'threeOrMore'
}

const drinksFor: Record<DrinksChoice, number> = { none: 0, '1': 1, '2': 2, threeOrMore: checkInDrinksStepper.start }

// Card C (drinkers with score consent; a day card). "None" is 0 drinks, a real answer. Every "1 drink" example is
// 10 g of pure alcohol; larger containers show their count (scoring spec 6.8, glossary G52).
// TODO(Halimat): drink pictures per language; until then the sizes are text in a "See drink sizes" link.
export const DrinksCard = ({ answers, day, onAnswer, onFinished, dayTag, onLayout, headerRef, onSnapOrSay, pastDay = false }: CardProps) => {
  const base = pastDay ? 'weeklyReview.otherDays.drinks' : 'checkIn.drinks'
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  // Grams from drinks confirmed by Snap or say; the nearest answer was filled in when the log was saved (card C).
  const loggedGrams = useMealLogs()?.forDay(day)?.alcoholGrams ?? 0
  const numberFormat = new Intl.NumberFormat(i18n.language)
  const choice = drinksChoiceFor(answers.drinks)

  return (
    <CheckInCard
      eyebrow={dayTag}
      title={t(pastDay ? 'weeklyReview.otherDays.drinksTitle' : dayTag ? 'checkIn.drinks.titleYesterday' : 'checkIn.drinks.title')}
      testID={base}
      cardName={t('checkIn.cardName.drinks')}
      isAnswered={isCardAnswered('drinks', answers)}
      onClear={() => onAnswer(clearPatch.drinks)}
      onLayout={onLayout}
      headerRef={headerRef}
    >
      <View style={styles.answers}>
        <View style={styles.choices}>
          <SingleChoice
            options={[
              { value: 'none', label: t('checkIn.drinks.none'), testID: `${base}.answer.none` },
              { value: '1', label: numberFormat.format(1), testID: `${base}.answer.1` },
              { value: '2', label: numberFormat.format(2), testID: `${base}.answer.2` },
              { value: 'threeOrMore', label: t('checkIn.drinks.threeOrMore'), testID: `${base}.answer.3plus` },
            ]}
            selected={choice}
            onSelect={(next: DrinksChoice) => {
              if (next === choice) return
              const isFirstAnswer = answers.drinks === null
              onAnswer({ drinks: drinksFor[next] })
              // "3 or more" opens the stepper, so the card is not finished yet.
              if (isFirstAnswer && next !== 'threeOrMore') onFinished()
            }}
            layout={fontScale >= largestTextFontScale ? 'fill' : 'chip'}
          />
        </View>
        {/* Opens Snap or say on the voice screen. */}
        {pastDay || !onSnapOrSay ? null : (<Pressable
          accessibilityRole="button"
          accessibilityLabel={t('checkIn.drinks.voiceA11yLabel')}
          onPress={() => onSnapOrSay('voice')}
          testID={`${base}.voice`}
          style={({ pressed }) => [styles.mic, { borderColor: themeColors.accent, backgroundColor: themeColors.card, opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons name="mic-outline" size={24} color={themeColors.accent} />
        </Pressable>)}
      </View>
      {loggedGrams > 0 ? (
        <AppText variant="secondary" testID={`${base}.fromLogs`}>
          {t('checkIn.drinks.fromLogs', { count: displayDrinkCount(loggedGrams) })}
        </AppText>
      ) : null}
      {choice === 'threeOrMore' ? (
        <Stepper
          label={t('checkIn.drinks.countLabel')}
          testID={`${base}.count`}
          value={answers.drinks}
          onChange={(drinks) => onAnswer({ drinks })}
          min={checkInDrinksStepper.start}
          max={checkInDrinksStepper.max}
          step={1}
          start={checkInDrinksStepper.start}
          format={(value) => numberFormat.format(value)}
        />
      ) : null}
      <AppText variant="secondary">{t('checkIn.drinks.helper')}</AppText>
      <Disclosure label={t('checkIn.drinks.sizesLink')} testID={`${base}.sizes`}>
        <View style={styles.sizes}>
          <AppText>{t('checkIn.drinks.oneDrinkTitle')}</AppText>
          <AppText variant="secondary">{t('checkIn.drinks.oneDrinkExamples')}</AppText>
          <AppText>{t('checkIn.drinks.containersTitle')}</AppText>
          <AppText variant="secondary">{t('checkIn.drinks.containerCounts')}</AppText>
        </View>
      </Disclosure>
    </CheckInCard>
  )
}

const styles = StyleSheet.create({
  answers: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.item,
  },
  choices: {
    flex: 1,
  },
  mic: {
    width: minTapTarget,
    height: minTapTarget,
    borderRadius: minTapTarget / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizes: {
    gap: spacing.item,
  },
})
