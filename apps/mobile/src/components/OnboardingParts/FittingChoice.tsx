import { useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { largeTextFontScale, spacing } from '../../consts'
import { AnswerButton } from './AnswerButton'
import type { ChoiceItem } from './ChoiceGroup'

export type FittingChoiceProps<Value> = {
  // Read by the screen reader; the heading, if there is one, stands above.
  accessibilityLabel: string
  options: readonly ChoiceItem<Value>[]
  selected: Value
  onSelect: (value: Value) => void
  testID: string
}

// A few short answers: side by side, each with the same share, only when every one fits in its share on one line. Else,
// and from 150% text, they stack (language-and-units.md 7). The mark has the same room picked or not, so picking never
// changes this.
export const FittingChoice = <Value extends string>({ accessibilityLabel, options, selected, onSelect, testID }: FittingChoiceProps<Value>) => {
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const [room, setRoom] = useState(0)
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>({})
  const measured = options.map(({ value }) => widths[value])
  const share = (room - spacing.item * (options.length - 1)) / options.length
  const isRow = !isLarge && measured.every((width) => width !== undefined && width <= share)
  return (
    <View onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)} testID={testID}>
      <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={isRow ? styles.row : styles.stack} testID={`${testID}.options`}>
        {options.map((option) => (
          <View key={option.value} style={isRow ? styles.share : null}>
            <AnswerButton
              label={option.label}
              accessibilityLabel={option.accessibilityLabel}
              isSelected={selected === option.value}
              onPress={() => onSelect(option.value)}
              testID={option.testID}
            />
          </View>
        ))}
      </View>
      {isLarge ? null : (
        <View style={styles.measureRoom} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {options.map(({ value, label }) => (
            <View
              key={value}
              style={styles.measured}
              onLayout={({ nativeEvent }) => {
                const width = Math.ceil(nativeEvent.layout.width)
                setWidths((known) => ({ ...known, [value]: width }))
              }}
              testID={`${testID}.measured.${value}`}
            >
              <AnswerButton label={label} isSelected={false} onPress={() => undefined} layout="chip" />
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.item,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.item,
  },
  share: {
    flex: 1,
  },
  // Wide enough that no label wraps, and drawn nowhere.
  measureRoom: {
    position: 'absolute',
    width: 2000,
    height: 0,
    overflow: 'hidden',
    opacity: 0,
  },
  measured: {
    alignSelf: 'flex-start',
  },
})
