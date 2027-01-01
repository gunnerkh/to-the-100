# @tothe100/platform-health

One typed adapter over Apple Health (`@kingstinct/react-native-healthkit`) and Health Connect (`react-native-health-connect`). It reads steps and sleep. It also has readers for workouts, weight, blood pressure and the profile details of the health app, which nothing calls yet and whose permissions it **doesn't ask for yet** (feature plan, 2a and 2b; see "Permissions" below). It is **read-only** (no write permissions are requested) and it **never reads in the background**: no HealthKit background delivery, no Health Connect background permission, no observers. Reads happen only while the app is open and something calls the adapter.

## Usage

```ts
import { createHealthAdapter, readHealthCoverageReport } from '@tothe100/platform-health'

const adapter = createHealthAdapter() // HealthKit on iOS, Health Connect on Android
const permission = await adapter.getPermissionStatus()
if (permission.canRequest) await adapter.requestPermissions()

const report = await readHealthCoverageReport(adapter, {
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
})
report.stepsCoverage // { daysWithSteps, daysAtLeastThreshold, percentWithSteps, ... } over 30 local days
```

## The adapter

| Method | iOS (HealthKit) | Android (Health Connect) |
|---|---|---|
| `getPermissionStatus()` | `isHealthDataAvailableAsync` + `getRequestStatusForAuthorization` | `getSdkStatus` + `getGrantedPermissions` |
| `requestPermissions()` | `requestAuthorization({ toRead: [steps, sleep] })` | `requestPermission([read Steps, read SleepSession])` |
| `readDailySteps(range)` | `queryStatisticsCollectionForQuantity` (cumulative sum, 1-day interval anchored at local midnight) | `aggregateGroupByPeriod` (1-day period slicer) |
| `readSleepSegments(range)` | `queryCategorySamples(SleepAnalysis)` | `readRecords('SleepSession')`, every page |
| `readDataSources(range, dataTypes?, since?)` | `querySources` for each type | Data origins from the steps aggregate and the sleep records |
| `readWorkouts(range, { maxMinutes, since? })` | `queryWorkoutSamples` | `readRecords('ExerciseSession')`, every page |
| `readWeights(range)` | `queryQuantitySamples(BodyMass)` in kg | `readRecords('Weight')`, every page |
| `canReadBloodPressure()` | Always `null`: Apple doesn't say it | `getGrantedPermissions`, asks nothing |
| `readBloodPressure(range, since?)` | `queryCorrelationSamples(BloodPressure)`, mmHg or kPa turned into mmHg | `readRecords('BloodPressure')`, every page |
| `readProfileDetails(details?)` | Year of birth, sex, wheelchair use, latest height | Height only, from the last 30 days |
| `openSettings()` | The app's page in iOS Settings | `openHealthConnectSettings()` |

Steps always come from the platform **aggregate** queries, never from summing raw samples. HealthKit merges phone and watch; Health Connect applies the user's app priority. This is what the scoring spec (section 6.1) requires.

### Permissions

Asked for today: the first two rows. The others need Dr. Fatima's privacy text first. Then they go into both adapters' permission request, `HealthDataType`, and for Android `app.config.ts`. **Until then the last four readers reject** (a day without data is an empty list or null, never an error).

| Data | iOS (`toRead`) | Android |
|---|---|---|
| Steps | `HKQuantityTypeIdentifierStepCount` | `android.permission.health.READ_STEPS` (`Steps`) |
| Sleep | `HKCategoryTypeIdentifierSleepAnalysis` | `android.permission.health.READ_SLEEP` (`SleepSession`) |
| Workouts | `HKWorkoutTypeIdentifier` | `android.permission.health.READ_EXERCISE` (`ExerciseSession`) |
| Weight | `HKQuantityTypeIdentifierBodyMass` | `android.permission.health.READ_WEIGHT` (`Weight`) |
| Blood pressure | `HKQuantityTypeIdentifierBloodPressureSystolic` and `HKQuantityTypeIdentifierBloodPressureDiastolic` | `android.permission.health.READ_BLOOD_PRESSURE` (`BloodPressure`) |
| Height | `HKQuantityTypeIdentifierHeight` | `android.permission.health.READ_HEIGHT` (`Height`) |
| Birth year | `HKCharacteristicTypeIdentifierDateOfBirth` | Not in Health Connect |
| Sex | `HKCharacteristicTypeIdentifierBiologicalSex` | Not in Health Connect |
| Wheelchair use | `HKCharacteristicTypeIdentifierWheelchairUse` | Not in Health Connect |

