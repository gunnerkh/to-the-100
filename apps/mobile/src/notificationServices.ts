import type { TranslationKey } from '@tothe100/core-i18n'
import { reminderDate, type LocalNotifier, type ReminderRequest } from '@tothe100/platform-notifications'
import * as Notifications from 'expo-notifications'
import { Linking, Platform } from 'react-native'
import { i18n } from './i18n'

// The parts of expo-notifications the reminders use, so tests can pass a fake.
export type ExpoNotificationsApi = Pick<
  typeof Notifications,
  | 'scheduleNotificationAsync'
  | 'cancelScheduledNotificationAsync'
  | 'cancelAllScheduledNotificationsAsync'
  | 'setNotificationChannelAsync'
  | 'getPermissionsAsync'
  | 'requestPermissionsAsync'
>

export type ReminderPlatform = {
  api: ExpoNotificationsApi
  isAndroid: boolean
  translate: (key: TranslationKey) => string
}

// One Android channel for the user-set reminders (Halimat, notifications.md "Reminder copy (round 26)").
export const reminderChannelId = 'reminders'

const appPlatform: ReminderPlatform = {
  api: Notifications,
  isAndroid: Platform.OS === 'android',
  translate: (key) => i18n.t(key),
}

// Android 8 and later need a channel before anything shows, and Android 13 shows the permission prompt only once one
// exists. Set again on every schedule, so its name follows the app language.
const ensureReminderChannel = async ({ api, isAndroid, translate }: ReminderPlatform): Promise<void> => {
  if (!isAndroid) return
  await api.setNotificationChannelAsync(reminderChannelId, {
    name: translate('notifications.channel.reminders'),
    importance: Notifications.AndroidImportance.DEFAULT,
    showBadge: false,
  })
}

/**
 * platform-notifications' `LocalNotifier` on expo-notifications. Local only: no push token, nothing through a server.
 * The body is the neutral text in the app's language (NT4) and the data holds the kind only, never health data. On
 * Android, `bestEffort` with the exact-alarm permission blocked (app.config.ts) is inexact scheduling (permissions 6.1).
 */
export const createExpoNotifier = (platform: ReminderPlatform = appPlatform): LocalNotifier => ({
  schedule: async (request: ReminderRequest) => {
    await ensureReminderChannel(platform)
    await platform.api.scheduleNotificationAsync({
      identifier: request.id,
      content: { body: platform.translate(request.bodyKey), data: { kind: request.kind } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminderDate(request),
        channelId: reminderChannelId,
        delivery: 'bestEffort',
      },
    })
  },
  cancel: async (id) => {
    await platform.api.cancelScheduledNotificationAsync(id)
  },
  cancelAll: async () => {
    await platform.api.cancelAllScheduledNotificationsAsync()
  },
})

/**
 * Onboarding screen 9's "Continue" (NT6, permissions 6.1): the system prompt once, if the phone can still ask. Android
 * 12 and lower answer "granted" with no prompt. No provisional permission, no badge. A failure never blocks onboarding.
 */
export const requestReminderPermission = async (platform: ReminderPlatform = appPlatform): Promise<void> => {
  try {
    const current = await platform.api.getPermissionsAsync()
    if (current.granted || !current.canAskAgain) return
    await ensureReminderChannel(platform)
    await platform.api.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false, allowProvisional: false } })
  } catch {
    // The app works fully without reminders (6.2).
  }
}

/**
 * Whether reminders can show on this phone. `canAsk`: the phone would still show its question. `unknown`: it could not
 * be read, so nothing is said about it.
 */
export type ReminderPermission = 'allowed' | 'canAsk' | 'blocked' | 'unknown'

export const readReminderPermission = async (platform: ReminderPlatform = appPlatform): Promise<ReminderPermission> => {
  try {
    const { granted, canAskAgain } = await platform.api.getPermissionsAsync()
    if (granted) return 'allowed'
    return canAskAgain ? 'canAsk' : 'blocked'
  } catch {
    return 'unknown'
  }
}

/** Me → Notifications: what the phone allows, its question, and its settings page for the app. */
export type ReminderPermissionAccess = {
  read: () => Promise<ReminderPermission>
  request: () => Promise<void>
  openSettings: () => Promise<void>
}

export const appReminderPermission: ReminderPermissionAccess = {
  read: () => readReminderPermission(),
  request: () => requestReminderPermission(),
  openSettings: () => Linking.openSettings(),
}

let notifier: LocalNotifier | null = null

/** The app's notifier, for the reminder sync and the wipe. */
export const appNotifier = (): LocalNotifier => {
  notifier ??= createExpoNotifier()
  return notifier
}

export type ReminderKind = 'checkIn' | 'weeklyReview'

/** Only the shape the tap handling reads, so tests pass plain objects. */
export type ReminderResponse = {
  actionIdentifier: string
  notification: { request: { content: { data?: Record<string, unknown> | null } } }
}

/**
 * The reminder a tap opened (NT1, NT2): the kind in the notification's data, set by `createExpoNotifier`. Null for
 * anything else: another notification, or a swipe-away or action button rather than a tap on the notification itself.
 */
export const reminderKindOf = (response: ReminderResponse | null, defaultAction = Notifications.DEFAULT_ACTION_IDENTIFIER): ReminderKind | null => {
  if (!response || response.actionIdentifier !== defaultAction) return null
  const kind = response.notification.request.content.data?.kind
  return kind === 'checkIn' || kind === 'weeklyReview' ? kind : null
}

const reminderRoutes = { checkIn: '/check-in', weeklyReview: '/weekly-review' } as const

export type ReminderRoute = (typeof reminderRoutes)[ReminderKind]

/**
 * Opens the screen a reminder tap asks for (NT1, NT2), unless that screen is already the one on top (RF-54): a second
 * tap while the check-in is open would otherwise stack a second check-in above the first. On a cold start the app
 * starts on Home, so the push happens as before.
 */
export const openReminderRoute = (
  navigator: { push: (route: ReminderRoute) => void },
  currentPathname: string,
  kind: ReminderKind,
): void => {
  const route = reminderRoutes[kind]
  if (route !== currentPathname) navigator.push(route)
}

/** Taps on reminders: the one that opened the app from closed (`last`), and the ones while it runs (`subscribe`). */
export type ReminderTaps = {
  last: () => ReminderKind | null
  /** After `last` was handled, so a remount (after a wipe or reset) does not open it again. */
  clearLast: () => void
  subscribe: (listener: (kind: ReminderKind) => void) => () => void
}

export const appReminderTaps: ReminderTaps = {
  last: () => reminderKindOf(Notifications.getLastNotificationResponse()),
  clearLast: () => Notifications.clearLastNotificationResponse(),
  subscribe: (listener) => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const kind = reminderKindOf(response)
      if (kind) listener(kind)
    })
    return () => subscription.remove()
  },
}
