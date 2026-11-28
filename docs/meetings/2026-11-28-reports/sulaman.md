## Sulaman (mobile engineer)

### Done and how good it is
- **Architecture doc:** strong for mobile. The stack, package boundaries and sync rules are set, and it already notes that iOS shows "denied" and "no data" the same way. Using platform daily step totals avoids double counting.
- **Design specs:** good enough to build behaviour, states and accessibility from (onboarding screen 3 covers "not installed", "denied" and "no consent"). Nothing for visuals yet: no tokens or layouts.
- **Monorepo and CI:** work. CI only typechecks and tests; no lint, so import-boundary rules aren't enforced.
- **Mobile readiness:** about 20%. No apps/mobile, EAS project, bundle IDs, confirmed developer accounts or minimum OS versions.

### Risks and gaps
1. **Phone-only Android (Leyla).** Many Android phones send no steps to Health Connect unless Samsung Health or Google Fit is writing to it. Phone-only sleep data is nearly empty on both platforms. This is the biggest product risk.
2. **Huawei** has no Health Connect, and these phones are common in Azerbaijan. We need to decide: unsupported in v1, or a Huawei adapter later.
3. **Android versions.** Health Connect is built in from Android 14 and a separate Play app on 9-13, so we need an install prompt; minimum SDK is 26. It gives only 30 days of history unless we ask for the history permission. v1 should not ask for background reads.
4. **iOS** needs a paid developer account, the HealthKit entitlement and a development build (not Expo Go). Testers install through TestFlight.
5. **Library:** `react-native-health-connect` has one maintainer and unverified New Architecture support. Fallback: our own Expo module (about 1 week).
6. **3-5 phones is too few.** The architecture spike says 10-20. Minimum mix: iPhone with and without a watch, Samsung, Xiaomi on Android 12-13, an Android 14+ phone, plus testers in Azerbaijan and Japan.

### My top 3 priorities for the next 2 weeks
1. **Health data test app.**
   - **Task:** `packages/platform-health` (HealthKit and Health Connect behind one type) plus a thin `apps/mobile` debug screen. It shows permission state, 30-day step and sleep coverage, and which app wrote the data, and exports a summary through the share sheet. No server, no third-party SDKs.
   - **Why:** biggest unknown; the code carries into the real app.
   - **Done:** on 6+ phones, a coverage table per device, and a go/no-go for phone-only Android.
   - **Effort:** 6-7 days.
2. **App shell.**
   - **Task:** Expo Router tabs, i18next (EN/AZ/JA), encrypted SQLite, EAS build profiles, lint in CI.
   - **Why:** needs no Figma and unblocks every screen.
   - **Done:** merged with CI green, launching on both platforms.
   - **Effort:** 3-4 days.
3. **Accessible base components.**
   - **Task:** Button, Stepper, Card, Choice chip and Bottom sheet from the design README, with placeholder styling.
   - **Why:** design can change the look later without changing behaviour.
   - **Done:** merged, with tests for 200% text and screen-reader labels.
   - **Effort:** 2-3 days.

### What I need
- **Founder:** Apple and Google developer accounts, an EAS organisation, the bundle ID, 6-8 testers by day 5, and a decision on Huawei.
- **Hirao:** sign-off on the health adapter type, minimum OS (I propose iOS 16 and Android 9) and op-sqlite.
- **Halimat:** design tokens plus wireframes for onboarding screen 3 and Home within 2 weeks.
- **Dr. Fatima:** whether testers need a consent note.
- **Seima:** EN/AZ/JA text for the permission screens.
- **Malik:** a device test sheet.
