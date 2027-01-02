import { useState, type Ref } from 'react'
import { StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native'
import { largeTextFontScale, spacing } from '../../consts'
import { keepFromHealthWhole } from '../../japaneseBreaks'
import { SecondaryButton } from '../OnboardingParts'

export type FromHealthButtonsProps = {
  saveRef: Ref<ViewInstance>
  saveLabel: string
  saveA11yLabel: string
  onSave: () => void
  dontSaveLabel: string
  dontSaveA11yLabel: string
  onDontSave: () => void
  testID: string
}

// Two equal buttons, so that neither answer is suggested: side by side with the same share when both fit on one line, else, and
// from 150% text, under each other (docs/design/profile.md 10). Measured like `FittingChoice`.
export const FromHealthButtons = ({ saveRef, saveLabel, saveA11yLabel, onSave, dontSaveLabel, dontSaveA11yLabel, onDontSave, testID }: FromHealthButtonsProps) => {
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const [room, setRoom] = useState(0)
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>({})
  const labels = [saveLabel, dontSaveLabel].map(keepFromHealthWhole)
  const share = (room - spacing.item) / labels.length
  const isRow = !isLarge && labels.every((label) => (widths[label] ?? Infinity) <= share)
  const place = isRow ? styles.share : null
  return (
    <View onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)} testID={`${testID}.room`}>
      <View style={isRow ? styles.row : styles.stack} testID={`${testID}.buttons`}>
        <View style={place}>
          <SecondaryButton ref={saveRef} label={keepFromHealthWhole(saveLabel)} accessibilityLabel={saveA11yLabel} onPress={onSave} testID={`${testID}.save`} />
        </View>
        <View style={place}>
          <SecondaryButton label={keepFromHealthWhole(dontSaveLabel)} accessibilityLabel={dontSaveA11yLabel} onPress={onDontSave} testID={`${testID}.dontSave`} />
        </View>
      </View>
      {isLarge ? null : (
        <View style={styles.measureRoom} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {labels.map((label, index) => (
            <View
              key={index}
              style={styles.measured}
              onLayout={({ nativeEvent }) => {
                const width = Math.ceil(nativeEvent.layout.width)
                setWidths((known) => ({ ...known, [label]: width }))
              }}
              testID={`${testID}.measured.${index}`}
            >
              <SecondaryButton label={label} onPress={() => undefined} />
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
