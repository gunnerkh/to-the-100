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
  if (saved !== 'connected' && saved !== 'requested') return 'notConnected'
  return platform === 'android' && status !== null && !isSomethingAllowed(platform, status) ? 'notConnected' : 'connected'
}
