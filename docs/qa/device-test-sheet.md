# Device test sheet: Health-data spike

Owner: Malik (QA). Used for spike 3, "Health data reality", in the [architecture doc](../architecture/architecture.md#15-spikes-before-build). The spike decides whether **phone-only Android** (no watch) gives us enough step data for the score. The rules for that decision are in [section 5](#5-gono-go-rules-for-phone-only-android).

Related specs:
- Steps window: rolling 7 days, at least 4 days with data ([scoring spec, section 5](../scoring/scoring-spec.md#5-data-freshness)).
- "No step data" after 4 days with nothing, one neutral message for denied or no data on iOS, and platform aggregate totals for phone + watch ([scoring spec, section 10](../scoring/scoring-spec.md#10-edge-cases)).
- Health permission states and `getSdkStatus` ([architecture](../architecture/architecture.md#health-permission-states)).
- Day = the user's local calendar day; travel never creates duplicate or missing days ([scoring spec, sections 2 and 8](../scoring/scoring-spec.md#8-updates-trends-and-history)).

## 1. What we test with

- **Spike build:** a small internal Expo build that asks for steps and sleep permissions (HealthKit through `@kingstinct/react-native-healthkit`, Health Connect through `react-native-health-connect`). It reads totals only through the platform aggregate APIs (`HKStatisticsCollectionQuery`, Health Connect `aggregate`) and shows a debug screen: per-day steps, per-night sleep, source apps, time zone and the SDK status.
- **Reference app** on each phone: Apple Health on iPhone; the OEM health app (Samsung Health, Mi Fitness, Google Fit, Zepp and so on) or the Health Connect "Data and access" screen on Android. Reference values are what we compare against.
- **No real user data leaves the phone.** Testers fill in counts and percentages on the results sheet, not raw health values with names attached. Tester phones are labelled by device ID only (see the [compliance doc](../compliance/compliance.md)).

## 2. Device mix

| ID | Device | Why it is in the mix | Required for go/no-go |
|---|---|---|---|
| D1 | iPhone (recent model, current iOS) **with** Apple Watch | Richest data; phone + watch double counting; watch sleep | No (iOS baseline) |
| D2 | iPhone (current or previous iOS) **without** a watch | Phone-only iOS steps; Sleep Schedule "in bed" time | No (iOS baseline) |
| D3 | iPhone SE size (4.7-inch, SE 2nd or 3rd gen) | Smallest supported screen; 200% text layout; older chip | No (layout) |
| D4 | Samsung Galaxy on Android 14 or later (A-series preferred, for example A15, A25, A35, A55) | Health Connect built into the system; Samsung Health as source | **Yes** |
| D5 | Xiaomi, Redmi or POCO (or similar budget brand) on Android 12 or 13, Health Connect **installed from Google Play** | Health Connect as a separate app; no system step counting into Health Connect before Android 14 | **Yes** |
| D6 | Any Android phone **without** Health Connect (not installed, or Android version below 9 where it cannot be installed) | "Not installed" and "not supported" paths | Yes (paths only) |
| D7a-D7c | Phones in use in **Azerbaijan**: at least one iPhone and two Androids from the most common local models (expected: Samsung A-series, Redmi) | Real local devices, settings and battery savers; Baku time zone (UTC+4); AZ locale | **Yes** for the Android ones |
| D8a-D8c | Phones in use in **Japan**: at least one iPhone and two Androids from the most common local models (expected: AQUOS, Xperia, Pixel, Galaxy) | Real local devices; Tokyo time zone (UTC+9); JA locale | **Yes** for the Android ones |
| D9 | Huawei **without Google services** (HarmonyOS or EMUI without GMS) | No Health Connect possible | **Not supported in v1** (founder decision 28). Test the "not supported" path only (D6 table): the clear message shows and manual entry works. Excluded from go/no-go |

Target size from the expert reviews: 10-20 phones for the spike, ideally 20-30 target-user phones in the device audit. D4, D5, D7 Android and D8 Android together must give **at least 8 phone-only Android devices** (no watch, no band connected) for the go/no-go to count.

For each Android device also record: Android version, security patch month, Health Connect version, OEM health app and version, battery saver or "app sleeping" settings, and whether a watch or band was ever paired.

## 3. Test cases

Run every applicable case on every device. "N/A" is allowed only where the Applies column says so. Setup before each device: install the spike build fresh, phone carried as normal for at least 30 days before the test (use the phone's real history; do not generate fake steps).

| # | Case | Applies | Steps | Expected |
|---|---|---|---|---|
| T1 | Permission granted | All | Fresh install, open the spike build, accept the explanation screen, grant steps and sleep | System permission sheet appears (on Android, only after our rationale screen; without it the prompt does not show). Debug screen shows data within 10 s |
| T2 | Permission denied | All | Fresh install, deny all health permissions | App keeps working; quick inputs still possible; Activity shown as unmeasured. iOS: one neutral message ("No step data yet"), because iOS cannot tell denied from no data. Android: "How to connect" help path. No crash, no loop of repeated prompts |
| T3 | Permission denied, then granted in Settings | All | After T2, grant permission in system Settings / Health Connect, return to the app | Data appears on return without reinstall or restart |
| T4 | Health Connect not installed | Android below 14 (D5 before install, D6) | Uninstall or never install Health Connect; open the spike build | `getSdkStatus` reports "provider update required" or "unavailable"; app shows the install prompt (Play Store link) where possible, or a neutral "not available on this phone" message where not. No crash |
| T5 | Health Connect not supported | D6 below Android 9, D9 | Open the spike build | Clear "not available on this phone" message; manual inputs work; no install prompt that leads nowhere |
| T6 | 30-day steps coverage | All except D6, D9 | Read the last 30 local days of steps; compare each day with the reference app | Record days with steps > 0, days with at least 500 steps, and the per-day difference vs the reference. Pass rules in section 5 |
| T7 | Sleep coverage | All except D6, D9 | Read the last 30 nights of sleep sessions | Record nights with any session and the source. Phone-only sleep is expected to be sparse; this is information, not a gate (morning confirm is the fallback) |
| T8 | Data source app | All except D6, D9 | On the debug screen list the source apps for steps and sleep | Record each source (for example iPhone, Apple Watch, Samsung Health, Google Fit, Mi Fitness). Note if steps only arrive because a specific app is installed and opened |
| T9 | Double counting phone + watch (or two apps) | D1; any Android with two apps writing steps | Compare the spike build's daily total with the reference total for 7 days | Totals match the reference within 5% each day; the app never shows the sum of phone and watch. Android: with Google Fit and the OEM app both writing, the Health Connect aggregate still matches the priority source |
| T10 | Time zone change | All except D6, D9 | Set the phone to Baku (UTC+4), walk, then switch to Tokyo (UTC+9) and to London (UTC+0) on the same day, then back; also cross midnight once | Each record keeps its local date; no day appears twice, no day goes missing; the 7-day window still has 7 days |
| T11 | First day | All | Brand-new install on a phone with **no** history (new phone, or new Health Connect install today, or new iOS user profile if possible) | No crash, no "0 steps" score; Activity shows unmeasured until 4 days of data; first-day copy is neutral |
| T12 | 200% text | All (D3 is the hard case) | Set system font size to the largest setting (iOS Larger Accessibility Sizes; Android font size and display size to maximum) | Rationale, permission-help and "No step data" screens stay readable; the main action is visible without hidden or cut-off text |
| T13 | AZ pseudo-locale | All | Run with the AZ pseudo-locale (about 40% longer strings with ə, ğ, ı, İ, ş, ç, ö, ü), phone region Azerbaijan | No truncation or overlap; İ/ı casing correct (no Turkish-i bugs in upper/lower case); dates and numbers in the AZ format |
| T14 | JA pseudo-locale | All | Run with the JA pseudo-locale (full-width characters and long unbroken kanji/kana strings), phone region Japan | Line breaks in sensible places, no clipped glyphs; dates in Japanese format; 24-hour clock |
| T15 | Background and battery saver | Android | Leave the phone 24 h with the default battery saver / "app sleeping" settings, then open the app | Record whether steps for the missed hours appear after opening. Information for the background-read spike |

## 4. Per-device result tables

Copy one table per device. Result: **Pass**, **Fail**, **N/A** or **Pending**. Every Fail needs a short note with steps and actual result (and a bug link if it is our bug).

### D1 iPhone with Apple Watch

| # | Case | Result | Notes |
|---|---|---|---|
| T1 | Permission granted | | |
| T2 | Permission denied | | |
| T3 | Denied then granted | | |
| T4 | HC not installed | N/A | iOS |
| T5 | HC not supported | N/A | iOS |
| T6 | 30-day steps coverage | | days > 0: __/30; days ≥ 500: __/30; max diff vs Health app: __% |
| T7 | Sleep coverage | | nights: __/30; source: |
| T8 | Data source app | | |
| T9 | Double counting phone + watch | | |
| T10 | Time zone change | | |
| T11 | First day | | |
| T12 | 200% text | | |
| T13 | AZ pseudo-locale | | |
| T14 | JA pseudo-locale | | |
| T15 | Background | N/A | Android only |

### D2 iPhone without watch

| # | Case | Result | Notes |
|---|---|---|---|
| T1 | Permission granted | | |
| T2 | Permission denied | | |
| T3 | Denied then granted | | |
| T4 | HC not installed | N/A | iOS |
| T5 | HC not supported | N/A | iOS |
| T6 | 30-day steps coverage | | days > 0: __/30; days ≥ 500: __/30; max diff: __% |
| T7 | Sleep coverage | | nights: __/30; Sleep Schedule on: yes/no |
| T8 | Data source app | | |
| T9 | Double counting | | Only if a second app writes steps; else N/A |
| T10 | Time zone change | | |
| T11 | First day | | |
| T12 | 200% text | | |
| T13 | AZ pseudo-locale | | |
| T14 | JA pseudo-locale | | |
| T15 | Background | N/A | Android only |

### D3 iPhone SE size

| # | Case | Result | Notes |
|---|---|---|---|
| T1 | Permission granted | | |
| T2 | Permission denied | | |
| T3 | Denied then granted | | |
| T4 | HC not installed | N/A | iOS |
| T5 | HC not supported | N/A | iOS |
| T6 | 30-day steps coverage | | days > 0: __/30; days ≥ 500: __/30; max diff: __% |
| T7 | Sleep coverage | | |
| T8 | Data source app | | |
| T9 | Double counting | | |
| T10 | Time zone change | | |
| T11 | First day | | |
| T12 | 200% text | | Main case for this device; attach screenshots |
| T13 | AZ pseudo-locale | | Attach screenshots |
| T14 | JA pseudo-locale | | Attach screenshots |
| T15 | Background | N/A | Android only |

### D4 Samsung, Android 14+

| # | Case | Result | Notes |
|---|---|---|---|
| T1 | Permission granted | | |
| T2 | Permission denied | | |
| T3 | Denied then granted | | |
| T4 | HC not installed | N/A | Built into Android 14+ |
| T5 | HC not supported | N/A | |
| T6 | 30-day steps coverage | | days > 0: __/30; days ≥ 500: __/30; max diff vs Samsung Health: __% |
| T7 | Sleep coverage | | nights: __/30; source: |
| T8 | Data source app | | Samsung Health sync to HC on: yes/no |
| T9 | Double counting | | With Google Fit also writing |
| T10 | Time zone change | | |
| T11 | First day | | |
| T12 | 200% text | | |
| T13 | AZ pseudo-locale | | |
| T14 | JA pseudo-locale | | |
| T15 | Background | | |

### D5 Xiaomi or similar, Android 12-13, Health Connect from Play

| # | Case | Result | Notes |
|---|---|---|---|
| T1 | Permission granted | | |
| T2 | Permission denied | | |
| T3 | Denied then granted | | |
| T4 | HC not installed | | Run before installing HC from Play |
| T5 | HC not supported | N/A | |
| T6 | 30-day steps coverage | | days > 0: __/30; days ≥ 500: __/30; max diff vs OEM app: __%. Which app had to be installed for steps to arrive? |
| T7 | Sleep coverage | | |
| T8 | Data source app | | |
| T9 | Double counting | | |
| T10 | Time zone change | | |
| T11 | First day | | |
| T12 | 200% text | | |
| T13 | AZ pseudo-locale | | |
| T14 | JA pseudo-locale | | |
| T15 | Background | | MIUI/HyperOS battery saver setting: |

### D6 Android without Health Connect

| # | Case | Result | Notes |
|---|---|---|---|
| T1 | Permission granted | N/A | Unless HC can be installed; then run T1-T3 after install |
| T2 | Permission denied | N/A | |
| T3 | Denied then granted | N/A | |
| T4 | HC not installed | | |
| T5 | HC not supported | | Only if Android below 9 |
| T6-T10 | Data cases | N/A | No data source |
| T11 | First day | | |
| T12 | 200% text | | |
| T13 | AZ pseudo-locale | | |
| T14 | JA pseudo-locale | | |
| T15 | Background | N/A | |

### D7a-D7c phones in Azerbaijan and D8a-D8c phones in Japan

Use the D2 table for iPhones and the D4 or D5 table for Android phones (D4 for Android 14+, D5 for Android 12-13). Add the model, local carrier ROM if any, and phone region and language to the header.

### D9 Huawei without Google services

**Founder decision 28 (29 Nov 2026): not supported in v1.** Run the D6 table only, to check that the "This phone doesn't work with Health Connect" message ([permissions 3.1](../design/permissions.md#31-before-asking-is-health-connect-there)) appears and that steps and sleep can be added by hand. If no such phone is available, record "Not tested (no device)"; it does not block the spike. Huawei support is in "Coming soon".

## 5. Go/no-go rules for phone-only Android

Proposed by QA; Hirao and Kataoka confirm before the spike starts.

**Population.** Android phones with no watch or band connected: D4, D5, D7 Android and D8 Android. At least 8 devices, from at least 3 brands, including at least 2 on Android 12-13. D6 and D9 are excluded from the percentage (they test paths, not coverage).

**A device passes** when all of these hold:
1. T1 and T3 pass (permission can be granted and data appears).
2. T6: at least **24 of the last 30 days** have 500 steps or more, and on days with data the total is within **10%** of the reference app.
3. T6 works with the apps that come on the phone, or with one free app we can guide the user to install in onboarding (record which). If steps only arrive with an app most users would not have, the device counts as "conditional".
4. T9 and T10 pass (no double counting, no duplicate or missing days).
5. No crash in any case.

**A device fails** when any of rules 1, 2, 4 or 5 fails. T2, T4, T11-T14 failures are bugs in our build: log them, fix them, re-test; they do not fail the device. T7 (sleep) and T15 (background) are recorded for the sleep and background-read decisions; they do not fail the device.

**Decision:**

| Result | Decision |
|---|---|
| At least **75%** of the population passes (conditional counts as pass only if the guided install takes under 2 minutes in a test) and every brand has at least one pass | **Go:** phone-only Android is a supported v1 target |
| **50-74%** pass | **Conditional go:** supported only with guided setup in onboarding (which app to install or which setting to turn on); Kataoka updates the onboarding spec; re-test 3 devices with the guide |
| Under **50%** pass, or any brand that is common in Azerbaijan or Japan has zero passes | **No-go:** escalate to Kataoka and the founder; phone-only Android needs a different data plan before build |

iOS devices (D1-D3, D7/D8 iPhones) do not change this decision; any iOS failure is logged as a bug against the health adapter.

## 6. Results template

Fill in one header block per device, then its table from section 4.

```
Device ID:            (for example D5)
Model:                (for example Redmi Note 12)
OS and version:       (for example Android 13, patch 2026-09)
Region and language:  (for example Azerbaijan, az-AZ)
Health Connect:       (built-in / Play version x.y / not installed / not supported)
Health source apps:   (for example Mi Fitness 3.x, Google Fit)
Watch or band:        (none / model)
Battery saver:        (default / changed: ...)
Spike build:          (version or commit)
Tester and dates:     (initials, from - to)
Device result:        Pass / Conditional / Fail / Pending
Notes:
```

Summary table for the go/no-go:

| Device | Brand | Android | Phone-only | T6 days ≥ 500 (of 30) | Max diff vs reference | Sleep nights (of 30) | Steps source | Result |
|---|---|---|---|---|---|---|---|---|
| D4 | | | yes | | | | | |
| D5 | | | yes | | | | | |
| D7b | | | yes | | | | | |
| D7c | | | yes | | | | | |
| D8b | | | yes | | | | | |
| D8c | | | yes | | | | | |
| | | | | | | | | |
| **Total** | | | | | | | | __ of __ pass (__%) → Go / Conditional / No-go |

Bug report format for any Fail: device ID, OS version, build, steps to reproduce, expected (from section 3), actual, screenshot or screen recording, and whether it reproduces on a second device.
