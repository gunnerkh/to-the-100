import type { HealthPermissionStatus, HealthPlatform } from '@tothe100/platform-health'
import type { HealthConnection } from './onboardingAnswers'

// Whether this phone is connected to Apple Health or Health Connect while health information is on (permissions 7.1).
export type HealthLink = 'connected' | 'notConnected' | 'unsupported'

// Android: at least one of steps and sleep is allowed (RF-155). iPhone never says, so it is never known there.
export const isSomethingAllowed = (platform: HealthPlatform, status: HealthPermissionStatus): boolean =>
  platform === 'android' ? status.grantedDataTypes.length > 0 : status.state === 'granted'

export const connectionAfterRequest = (platform: HealthPlatform, result: HealthPermissionStatus): HealthConnection => {
  if (result.state === 'notInstalled' || result.state === 'unsupported') return result.state
  if (isSomethingAllowed(platform, result)) return 'connected'
  // iOS never says whether read access was allowed, so the request itself is the result.
  return platform === 'ios' ? 'requested' : 'denied'
}

// `status` null: it could not be read, so the saved answer decides. A saved `connected` with nothing allowed any more is
// not connected, but stays saved: past days still wait for Health (RF-113).
export const healthLinkFor = (platform: HealthPlatform, saved: HealthConnection | null, status: HealthPermissionStatus | null): HealthLink => {
  if ((status?.state ?? saved) === 'unsupported') return 'unsupported'
  const isAsked = saved === 'connected' || saved === 'requested'
  // Saved `denied` and allowed since: about to be saved as `connected`.
  if (platform === 'android' && status !== null) return (isAsked || saved === 'denied') && isSomethingAllowed(platform, status) ? 'connected' : 'notConnected'
  return isAsked ? 'connected' : 'notConnected'
}

/** Where "Connect…" and "Check settings" lead. Null: neither shows on a phone that can't share health data, or before that is known. */
export const healthScreenFor = (healthLink: HealthLink | null): 'connectHealth' | 'connectedData' | null => {
  if (healthLink === 'notConnected') return 'connectHealth'
  return healthLink === 'connected' ? 'connectedData' : null
}

export const connectHealthLabelKeys = {
  ios: 'onboarding.consent.connectAppleHealth',
  android: 'onboarding.consent.connectHealthConnect',
} as const
