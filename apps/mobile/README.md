# To-the-100 mobile app

Expo SDK 58 (React Native 0.88, New Architecture), TypeScript strict and Expo Router. Four tabs: Home, Progress, Family (still empty) and Me; setup, the check-in, the weekly review and the rest open on top of them. New here? Read [Start here](../../docs/start-here.md) first.

## Run it

Needs Node 22.18 or newer in version 22, or 23.6 and newer (`engines` in `package.json`), pnpm 10, and Xcode (iOS) or Android Studio (Android).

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
eas.json             EAS Build profiles: development, development-simulator, team, preview, production
release/             Bundle ID rules (appIdentity.ts), the release-safety check (pnpm release:check) and the
                     agreement copies (pnpm agreements:refresh after changing a draft agreement text)
src/app/             Expo Router routes (default exports are required here); `debug/` is for development builds only
  _layout.tsx        Root: providers, app lock, account gate, which routes are open
  (tabs)/            Home (index), Progress, Family, Me
src/components/      Screens and their parts, one folder each. PlaceholderScreen is the page frame of Me, Family and
                     "Not built yet"
src/hooks/           What the screens read and do
src/consts/          Tab list, theme (colours, sizes), crisis lines and other fixed values
src/consents/        Agreement texts
src/sync/            Sync (below)
src/onboardingServices.ts  Opens the database, sign-in, sync and the stores the screens use
src/*.ts             Rules and stores without a screen, each with its test beside it
src/i18n.ts          Creates the i18n instance in the chosen language, or the phone's
modules/             Our own native module: the share sheet for "Export my data" (iOS)
locales/             Translated iOS permission text (Info.plist)
```

Translations live in `@tothe100/core-i18n`; the encrypted database in `@tothe100/platform-storage`; Apple Health and Health Connect in `@tothe100/platform-health`.

### Health data check (development builds only)

For the [device test sheet](../../docs/qa/device-test-sheet.md). Open it from the Me tab ("Health data check (testing)") or with `tothe100://debug/health`. Release builds redirect it to Home and hide the link. It shows the permission state, steps and sleep coverage for the last 30 local days with per-day values, the data source apps, the time zone, and a **Share summary** button. The shared text has counts, percentages and app names only: no per-day values, and Apple device names (which can contain a person's name) are replaced by "Apple device". After "Delete my health information" the numbers are still what the phone returns, but an app that only has deleted data is not named; while the time of the deletion can't be checked (signed in and offline), the screen shows an error with **Try again**.

## Sign-in and sync

Sign-in is Supabase Auth through `@tothe100/platform-auth`; sync is `@tothe100/platform-sync` on top of the outbox and check-in tables in `@tothe100/platform-storage`. The app joins them in `src/sync/`:

| File | What it does |
|---|---|
| `syncAdapters.ts` | Wraps the storage repositories as platform-sync's `Outbox` and `SyncStore`. `appPullTables` in `appSync.ts` lists the tables that are pulled: all synced tables but `activities`, `extras` and `events`. |
| `syncScheduler.ts` | When a pass runs: app start, foreground, 2 seconds after a check-in save, after sign-in, 2 seconds after the connection returns, and on the way to the background if something waits. One pass at a time, retry with back-off (30 s doubling to 15 min, not for signed-out errors). Never blocks the UI. |
| `appSync.ts` | Puts it together. **Nothing syncs unless the build has a backend, someone is signed in and the latest health-data consent is a grant**; signing in alone is allowed. Two things still pass without that grant: answers to the agreements, and a "Delete my health information" that waits. Unparks parked changes when the app version or its recorded commit changes, queues `sync_change_parked` (name only, with product-improvement consent only), never syncs one person's data into another account (RF-126, `accountGate.ts`). |
| `components/SyncProvider` | Starts sync on launch, on every return to the foreground, when the connection returns (`connection.ts`) and on the way to the background; refreshes the session only while the app is in front. |

Saves go to the encrypted database first and are queued in the same transaction, so a check-in works offline and syncs later. When sync writes check-ins from another phone, the check-in state reloads quietly.

Onboarding: "Continue with email" (save screen and "I already have an account") asks for the address, then the code from the email. Apple and Google wait for the developer accounts: the save screen hides their buttons, and "I already have an account" shows them and says that signing in isn't ready yet. After "I already have an account" the user goes through the steps (the consent screen comes first); restoring an account that already has answers is still open. A build without the two `EXPO_PUBLIC_SUPABASE_*` values has no sign-in buttons, and onboarding finishes on the phone. The Maestro flows use such a build.

### Run it against local Supabase

1. `cd apps/backend && supabase start` (the full stack: API, Auth and Mailpit).
2. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and fill in `API_URL` and `PUBLISHABLE_KEY` (`sb_publishable_...`) from `supabase status`. Never commit `.env`.
3. `pnpm ios` (or `pnpm android`; on the emulator either use `http://10.0.2.2:55421` or run `adb reverse tcp:55421 tcp:55421` and keep `127.0.0.1`).
4. In onboarding, agree to the health-data consent, then "Continue with email". The code arrives in Mailpit at `http://127.0.0.1:55424`. Each address gets at most one email a minute, and the code works for 10 minutes.

### Two phones on one account

- **Automated (Node, no simulator):** `pnpm --filter @tothe100/mobile test:sync-integration` with the local stack running. Two simulated phones (each with its own SQLite database, outbox and session) sign in to one new account with an email code: a check-in on phone A reaches phone B, then A's delete reaches B; both phones fill in the same day offline and end with one record; a phone without consent sends nothing. It has many more cases now, and takes minutes, because the server holds back changes younger than 10 seconds (settle window). The test user is deleted at the end. CI runs it, `test:export-integration` ("Export my data" with two accounts) and `test:ai-integration` in the `integration` job (RF-25) with `REQUIRE_STACK=1`, so a missing stack fails instead of skipping.
- **Two real simulators:** boot two iOS simulators (for example `xcrun simctl boot "iPhone 16"` and `xcrun simctl boot "iPhone 16 Plus"`), then `pnpm ios --device "iPhone 16"` and `pnpm ios --device "iPhone 16 Plus"`; both use the same Metro server and `.env`. An iOS simulator plus an Android emulator also works (step 3 above). Sign in with the same address on both (two codes from Mailpit). Answer a check-in on one, wait about 10 seconds, bring the other to the foreground: Home's score and Today card use the answers (the "done" time is local, so the other phone shows the day as done only when every card is answered). There is no delete button for a check-in yet, so the delete path is covered only by the automated test.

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

- **Bundle ID.** Store builds take one neutral, company-based ID from `APP_BUNDLE_ID` in `eas.json` (decision 43); it is still the placeholder `TODO_FOUNDER_COMPANY_REVERSE_DOMAIN`, so every EAS build stops until the founder gives the company domain. Local builds and the Maestro flows use `com.tothe100.app`, which is never registered; a local build with a company ID and no `APP_VARIANT` stops. See `release/appIdentity.ts` and [the first-build runbook](../../docs/process/first-testflight.md).
- The Family tab shows only its title.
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

- The app starts on one iPhone (iOS 16.4 or later) and one mid-range Android phone (Android 9 or later) and opens on the first setup screen; after setup it shows four tabs.
- Tab labels in Azerbaijani and Japanese, at default size and at 200% text: no truncation, labels readable.
- VoiceOver and TalkBack read each tab by its name.
- Dark mode on both platforms.
- The encrypted-database checks listed in `packages/platform-storage/README.md`.
- The health checks listed in `packages/platform-health/README.md`.
