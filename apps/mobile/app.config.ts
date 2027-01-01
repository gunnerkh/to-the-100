import type { ConfigContext, ExpoConfig } from 'expo/config'
import englishLocale from './locales/en.json'
import { appVariantFrom, bundleIdFor } from './release/appIdentity.ts'
import { withoutPushEntitlement } from './release/withoutPushEntitlement.ts'

// TODO(founder): the company reverse-domain bundle ID (decision 43: neutral, no "To-the-100" or "Hale"), for
// example com.<company>.<neutral word>. It goes in ONE place: APP_BUNDLE_ID in eas.json (build.base.env). EAS
// builds refuse to start until it is filled in. It cannot be changed after the first store release.
// Local builds and the Maestro flows keep the local ID (release/appIdentity.ts).

// Team decision (28 Nov): minimum iOS 16 and Android API 28 (Android 9).
// Expo SDK 58 cannot build below iOS 16.4, so 16.4 is the lowest iOS 16 version we can ship.
// API 28 is also the lowest version Health Connect can be installed on.
const iosDeploymentTarget = '16.4'
const androidMinSdkVersion = 28

// Read-only health access (architecture doc, section 4). Write permissions (alcohol, State of Mind)
// come later behind their own toggle and must be added here and in platform-health together.
const healthConnectReadPermissions = ['android.permission.health.READ_STEPS', 'android.permission.health.READ_SLEEP']

// The exact-alarm permissions (Android 12 and later). Never asked for (permissions 6.1, stories NT1).
// The expo-notifications config plugin is not listed below, but `expo prebuild` applies it anyway because the package is
// installed. It adds the iOS push entitlement, and Version 1 reminders are local only (notifications rule 5), so
// `withoutPushEntitlement` takes it out again (RF-197).
export const exactAlarmPermissions = ['android.permission.SCHEDULE_EXACT_ALARM', 'android.permission.USE_EXACT_ALARM']

// One value for iOS and Android, read when the config loads so `eas build` sees the profile's env (eas.json).
const appBundleId = (): string => bundleIdFor(appVariantFrom(process.env.APP_VARIANT), process.env.APP_BUNDLE_ID)

// The icon and launch pictures are copies of docs/design/brand/hale/final/png.
const skyColor = '#DCEBF7'
const eveningColor = '#1B2340'

const createConfig = ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  // The name under the icon. This file and ./locales can't read core-i18n's appName.ts; release/appName.test.ts checks them.
  name: 'Hale',
  slug: 'tothe100',
  scheme: 'tothe100',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon/ios-light.png',
  // New Architecture: always on. Expo SDK 55+ removed the legacy architecture and the newArchEnabled flag.
  ios: {
    bundleIdentifier: appBundleId(),
    deploymentTarget: iosDeploymentTarget,
    supportsTablet: false,
    icon: { light: './assets/icon/ios-light.png', dark: './assets/icon/ios-dark.png', tinted: './assets/icon/ios-tinted.png' },
    // Need help? asks whether the phone can call before it shows Call buttons (need-help.md 6).
    infoPlist: { LSApplicationQueriesSchemes: ['tel', 'sms'] },
  },
  android: {
    package: appBundleId(),
    adaptiveIcon: {
      foregroundImage: './assets/icon/android-foreground.png',
      backgroundColor: skyColor,
      monochromeImage: './assets/icon/android-monochrome.png',
    },
    // Local health data must not leave the phone through Android backups (architecture doc, section 11).
    allowBackup: false,
    permissions: healthConnectReadPermissions,
    // Reminders are local and inexact (permissions 6.1): without these, expo-notifications falls back to inexact
    // alarms on Android 12 and later. Blocked so no library can add them.
    blockedPermissions: exactAlarmPermissions,
  },
  // Translated system permission text (Info.plist). App strings live in packages/core-i18n.
  locales: {
    en: './locales/en.json',
    az: './locales/az.json',
    ja: './locales/ja.json',
  },
  plugins: [
    'expo-router',
    'expo-localization',
    // The launch screen: the icon's sun and ring, no text, light and dark. Android shows only a circle two thirds as wide as
    // the picture (288 dp), so its pictures have the smaller shape of the Android icon and the ring is never cut.
    [
      'expo-splash-screen',
      {
        backgroundColor: skyColor,
        dark: { backgroundColor: eveningColor },
        ios: { image: './assets/launch/ios-light.png', imageWidth: 264, dark: { image: './assets/launch/ios-dark.png' } },
        android: { image: './assets/launch/android-light.png', imageWidth: 288, dark: { image: './assets/launch/android-dark.png' } },
      },
    ],
    ['expo-build-properties', { android: { minSdkVersion: androidMinSdkVersion } }],
    // SQLCipher instead of plain SQLite. Needs a development build; Expo Go does not include it.
    ['expo-sqlite', { useSQLCipher: true }],
    // No Face ID prompt: the database key is not biometric-protected (app lock is a separate feature).
    ['expo-secure-store', { faceIDPermission: false }],
    // F15 app lock (plan 3, platform setup): the Face ID usage text (translated in ./locales) and Android's
    // USE_BIOMETRIC. The release-safety test fails a build without them.
    ['expo-local-authentication', { faceIDPermission: englishLocale.ios.NSFaceIDUsageDescription }],
    // HealthKit entitlement and the read-only usage text. No write text and no background-delivery
    // entitlement: the app reads only while it is open.
    [
      '@kingstinct/react-native-healthkit',
      {
        NSHealthShareUsageDescription: englishLocale.ios.NSHealthShareUsageDescription,
        NSHealthUpdateUsageDescription: false,
        background: false,
      },
    ],
    // Health Connect permission-rationale intent filter and activity alias; the permission delegate is
    // registered by the Expo module in the same package.
    'react-native-health-connect',
    // Snap or say: the system camera and photo picker. No microphone: voice is the keyboard's own dictation, so the
    // app never records audio and only gets the text (architecture 7.2). The usage text is translated in ./locales.
    [
      'expo-image-picker',
      {
        cameraPermission: englishLocale.ios.NSCameraUsageDescription,
        photosPermission: englishLocale.ios.NSPhotoLibraryUsageDescription,
        microphonePermission: false,
      },
    ],
  ],
  // variant: crash reports name the kind of build (architecture 11.2). buildCommit: sync notices a new build that has the same
  // version (architecture 5.3.2). EAS sets it while it builds; a local build has none.
  extra: { variant: appVariantFrom(process.env.APP_VARIANT), buildCommit: process.env.EAS_BUILD_GIT_COMMIT_HASH },
  // TODO(founder): run `eas init` after the EAS organisation exists; it adds extra.eas.projectId and owner here.
})

export default (context: ConfigContext): ExpoConfig => withoutPushEntitlement(createConfig(context))