### Permission states

| State | iOS | Android |
|---|---|---|
| `granted` | Only once data actually came back (see below) | Read access to both steps and sleep |
| `deniedOrUnknown` | HealthKit is available; iOS never says whether read access was denied | Health Connect is available, steps or sleep not granted. `grantedDataTypes` shows a partial grant |
| `notInstalled` | Never | `SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED`: install or update Health Connect from Play |
| `unsupported` | `isHealthDataAvailable` is false (for example some iPads) | `SDK_UNAVAILABLE`: Android below 9, or no Google services |

`canRequest` says whether asking again can show the system sheet. iOS: false after the sheet was shown once. Android: true until both types are granted, because the platform does not tell apps when it will stop showing the dialog.

iOS hides read denials on purpose, so `getPermissionStatus` never returns `granted` on iOS. `readHealthCoverageReport` upgrades iOS to `granted` (for the types that returned something) when data comes back. The app shows one neutral message otherwise (architecture doc, "Health permission states").

### Days, nights and coverage (pure, unit-tested)

- `createLocalDayRange(30)`: the last 30 **local** calendar days including today, built from calendar fields, so daylight-saving days are still one day.
- `toDailySteps`: one entry per day. `null` means no data, `0` is a recorded zero. Two buckets on the same local day (time zone change) are added, never shown twice.
- `toSleepSessions` / `toSleepNights`: sleep from every source is merged into sessions (gaps under 60 minutes do not split a night; overlapping phone and watch data counts once). Each session belongs to the local date it **ended** on; naps add to that day. Asleep and in-bed minutes are kept apart because phone-only sleep schedules record only "in bed".
- `toWorkouts`: each workout once, on the local day it **started**. Recordings that share at least half of the shorter one are the same workout, whatever app they came from. Times and minutes are those of the longest recording. The kind is strength if a recording that covers at least half of it says so, otherwise the first known kind. `strengthMinutes` is the time in its strength recordings, whatever the kind is: overlaps once, pauses left out, at most the workout's minutes. If an iPhone app gives fewer minutes but not when its pauses were, overlapping recordings count as the longest one, never added. An Android app that writes no pauses counts with its whole length. A recording of more than `maxMinutes` without its pauses (`workoutMaxMinutes` of `core-scoring`, 8 hours) is left out before recordings are joined; exactly that long counts. The length is in whole minutes. `active` and `strengthActive` say when the workout and its strength part were going on; null if the pauses aren't known. `strengthBounds` then has the strength recordings from start to end. They are for the calculation on the phone, never saved or sent. Titles, notes, routes, distance and energy are never used.
- `toDailyWeights`: the last weight of each day that has one, in kilograms. Weights the app doesn't accept (under 20 or over 400) are left out.
- `toBloodPressureReadings`: every reading, oldest first, in whole mmHg. The same values less than a minute apart count once; readings from before `since` are left out first. Readings the entry screen would refuse are left out.
- `computeStepsCoverage`: days with any steps and days with at least 500 steps (device test sheet, T6). `computeSleepCoverage`: nights with at least one session (T7).
- `uniqueSources`, `healthConnectSource`: Health Connect only gives package names; known apps get their brand name, others keep the package name. Apple's own sources are flagged `isBuiltInDevice`, because their names are device names ("Sam's iPhone") and must not go into exports.

## Tests

`pnpm test` runs Vitest with `TZ=Europe/London` (set in `vitest.config.ts`), so daylight-saving changes are real in the tests. The native libraries are mocked with `vi.mock`; the adapter tests check which calls are made (read-only permissions, aggregate queries, paging) and how results are mapped. **Nothing here has run against real HealthKit or Health Connect.**

## App config (in `apps/mobile/app.config.ts`)

- `@kingstinct/react-native-healthkit` plugin: HealthKit entitlement, `NSHealthShareUsageDescription` (translated through `apps/mobile/locales/*.json`), no update description, `background: false` (no background-delivery entitlement).
- `react-native-health-connect` plugin: the permission-rationale intent filter (Android 13 and below) and the `ViewPermissionUsageActivity` alias (Android 14+). The permission delegate is registered by the library's Expo module.
- `android.permissions`: `android.permission.health.READ_STEPS`, `android.permission.health.READ_SLEEP`.
- `minSdkVersion` 28, the lowest Android version Health Connect can be installed on.

