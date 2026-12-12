import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, findNodeHandle, ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, PrimaryButton, TextLink } from '../OnboardingParts'

export type LockScreenProps = {
  isStillLocked: boolean
  onUnlock: () => void
  onNeedHelp: () => void
}

// other-screens "App lock", lock screen layout: one centred column, no personal data, nothing from the screen under
// it. App name, title, (the "Still locked" line), Unlock, Need help?. The system prompt names Face ID, Touch ID,
// fingerprint or the passcode itself, so the button is one word on every phone.
export const LockScreen = ({ isStillLocked, onUnlock, onNeedHelp }: LockScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const titleRef = useRef<ViewInstance | null>(null)

  // Screen reader focus starts on the title.
  useEffect(() => {
    const node = titleRef.current ? findNodeHandle(titleRef.current) : null
    if (node) AccessibilityInfo.setAccessibilityFocus(node)
  }, [])

  // The "Still locked" line is announced when it appears (no red, no shake, no count).
  useEffect(() => {
    if (isStillLocked) AccessibilityInfo.announceForAccessibility(t('appLock.stillLocked'))
  }, [isStillLocked, t])

  return (
    // The top inset is outside the scroll view: the status-bar strip stays solid and clear (design README 2, MF-22).
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView
        testID="lock.screen"
        contentContainerStyle={[styles.content, { paddingTop: spacing.section, paddingBottom: insets.bottom + spacing.section }]}
      >
        <View style={styles.column}>
          <AppText variant="secondary">{t('app.name')}</AppText>
          <View ref={titleRef} accessible>
            <AppText variant="title" testID="lock.title">
              {t('appLock.title')}
            </AppText>
          </View>
          {isStillLocked ? (
            <View accessibilityLiveRegion="polite">
              <AppText testID="lock.stillLocked">{t('appLock.stillLocked')}</AppText>
            </View>
          ) : null}
          <PrimaryButton label={t('appLock.unlock')} onPress={onUnlock} testID="lock.unlock" />
          <TextLink label={t('help.link')} onPress={onNeedHelp} testID="lock.needHelp" />
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.screenPadding,
  },
  column: {
    alignItems: 'center',
    gap: spacing.section,
  },
})
