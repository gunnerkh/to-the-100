# Permission screens

| | |
|---|---|
| Status | Draft 0.2, 29 Nov 2026: Health Connect rationale screen now shows the privacy policy itself (3.3) and the real permission names (3.2), per Dr. Fatima's review |
| Owner | Halimat (screens), Sulaman (platform behaviour) |
| Related | [PRD F6](../product/prd.md), [onboarding screens 3 and 9](onboarding.md), [daily check-in snap/say](daily-check-in.md), [notifications](notifications.md), [compliance 3.3 and 4](../compliance/compliance.md#33-consent-matrix), `packages/platform-health`, [wireframes](wireframes/paywall-help-permissions.html) |

Covers Apple Health, Health Connect (including the privacy-policy rationale screen that Health Connect opens), camera and notifications (voice needs no permission, section 5): the explanation screen before each system prompt, what happens if the user says no, and how to turn it on later.

## 1. Rules for every permission

1. **Ask at the moment of need, never at launch.** Health in onboarding screen 3, notifications in onboarding screen 9a, camera on the first tap of "Take a photo".
2. **One permission at a time.** Never two system prompts back to back.
3. **Explain first, then the system prompt.** The explanation (we call it a *primer*) is either part of the screen where the user chose the feature (onboarding 3 and 9a) or a short bottom sheet.
4. **The primer's only button is "Continue"** (G75), which goes straight to the system prompt. No "Not now", "Later" or close button *on the primer itself*: App Review has rejected pre-permission screens with an exit button under guideline 5.1.1(iv) **(verify against the current guideline text)**. The user has already chosen the feature, and the system prompt itself lets them say no. Never label our button "Allow", so it doesn't look like the system's button.
   - Back navigation (system back, swipe) still works on Android and on pushed screens; the primer just doesn't add its own exit button.
   - Where the user hasn't chosen the feature yet (onboarding 3, Home's "Turn on reminders"), the screen offers the choice first ("Connect Apple Health" / "Not now"), and *that* button goes straight to the system prompt.