## Must be verified on devices

None of this can be checked in CI. Use a development build (Expo Go has neither library), the debug screen in the app (Me tab, "Health data check", development builds only, or `tothe100://debug/health`) and the cases in [`docs/qa/device-test-sheet.md`](../../docs/qa/device-test-sheet.md).

**Build and config**
- [ ] `expo prebuild` and a native build succeed on both platforms with the Nitro-based HealthKit library on the New Architecture.
- [ ] iOS: the HealthKit capability is on, there is **no** background-delivery entitlement, and the Health permission sheet shows only read rows for Steps and Sleep, with the translated text in az and ja.
- [ ] Android: the merged manifest has `READ_STEPS` and `READ_SLEEP` only (no write, no `READ_HEALTH_DATA_IN_BACKGROUND`, no `READ_HEALTH_DATA_HISTORY`).

**Permission states (T1-T5)**
- [ ] iOS fresh install: state is `deniedOrUnknown` with `canRequest: true`; after allowing, data appears and the state shows `granted`; after denying, the state stays `deniedOrUnknown` with `canRequest: false` and the app does not crash or loop.
- [ ] Android 14+: the system sheet appears after tapping Connect; partial grants (steps only) show as such.
- [ ] Android 13 and below with Health Connect from Play: the sheet appears, and tapping the privacy-policy link in it opens our app. **The app does not yet show a rationale screen for that intent**: decide with Halimat what it shows before the store build.
- [ ] Health Connect not installed (Android 9-13): `getSdkStatus` really returns `SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED` (mapped to `notInstalled`), and the Install button opens Play. Some OEM builds may return `SDK_UNAVAILABLE` instead; record which.
- [ ] Denied, then granted in Settings / Health Connect, then back to the app: data appears without restarting (the screen re-reads on return to the foreground).

**Data (T6-T10)**
- [ ] Daily steps match Apple Health / the OEM app within the test sheet's limits; the watch + phone total is not doubled; two Android apps writing steps follow the Health Connect priority.
- [ ] Health Connect returns days without data as `COUNT_TOTAL: 0` with no data origins (mapped to "nothing recorded"). If a device returns something else, the "days with any steps" count will be wrong; record it.
- [ ] Health Connect period buckets come back as local date-times without an offset (`2026-11-01T00:00`). The adapter relies on this.
- [ ] Health Connect only returns data from 30 days before the **first** permission grant unless the history permission is granted (we do not ask for it). On a fresh grant, the oldest days may be empty; record how many.
- [ ] Time zone change (Baku, Tokyo, London, back): no day appears twice or goes missing, and the "Read at" line shows the new offset.
- [ ] Sleep: watch sleep, iPhone Sleep Schedule (in bed only) and Android OEM sleep all show as nights on the wake-up date; split nights (short wake-up) count once.
- [ ] Sources: iPhone and Apple Watch appear as Apple built-in sources; Android shows Samsung Health, Google Fit, Mi Fitness and others by name, or by package name when unknown (send those package names to Sulaman to add). iOS, after "Delete my health information" during a night: an app whose sleep began before the deletion and ended after it is still named, one whose sleep all ended before it is not (RF-235).

- [ ] Workouts: one recorded by a watch and a phone, and one shared by two apps, count once. Minutes match the health app, with a pause in between. Android: does the watch's app write pauses as segments?
- [ ] iOS: with a detail not set or not allowed, `readProfileDetails` answers null and doesn't reject.
- [ ] iOS: with a birthday on 1 January and the phone in a US time zone, `readProfileDetails` gives the right birth year. It could come out one year early.
- [ ] Blood pressure: both values match the health app. iOS: also with the unit set to kPa there, and with only systolic allowed (no reading, no crash).
- [ ] Weight and height in pounds and feet in the health app come back in kg and cm.

**Performance**
- [ ] A 30-day read finishes within 10 seconds on the cheapest Android phone in the mix (T1) and does not block the UI.

## Not done yet

- Writing data (alcohol, State of Mind) and any other data types (Apple's exercise minutes, VO2 max).
- Asking for workouts, weight, blood pressure and the profile details, and using them.
- Storing steps and sleep in `health_daily` (platform-storage; the weight has its table since phone migration 24) and the user-facing permission and "No step data" screens.
- A rationale screen for the Health Connect privacy-policy intent.
