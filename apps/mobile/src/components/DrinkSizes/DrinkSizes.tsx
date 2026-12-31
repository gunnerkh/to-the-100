import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { largeTextFontScale, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { keepPureAlcoholWhole } from '../../japaneseBreaks'
import { AppText, Disclosure } from '../OnboardingParts'

export type DrinkSize = { drink: string; amount: string }

// One list is one text: a size per line, with "|" between the drink and its amount (alcohol-questions.md 5).
export const drinkSizesOf = (list: string): DrinkSize[] =>
  list.split('\n').map((line) => {
    const [drink = '', amount = ''] = line.split('|')
    return { drink: drink.trim(), amount: amount.trim() }
  })

const SizeList = ({ title, list }: { title: string; list: string }) => {
  const themeColors = useThemeColors()
  const drawnTitle = keepPureAlcoholWhole(title)
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  return (
    <View>
      <AppText variant="strong" accessibilityLabel={drawnTitle === title ? undefined : title}>
        {drawnTitle}
      </AppText>
      {drinkSizesOf(list).map(({ drink, amount }, index) => (
        <View
          key={drink}
          accessible
          accessibilityLabel={`${drink}, ${amount}`}
          style={[styles.size, isLarge ? null : styles.oneLine, index > 0 && [styles.divided, { borderColor: themeColors.divider }]]}
        >
          <AppText>{drink}</AppText>
          <AppText>{amount}</AppText>
        </View>
      ))}
    </View>
  )
}

// "See drink sizes", which opens in place: the check-in, "Any days we missed?" and the alcohol questions.
export const DrinkSizes = ({ testID }: { testID: string }) => {
  const { t } = useTranslation()
  return (
    <Disclosure label={t('checkIn.drinks.sizesLink')} testID={testID}>
      <View style={styles.lists}>
        <SizeList title={t('checkIn.drinks.oneDrinkTitle')} list={t('checkIn.drinks.oneDrinkExamples')} />
        <SizeList title={t('checkIn.drinks.containersTitle')} list={t('checkIn.drinks.containerCounts')} />
        <AppText variant="secondary">{t('checkIn.drinks.strongerDrinks')}</AppText>
      </View>
    </Disclosure>
  )
}

const styles = StyleSheet.create({
  lists: {
    gap: spacing.cardGap,
  },
  size: {
    paddingVertical: spacing.item / 2,
  },
  // An amount that doesn't fit beside its drink goes under it.
  oneLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: spacing.cardGap,
  },
  divided: {
    borderTopWidth: 1,
  },
})
