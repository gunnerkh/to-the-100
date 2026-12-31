import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View, type ViewInstance } from 'react-native'
import type { AppLockServices } from '../../appLock'
import { AppLockContext, useAppLockController, useThemeColors } from '../../hooks'
import type { NeedHelpServices } from '../../needHelpServiceTypes'
import { ConfirmDialog } from '../ConfirmDialog'
import { HareLogo } from '../Drawings'
import { NeedHelpScreen } from '../NeedHelpScreen'
import { AppText, PrimaryButton } from '../OnboardingParts'
import { WindowCover } from '../WindowCover'
import { LockScreen } from './LockScreen'

export type AppLockProviderProps = {
  services: AppLockServices
  needHelpServices: NeedHelpServices
  // Changes after `resetAppServices()`: app lock reads its setting again, as on a cold start.
  generation: number
  children: ReactNode
}

// The blank cover with the logo only: nothing from the screen under it (score display rules H17).
const PrivacyCover = ({ testID }: { testID: string }) => {
  const themeColors = useThemeColors()
  return (
    <View style={[styles.cover, { backgroundColor: themeColors.background }]} testID={testID}>
      <HareLogo testID={`${testID}.logo`} />
    </View>
  )
}

/**
 * F15 app lock (decision 52; Hirao's F15 plan 3; other-screens "App lock"). The lock is an overlay, not a route: the
 * screens under it stay mounted, so after unlocking the person is on the same screen with the same scroll, a half-done
 * check-in included, and a link opened while locked is there after unlock. A `WindowCover`, so it also covers the
 * stack's full-screen modals (check-in, Snap or say) and any open dialog. Background sync keeps running under it.
 */
export const AppLockProvider = ({ services, needHelpServices, generation, children }: AppLockProviderProps) => {
  const { t } = useTranslation()
  const controller = useAppLockController(services, t('appLock.unlock'), generation)
  const { snapshot } = controller
  // Need help? opens inside the lock, without unlocking; its close returns to the lock screen.
  const [showsNeedHelp, setShowsNeedHelp] = useState(false)
  useEffect(() => {
    if (!snapshot.isLocked) setShowsNeedHelp(false)
  }, [snapshot.isLocked])

  // Nothing on the screen opened the notice, so the focus goes to the screen under it.
  const contentRef = useRef<ViewInstance | null>(null)

  const isLoading = snapshot.setting === 'loading'
  const hidesContent = isLoading || snapshot.isLocked || snapshot.isCovered
  const isLockModalVisible = snapshot.isLocked || snapshot.isCovered

  return (
    <AppLockContext.Provider value={controller}>
      <View style={styles.fill}>
        {/* Hidden from screen readers until the setting is known, and while locked or covered: Home's number and the
            tab bar must not be reachable under the lock (Malik's L3). The cover alone isn't relied on for that. */}
        <View
          ref={contentRef}
          collapsable={false}
          style={styles.fill}
          accessibilityElementsHidden={hidesContent}
          importantForAccessibility={hidesContent ? 'no-hide-descendants' : 'auto'}
          testID="lock.content"
        >
          {children}
        </View>
        {/* Cold start, until the setting is read: a plain cover, so nothing shows before the lock can. */}
        {isLoading ? (
          <View style={StyleSheet.absoluteFill}>
            <PrivacyCover testID="lock.loading" />
          </View>
        ) : null}
      </View>
      <WindowCover
        visible={isLockModalVisible}
        // Android back: from Need help back to the lock screen; on the lock screen it stays locked.
        onRequestClose={() => setShowsNeedHelp(false)}
      >
        {snapshot.isLocked ? (
          showsNeedHelp ? (
            <NeedHelpScreen services={needHelpServices} onClose={() => setShowsNeedHelp(false)} showUnverified={__DEV__} isInsideCover />
          ) : (
            <LockScreen isStillLocked={snapshot.isStillLocked} onUnlock={controller.unlock} onNeedHelp={() => setShowsNeedHelp(true)} />
          )
        ) : (
          <PrivacyCover testID="lock.cover" />
        )}
      </WindowCover>
      <ConfirmDialog visible={snapshot.showsTurnedOffNotice} onCancel={controller.dismissTurnedOffNotice} returnFocusRef={contentRef} testID="lock.turnedOff">
        <AppText>{t('appLock.turnedOffNotice')}</AppText>
        <PrimaryButton label={t('common.ok')} onPress={controller.dismissTurnedOffNotice} testID="lock.turnedOff.ok" />
      </ConfirmDialog>
    </AppLockContext.Provider>
  )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  cover: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
