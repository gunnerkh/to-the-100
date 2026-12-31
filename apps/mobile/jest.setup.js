/* global jest */
// Native health modules have no JavaScript fallback in Jest. Tests pass a fake HealthAdapter instead,
// so these mocks only stop the modules from loading when @tothe100/platform-health is imported.
jest.mock('@kingstinct/react-native-healthkit', () => ({}))
jest.mock('react-native-health-connect', () => ({}))
// expo-network has no JavaScript fallback in Jest: online, unless a test mocks it itself (snap.test.tsx does).
jest.mock('expo-network', () => ({
  useNetworkState: () => ({ isConnected: true, isInternetReachable: true }),
  getNetworkStateAsync: async () => ({ isConnected: true, isInternetReachable: true }),
  addNetworkStateListener: () => ({ remove: () => undefined }),
}))
// Camera, gallery and resizing are native. Tests pass a fake SnapCapture, so these only stop the modules loading.
jest.mock('expo-image-picker', () => ({}))
jest.mock('expo-image-manipulator', () => ({}))
// App lock's native modules. Tests pass fake AppLockServices, so these only stop the modules loading.
jest.mock('expo-local-authentication', () => ({ SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 } }))
jest.mock('expo-screen-capture', () => ({}))
// Files: a small file system in memory, for the photo files and the export. The share sheet only stops the module
// loading: tests pass a fake ExportMyData.
jest.mock('expo-file-system', () => jest.requireActual('./src/fileSystemTestHarness').fakeFileSystem)
jest.mock('expo-sharing', () => ({}))
// The app's own iPhone module that leaves the database out of backups (RF-191): databaseFile.test.ts has its own.
globalThis.expo.modules.BackupExclusion = { excludeFolder: async () => undefined }
// Local reminders' native module. Tests pass a fake ExpoNotificationsApi or a memory notifier; the enums are the
// adapter's only direct use of the module, with the id of a plain tap on a notification.
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
}))