5. **Don't name the system buttons.** The system prompt is in the phone's language, which may not match the app (many AZ users run their phone in Russian or English, and iOS may not offer Azerbaijani as a system language at all **(verify)**, so the system buttons often aren't in Azerbaijani). Say "On the next screen, choose what to allow", not "Tap Allow".
6. **Never block, never punish.** Saying no always leaves a manual way (standard state "Permission denied", [design foundations 7](README.md#7-standard-states)). No feature, score or reward depends on granting a permission (Apple, compliance 4).
7. **Never nag.** After a "no", the app asks again only when the user taps that feature again, plus **one** gentle reminder for notifications after the first week. A screen asking the user to reconsider right after they said no is not allowed.
8. **Purpose strings** (the text inside the system prompt) are written by us, translated for EN, AZ and JA (`InfoPlist.strings` on iOS), and say what and why in one sentence (section 8).
9. **Re-enable is always in Me** (section 7), and every "off" state says where to turn it on in words, not only with a button.

## 2. Apple Health (iOS)

### 2.1 When it's asked
- Onboarding screen 3, after the consent box: "Connect Apple Health" (primary) · "Not now" ([onboarding](onboarding.md)).
- Later: Me → Connected data → "Connect Apple Health", or an Areas to add item that needs Health ("Bring in your steps").

### 2.2 Primer (later entry points only; onboarding 3 already explains)
Bottom sheet:
- Title: "Bring in your data from Apple Health"
- "We read these to build your score:" then a short list in plain words: Steps and workouts · Sleep · Weight and height · Blood pressure · Mindful minutes · Fitness level (VO2 max) and State of Mind, where your phone has them. (The full type list is in onboarding screen 3 and must match `platform-health` exactly.)
- "We only read. We never change anything in Apple Health."
- "Raw data stays on your phone. Only daily totals are saved to your account."
- "On the next screen, you can choose each item."
- Primary: "Continue" → the HealthKit sheet.

### 2.3 After the system sheet
- **iOS never tells an app which read permissions were refused** (privacy by design). So the app can't show "denied". It treats every item the same way: if data arrives, use it; if not, the area shows "—" and appears in Areas to add.
- If no steps arrive within 24 hours of connecting, the Activity area's "Areas to add" item says: "No steps from Apple Health yet. Check that To-the-100 can read Steps." → help screen 2.4.
- iOS shows its sheet only once per data type. Calling it again shows nothing for types already decided. Only a **new** data type (for example after an app update) brings the sheet back, for that type only.

### 2.4 How to turn it on later (help screen)
Pushed screen "Turn on Apple Health access", numbered steps with large text, because iOS has no public link straight to an app's Health permissions:
1. "Open the Health app."
2. "Tap your picture or initials at the top."
3. "Tap Apps, then To-the-100." (iOS 16 path: Settings → Health → Data Access & Devices → To-the-100) **(verify on iOS 16, 17, 18 and 26)**
4. "Turn on the items you want to share."
- Button: "Open Health app" (secondary; uses the Health app URL if Sulaman confirms one is allowed, otherwise hidden) and "Done".

## 3. Health Connect (Android)

### 3.1 Before asking: is Health Connect there?
Checked with the SDK status before showing the Connect button:

| Status | Shown |
|---|---|
| Available | Normal flow (3.2) |
| Android 9-13, not installed | Existing state: "Install Health Connect to bring in your steps." Primary "Install Health Connect" (Play Store page) · "Skip". On return, the app checks again automatically |
| Installed but needs an update | "Health Connect needs an update before it can share your steps." Primary "Update Health Connect" · "Skip" |
| Not supported on this phone (for example Huawei without Google Play) | "This phone doesn't work with Health Connect. You can add your steps and sleep by hand." Primary "Continue". Founder decision 28: these phones are not supported in v1, so this is the final wording; no install or store link is offered, and Huawei support is in "Coming soon" |
| Android 14 and later | Built in; no install step |

### 3.2 Primer and system screen
- Onboarding 3 or later entry points, same primer as 2.2 with "Health Connect" in place of "Apple Health".
- "Continue" opens the Health Connect permission screen. We request only the types listed in onboarding 3 that exist on Android: no background read, no history beyond 30 days in v1 (team decision 2, 28 Nov).
- **The real permissions** (read only; full table with record types and what is kept: [privacy policy, Health Connect section 2](../compliance/privacy-policy-health-connect.md#2-permissions-we-request-for-hirao-sulaman-gunduz-and-the-play-declaration)):
  - In the build today (`apps/mobile/app.config.ts`): `android.permission.health.READ_STEPS`, `android.permission.health.READ_SLEEP`.
  - v1 target, added as each area is built: `READ_EXERCISE`, `READ_WEIGHT`, `READ_HEIGHT`, `READ_BLOOD_PRESSURE`, `READ_VO2_MAX`, `READ_MINDFULNESS` (only where `FEATURE_MINDFULNESS_SESSION` is available **(verify)**).
  - **Never:** any `WRITE_*` permission; calorie and nutrition permissions (`READ_ACTIVE_CALORIES_BURNED`, `READ_TOTAL_CALORIES_BURNED`, `READ_BASAL_METABOLIC_RATE`, `READ_NUTRITION`; compliance 6.3); `READ_HEALTH_DATA_IN_BACKGROUND`; `READ_HEALTH_DATA_HISTORY`. Malik's CI manifest check fails the build if any of these appear (review HC7).
  - Health Connect has no "active minutes" type. Active minutes are worked out from exercise sessions, and the rationale screen says so.
  - Adding a permission means updating, in the same PR: the manifest, the privacy policy section, the rationale screen (same text), the Play Data safety form and the Health apps declaration.
- The Health Connect screen has a **"Read privacy policy"** link (wording is Google's). It opens **our rationale screen (3.3)**. If our app doesn't provide that screen, Health Connect won't show the permission screen at all, so this is a launch blocker.

### 3.3 Health Connect rationale screen ("How To-the-100 uses your health data")
Required by Health Connect. Sulaman: one Activity, reached two ways (the same screen, same content):
- **Android 13 and lower** (Health Connect app from Play): an activity with the intent filter `androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE`.
- **Android 14 and later** (built into the system): an `activity-alias` pointing at the same activity, with `android.intent.action.VIEW_PERMISSION_USAGE`, category `android.intent.category.HEALTH_PERMISSIONS`, and `android:permission="android.permission.START_VIEW_PERMISSION_USAGE"`.
- **(verify the manifest against the current Health Connect "Get started" guide before release.)**

**It can open when our app isn't running**, before sign-in, before onboarding, offline, or with app lock on. So it:
- is plain, bundled text with no personal data and no network call;
- doesn't ask for sign-in or unlock;
- uses the app language if one has been chosen, otherwise the phone's language, falling back to English;
- has no tab bar and no links into the app; its only way out is back to Health Connect.

**Why the screen shows the policy itself, not a summary.** The Health Connect guide says the rationale activity "must display the same privacy policy you provide for your app in the Google Play Console" ([Get started](https://developer.android.com/health-and-fitness/guides/health-connect/develop/get-started); review HC1). A short summary with a link may not pass. So the screen shows the privacy policy's own "Health Connect data" section first, then the whole policy, both bundled in the app.

**Source text:** [privacy-policy-health-connect.md, section 3](../compliance/privacy-policy-health-connect.md#3-the-policy-text-english-source). The screen copies it **word for word**; this spec doesn't restate it, so the two can't drift apart. Halimat and Seima: don't edit the wording here; change the policy file through a PR, and the screen follows.

**Layout** (scrolling text screen, 17-18 pt, headings 20 pt):
1. Top bar: back arrow (label "Back to Health Connect"). Title: "How To-the-100 uses your health data".
2. **The "Health Connect data" section of the privacy policy**, word for word, with its headings: What we read and why (one row per permission we request, named after the real Health Connect permission and matching the manifest), Where it's kept and how long, Who can see it, What we never do, How to stop and delete, How we protect it, Contact. Version and date line at the top of the section.
3. Divider, then the heading "Full privacy policy" and the **full privacy policy text**, bundled in the app at the same version as the published web page. It's plain text with headings that screen readers can jump between (section 9). It ships in EN, AZ and JA; the language follows the rule above.
4. Text link at the end: "Read the privacy policy on our website" (opens the web page in the browser; the only network action, and it's optional). The web page must show the same version number.
5. Small text: "A habits score, not a medical test." (G62)

**Rules:**
- **The storage region** is a placeholder (`{STORAGE_REGION}`) until the hosting decision, which the Azerbaijani lawyer's advice decides (founder decision 30, lawyer hired by 12 Dec 2026). Until then, the sentence ends after "encrypted" and no region is named.
- **Same version everywhere:** the bundled policy, the web page and the Play Console listing carry one version number. Release checklist item (Hirao): the bundled text equals the published text **(verify against current Play review practice)**. A policy change that isn't yet live on the web must not ship in the app, and the other way round.
- **No personal data, no network call, no sign-in** (as above). The bundled policy is a static file, not fetched.
- **Lines that depend on answers** (blood pressure date only, HC4; staff access, HC9; no Health Connect data in AI requests; deleting imported data): see the placeholder table in [the policy file, 3.1](../compliance/privacy-policy-health-connect.md#31-placeholders-and-lines-waiting-on-someone). The screen shows whatever the published policy says.

Counsel and Dr. Fatima check the policy text against the Play Data safety form and the Health apps declaration (compliance 4, Google Play). Seima translates the policy file, not this screen.

### 3.4 After the system screen

| Result | Shown |
|---|---|
| All granted | Back in the flow; "Bringing in your last 30 days…" with text, then the next onboarding screen |
| Some granted | Back in the flow, no message. Me → Connected data lists each item with "On" or "Off" (Android does tell us) |
| None granted, or Cancel (first time) | "No problem. You can add things by hand, and connect later in Me." (string 82). Continue |
| Cancelled twice in a row | Health Connect won't show its screen again; the user must turn access on in Health Connect settings (Google's permissions UI guidance). Our screen: title "Turn on access in Health Connect", body "To bring in your steps and sleep, open Health Connect and allow To-the-100." Primary "Open Health Connect" (opens Health Connect's manage-access page for our app), secondary "Add things by hand" |
| Permission removed later (found on app open) | No pop-up. Me → Connected data shows "Steps · Off in Health Connect" with "Turn on". The area keeps its existing data until it ages out of the scoring window, then shows "—" |
| Connected but no data arrives (no app writes steps to Health Connect) | Areas to add item: "No steps in Health Connect yet. Many phones need an app such as Samsung Health or Google Fit to record steps." → help screen with those steps **(Sulaman to confirm the advice per phone brand)** |

## 4. Camera

Used for meal photos (snap) and lab report photos.

### 4.1 Order of screens on the first tap of "Take a photo"
1. **AI consent** (compliance 3.3: explicit consent at first use of snap or say, naming the AI vendor and region; text, "No" route, withdrawal and versioning in [snap-confirm 15](snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026)). If not given yet, it comes first. Its primary button "Agree and continue" goes **straight** to the camera system prompt; no separate camera primer, so the user sees one screen, not two.
2. If AI consent was already given (for example via "Say it"), show the **camera primer** sheet:
   - Title: "Take a photo of your meal" (or "of your lab report")
   - "To-the-100 uses your camera only when you take a photo."
   - "The photo is read by AI, then deleted. Only the foods you check are saved."
   - Primary: "Continue" → system prompt.
3. After the first time, no primer again.

**"Choose from gallery" needs no permission.** It uses the system photo picker (PHPicker on iOS, the Android photo picker), which shares only the chosen photo. So it always works, even if the camera is off. Sulaman: don't request photo-library permission at all.

### 4.2 If the camera is off
Shown when the user taps "Take a photo" and the camera permission is denied:
- Bottom sheet title: "The camera is off for To-the-100"
- Body: "You can choose a photo from your gallery or choose the foods instead. To use the camera, turn it on in your phone's settings."
- Primary: "Choose foods". Secondary: "Choose from gallery". Text link: "Open settings" (opens the app's page in system settings).
- Under the link, in words: iOS "Settings → To-the-100 → Camera"; Android "Settings → Apps → To-the-100 → Permissions → Camera".
- Android: if the system can still show the prompt (denied once), the user's next tap on "Take a photo" shows the system prompt again instead of this sheet. After the second denial Android stops showing it, so this sheet appears.
- Android "Only this time": treated as granted for this use; the system asks again next time, with no primer from us.

## 5. Voice: no microphone permission

**Updated 6 Dec 2026 (Halimat; confirmed by Hirao).** "Say it", the drinks-card voice button and voice answers anywhere use **the phone keyboard's own dictation**. The app records no audio and never asks for the microphone (`app.config.ts` sets `microphonePermission: false`). Only the text that dictation produces is sent for reading (`aiExtractClient.ts`).

- **No microphone primer, no microphone prompt, no "microphone is off" sheet.** "Say it" opens a text field with the keyboard ready; the user taps the keyboard's own microphone key. AI consent still comes first on first use (snap-confirm 15), because the text is sent to the AI service.
- **No speech recognition prompt:** the app doesn't use Apple's speech recognition API, so iOS shows no second prompt.
- **What we may say:** "The app never records audio. Your phone's own dictation turns speech into text." (Dr. Fatima's wording). **Never** say that no audio leaves the phone: Apple's or Google's dictation may run on their servers, under their own terms (privacy policy, counsel).
- **If dictation is off on the phone** (no microphone key on the keyboard), typing works the same; the app shows nothing special.
- Voice always has a tap alternative ([design foundations 5](README.md#5-accessibility)), so nothing is blocked.

## 6. Notifications

### 6.1 When it's asked
- Onboarding screen 9a, after the user chose a check-in time. The line above the button: "Only the reminders you choose. The text stays neutral, with nothing personal on your lock screen." (string 137, `onboarding.rhythm.notificationsPrimer`; team decision T-RS7, RF-10, 6 Dec 2026). "Continue" → system prompt (iOS; Android 13 and later).
- **Android 12 and lower:** notifications are on by default with no prompt; the line still shows, and the screen just continues.
- iOS provisional (quiet) notifications are not used: we ask once, clearly.
- Sulaman: reminders are local notifications at the user's time using inexact scheduling; don't ask for the exact-alarm permission (Android 12+).

### 6.2 If the user says no
- Nothing right away. The app works fully.
- **Once**, after the first week, Home shows a small card (existing rule in [notifications](notifications.md)): "Turn on reminders?" with "Turn on" and "Not now". "Not now" removes it for good.
- "Turn on": Android, if the system can still ask (denied once) → system prompt. Otherwise (iOS, or Android denied twice) → sheet "Reminders are off in your phone's settings" (`settings.notifications.blockedTitle`, **new key, Sulaman adds to en.ts**; renamed from `notifications.settings.blockedTitle` 12 Dec 2026, F7Q1; [notifications 6](notifications.md#6-strings)) with the path in words (iOS "Settings → To-the-100 → Notifications"; Android "Settings → Apps → To-the-100 → Notifications") and "Open settings".
- Me → Notifications shows "Reminders are off in your phone's settings" above the time settings, with "Turn on". The time settings stay editable so they're ready when reminders come back.
- The free month reminder ([paywall 5.5](paywall.md#55-free-month-reminder)) can't be delivered if notifications are off; Me → Plan and family shows the end date instead, and the store's own email still applies under the store trial.

## 7. Turning things on later: Me

Me → Privacy and data → **"Phone permissions"** (new row), and Me → Connected data for Health. Each row: name, status word, one button.

| Row | Status words | Button |
|---|---|---|
| Apple Health | "Connected" (asked, data arriving) · "Check access" (asked, no data) · "Not connected" | "Connect" or "Check" → 2.2 or 2.4 |
| Health Connect | "On" (all) · "Some items on" · "Off" · "Not installed" | "Connect", "Manage in Health Connect" or "Install" |
| Camera | "On" · "Off" · "Not asked yet" | "Open settings" (when off) |
| Notifications | "On" · "Off" · "Not asked yet" | "Turn on" (6.2) |

Status words always come with the button text, never colour alone. "Not asked yet" rows have no button; the permission is asked when the feature is first used. The list re-checks status every time Me opens (the user may have changed it in settings).

## 8. Purpose strings (system prompt text)

English source; Seima translates for AZ and JA (`InfoPlist.strings`; on Android the system texts are Google's, so only our screens need text).

| Key | English |
|---|---|
| `NSHealthShareUsageDescription` | "To-the-100 reads the items you choose, such as steps and sleep, to build your score. Detailed records stay on your phone." |
| `NSCameraUsageDescription` | "To-the-100 uses the camera when you take a photo of a meal or a lab report. Photos are deleted after they're read." |
| `NSPhotoLibraryUsageDescription` | "To-the-100 opens your photos only when you choose a meal photo. The photo is read, then deleted." |

`apps/mobile/app.config.ts` sets `photosPermission` for `expo-image-picker` to this string (text in `apps/mobile/locales/en.json`). "Choose from gallery" still uses the system photo picker and the app never shows its own photo-library prompt (section 4); the string is there because the image-picker plugin writes it into the iOS build. Seima translates it with the others.

No `NSHealthUpdateUsageDescription` (we don't write to Apple Health), and no microphone or speech recognition string (voice uses the keyboard's dictation, section 5).

## 9. Large text, languages, screen readers

- Primers are bottom sheets at default text and full-height at 150% and above (same rule as the confirm sheet). "Continue" stays in a sticky footer, always visible.
- Settings paths ("Settings → To-the-100 → Camera") are written as text, wrap at the arrows, and the arrows are read as "then" by screen readers.
- AZ settings paths use the names Android and iOS show in Azerbaijani where they exist; where the system has no Azerbaijani, keep the English names in quotes **(Seima to decide)**. JA uses the Japanese system names (設定 → To-the-100 → カメラ).
- The rationale screen (3.3) is long; at 200% it's a simple scrolling page with headings that screen readers can jump between.

## 10. Test cases (for Malik, Maestro where possible)

| # | Case | Expected |
|---|---|---|
| P1 | Fresh install, Android 13, Health Connect not installed | Install state; after installing and returning, the Connect flow continues |
| P2 | Health Connect screen → "Read privacy policy" while the app is not running and not signed in | Rationale screen opens, offline, in the app or phone language, back returns to Health Connect |
| P3 | Same on Android 14+ (system Health Connect) | Same screen via the activity alias |
| P2b | Rationale screen content, offline, each language | Starts with the "Health Connect data" section word for word from the policy file, then the full bundled policy; version number equals the published policy |
| P2c | Merged release manifest | Only the read permissions in 3.2; no `WRITE_*`, no calorie or nutrition permission, no background or history permission; each permission has a row in the policy section |
| P4 | Cancel Health Connect twice | "Turn on access in Health Connect" screen; "Open Health Connect" lands on our app's permissions |
| P5 | iOS: deny all Health reads | No error; areas show "—"; after 24 hours the Activity item suggests checking access |
| P6 | Camera denied, tap "Take a photo" | Off sheet; "Choose from gallery" works with no permission prompt |
| P7 | Tap "Say it" on a fresh install | No microphone or speech prompt; the text field opens with the keyboard; the app's permission list in system settings has no Microphone |
| P8 | Notifications denied at onboarding | No message; one Home card after day 7; never again after "Not now" |
| P9 | Primer screens | Only one button ("Continue"); no "Not now" on any primer |
| P10 | AZ and JA, 200% text, every primer and off sheet | Nothing truncated; "Continue" visible without scrolling |
| P11 | Change permissions in system settings, return to Me | Status words update |

## 11. Open questions

| # | Question | For |
|---|---|---|
| R1 | Confirm guideline 5.1.1(iv) reading: no exit button on primers (this spec's rule 4) | Sulaman, Dr. Fatima |
| R2 | ~~Apple speech recognition or the AI vendor's transcription~~ **Closed (6 Dec 2026, Hirao):** neither; the keyboard's dictation, no prompt (section 5) | — |
| R3 | Is there an allowed link that opens the Health app on iOS? | Sulaman |
| R4 | Final Health type list (mindful minutes, State of Mind, alcohol on iOS) so the rationale screen and the declarations match | Sulaman, Dr. Fatima |
| R5 | Storage-region sentence on the rationale screen waits for the hosting decision (founder decision 30: the Azerbaijani lawyer's advice decides) | Founder, Dr. Fatima |
| R6 | ~~Huawei wording (3.1)~~ **Decided:** not supported in v1, wording as in 3.1 (founder decision 28) | — |
| R7 | Bundling the full privacy policy: file format, how the release check compares it with the published page, and the version number shown | Hirao, Sulaman |
| R8 | Blood pressure: date of the latest reading only, or values too (review HC4)? Changes one line of the policy | Gunduz, Hirao; Dr. Fatima approves |
| R9 | Can users delete their imported Health Connect totals without deleting the account (policy placeholder `{DELETE_IMPORTED_PATH}`)? | Hirao, Halimat |
