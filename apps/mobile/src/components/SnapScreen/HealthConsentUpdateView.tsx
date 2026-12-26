import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { View, type ViewInstance } from 'react-native'
import { useAnnounceOnShow } from '../../hooks'
import { appStoreUrl, AppText, UpdateAppButton } from '../OnboardingParts'
import { SnapFrame } from './SnapFrame'

// In place of the health-data consent when this app is too old for its text (family.md 12.3; Dr. Fatima, 22 Dec 2026):
// nothing to agree to, and nothing is stored.
export const HealthConsentUpdateView = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation()
  const titleRef = useRef<ViewInstance | null>(null)
  const title = t('healthConsent.updateApp.title')
  useAnnounceOnShow(titleRef, title, true)
  return (
    <SnapFrame
      title={title}
      hasPageTitle
      titleRef={titleRef}
      onClose={onClose}
      testID="snap.healthConsent.updateApp"
      largeTextStep="updateApp"
      keepsCloseVisible
      footer={appStoreUrl() ? <UpdateAppButton testID="snap.healthConsent.updateApp.open" /> : undefined}
    >
      <View accessibilityLiveRegion="polite">
        <AppText testID="snap.healthConsent.updateApp.body">{t('healthConsent.updateApp.body')}</AppText>
      </View>
    </SnapFrame>
  )
}
