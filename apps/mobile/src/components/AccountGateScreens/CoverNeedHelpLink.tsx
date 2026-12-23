import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn } from '../../accessibilityFocus'
import { spacing } from '../../consts'
import { TextLink, TextLinkRoom } from '../OnboardingParts'

export type CoverNeedHelpLinkProps = {
  /** False keeps its space, so nothing moves when it shows. */
  isShown: boolean
  /** Need help was opened from this link and is closed again: screen-reader focus returns to it. */
  takesFocus: boolean
  onPress: () => void
  testID: string
}

// "Need help?" at the bottom of the account gate's screens (other-screens 3, RF-135): the same place on both, at every
// text size.
export const CoverNeedHelpLink = ({ isShown, takesFocus, onPress, testID }: CoverNeedHelpLinkProps) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const ref = useRef<ViewInstance | null>(null)
  useEffect(() => {
    if (!takesFocus) return undefined
    const frame = focusOn(ref)
    return () => cancelAnimationFrame(frame)
  }, [takesFocus])
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + spacing.item }]}>
      {isShown ? (
        <TextLink ref={ref} label={t('help.link')} onPress={onPress} testID={testID} />
      ) : (
        <View style={styles.hidden} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <TextLinkRoom label={t('help.link')} />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    paddingTop: spacing.item,
    paddingHorizontal: spacing.screenPadding,
  },
  hidden: {
    opacity: 0,
  },
})
