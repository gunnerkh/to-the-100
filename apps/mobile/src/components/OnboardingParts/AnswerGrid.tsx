import { useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { largeTextFontScale, spacing } from '../../consts'
import { AnswerButton, AnswerHeightContext, setupAnswerHeight } from './AnswerButton'
import type { ChoiceItem } from './ChoiceGroup'

export type AnswerGridOption<Value> = ChoiceItem<Value> & {
  // The label with its line breaks (japaneseBreaks.ts), for drawing only.
  drawnLabel?: string
  // Over the full width, above or below the columns.
  isWide?: boolean
  // The label's words as they are drawn. Default: the label is one word.
  words?: readonly string[]
}

export type AnswerGridProps<Value> = {
  // The question: the group's name for the screen reader.
  accessibilityLabel: string
  options: readonly AnswerGridOption<Value>[]
  columns: number
  selected: Value | null
  onSelect: (value: Value) => void
  testID: string
}

const rowsOf = <Value,>(options: readonly AnswerGridOption<Value>[], columns: number): AnswerGridOption<Value>[][] =>
  options.reduce<AnswerGridOption<Value>[][]>((rows, option) => {
    const last = rows[rows.length - 1]
    if (!last || option.isWide || last[0]?.isWide || last.length === columns) return [...rows, [option]]
    return [...rows.slice(0, -1), [...last, option]]
  }, [])

/**
 * Many short answers in columns, in the same order at every text size (alcohol-questions.md 2). One column from 150%
 * text, and as soon as one word of an answer in a column doesn't fit in its button: long answers wrap, words never break.
 * As high as setup's answers on every screen.
 */
export const AnswerGrid = <Value extends string>({ accessibilityLabel, options, columns, selected, onSelect, testID }: AnswerGridProps<Value>) => {
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const [room, setRoom] = useState<number | null>(null)
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>({})
  const words = [...new Set(options.filter(({ isWide }) => !isWide).flatMap((option) => option.words ?? [option.drawnLabel ?? option.label]))]
  const share = room === null ? null : (room - spacing.item * (columns - 1)) / columns
  const isGrid = !isLarge && (share === null || words.every((word) => (widths[word] ?? 0) <= share))

  const button = (option: AnswerGridOption<Value>) => (
    <AnswerButton
      label={option.drawnLabel ?? option.label}
      accessibilityLabel={option.accessibilityLabel ?? (option.drawnLabel ? option.label : undefined)}
      isSelected={selected === option.value}
      onPress={() => onSelect(option.value)}
      layout={isGrid && !option.isWide ? 'cell' : 'fill'}
      testID={option.testID}
    />
  )

  return (
    <View onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)} testID={testID}>
      <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.rows} testID={`${testID}.options`}>
        <AnswerHeightContext value={setupAnswerHeight}>
          {rowsOf(options, isGrid ? columns : 1).map((row) => (
            <View key={row[0]?.value} style={styles.row}>
              {row.map((option) => (
                <View key={option.value} style={styles.cell}>
                  {button(option)}
                </View>
              ))}
              {isGrid && !row[0]?.isWide ? Array.from({ length: columns - row.length }, (_, index) => <View key={index} style={styles.cell} />) : null}
            </View>
          ))}
        </AnswerHeightContext>
      </View>
      {isLarge ? null : (
        <View style={styles.measureRoom} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {words.map((word, index) => (
            <View
              key={word}
              style={styles.measured}
              onLayout={({ nativeEvent }) => {
                const width = Math.ceil(nativeEvent.layout.width)
                setWidths((known) => ({ ...known, [word]: width }))
              }}
              testID={`${testID}.measured.${index}`}
            >
              <AnswerButton label={word} isSelected={false} onPress={() => undefined} layout="cell" isFocusable={false} />
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  rows: {
    gap: spacing.item,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.item,
  },
  cell: {
    flex: 1,
  },
  // Wide enough that no word wraps, and drawn nowhere.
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
