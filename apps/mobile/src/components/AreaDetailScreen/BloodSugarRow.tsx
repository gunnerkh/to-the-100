import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, StyleSheet, View, type ViewInstance } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import { useBloodSugarChoice, type SaveBloodSugarChoice } from '../../hooks'
import { AppText, StatusMessage, TextLink } from '../OnboardingParts'

export type BloodSugarRowProps = {
  onLeaveOut: SaveBloodSugarChoice
  // The row while blood sugar counts.
  children: ReactNode
}

/** Blood sugar on the Health numbers page, with "Leave blood sugar out of my score" and the way back (health-numbers 5.2). */
export const BloodSugarRow = ({ onLeaveOut, children }: BloodSugarRowProps) => {
  const { t } = useTranslation()
  const { isLeftOut, savedChoice, saveError, choose } = useBloodSugarChoice(onLeaveOut)
  const linkRef = useRef<ViewInstance>(null)
  const name = t('pillar.healthNumbers.bloodSugar.name')
  const leftOutLine = t('healthNumbers.sugar.leftOut')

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
          <TextLink ref={linkRef} isFlush label={t('healthNumbers.sugar.addBack')} onPress={() => void choose(false)} testID="area.detail.reading.bloodSugar.addBack" />
        </>
      ) : (
        <>
          {children}
          <TextLink ref={linkRef} isFlush label={t('healthNumbers.sugar.leaveOut')} onPress={() => void choose(true)} testID="area.detail.reading.bloodSugar.leaveOut" />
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
  helper: {
    paddingBottom: 12,
  },
})
