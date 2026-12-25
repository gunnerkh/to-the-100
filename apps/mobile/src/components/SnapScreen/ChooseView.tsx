import Ionicons from '@expo/vector-icons/Ionicons'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, PrimaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { SnapFrame } from './SnapFrame'

export type ChooseViewProps = {
  isOffline: boolean
  // "Photo and voice logging need internet…", after a tap while offline.
  showsOfflineLine: boolean
  // "Photo and voice logging aren't ready…": AI reading can't be used (no AI-logging consent, signed out, no
  // backend). Capture stays closed; "Choose foods instead" becomes the main button.
  showsUnavailableLine: boolean
  onTakePhoto: () => void
  onSayIt: () => void
  onChooseFoods: () => void
  onClose: () => void
}

type CaptureButtonProps = {
  label: string
  icon: 'camera-outline' | 'mic-outline'
  isOffline: boolean
  onPress: () => void
  testID: string
}

// Large button. Offline it stays visible and focusable, in the quiet colours of a busy button, with the words "Needs internet" on it
// (snap-confirm 7.1), so the state never rests on colour alone.
const CaptureButton = ({ label, icon, isOffline, onPress, testID }: CaptureButtonProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isOffline ? t('snap.offline.a11yLabel', { label }) : label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.capture,
        isOffline ? { borderColor: themeColors.border, backgroundColor: themeColors.surface } : { borderColor: themeColors.accent, backgroundColor: themeColors.card },
        { opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <Ionicons name={icon} size={32} color={isOffline ? themeColors.secondaryText : themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
      <View style={styles.captureText}>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.captureLabel, { color: isOffline ? themeColors.secondaryText : themeColors.text }]}>
          {label}
        </Text>
        {isOffline ? (
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.captureNote, { color: themeColors.secondaryText }]} testID={`${testID}.offline`}>
            {t('snap.offline.button')}
          </Text>
        ) : null}
      </View>
    </Pressable>
  )
}

// The Snap or say screen (snap-confirm 2.2): "Take a photo", "Say it", and always "Choose foods instead".
export const ChooseView = ({ isOffline, showsOfflineLine, showsUnavailableLine, onTakePhoto, onSayIt, onChooseFoods, onClose }: ChooseViewProps) => {
  const { t } = useTranslation()
  const choosesFoodsFirst = isOffline || showsUnavailableLine
  return (
    <SnapFrame
      title={t('snap.screen.title')}
      onClose={onClose}
      testID="snap.screen"
      footer={
        choosesFoodsFirst ? (
          <PrimaryButton label={t('snap.chooseFoodsInstead')} onPress={onChooseFoods} testID="snap.screen.chooseFoods" />
        ) : (
          <TextLink label={t('snap.chooseFoodsInstead')} onPress={onChooseFoods} testID="snap.screen.chooseFoods" />
        )
      }
    >
      <CaptureButton label={t('snap.takePhoto')} icon="camera-outline" isOffline={isOffline} onPress={onTakePhoto} testID="snap.screen.takePhoto" />
      <CaptureButton label={t('snap.sayIt')} icon="mic-outline" isOffline={isOffline} onPress={onSayIt} testID="snap.screen.sayIt" />
      <AppText variant="secondary">{t('snap.screen.intro')}</AppText>
      {showsOfflineLine ? <StatusMessage text={t('snap.offline.line')} testID="snap.screen.offlineLine" /> : null}
      {showsUnavailableLine ? <StatusMessage text={t('snap.unavailable.line')} testID="snap.screen.unavailableLine" /> : null}
    </SnapFrame>
  )
}

const styles = StyleSheet.create({
  capture: {
    minHeight: minTapTarget + 32,
    borderWidth: 2,
    borderRadius: radius.card,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.card,
  },
  captureText: {
    flex: 1,
    gap: 2,
  },
  captureLabel: {
    fontSize: typography.sectionTitle,
    fontWeight: '600',
  },
  captureNote: {
    fontSize: typography.secondary,
    fontWeight: '600',
  },
})
