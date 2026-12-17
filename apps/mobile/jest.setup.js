/* global jest */
// Native health modules have no JavaScript fallback in Jest. Tests pass a fake HealthAdapter instead,
// so these mocks only stop the modules from loading when @tothe100/platform-health is imported.
jest.mock('@kingstinct/react-native-healthkit', () => ({}))
jest.mock('react-native-health-connect', () => ({}))
// expo-network has no JavaScript fallback in Jest: online, unless a test mocks it itself (snap.test.tsx does).
jest.mock('expo-network', () => ({ useNetworkState: () => ({ isConnected: true, isInternetReachable: true }) }))
// Camera, gallery and resizing are native. Tests pass a fake SnapCapture, so these only stop the modules loading.
jest.mock('expo-image-picker', () => ({}))
jest.mock('expo-image-manipulator', () => ({}))
// App lock's native modules. Tests pass fake AppLockServices, so these only stop the modules loading.
jest.mock('expo-local-authentication', () => ({ SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 } }))
jest.mock('expo-screen-capture', () => ({}))
// Export my data's file and share sheet. Tests pass a fake ExportMyData, so these only stop the modules loading.
jest.mock('expo-file-system', () => ({}))
jest.mock('expo-sharing', () => ({}))
// Need help's "Copy number" (RF-55). Tests pass a fake copyText, so this only stops the module loading.
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }))
// Local reminders' native module. Tests pass a fake ExpoNotificationsApi or a memory notifier; the enums are the
// adapter's only direct use of the module, with the id of a plain tap on a notification.
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
}))
