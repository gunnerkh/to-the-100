import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { AnswerButton } from '../OnboardingParts'

export type AnswerOption<Value> = { value: Value; label: string; testID: string }

export type AnswerListProps<Value> = {
  options: readonly AnswerOption<Value>[]
  selected: Value | null
  onSelect: (value: Value) => void
}

// Answer buttons, full width and stacked, single choice. Read as "Most of the time, 2 of 6" (section 17).
// Nothing is pre-selected; tapping another answer moves the tick.
export const AnswerList = <Value,>({ options, selected, onSelect }: AnswerListProps<Value>) => {
  const { t } = useTranslation()
  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {options.map((option, index) => (
        <AnswerButton
          key={option.testID}
          label={option.label}
          isSelected={selected === option.value}
          onPress={() => onSelect(option.value)}
          accessibilityLabel={t('weeklyReview.answerA11yLabel', { label: option.label, position: index + 1, count: options.length })}
          testID={option.testID}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.item,
  },
})
