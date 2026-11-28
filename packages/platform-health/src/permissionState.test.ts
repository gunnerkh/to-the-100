import { describe, expect, it } from 'vitest'
import {
  isHealthAvailable,
  mapHealthConnectPermission,
  mapHealthKitPermission,
  resolvePermissionWithData,
} from './permissionState'
import type { HealthPermissionStatus } from './types'

describe('mapHealthKitPermission', () => {
  it('is unsupported when HealthKit is not available (for example some iPads)', () => {
    expect(mapHealthKitPermission({ isHealthDataAvailable: false, requestStatus: 'shouldRequest' })).toEqual({
      state: 'unsupported',
      canRequest: false,
      grantedDataTypes: [],
    })
  })

  it('can ask when the sheet has not been shown yet', () => {
    expect(mapHealthKitPermission({ isHealthDataAvailable: true, requestStatus: 'shouldRequest' })).toEqual({
      state: 'deniedOrUnknown',
      canRequest: true,
      grantedDataTypes: [],
    })
  })

  it('never reports granted from the permission API, because iOS hides read denials', () => {
    expect(mapHealthKitPermission({ isHealthDataAvailable: true, requestStatus: 'alreadyRequested' })).toEqual({
      state: 'deniedOrUnknown',
      canRequest: false,
      grantedDataTypes: [],
    })
  })

  it('treats an unknown request status as askable', () => {
    expect(mapHealthKitPermission({ isHealthDataAvailable: true, requestStatus: 'unknown' }).canRequest).toBe(true)
  })
})

describe('mapHealthConnectPermission', () => {
  it('is unsupported when the SDK is unavailable (Android below 9, no Google services)', () => {
    expect(mapHealthConnectPermission({ sdkStatus: 'unavailable', grantedDataTypes: ['steps'] }).state).toBe('unsupported')
  })

  it('is not installed when Health Connect must be installed or updated from Play', () => {
    expect(mapHealthConnectPermission({ sdkStatus: 'providerUpdateRequired', grantedDataTypes: [] })).toEqual({
      state: 'notInstalled',
      canRequest: false,
      grantedDataTypes: [],
    })
  })

  it('is granted only when steps and sleep are both granted', () => {
    expect(mapHealthConnectPermission({ sdkStatus: 'available', grantedDataTypes: ['sleep', 'steps'] })).toEqual({
      state: 'granted',
      canRequest: false,
      grantedDataTypes: ['steps', 'sleep'],
    })
  })

  it('reports a partial grant and allows asking for the rest', () => {
    expect(mapHealthConnectPermission({ sdkStatus: 'available', grantedDataTypes: ['steps'] })).toEqual({
      state: 'deniedOrUnknown',
      canRequest: true,
      grantedDataTypes: ['steps'],
    })
  })

  it('is denied or unknown with nothing granted', () => {
    expect(mapHealthConnectPermission({ sdkStatus: 'available', grantedDataTypes: [] }).state).toBe('deniedOrUnknown')
  })
})

describe('resolvePermissionWithData', () => {
  const unknown: HealthPermissionStatus = { state: 'deniedOrUnknown', canRequest: false, grantedDataTypes: [] }

  it('marks iOS as granted for the types that returned data', () => {
    expect(resolvePermissionWithData('ios', unknown, ['steps'])).toEqual({
      state: 'granted',
      canRequest: false,
      grantedDataTypes: ['steps'],
    })
  })

  it('keeps iOS denied-or-unknown when nothing came back', () => {
    expect(resolvePermissionWithData('ios', unknown, [])).toBe(unknown)
  })

  it('never changes Android, where the permission API is exact', () => {
    expect(resolvePermissionWithData('android', unknown, ['steps', 'sleep'])).toBe(unknown)
  })

  it('never upgrades unsupported', () => {
    const unsupported: HealthPermissionStatus = { state: 'unsupported', canRequest: false, grantedDataTypes: [] }
    expect(resolvePermissionWithData('ios', unsupported, ['steps'])).toBe(unsupported)
  })
})

describe('isHealthAvailable', () => {
  it.each([
    ['granted', true],
    ['deniedOrUnknown', true],
    ['notInstalled', false],
    ['unsupported', false],
  ] as const)('%s -> %s', (state, expected) => {
    expect(isHealthAvailable({ state, canRequest: false, grantedDataTypes: [] })).toBe(expected)
  })
})
