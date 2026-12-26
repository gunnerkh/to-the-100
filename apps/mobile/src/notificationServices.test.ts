import type { TranslationKey } from '@tothe100/core-i18n'
import { createExpoNotifier, readReminderPermission, reminderChannelId, requestReminderPermission, type ExpoNotificationsApi, type ReminderPlatform } from './notificationServices'

type Permission = { granted: boolean; canAskAgain: boolean }

const fakePlatform = ({ isAndroid = false, permission = { granted: false, canAskAgain: true } }: { isAndroid?: boolean; permission?: Permission } = {}) => {
  const api = {
    scheduleNotificationAsync: jest.fn(async () => 'id'),
    cancelScheduledNotificationAsync: jest.fn(async () => undefined),
    cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
    setNotificationChannelAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => permission),
    requestPermissionsAsync: jest.fn(async () => permission),
  }
  const platform: ReminderPlatform = {
    api: api as unknown as ExpoNotificationsApi,
    isAndroid,
    translate: (key: TranslationKey) => `text:${key}`,
  }
  return { api, platform }
}

const checkInRequest = { id: 'checkIn:2026-12-05', kind: 'checkIn', day: '2026-12-05', time: '20:00', bodyKey: 'notifications.checkIn.body' } as const

describe('the expo-notifications notifier', () => {
  it('schedules by id at the local day and time, neutral text in the app language, the kind only as data', async () => {
    const { api, platform } = fakePlatform()
    await createExpoNotifier(platform).schedule(checkInRequest)
    expect(api.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: 'checkIn:2026-12-05',
      content: { body: 'text:notifications.checkIn.body', data: { kind: 'checkIn' } },
      trigger: { type: 'date', date: new Date(2026, 11, 5, 20, 0), channelId: reminderChannelId, delivery: 'bestEffort' },
    })
  })

  it('no title, no badge, no sound setting: the body is the whole notification', async () => {
    const { api, platform } = fakePlatform()
    await createExpoNotifier(platform).schedule(checkInRequest)
    const [[{ content }]] = api.scheduleNotificationAsync.mock.calls as unknown as [[{ content: Record<string, unknown> }]]
    expect(Object.keys(content).sort()).toEqual(['body', 'data'])
  })

  it('Android: the reminders channel, named in the app language, before scheduling', async () => {
    const { api, platform } = fakePlatform({ isAndroid: true })
    await createExpoNotifier(platform).schedule(checkInRequest)
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('reminders', expect.objectContaining({ name: 'text:notifications.channel.reminders', showBadge: false }))
  })

  it('iOS has no channel', async () => {
    const { api, platform } = fakePlatform()
    await createExpoNotifier(platform).schedule(checkInRequest)
    expect(api.setNotificationChannelAsync).not.toHaveBeenCalled()
  })

  it('cancel and cancel all', async () => {
    const { api, platform } = fakePlatform()
    const notifier = createExpoNotifier(platform)
    await notifier.cancel('checkIn:2026-12-05')
    await notifier.cancelAll()
    expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledWith('checkIn:2026-12-05')
    expect(api.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1)
  })
})

describe('reading the permission (NT7)', () => {
  it.each([
    [{ granted: true, canAskAgain: true }, 'allowed'],
    [{ granted: true, canAskAgain: false }, 'allowed'],
    [{ granted: false, canAskAgain: true }, 'canAsk'],
    [{ granted: false, canAskAgain: false }, 'blocked'],
  ] as const)('%j is %s, without asking', async (permission, expected) => {
    const { api, platform } = fakePlatform({ permission })
    expect(await readReminderPermission(platform)).toBe(expected)
    expect(api.requestPermissionsAsync).not.toHaveBeenCalled()
  })

  it("is unknown when it can't be read", async () => {
    const { api, platform } = fakePlatform()
    api.getPermissionsAsync.mockRejectedValue(new Error('no'))
    expect(await readReminderPermission(platform)).toBe('unknown')
  })
})

describe('asking for the permission (NT6)', () => {
  it('asks once, with no badge and no provisional permission', async () => {
    const { api, platform } = fakePlatform()
    await requestReminderPermission(platform)
    expect(api.requestPermissionsAsync).toHaveBeenCalledWith({ ios: { allowAlert: true, allowSound: true, allowBadge: false, allowProvisional: false } })
  })

  it('Android: the channel exists before the prompt', async () => {
    const { api, platform } = fakePlatform({ isAndroid: true })
    await requestReminderPermission(platform)
    expect(api.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(api.requestPermissionsAsync.mock.invocationCallOrder[0] ?? 0)
  })

  it.each<[string, Permission]>([
    ['already on (also Android 12 and lower)', { granted: true, canAskAgain: true }],
    ['the phone can no longer ask', { granted: false, canAskAgain: false }],
  ])('no prompt when %s', async (_name, permission) => {
    const { api, platform } = fakePlatform({ permission })
    await requestReminderPermission(platform)
    expect(api.requestPermissionsAsync).not.toHaveBeenCalled()
  })

  it('a failure never blocks onboarding', async () => {
    const { api, platform } = fakePlatform()
    api.getPermissionsAsync.mockRejectedValueOnce(new Error('native'))
    await expect(requestReminderPermission(platform)).resolves.toBeUndefined()
  })
})
