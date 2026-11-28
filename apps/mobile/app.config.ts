import type { ConfigContext, ExpoConfig } from 'expo/config'

// TODO(founder): PLACEHOLDER bundle ID. Replace with the registered ID once the Apple and Google
// developer accounts exist. Changing it after a store release is not possible.
const placeholderBundleId = 'com.tothe100.app'

// Team decision (28 Nov): minimum iOS 16 and Android API 28 (Android 9).
// Expo SDK 58 cannot build below iOS 16.4, so 16.4 is the lowest iOS 16 version we can ship.
const iosDeploymentTarget = '16.4'
const androidMinSdkVersion = 28

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'To-the-100',
  slug: 'tothe100',
  scheme: 'tothe100',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  // New Architecture: always on. Expo SDK 55+ removed the legacy architecture and the newArchEnabled flag.
  ios: {
    bundleIdentifier: placeholderBundleId,
    deploymentTarget: iosDeploymentTarget,
    supportsTablet: false,
  },
  android: {
    package: placeholderBundleId,
    // Local health data must not leave the phone through Android backups (architecture doc, section 11).
    allowBackup: false,
  },
  plugins: [
    'expo-router',
    'expo-localization',
    ['expo-build-properties', { android: { minSdkVersion: androidMinSdkVersion } }],
    // SQLCipher instead of plain SQLite. Needs a development build; Expo Go does not include it.
    ['expo-sqlite', { useSQLCipher: true }],
    // No Face ID prompt: the database key is not biometric-protected (app lock is a separate feature).
    ['expo-secure-store', { faceIDPermission: false }],
  ],
  // TODO(founder): run `eas init` after the EAS organisation exists; it adds extra.eas.projectId and owner here.
})
