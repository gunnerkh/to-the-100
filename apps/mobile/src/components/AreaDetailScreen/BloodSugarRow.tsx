import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import { largeTextFontScale, spacing } from '../../consts'
import { useBloodSugarChoice, type SaveBloodSugarChoice } from '../../hooks'
import { notSavedToast } from '../../notSavedToast'
import { AppText, StatusMessage, TextLink } from '../OnboardingParts'

// A second tap this soon after the change was meant for the link that is gone.
const secondTapMs = 500

export type BloodSugarRowProps = {
  onLeaveOut: SaveBloodSugarChoice
  // The row while blood sugar counts.
  children: ReactNode
}

/** Blood sugar on the Health numbers page, with "Leave blood sugar out of my score" and the way back (health-numbers 5.2). */
export const BloodSugarRow = ({ onLeaveOut, children }: BloodSugarRowProps) => {
  const { t } = useTranslation()
  const { isLeftOut, savedChoice, saveError, choose } = useBloodSugarChoice(onLeaveOut, notSavedToast.show)
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const linkRef = useRef<ViewInstance>(null)
  const name = t('pillar.healthNumbers.bloodSugar.name')
  const leftOutLine = t('healthNumbers.sugar.leftOut')

  // With no reading the two links stand almost in the same place, so a double tap would undo itself. It shows nowhere: the
  // link looks the same and has the focus at once. A screen reader's double tap is one press.
  const shown = useRef(isLeftOut)
  const isJustChanged = useRef(false)
  useLayoutEffect(() => {
    if (shown.current === isLeftOut) return undefined
    shown.current = isLeftOut
    isJustChanged.current = true
    const timer = setTimeout(() => {
      isJustChanged.current = false
    }, secondTapMs)
    return () => {
      clearTimeout(timer)
      isJustChanged.current = false
    }
  }, [isLeftOut])
  const press = (leaveOut: boolean) => {
    if (!isJustChanged.current) void choose(leaveOut)
  }

  // The link that was tapped is gone; the other one stands in its place.
  useEffect(() => {
    if (!savedChoice) return undefined
    if (savedChoice.isLeftOut) AccessibilityInfo.announceForAccessibility(leftOutLine)
    const frame = focusOn(linkRef)
    return () => cancelAnimationFrame(frame)
  }, [leftOutLine, savedChoice])

  return (
    <View>
      {isLeftOut ? (
        <>
          <View accessible accessibilityLabel={`${name}. ${leftOutLine}`} testID="area.detail.reading.bloodSugar" style={styles.leftOut}>
            <AppText variant="strong">{name}</AppText>
            <AppText variant="quiet">{leftOutLine}</AppText>
          </View>
          <TextLink ref={linkRef} isFlush isRoomy={isLarge} label={t('healthNumbers.sugar.addBack')} onPress={() => press(false)} testID="area.detail.reading.bloodSugar.addBack" />
        </>
      ) : (
        <>
          {children}
          <View style={isLarge && styles.belowLink}>
            <TextLink ref={linkRef} isFlush isRoomy={isLarge} label={t('healthNumbers.sugar.leaveOut')} onPress={() => press(true)} testID="area.detail.reading.bloodSugar.leaveOut" />
          </View>
          <View style={styles.helper}>
            <AppText variant="secondary">{t('healthNumbers.sugar.leaveOutHelper')}</AppText>
          </View>
        </>
      )}
      {saveError ? <StatusMessage text={t('healthNumbers.saveError')} notice={saveError} testID="area.detail.state.leaveOutError" /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  leftOut: {
    gap: 2,
    paddingTop: 10,
  },
  // Keeps the tap area off the words of "Add a reading" above.
  belowLink: {
    marginTop: spacing.item,
  },
  helper: {
    paddingBottom: 12,
  },
})
