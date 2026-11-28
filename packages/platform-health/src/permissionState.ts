import { requiredDataTypes } from './consts'
import type { HealthDataType, HealthPermissionStatus, HealthPlatform } from './types'

// HealthKit's getRequestStatusForAuthorization, mapped from the library enum by the adapter.
export type HealthKitRequestStatus = 'shouldRequest' | 'alreadyRequested' | 'unknown'

export type HealthKitPermissionInput = {
  isHealthDataAvailable: boolean
  requestStatus: HealthKitRequestStatus
}

// iOS hides read permission on purpose: "already requested" can still mean denied. So iOS is never
// "granted" from the permission API alone; see resolvePermissionWithData.
export const mapHealthKitPermission = ({
  isHealthDataAvailable,
  requestStatus,
}: HealthKitPermissionInput): HealthPermissionStatus => {
  if (!isHealthDataAvailable) {
    return { state: 'unsupported', canRequest: false, grantedDataTypes: [] }
  }
  return { state: 'deniedOrUnknown', canRequest: requestStatus !== 'alreadyRequested', grantedDataTypes: [] }
}

// Health Connect getSdkStatus, mapped from SdkAvailabilityStatus by the adapter.
export type HealthConnectSdkStatus = 'available' | 'providerUpdateRequired' | 'unavailable'

export type HealthConnectPermissionInput = {
  sdkStatus: HealthConnectSdkStatus
  grantedDataTypes: readonly HealthDataType[]
}

export const mapHealthConnectPermission = ({
  sdkStatus,
  grantedDataTypes,
}: HealthConnectPermissionInput): HealthPermissionStatus => {
  if (sdkStatus === 'unavailable') {
    return { state: 'unsupported', canRequest: false, grantedDataTypes: [] }
  }
  // Not installed, or installed but too old: both are fixed from the Play Store.
  if (sdkStatus === 'providerUpdateRequired') {
    return { state: 'notInstalled', canRequest: false, grantedDataTypes: [] }
  }
  const granted = requiredDataTypes.filter((dataType) => grantedDataTypes.includes(dataType))
  const allGranted = granted.length === requiredDataTypes.length
  return { state: allGranted ? 'granted' : 'deniedOrUnknown', canRequest: !allGranted, grantedDataTypes: granted }
}

// On iOS, data that actually came back proves read access for that type.
export const resolvePermissionWithData = (
  platform: HealthPlatform,
  permission: HealthPermissionStatus,
  dataTypesWithData: readonly HealthDataType[],
): HealthPermissionStatus => {
  if (platform !== 'ios' || permission.state !== 'deniedOrUnknown' || dataTypesWithData.length === 0) {
    return permission
  }
  const grantedDataTypes = requiredDataTypes.filter((dataType) => dataTypesWithData.includes(dataType))
  return { ...permission, state: 'granted', grantedDataTypes }
}

export const isHealthAvailable = (permission: HealthPermissionStatus): boolean =>
  permission.state === 'granted' || permission.state === 'deniedOrUnknown'
