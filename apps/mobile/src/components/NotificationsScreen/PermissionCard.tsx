import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, PrimaryButton } from '../OnboardingParts'

export type PermissionCardProps = {
  permission: 'canAsk' | 'blocked'
  onTurnOn: () => Promise<void>
  onOpenSettings: () => Promise<void>
}

// Only while reminders can't show on this phone (NT7 3). The one primary button of the screen.
export const PermissionCard = ({ permission, onTurnOn, onOpenSettings }: PermissionCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [isBusy, setIsBusy] = useState(false)
  const isAsking = useRef(false)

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
          <AppText variant="strong">{t('settings.notifications.blockedTitle')}</AppText>
          <AppText>{t(Platform.OS === 'ios' ? 'settings.notifications.iosPath' : 'settings.notifications.androidPath')}</AppText>
          <PrimaryButton label={t('snap.cameraOff.openSettings')} onPress={() => void run(onOpenSettings)} isBusy={isBusy} testID="me.notifications.openSettings" />
        </>
      ) : (
        <>
          <AppText>{t('settings.notifications.askBody')}</AppText>
          <PrimaryButton label={t('settings.notifications.turnOn')} onPress={() => void run(onTurnOn)} isBusy={isBusy} testID="me.notifications.turnOn" />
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
})
