import { useRef, useState, type ComponentRef, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, StyleSheet, View, type Text } from 'react-native'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, PrimaryButton } from '../OnboardingParts'

export type PermissionCardProps = {
  permission: 'canAsk' | 'blocked'
  // The title of the blocked card.
  titleRef: Ref<ComponentRef<typeof Text>>
  onTurnOn: () => Promise<void>
  onOpenSettings: () => Promise<void>
}

// Only while reminders can't show on this phone (NT7 3). The one primary button of the screen.
export const PermissionCard = ({ permission, titleRef, onTurnOn, onOpenSettings }: PermissionCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [isBusy, setIsBusy] = useState(false)
  const isAsking = useRef(false)

  const path = t(Platform.OS === 'ios' ? 'settings.notifications.iosPath' : 'settings.notifications.androidPath')
  // The arrows are read as "then" (permissions.md 9).
  const spokenPath = path.replaceAll(' → ', t('settings.notifications.pathArrowA11y'))

  const run = async (action: () => Promise<void>) => {
    if (isAsking.current) return
    isAsking.current = true
    setIsBusy(true)
    try {
      await action()
    } catch {
      // The phone didn't open its settings: the card says where they are.
    } finally {
      isAsking.current = false
      setIsBusy(false)
    }
  }

  return (
    <View style={[styles.card, { backgroundColor: themeColors.card }]} testID={`me.notifications.state.${permission}`}>
      {permission === 'blocked' ? (
        <>
          <AppText variant="strong" ref={titleRef} testID="me.notifications.blockedTitle">
            {t('settings.notifications.blockedTitle')}
          </AppText>
          <AppText accessibilityLabel={spokenPath}>{path}</AppText>
          <View style={styles.button}>
            <PrimaryButton label={t('snap.cameraOff.openSettings')} onPress={() => void run(onOpenSettings)} isBusy={isBusy} testID="me.notifications.openSettings" />
          </View>
        </>
      ) : (
        <>
          <AppText>{t('settings.notifications.askBody')}</AppText>
          <View style={styles.button}>
            <PrimaryButton label={t('settings.notifications.turnOn')} onPress={() => void run(onTurnOn)} isBusy={isBusy} testID="me.notifications.turnOn" />
          </View>
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.item,
    padding: spacing.card,
    borderRadius: radius.card,
  },
  // With the card's gap, 16 above the button (Halimat, 26 Dec).
  button: {
    marginTop: spacing.item,
  },
})
