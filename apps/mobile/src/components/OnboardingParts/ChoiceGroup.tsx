import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { AnswerButton } from './AnswerButton'
import { AppText, type AppTextProps } from './AppText'

export type ChoiceItem<Value> = {
  value: Value
  label: string
  // A second line in the button, in smaller text.
  detail?: string
  accessibilityLabel?: string
  testID?: string
}

type BaseProps<Value> = {
  question?: string
  options: readonly ChoiceItem<Value>[]
  layout?: 'fill' | 'chip'
}

export type SingleChoiceProps<Value> = BaseProps<Value> & {
  selected: Value | null
  onSelect: (value: Value) => void
  // For a screen that moves the screen reader's focus to the question.
  questionRef?: AppTextProps['ref']
}

const groupStyle = (layout: 'fill' | 'chip') => (layout === 'chip' ? styles.chips : styles.stack)

// One question with large answer buttons. Tapping the chosen answer again keeps it (no accidental clear).
export const SingleChoice = <Value extends string | number>({
  question,
  options,
  selected,
  onSelect,
  questionRef,
  layout = 'fill',
}: SingleChoiceProps<Value>) => (
  <View style={styles.group}>
    {question ? (
      <AppText variant="question" ref={questionRef}>
        {question}
      </AppText>
    ) : null}
    <View accessibilityRole="radiogroup" accessibilityLabel={question} style={groupStyle(layout)}>
      {options.map((option) => (
        <AnswerButton
          key={String(option.value)}
          label={option.label}
          detail={option.detail}
          accessibilityLabel={option.accessibilityLabel}
          testID={option.testID}
          isSelected={selected === option.value}
          onPress={() => onSelect(option.value)}
          layout={layout}
        />
      ))}
    </View>
  </View>
)

export type MultiChoiceProps<Value> = BaseProps<Value> & {
  selected: readonly Value[]
  onToggle: (value: Value) => void
}

export const MultiChoice = <Value extends string>({
  question,
  options,
  selected,
  onToggle,
  layout = 'chip',
}: MultiChoiceProps<Value>) => (
  <View style={styles.group}>
    {question ? <AppText variant="question">{question}</AppText> : null}
    <View style={groupStyle(layout)}>
      {options.map((option) => (
        <AnswerButton
          key={option.value}
          kind="checkbox"
          label={option.label}
          accessibilityLabel={option.accessibilityLabel}
          testID={option.testID}
          isSelected={selected.includes(option.value)}
          onPress={() => onToggle(option.value)}
          layout={layout}
        />
      ))}
    </View>
  </View>
)

const styles = StyleSheet.create({
  group: {
    gap: spacing.card,
  },
  stack: {
    gap: spacing.item,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.item,
  },
})
