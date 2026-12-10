# Internal test: local Android build without EAS (RF-85, decision 74)

| | |
|---|---|
| Owner | Sulaman (mobile), written 10 Dec 2026. Review: Hirao (build), Malik (device steps), Kataoka (which build each tester gets) |
| Why | [Decision 74](../product/decisions-log.md): if the company bundle ID and the EAS organisation are not ready by 11 Dec 12:00, the 14 Dec test runs on Android builds made on our Mac and installed by hand. iPhone follows when EAS works. |
| App ID | `com.tothe100.app`, the local ID. A build with no `APP_VARIANT` keeps it (`apps/mobile/release/appIdentity.ts`, `localBundleId`). It is never registered with Google, so this build can never go to a store. |
| Phones | Android 9 (API 28) or newer (`app.config.ts`, `androidMinSdkVersion`). Huawei phones without Google services are not supported (decision 28). |

## 1. What was checked on 10 Dec, and what was not

| Step | Result |
|---|---|
| `pnpm install --frozen-lockfile` in a fresh worktree of `main` (a583322) | Works |
| `expo prebuild --platform android --clean` | Works. `android/app/build.gradle` has `applicationId 'com.tothe100.app'`, `minSdkVersion` 28; the manifest has `allowBackup="false"`, the two Health Connect read permissions, and the exact-alarm and microphone permissions removed |
| Debug signing key after a second `prebuild --clean` | The same file (SHA-1 `c35d81ed…`). It is the Expo template's fixed debug key, so an APK built from any checkout can update an earlier one (section 6) |
| Java | Android Studio's Java 21 works (`/Applications/Android Studio.app/Contents/jbr/Contents/Home`). `java` on the PATH finds no Java; Homebrew's `openjdk` is Java 26, not tested with this Gradle |
| Android SDK | `~/Library/Android/sdk`: platforms 36.1 and 37.0, build tools 36.0.0 to 37.0.0, NDK 27.1.12297006, CMake 3.22.1, emulator. `ANDROID_HOME` is not set in the shell, and there are no command-line tools (`sdkmanager`); neither is needed for the steps below |
| Emulator | AVD `Pixel_7` exists: Android 37.0, Google Play image, arm64 |
| Gradle wrapper 9.4.1 | Already downloaded in `~/.gradle` (the team's 1 Dec device run built `assembleDebug` on this Mac and `smoke-launch` passed: [quiet-window plan 2](device-run-plan-quiet-window.md#2-build-and-setup-about-20-minutes)) |
| **`./gradlew assembleDebug` today** | **Not run to the end.** The agent's sandbox cannot write to `~/.gradle` (`gradle-9.4.1-bin.zip.lck: Operation not permitted`), so Gradle stopped before compiling. This is the sandbox, not the project |
| **Install on the emulator, opens to onboarding** | **Not done today.** The sandbox also blocks `adb` from starting its server (`failed to start daemon`). Needs a person at the Mac, or an agent session with the sandbox off for Gradle, `adb` and the emulator |

So: the native project is generated correctly with the local ID, and the tools are on the Mac. The APK itself must be built and opened once by a person (section 4) before 14 Dec.

## 2. Which build a tester gets (needs Hirao and Kataoka)

There are two kinds of local APK. They differ in how the app's JavaScript gets onto the phone.

| | A. Release variant (recommended for team phones) | B. Debug development build |
|---|---|---|
| Gradle task | `assembleRelease` (the same build as `pnpm android --variant release` in [e2e.md](e2e.md)) | `assembleDebug` |
| JavaScript | Inside the APK. Works anywhere, no Mac needed | Loaded from Metro on the Mac. The phone must be on the same Wi-Fi as a Mac running `expo start --dev-client`, every time the app starts fresh |
| Signed with | The debug key (section 1). Fine for team phones; never for a store | The debug key |
| `__DEV__` | `false`: no dev menu, no debug links | `true`: dev menu, the `EXPO_PUBLIC_E2E_SEED` debug links if bundled with it |
| Snap (photo and voice) with no backend | "Unavailable" (`createUnavailableAiExtractClient`) | Fake AI answers (`createFakeAiExtractClient`) |
| Good for | Testers at home | Developers at the desk |

Only A works for testers who take the phone home. Two points need a yes from Hirao and Kataoka before 14 Dec:

1. **T-SP6 says "development builds only".** A local release variant has the local ID and goes to team phones only, but it is not `__DEV__`. Is that what T-SP6 meant, or should we bundle the JavaScript into a debug build instead?
2. **Self-harm lists.** The release gate (`release/selfHarmListGate.ts`) runs only in EAS builds (`eas-build-post-install`). A local build of either kind ships the current draft lists. This is the same as any development build, so the tester notice (Dr. Fatima, sprint planning section 4) applies in full.

## 3. Prerequisites on the Mac

1. Node 22.18 or later and pnpm (the repo uses Node 23 from Homebrew: `/opt/homebrew/opt/node@23/bin`).
2. Android Studio installed (its Java 21 and the SDK in `~/Library/Android/sdk`).
3. About 10 GB free disk and only one emulator running ([e2e.md, quiet-machine checklist](e2e.md#before-a-device-run-quiet-machine-checklist)).
4. A fresh worktree of `main`. Never build from the old main checkout.
5. **Backend (choose one).** With no `apps/mobile/.env`, the app works on the phone only: sign-in says it is not ready and nothing syncs ([.env.example](../../apps/mobile/.env.example)). For 14 Dec keep it phone only: the staging project from decision 75 has no migrations yet. Never put a service-role key in `.env`.

## 4. Build the APK (exact commands)

In a terminal on the Mac, from the worktree root:

```sh
export PATH=/opt/homebrew/opt/node@23/bin:$PATH
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"

pnpm install --frozen-lockfile
cd apps/mobile

# Do NOT set APP_VARIANT: without it the app keeps the local ID com.tothe100.app.
npx expo prebuild --platform android --clean
```

Then one of:

```sh
# A. Release variant, for testers (JavaScript inside). Real phones are arm64; older 32-bit phones need armeabi-v7a.
(cd android && ./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a)
# -> android/app/build/outputs/apk/release/app-release.apk

# B. Debug development build, for developers (needs Metro).
(cd android && ./gradlew app:assembleDebug -PreactNativeArchitectures=arm64-v8a)
# -> android/app/build/outputs/apk/debug/app-debug.apk
```

The first build takes 5-15 minutes. Write down `git rev-parse --short HEAD`: it is the build's version for the test notes.

`android/` is git-ignored (`.gitignore`: `apps/mobile/android/`). Never commit it; `prebuild --clean` makes it again.

## 5. Check it on the emulator first

```sh
emulator -avd Pixel_7 -no-snapshot-load -no-audio &
adb wait-for-device && adb devices           # expect: emulator-5554  device
adb uninstall com.tothe100.app                # ignore "not installed"
adb install android/app/build/outputs/apk/release/app-release.apk
adb shell monkey -p com.tothe100.app -c android.intent.category.LAUNCHER 1
```

Pass: the app opens on the first onboarding screen, not a red error screen and not a blank screen. Malik's flow does the same check: `pnpm e2e --platform android --device emulator-5554 --flow smoke-launch` (release variant: no `--dev-server`).

For build B, start Metro first (`npx expo start --dev-client --port 8081`, then `adb reverse tcp:8081 tcp:8081`) and open the app from the dev launcher.

## 6. Put it on a team phone

### 6.1 Over USB with adb (best)

On the phone, once:

1. Settings → About phone → tap **Build number** 7 times. Developer options are now on. (Samsung: Settings → About phone → Software information → Build number. Xiaomi: Settings → About phone → MIUI or HyperOS version.)
2. Settings → System → Developer options → turn on **USB debugging**. Xiaomi also needs **Install via USB** (it asks for a Mi account sign-in).
3. Connect the cable. On the phone, tap **Allow** on "Allow USB debugging?" for this Mac.

On the Mac:

```sh
adb devices                                   # the phone's serial, with "device" (not "unauthorized")
adb -s <serial> install -r android/app/build/outputs/apk/release/app-release.apk
```

`-r` keeps the tester's data when updating. After installing, the tester can turn USB debugging off again.

### 6.2 Sharing the APK file (no cable)

1. Send `app-release.apk` (rename it, for example `tothe100-<commit>.apk`) through the team's private chat or a team-only drive folder. Never a public link: the build has draft safety lists and is for the team only.
2. On the phone, open the file. Android asks to allow installs from that app (Files, Chrome, Drive, Telegram and so on): Settings → Apps → Special app access → **Install unknown apps** → that app → **Allow from this source**.
3. Google Play Protect may warn about an unknown app. Tap **More details → Install anyway**. Do not turn Play Protect off.
4. After installing, set "Install unknown apps" back to not allowed for that app.

### 6.3 After installing

- Health Connect: on Android 14 and later it is part of the system. On Android 9-13 the tester installs **Health Connect** from Google Play before the steps permission.
- App language in AZ or JA: Settings → Apps → To-the-100 → Language (Android 13 and later), or the phone's own language.

### 6.4 Updates during the test

Build the new APK the same way and install it over the old one (`adb install -r`, or open the new file). The data stays, because every local build uses the same debug key (section 1). If Android says "App not installed" or "package conflicts", the signature differs: do **not** uninstall without telling the tester, because uninstalling deletes all their test data. Ask Sulaman first.

## 7. Moving later to the EAS build: the data is lost (decision 74)

- The EAS development build has a different app ID: the company ID plus `.dev` (`bundleIdFor` in `appIdentity.ts`). Android treats it as a separate app, so both can be installed at the same time, both named To-the-100.
- **Nothing moves across.** The data is in an encrypted database whose key is in this app's secure storage, and Android backup is off (`allowBackup: false`). There is no import. "Export my data" makes a file for the tester to keep, but the new app cannot read it back.
- So when the EAS build is ready, each tester: (1) installs the EAS build, (2) does onboarding again, (3) uninstalls the local build (Settings → Apps → To-the-100 with the older install date → Uninstall, or `adb uninstall com.tothe100.app`). Uninstalling deletes the local data for good, which is what we want with health data from a test.
- Kataoka's tester notice must say this before the tester installs the local build.

## 8. Known problems

| Problem | What to do |
|---|---|
| Snap says "unavailable" in the release APK | Expected. With no backend in `.env`, a release build has no fake AI (`supabaseAiExtractClient.ts:94`). Snap is checked in the in-room debug session instead (T-SP6 as amended 10 Dec) |
| No "not verified" banner and no crisis-line numbers in Need help | Expected in the release APK. `helpContentFor` (`needHelp.ts:170`) hides unverified lines outside `__DEV__`; testers see the store layout (112 plus the directory). The banner shows only in the in-room debug build |
| The draft self-harm lists are in the build | Expected. The list gate (`release:check`) runs only on EAS, never on a local build. Dr. Fatima's tester notice covers this |
| Release build fails in `createBundleReleaseJsAndAssets`: "Cannot find module 'babel-preset-expo'" | `apps/mobile/babel.config.js` uses the preset, but `apps/mobile` did not list it, and pnpm does not hoist it. Fixed by adding `babel-preset-expo ~58.0.27` to `apps/mobile` devDependencies (PR #268). Run `pnpm install` again after pulling |
| An agent's sandbox blocks Gradle (`~/.gradle … Operation not permitted`) and `adb` (`failed to start daemon`) | Run sections 4-6 in a normal terminal, or in an agent session where the person allows these commands outside the sandbox |
| `Unable to locate a Java Runtime` | `JAVA_HOME` is not set. Use Android Studio's Java 21 (section 4). Java 26 from Homebrew is untested |
| `SDK location not found` | Set `ANDROID_HOME` (section 4), or create `apps/mobile/android/local.properties` with `sdk.dir=/Users/<you>/Library/Android/sdk` (it is regenerated by every `prebuild --clean`) |
| Build is slow or the Mac runs out of memory | Build one architecture for the emulator (`arm64-v8a`); close Docker and other emulators ([e2e.md checklist](e2e.md#before-a-device-run-quiet-machine-checklist)) |
| Build A: Snap says it is unavailable | Expected with no backend (section 2). Snap needs the backend, or build B with the fake client |
| Build B on a phone: red screen "Unable to load script" | Metro is not running, or the phone is not on the Mac's Wi-Fi. Use build A for testers |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | The installed app has another signature. See 6.4; never uninstall without the tester's OK |
| `INSTALL_FAILED_OLDER_SDK` | The phone is older than Android 9. Not supported |
| "Delete my account" shows a placeholder support address | `EXPO_PUBLIC_SUPPORT_EMAIL` is empty. Fine inside the team (decision 78 needs the real mailbox before anyone outside the team) |
| Per-app language not in Settings | Android 12 and older. Change the phone's language instead |
| Huawei without Google services | Not supported (decision 28); no Health Connect |
