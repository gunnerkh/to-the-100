# Hirao (Tech Lead): report

## 1. Technical health and direction

**The base is right; we have built too far ahead of real use.** Scoring in one package, encrypted phone storage and working offline fit this product. Sync, erase and account switching are ahead of proof: 35 of the 149 commits since 18 Dec touch sync, storage or the account gate (**checked**, git), and no real user has synced once.

Risks, largest first:

1. **Real phones.** Apple Health and Health Connect have never been read for real (**checked**, `packages/platform-health/README.md`).
2. **Hosted server.** A staging project was created on 10 Dec (**checked**, `status.md` item 13); it waits for the founder's database password. So the agenda isn't quite right.
3. **Upgrades.** There are 19 phone database versions, tested with `sql.js`, not the encrypted database (**checked**, `platform-storage/testing/testDatabase.ts`).
4. **Blind beta.** The architecture names Sentry for crash reports; the app doesn't include it (**checked**, `package.json`).
5. **Maintainability.** Our rules say features live in `feature-*` packages. None exist: `apps/mobile` holds about 43,000 lines, and `appSync.ts` alone 1,418. The repo has about 950,000 words of documents (**checked**).

**Outside review: yes, two narrow ones (my judgement).** (a) A security engineer, 3-5 days, before testers' data arrives: database access rules, account and health deletion, sign-in, encryption key. (b) A senior React Native engineer, 2 days, after the first phone run: sync and upgrades. Not the whole code.

**Stop or simplify (my judgement):**
- No new sync or erase edge cases until two real phones have synced with staging. Only P0 and P1.
- No big move to `feature-*` now; only new features start there.
- One short status page.

## 2. The app on real phones

### iPhone

| | Cost | Apple Health | Lasts | Blocked by |
|---|---|---|---|---|
| **(a) Free Apple ID, Xcode** | 0 | **Yes** | 7 days, then reinstall | Cable, founder's sign-in |
| (b) Paid, registered phones | 99 USD a year | Yes | Longer; up to 100 iPhones | Account, bundle ID, Expo account |
| (c) TestFlight | Same 99 USD | Yes | 90 days a build | All of (b), plus signed safety lists and 1.0 agreements |

**Checked** with Apple: [HealthKit is ticked for free accounts; push is not](https://developer.apple.com/help/account/reference/supported-capabilities-ios/); [7 days, 3 devices, 3 apps](https://developer.apple.com/support/compare-memberships/); [price](https://developer.apple.com/programs/whats-included/); [100 devices](https://developer.apple.com/help/account/devices/devices-overview/); [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/). Our last generated iPhone project (30 Nov) asks only for HealthKit, and `appIdentity.test.ts` keeps push out. So (a) should work; it is untried.

**Recommendation: (a) now; start (b) in parallel.** Trade-off: weekly reinstalls, and data won't move to the later app.

**Founder only (about 30 minutes):** say yes to real phones; use an iPhone with iOS 16.4 or later; connect it and tap Trust; Xcode, Settings, Accounts, sign in; turn on Developer Mode (Privacy & Security) and restart; trust the developer certificate if asked (VPN & Device Management).

**Team (about half a day, my estimate):** fresh checkout of main, `expo prebuild --platform ios --clean`, choose the founder's Personal Team, build **Release** so it runs without the Mac. If Apple says `com.tothe100.app` is taken, set another `APP_BUNDLE_ID` for that build; no code change. Never use the future company ID. *(Corrected 31 Dec 2026: that other ID must have `tothe100` in it, for example `com.<name>.tothe100`; a local build now refuses an ID that could go to a store. Keep the ID the phone already has, or its data stays in the old app.)* Weekly: reinstall **over** the old app; deleting it deletes its data.

### Android

Path: the local release APK ([steps](../../qa/internal-test-android-local-build.md)). Free, no 7-day limit. The 10 Dec APK is out of date, so we build again: 5-15 minutes, plus an emulator check.

**Founder only (15 minutes):** an Android 9+ phone with Google services; turn on USB debugging; tap Allow. On Android 9-13, install Health Connect. Install by cable: Google is [tightening other installs](https://developer.android.com/developer-verification).

With 14 GB of disk free, build one platform at a time.

### What won't work

Accounts, sync, second phone, AI reading (says unavailable), Family, payment. Need help shows the emergency number and directory, not crisis lines.

### Safety rules, also for the founder alone

The [tester notice](../../qa/internal-test-tester-notice.md) applies:
- Read it first. Self-harm lists are drafts: in a crisis, call the emergency number, never rely on the app.
- Never test-call emergency numbers. Invented answers and notes. Allowing steps and sleep is fine; they stay on the phone.
- On Android, don't export real data (RF-166 is open).
- No medical decisions from the app. Don't pass it on.

Dr. Fatima should confirm these for iPhone; the notice was written for Android.
