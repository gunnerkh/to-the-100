// Test helper only: nothing in the app imports this file.
import { act } from '@testing-library/react-native'
import type { HealthAdapter, HealthDataType, HealthPermissionStatus, HealthPlatform } from '@tothe100/platform-health'

export const settle = async () => {
  for (let turn = 0; turn < 10; turn += 1) await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)))
}

// A phone whose prompt stays open until the test answers it, and which refuses a read of a type that isn't allowed.
export type HealthPhone = { allowed: HealthDataType[]; sdk: 'ready' | 'notInstalled' | 'unsupported' | 'throws'; fails: boolean }
type Prompt = { answer: (allowed: HealthDataType[]) => Promise<void>; fail: () => Promise<void> }

export const createHealthPhone = (platform: HealthPlatform, initial: Partial<HealthPhone> = {}) => {
  const phone: HealthPhone = { allowed: [], sdk: 'ready', fails: false, ...initial }
  const prompts: Prompt[] = []
  const status = (): HealthPermissionStatus => {
    if (phone.sdk === 'throws') throw new Error('status failed')
    if (phone.sdk !== 'ready') return { state: phone.sdk, canRequest: false, grantedDataTypes: [] }
    if (platform === 'ios') return { state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: [] }
    const isAll = phone.allowed.length === 2
    return { state: isAll ? 'granted' : 'deniedOrUnknown', canRequest: !isAll, grantedDataTypes: phone.allowed }
  }
  const guard = (type: HealthDataType) => {
    if (phone.fails || (platform === 'android' && !phone.allowed.includes(type))) throw new Error(`SecurityException: ${type}`)
  }
  const adapter: HealthAdapter = {
    platform,
    getPermissionStatus: jest.fn(async () => status()),
    requestPermissions: jest.fn(
      () =>
        new Promise<HealthPermissionStatus>((resolve, reject) => {
          prompts.push({
            answer: (allowed) =>
              act(async () => {
                phone.allowed = allowed
                resolve(status())
              }),
            fail: () => act(async () => reject(new Error('prompt failed'))),
          })
        }),
    ),
    readDailySteps: jest.fn(async (range) => {
      guard('steps')
      return range.dateKeys.map((date) => ({ date, steps: 9000 }))
    }),
    readSleepSegments: jest.fn(async (range) => {
      guard('sleep')
      return range.dateKeys.map((date) => {
        const end = new Date(`${date}T07:00:00`)
        return { start: new Date(end.getTime() - 8 * 3_600_000), end, kind: 'asleep' as const, sourceId: 'watch' }
      })
    }),
    readDataSources: jest.fn(async (_range, types: readonly HealthDataType[] = ['steps', 'sleep']) => {
      types.forEach(guard)
      return { steps: [], sleep: [] }
    }),
    readWorkouts: jest.fn(async () => []),
    canReadWorkouts: jest.fn(async () => null),
    canReadWeights: jest.fn(async () => null),
    readWeights: jest.fn(async () => []),
    canReadBloodPressure: jest.fn(async () => null),
    readBloodPressure: jest.fn(async () => []),
    readProfileDetails: jest.fn(async () => ({ birthYear: null, sex: null, heightCm: null, wheelchair: null })),
    openSettings: jest.fn(async () => undefined),
  }
  return { phone, prompts, adapter }
}
