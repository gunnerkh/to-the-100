import { useTranslation } from 'react-i18next'
import { Linking, Platform } from 'react-native'
import { appStoreUrls, storeNameKeys } from '../../consts'
import { PrimaryButton } from './Buttons'

const phoneOs = Platform.OS === 'ios' ? 'ios' : 'android'

// Null in builds without a store page (team builds): the "Update the app" screens then have no store button.
export const appStoreUrl = (): string | null => appStoreUrls[phoneOs]

export type UpdateAppButtonProps = { testID: 'snap.healthConsent.updateApp.open' | 'onboarding.consent.state.updateApp.open' }

// "Open App Store" or "Open Google Play" (family.md 12.3).
export const UpdateAppButton = ({ testID }: UpdateAppButtonProps) => {
  const { t } = useTranslation()
  const url = appStoreUrl()
  if (url === null) return null
  return (
    <PrimaryButton
      label={t('healthConsent.updateApp.open', { store: t(storeNameKeys[phoneOs]) })}
      onPress={() => void Linking.openURL(url).catch(() => undefined)}
      testID={testID}
    />
  )
}
