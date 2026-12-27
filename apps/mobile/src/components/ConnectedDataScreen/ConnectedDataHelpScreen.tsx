import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { useIconSize, useLeaveInFront, useThemeColors } from '../../hooks'
import { AppText, DividedCard } from '../OnboardingParts'
import { ConnectedPage } from './ConnectedPage'

export type ConnectedDataHelpScreenProps = {
  // Health information is off or paused: the page closes, as Connected data under it does.
  isHealthOff: boolean
  onBack: () => void
}

const steps = ['connectedData.helpStep1', 'connectedData.helpStep2', 'connectedData.helpStep3', 'connectedData.helpStep4'] as const

const testIDs = { screen: 'connectedData.helpPage.screen', back: 'connectedData.helpPage.back', title: 'connectedData.helpPage.title' }

// iPhone: where to turn items on or off in the Health app (permissions 2.4). Only words: Apple has no public link to that
// page.
export const ConnectedDataHelpScreen = ({ isHealthOff, onBack }: ConnectedDataHelpScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { leave } = useLeaveInFront()
  useEffect(() => {
    if (isHealthOff) leave(onBack)
  }, [isHealthOff, leave, onBack])
  // The circle grows with its number.
  const circle = useIconSize(circleSize)
  return (
    <ConnectedPage title={t('connectedData.help')} onBack={() => leave(onBack)} testIDs={testIDs}>
      <DividedCard testID="connectedData.helpPage.steps">
        {steps.map((key, index) => (
          <View key={key} accessible accessibilityLabel={`${index + 1}. ${t(key)}`} style={styles.step}>
            <View style={[styles.circle, { minWidth: circle, minHeight: circle, borderRadius: circle / 2, backgroundColor: themeColors.selectedBackground }]}>
              <AppText variant="strong">{index + 1}</AppText>
            </View>
            <View style={styles.text}>
              <AppText>{t(key)}</AppText>
            </View>
          </View>
        ))}
      </DividedCard>
    </ConnectedPage>
  )
}

const circleSize = 32

const styles = StyleSheet.create({
  step: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
    paddingVertical: spacing.cardGap,
  },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
  },
})
