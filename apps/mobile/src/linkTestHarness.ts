import { screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

const boxOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style)

/** A link in a card: its words start where the card's text starts, and the tap area stays 48 points. */
export const expectFlushLink = (testID: string) => expect(boxOf(testID)).toMatchObject({ paddingHorizontal: 0, minHeight: 48, minWidth: 48 })

/** The same at the card's right edge ("Add"). */
export const expectEndFlushLink = (testID: string) => {
  expectFlushLink(testID)
  expect(boxOf(testID).alignItems).toBe('flex-end')
}
