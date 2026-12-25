import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import {
  faceSize,
  largeFaceButtonHeight,
  largeTextFontScale,
  lineHeights,
  maxFontSizeMultiplier,
  minTapTarget,
  radius,
  spacing,
  typography,
  type LabelledOption,
} from '../../consts'
import { useThemeColors } from '../../hooks'
import { Face, type FaceValue } from '../Drawings'
import { SelectionMark, selectionFrame } from '../OnboardingParts'

export type FaceScaleProps<Value extends FaceValue> = {
  // Read as the group label by screen readers.
  question: string
  options: readonly LabelledOption<Value>[]
  selected: Value | null
  onSelect: (value: Value) => void
  // `<prefix>.<id>`, for example `checkIn.mood.answer.4`.
  testIDPrefix: string
}

// Five faces with a word under each. Labels wrap, never truncate. From 150% text the faces become a vertical
// list of full-width buttons, each at least 56 pt tall (daily check-in, card B and "Large text").
export const FaceScale = <Value extends FaceValue>({ question, options, selected, onSelect, testIDPrefix }: FaceScaleProps<Value>) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  const isList = fontScale >= largeTextFontScale

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={question} style={isList ? styles.list : styles.row}>
      {options.map((option) => {
        const isSelected = selected === option.value
        const label = t(option.labelKey)
        return (
          <Pressable
            key={option.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            // Design README 5: "Very low, 1 of 5".
            accessibilityLabel={t('onboarding.checkIn.faceA11yLabel', { mood: label, position: option.value, total: options.length })}
            testID={`${testIDPrefix}.${option.id}`}
            onPress={() => onSelect(option.value)}
            style={({ pressed }) => [
              isList ? styles.listButton : styles.faceButton,
              selectionFrame(isSelected, isList ? listPadding : facePadding),
              {
                borderColor: isSelected ? themeColors.accent : themeColors.border,
                backgroundColor: isSelected ? themeColors.selectedBackground : themeColors.card,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Face value={option.value} size={faceSize} testID={`${testIDPrefix}.${option.id}.face`} />
            <Text
              maxFontSizeMultiplier={maxFontSizeMultiplier}
              style={[isList ? styles.listLabel : styles.faceLabel, { color: themeColors.text }]}
            >
              {label}
            </Text>
            {/* MF-16: the list shows a radio mark in both states; the row of faces keeps an empty 20 pt slot under the
                word until picked, so the picked face never grows taller. */}
            <SelectionMark
              kind={isList ? 'radio' : 'tickOnly'}
              isSelected={isSelected}
              size={isList ? 22 : 20}
              testID={`${testIDPrefix}.${option.id}`}
            />
          </Pressable>
        )
      })}
    </View>
  )
}

const facePadding = { horizontal: 2, vertical: spacing.item }
const listPadding = { horizontal: spacing.card, vertical: spacing.item }

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.item,
  },
  list: {
    gap: spacing.item,
  },
  faceButton: {
    flex: 1,
    minWidth: minTapTarget,
    minHeight: minTapTarget + 24,
    borderRadius: radius.face,
    alignItems: 'center',
    gap: 4,
  },
  listButton: {
    minHeight: largeFaceButtonHeight,
    borderRadius: radius.answer,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  faceLabel: {
    fontSize: typography.secondary,
    lineHeight: lineHeights.secondary,
    textAlign: 'center',
  },
  listLabel: {
    flex: 1,
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
})
