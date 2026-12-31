import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { keepWordsWhole } from '../../japaneseBreaks'
import { AppText, TextLink } from '../OnboardingParts'

export type FoodCarriedLineProps = {
  /** The last day the value counts, in the app language. */
  lastDay: string
  /** Null: today's food question isn't open. */
  onStartCheckIn: (() => void) | null
}

// In a break the last food answers still count (scoring spec 5; pillar-detail 5.3). A link, not a button: the card below
// can have the page's one primary button.
export const FoodCarriedLine = ({ lastDay, onStartCheckIn }: FoodCarriedLineProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.besideCard}>
      <AppText variant="secondary" testID="area.detail.foodCarried">
        {keepWordsWhole(t('pillar.food.stillCounts', { date: lastDay }))}
      </AppText>
      {onStartCheckIn ? <TextLink isFlush label={t('home.startCheckIn')} onPress={onStartCheckIn} testID="area.detail.foodCarried.startCheckIn" /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  besideCard: {
    marginHorizontal: 4,
  },
})
