# To-the-100 mobile app

Expo SDK 58 (React Native 0.88, New Architecture), TypeScript strict and Expo Router. Right now it is only the shell: four tabs (Home, Progress, Family, Me), each showing its translated title.

## Run it

Needs Node 22.13 or newer, pnpm 10, and Xcode (iOS) or Android Studio (Android).

```sh
pnpm install              # from the repo root
cd apps/mobile
pnpm ios                  # builds a development build and opens the iOS simulator
pnpm android              # same for an Android emulator or a USB-connected phone
pnpm start                # Metro only, once a development build is installed
```

Expo Go is **not** supported: the encrypted database (SQLCipher) needs a development build. `pnpm ios` / `pnpm android` run `expo prebuild` and build locally; no Expo account is needed for this.

The `ios/` and `android/` folders are generated and git-ignored. Change native settings in `app.config.ts` (or a config plugin), never in those folders. `pnpm prebuild` regenerates them from scratch.

Other commands: `pnpm typecheck`, `pnpm test` (Jest with React Native Testing Library). From the repo root, `pnpm typecheck` and `pnpm test` run every package through Turborepo.

### Pseudo-locale

`EXPO_PUBLIC_PSEUDO_LOCALE=1 pnpm start` shows every string accented and about 40% longer (development builds only). Any text that stays plain English is hard-coded; any text that is cut off needs a layout fix.

### End-to-end tests

Maestro flows live in `apps/e2e`; run them with `pnpm e2e --platform ios|android` from the repo root against a build from `pnpm ios --configuration Release` or `pnpm android --variant release`. Screens and controls the flows use need a `testID` named `<feature>.<screen>.<element>` (for example `onboarding.welcome.continue`). The convention and the onboarding IDs are in [docs/qa/e2e.md](../../docs/qa/e2e.md).

## Layout

```
app.config.ts        App config (bundle ID, targets, plugins)
eas.json             EAS Build profiles: development, development-simulator, preview, production
src/app/             Expo Router routes (default exports are required here)
  _layout.tsx        Root: i18n provider, status bar
  (tabs)/            Home (index), Progress, Family, Me
  debug/health.tsx   Health data check (development builds only)
src/components/      PlaceholderScreen (temporary), HealthDebugScreen
src/consts/          Tab list, placeholder theme tokens
src/hooks/           useThemeColors, useHealthCoverageReport
src/i18n.ts          Creates the i18n instance from the device language
locales/             Translated iOS permission text (Info.plist)
```

Translations live in `@tothe100/core-i18n`; the encrypted database in `@tothe100/platform-storage`; Apple Health and Health Connect in `@tothe100/platform-health`.

### Health data check (development builds only)

For the [device test sheet](../../docs/qa/device-test-sheet.md). Open it from the Me tab ("Health data check (testing)") or with `tothe100://debug/health`. Release builds redirect it to Home and hide the link. It shows the permission state, steps and sleep coverage for the last 30 local days with per-day values, the data source apps, the time zone, and a **Share summary** button. The shared text has counts, percentages and app names only: no per-day values, and Apple device names (which can contain a person's name) are replaced by "Apple device".

## Settings

| Setting | Value | Why |
|---|---|---|
| Minimum iOS | 16.4 | Team decision is iOS 16. Expo SDK 58 cannot build below 16.4. |
| Minimum Android | API 28 (Android 9) | Team decision |
| New Architecture | Always on | Expo SDK 55+ no longer has the old architecture or the `newArchEnabled` flag |
| Android backup | Off | Health data must not leave the phone through backups |
| Database | expo-sqlite with SQLCipher | See `packages/platform-storage/README.md` |
| Analytics | None | No third-party analytics SDKs (architecture doc) |

## What is placeholder

- **Bundle ID `com.tothe100.app`** for both iOS and Android (`app.config.ts`, marked `TODO(founder)`). It is not registered anywhere. It cannot be changed after the first store release, so confirm it before then.
- Tab screens show only a title. Theme colours and sizes in `src/consts/theme.ts` are stand-ins until `platform-ui` exists.
- Tab icons are Ionicons outlines; Halimat to confirm.
- App icon and splash screen are Expo defaults.
- The encrypted database is not opened at start-up yet. The first feature that stores data (onboarding / profile) will wire it in, with loading and error states.
- Azerbaijani and Japanese tab titles are Seima's proposals and still need native review.

## Needs the founder's accounts

Nothing below has been done. No accounts were created and no cloud builds were run.

| Step | Needs |
|---|---|
| `eas init` (adds `extra.eas.projectId` and `owner` to `app.config.ts`) | Expo / EAS organisation |
| `eas build` with any profile in `eas.json` | EAS organisation; for iOS device builds also the Apple Developer Program |
| Register the final bundle ID, signing certificates and provisioning profiles | Apple Developer Program |
| Upload key and Play App Signing, internal testing track | Google Play Console |
| `eas submit` to TestFlight and Play internal testing | Both store accounts plus App Store Connect API key |
| EAS Update (over-the-air fixes): install `expo-updates`, add channels to `eas.json` | EAS project ID |
| HealthKit capability and Health Connect declarations | Apple account (entitlement) and Play Console (health permissions form) |

Also to decide before the first App Store upload: `ios.config.usesNonExemptEncryption` (SQLCipher protects only the user's own data, which is normally exempt; confirm with Dr. Fatima).

## Still to test on real devices

- The app starts on one iPhone (iOS 16.4 or later) and one mid-range Android phone (Android 9 or later) and shows four tabs.
- Tab labels in Azerbaijani and Japanese, at default size and at 200% text: no truncation, labels readable.
- VoiceOver and TalkBack read each tab by its name.
- Dark mode on both platforms.
- The encrypted-database checks listed in `packages/platform-storage/README.md`.
- The health checks listed in `packages/platform-health/README.md`.
