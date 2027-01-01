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
- After a later "yes" to the health agreement, and from Me → Connected data: [7.1](#71-connecting-after-setup-rf-154).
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
- If no steps arrive within 24 hours of connecting, the Activity area's "Areas to add" item says: "No steps from Apple Health yet. Check that Hale can read Steps." → help screen 2.4.
- iOS shows its sheet only once per data type. Calling it again shows nothing for types already decided. Only a **new** data type (for example after an app update) brings the sheet back, for that type only.

### 2.4 How to turn it on later (help screen)
**From Connected data (step 2)** the title is "Choose what Hale can read", step 4 is "Turn items on or off.", and there is no "Done" ([Connected data 2 and 6](connected-data.md#6-english)). First version:

Pushed screen "Turn on Apple Health access", numbered steps with large text, because iOS has no public link straight to an app's Health permissions:
1. "Open the Health app."
2. "Tap your picture or initials at the top."
3. "Tap Apps, then Hale." (iOS 16 path: Settings → Health → Data Access & Devices → Hale) **(verify on iOS 16, 17, 18 and 26)**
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

### 3.3 Health Connect rationale screen ("How Hale uses your health data")
**Not built yet (checked in the code, 27 Dec 2026).** The `react-native-health-connect` plugin adds the two entries below to the manifest, so Health Connect can open our app, but the app has no such page and none of its texts. `packages/platform-health/README.md` lists it as open. It must be there before the store build (3.2). It is row 2j of the [feature plan](../process/feature-plan-2026-12-26.md).

**Pictures (27 Dec 2026, for the founder; not approved yet):** [health-connect-page.html](step2-2026-12-27/health-connect-page.html): `#light`, `#dark`, `#large` (200% on 360 wide), `#later` (with workouts, weight, height and blood pressure) and `#phone` (a build without accounts). English. [health-connect-fit-check.html](step2-2026-12-27/health-connect-fit-check.html): length test for the team in Azerbaijani and Japanese, 360 wide (`#titles`, `#az`, `#ja`).

**Two parts.** First (2j, now): the page below with the "Health Connect data" section only, enough for team builds outside the store. Second, before any store release: the full privacy policy under it (Layout, "Second part").

Required by Health Connect. Android only. One page, reached two ways (the same screen, same content):
- **Android 13 and lower** (Health Connect app from Play): an activity with the intent filter `androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE`.
- **Android 14 and later** (built into the system): an `activity-alias` pointing at the same activity, with `android.intent.action.VIEW_PERMISSION_USAGE`, category `android.intent.category.HEALTH_PERMISSIONS`, and `android:permission="android.permission.START_VIEW_PERMISSION_USAGE"`.
- **(verify the manifest against the current Health Connect "Get started" guide before release.)**

**It can open when our app isn't running**, before sign-in, before onboarding, offline, or with app lock on. So it:
- is plain, bundled text with no personal data and no network call;
- doesn't ask for sign-in or unlock;
- uses the app language if one has been chosen, otherwise the phone's language, falling back to English;
- has no tab bar and no links into the app; its only way out is back to Health Connect.

**The way out (27 Dec 2026)**
- **"Back to Health Connect" stands at the top in words and stays there** while the text scrolls, with a thin line under it once the text has moved. It is the only thing on the page that can be tapped. No button at the end: the way back is always on the screen.
- **It closes the page and shows the Health Connect page the person came from.** Android's own Back (button or swipe) does the same. Neither ever leads to Hale's Home, sign-in, onboarding or lock screen.
- **If Hale was already open,** it stays as it was, behind. Closing the page never brings it to the front, never unlocks it and never loses an answer that was being typed. Opened later from its icon, Hale shows what it showed before, with its lock if that is on.
- **Paths such as "Me → Privacy and data" are plain text here,** not links: the person may be signed out or locked out.
- **To solve before building (Hirao, Sulaman):** the plugin sends both entries to Hale's own main activity (`app.plugin.js`, version 4.1.3). Opened that way, the page can end up in front of a running Hale, and Back may lead into Hale or to the phone's home screen. Malik's tests P2, P3 and P12 to P14 decide. How it is built is their choice, for example a small activity of its own.

**Why the screen shows the policy itself, not a summary.** The Health Connect guide says the rationale activity "must display the same privacy policy you provide for your app in the Google Play Console" ([Get started](https://developer.android.com/health-and-fitness/guides/health-connect/develop/get-started); review HC1). A short summary with a link may not pass. So the screen shows the privacy policy's own "Health Connect data" section first, then the whole policy, both bundled in the app.

**Source text:** [privacy-policy-health-connect.md, section 3](../compliance/privacy-policy-health-connect.md#3-the-policy-text-english-source). The screen copies it **word for word**; this spec doesn't restate it, so the two can't drift apart. Halimat and Seima: don't edit the wording here; change the policy file through a PR, and the screen follows. **The same text line by line, with keys and the condition for each line:** [the text list](../localisation/step2-health-connect-page-strings.md). Row numbers below are from it.

**Layout, first part** (Morning Garden, light and dark, follows the phone):
1. **Top bar,** always on the screen: arrow and "Back to Health Connect" (row 1), at least 48 pt, the whole line can be tapped.
2. **Title** (row 2, 29 pt), version and date (row 3, 15 pt, secondary), then the introduction (row 4) straight on the page.
3. **Headings** (21 pt), each with its text in white cards under it. 28 above a heading, 8 under it, 12 between cards.
4. **One card, several rows,** 12 above and below each row, a thin line between them. Lines that belong together are one row, 8 apart. Order: the order of the list, never changed for the layout.

| Heading | Cards (rows of the list; "+" = together in one row) |
|---|---|
| What we read and why (5) | 6 · 7 · 8 · 9 · 10 · 11 — then a second card: 12 · 13 · 14 · 14b |
| Where it's kept and how long (15) | 16+17 · 18 · 19 · 20+21 · 22 · 23+24 · 25+26 · 27 |
| Who can see it (28) | 29 or 30 · 31 · 32 |
| What we never do (33) | 34 · 35 · 36 · 37 |
| How to stop and delete (38) | Stop: 39+40 · 41+42 — one item: 43 · 44 — keep a copy first: 56 (a card of its own, before both ways to delete everything saved) — health information: 45+46+48, with accounts 45+47+47b+47c+48 · 49+50 — everything: 51, with accounts 52+52b · 53+54 — last: 55 |
| How we protect it (57) | 58+59+60 |
| Contact (61) | 62 · 63 · 64 · 65. When 62 and 63 are known, the address opens the mail app (a second thing that can be tapped; decide then) |

- **Everything is open.** No "read more" and nothing to unfold: this is the policy, and nobody should have to look for a part of it.
- A line that doesn't apply to the build leaves no gap; a card without rows doesn't show.
- Words at the start of a line that are bold in the list are bold here, in the same line. No icons and no colours for good or bad.
- **Loading:** none, the text is in the app. **Error or offline:** the same page.

**Second part, before any store release.** Its place is under the last card of the first part:
1. A line over the full width, 24 above and below it, then the heading "Full privacy policy" and the **full privacy policy text**, bundled in the app at the same version as the published web page. It's plain text with headings that screen readers can jump between (section 9). It ships in EN, AZ and JA; the language follows the rule above.
2. Text link at the end: "Read the privacy policy on our website" (opens the web page in the browser; the only network action, and it's optional). The web page must show the same version number.
3. Small text: "A habits score, not a medical test." (G62)

The three texts here (heading, link, small text) aren't in the signed list yet: Dr. Fatima and Seima, with the second part. The page then has a second thing to tap (the link), so the sentence "the only thing that can be tapped" above changes.

**Large text and screen reader**
- Everything grows to 200%, the top bar too. **Only the title stops at 150%,** in all languages, like our other long titles (`longTitleMaxFontSizeMultiplier`; 27 Dec 2026). At 200% it is then 43.5 pt, still larger than the headings (42 pt). This needs the new Azerbaijani title, "Sağlamlıq məlumatlarınız Hale tətbiqində necə istifadə olunur" (Seima; meaning approved by Dr. Fatima, 27 Dec). **Back to 130% if the native reader asks for the old title:** its word "məlumatlarınızdan" fits only up to 138% on a 360 pt phone (measured in the fit check).
- **Japanese lines** in the title, the headings and the way back break only at these marks (drawn with `joinCharacters`; the screen reader gets the plain text): ヘルスコネクトに|戻る · ハレによる|健康データの|使い方 · 読み込む|データと|その理由 · 保存場所と|保存期間 · 見ることが|できる人 · 決して|行わないこと · 停止と|削除の方法 · データを|守る方法.
- "Back to Health Connect" then takes two lines and stays in words, also from 150% (other pages show only the arrow there): here it says where it leads.
- Focus starts on the title. Order: title, version, introduction, then heading by heading; "Back to Health Connect" comes before the title. The title and every heading are marked as headings. Each line of the list is one element, not the whole row: some rows have five lines, too long to hear in one go. "→" is read as "then" (`pathArrowA11y`).
- Test IDs: `healthConnectPage` with `.screen`, `.back`, `.title`, `.version`, and `.line.<key>` for each line, for example `.line.keptPhone`.

**Rules:**
- **The storage region** is a placeholder (`{STORAGE_REGION}`) until the hosting decision, which the Azerbaijani lawyer's advice decides (founder decision 30, lawyer hired by 12 Dec 2026). Until then, its line (row 26) is left out and no region is named.
- **Same version everywhere:** the bundled policy, the web page and the Play Console listing carry one version number. Release checklist item (Hirao): the bundled text equals the published text **(verify against current Play review practice)**. A policy change that isn't yet live on the web must not ship in the app, and the other way round.
- **No personal data, no network call, no sign-in** (as above). The bundled policy is a static file, not fetched.
- **Lines that wait for an answer or a build:** see the conditions in the text list (sections 1 and 3) and the placeholder table in [the policy file, 3.1](../compliance/privacy-policy-health-connect.md#31-placeholders-and-lines-waiting-on-someone). The screen shows whatever the published policy says.

Counsel and Dr. Fatima check the policy text against the Play Data safety form and the Health apps declaration (compliance 4, Google Play). Seima translates the policy file, not this screen.

### 3.4 After the system screen

| Result | Shown |
|---|---|
| All granted | Back in the flow; "Bringing in your last 30 days…" with text, then the next onboarding screen |
| Some granted | Back in the flow, no message. Me → [Connected data](connected-data.md) lists each item; one that isn't allowed says "Off in Health Connect" (Android does tell us) |
| None granted, or Cancel (first time) | "No problem. You can add things by hand, and connect later in Me." (string 82). Continue |
| Cancelled twice in a row | Health Connect won't show its screen again; the user must turn access on in Health Connect settings (Google's permissions UI guidance). Our screen: title "Turn on access in Health Connect", body "To bring in your steps and sleep, open Health Connect and allow Hale." Primary "Open Health Connect" (opens Health Connect's own first page, not our app's page there), secondary "Add things by hand". After setup, the second button is "Not now" on purpose: it only closes the page, and nothing is waiting to be filled in ([7.1](#71-connecting-after-setup-rf-154), part 4) |
| Permission removed later (found on app open) | No pop-up. Me → Connected data shows Steps with "Off in Health Connect", and one "Open Health Connect" for all items (no switch for each item in Version 1). Steps show "—" at once: the app reads them live and stores none. What's already saved stays, but recent scores may change ([Connected data 6](connected-data.md#6-english)). If nothing is allowed any more, the phone counts as not connected: Connected data shows the Connect button and no list ([7.1](#71-connecting-after-setup-rf-154)) |
| Connected but no data arrives (no app writes steps to Health Connect) | Areas to add item: "No steps in Health Connect yet. Many phones need an app such as Samsung Health or Google Fit to record steps." → help screen with those steps **(Sulaman to confirm the advice per phone brand)** |

## 4. Camera

Used for meal photos (snap) and lab report photos.

### 4.1 Order of screens on the first tap of "Take a photo"
1. **AI consent** (compliance 3.3: explicit consent at first use of snap or say, naming the AI vendor and region; text, "No" route, withdrawal and versioning in [snap-confirm 15](snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026)). If not given yet, it comes first. Its primary button "Agree and continue" goes **straight** to the camera system prompt; no separate camera primer, so the user sees one screen, not two.
2. If AI consent was already given (for example via "Say it"), show the **camera primer** sheet:
   - Title: "Take a photo of your meal" (or "of your lab report")
   - "Hale uses your camera only when you take a photo."
   - "The photo is read by AI, then deleted. Only the foods you check are saved."
   - Primary: "Continue" → system prompt.
3. After the first time, no primer again.

**"Choose from gallery" needs no permission.** It uses the system photo picker (PHPicker on iOS, the Android photo picker), which shares only the chosen photo. So it always works, even if the camera is off. Sulaman: don't request photo-library permission at all.

### 4.2 If the camera is off
Shown when the user taps "Take a photo" and the camera permission is denied:
- Bottom sheet title: "The camera is off for Hale"
- Body: "You can choose a photo from your gallery or choose the foods instead. To use the camera, turn it on in your phone's settings."
- Primary: "Choose foods". Secondary: "Choose from gallery". Text link: "Open settings" (opens the app's page in system settings).
- Under the link, in words: iOS "Settings → Apps → Hale → Camera"; Android "Settings → Apps → Hale → Permissions → Camera". The iPhone path goes through Apps since 26 Dec 2026, seen on the iOS 26 simulator; in Azerbaijani "Apps (Tətbiqlər)", confirmed by Seima.
- **Open check on a real iPhone (26 Dec 2026):** does "Open settings" open Hale's own page? In the simulator the reminders' button opened the first page of Settings. Until this is checked, the path in words stays ([notifications, NT7 10](notifications.md#10-open-checks-on-real-phones-halimat-26-dec-2026)).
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
- "Turn on": Android, if the system can still ask (denied once) → system prompt. Otherwise (iOS, or Android denied twice) → sheet "Reminders are off in your phone's settings" (`settings.notifications.blockedTitle`, **new key, Sulaman adds to en.ts**; renamed from `notifications.settings.blockedTitle` 12 Dec 2026, F7Q1; [notifications 6](notifications.md#6-strings)) with the path in words (iOS "Settings → Apps → Hale → Notifications"; Android "Settings → Apps → Hale → Notifications") and "Open settings".
- Me → Notifications shows a card above the time settings: "Turn on" while the phone can still ask, "Reminders are off in your phone's settings" with "Open settings" when it can't ([notifications, NT7 3](notifications.md#3-states)). The time settings stay editable so they're ready when reminders come back.
- The free month reminder ([paywall 5.5](paywall.md#55-free-month-reminder)) can't be delivered if notifications are off; Me → Plan and family shows the end date instead, and the store's own email still applies under the store trial.

## 7. Turning things on later: Me

**Apple Health and Health Connect:** Me → [Connected data](connected-data.md) (step 2e). Its sections 3 and 4 have the status of each item, the states and the buttons. They replace the two rows that stood in the table here.

**Camera and notifications:** Me → Privacy and data → **"Phone permissions"** (new row). Each row: name, status word, one button.

| Row | Status words | Button |
|---|---|---|
| Camera | "On" · "Off" · "Not asked yet" | "Open settings" (when off) |
| Notifications | "On" · "Off" · "Not asked yet" | "Turn on" (6.2) |

Status words always come with the button text, never colour alone. "Not asked yet" rows have no button; the permission is asked when the feature is first used. The list re-checks status every time Me opens (the user may have changed it in settings).

### 7.1 Connecting after setup (RF-154)

Halimat, 23 Dec 2026. **Before the beta. Built after RF-130, which changes the same screen.** Dr. Fatima signed the new English on 23 Dec. She also checked Seima's Azerbaijani and Japanese for meaning (part 7); they now wait only for the native speakers.

**Problem:** only onboarding screen 3 connects Apple Health or Health Connect. Someone who says "yes" to the health agreement later gets a score, but steps and sleep never arrive.

**"Not connected" means:** health information is on, and this phone's saved answer (`healthConnection`) is neither `connected` nor `requested`. On Android the phone's own status counts too (RF-155): saved `connected` but nothing allowed any more is also "not connected"; saved `denied` but steps or sleep allowed since then becomes `connected`. An unsupported phone never gets the step, the Connect button or the links. The app reads the status without a prompt at start and each time it comes to the front. If that fails, the saved answer decides. A saved "not installed" doesn't change by itself, even if Health Connect is installed and access is allowed there later: nothing is read until the person taps Connect. A new phone, or someone who chose "Not now" and has no saved answer, is not connected until they tap Connect.

**1. The step.** One full-screen page. It replaces the primer in 2.2 for this case.

| Part | Text |
|---|---|
| Title | `me.connectHealth.title` (**new**) |
| Body | `me.connectHealth.body` (**new**) |
| Second paragraph | `me.connectHealth.next` (**new**) |
| Primary | `onboarding.consent.connectAppleHealth` or `onboarding.consent.connectHealthConnect` |
| Secondary | `common.notNow` |

- **It opens by itself once**, right after "Agree and continue" on the health agreement opened from Me, Home, an area page, How your score works or Why your score moved. Only if the "yes" counts and this phone isn't connected.
- **It also opens** from the Connect button on Connected data (2) and the links (3).
- **The system prompt opens only after a tap on Connect.**
- **"Not now", ✕ and Android Back** do the same: close, store nothing, change nothing about the agreement. The app doesn't offer it again by itself; the Connect button stays.
- **After closing**, the person is back where they started (Me, Connected data, Home, the area page, How your score works or Why your score moved).
- **After "Agree and continue"** the app waits at most 1 second for the phone's status, then uses the saved answer. The "yes" is already saved. During that second ✕ and the buttons do nothing; Android Back closes the page, and the step doesn't open.
- **Closing while connecting, and late answers.** Closing doesn't cancel the phone's prompt. An answer that comes later is saved, and never opens, closes or changes another screen, except that the Connect button and the Connect links (2, 3) go away after a "yes". It is ignored if health information was turned off or the data was deleted meanwhile. If the person opens the step and taps Connect again, the first answer counts for both requests, and the open step shows it.

**2. The Connect button.** Since step 2e it is the primary button on Me → [Connected data](connected-data.md), in the state "Not connected". The row "Connected data" in Me shows only while health information is on; not while it is off or paused. *Before 2e, Connect was a row of its own in Privacy and data, with the helper `me.privacy.connectHealthHelper`. Both are gone.*

**3. Home and Activity.** While not connected, "No step data" (`home.stepsNoData`) stays: it is true. Under it, the link is the Connect text instead of "Check settings", and opens the step. The same swap on the Activity page (next step card and "What counts"). No new text. Unsupported phone: no link. Connected phone: "Check settings" opens Connected data (since step 2e). Until the phone's status is known, neither link shows. If Activity has all its points but a part is missing, the Connect text replaces "Add now" while this phone isn't connected.

**4. States of the step.** Each result replaces the text and buttons on the same page and stays until a tap.

| State | Text | Buttons |
|---|---|---|
| Connecting | `common.loading` above the buttons | Only Connect is dimmed and ignores taps. "Not now", ✕ and Back always work, so nobody is stuck if the phone's prompt never answers |
| Connected (Android), or asked (iPhone) | `me.connectHealth.connected` (**new**). One text for both, because iPhone never says what was allowed | Primary `common.close`. **Android only**, secondary `permissions.hc.open`. Steps are read at once, without a restart; the Connect button and links are gone |
| Health Connect not installed, or too old | `onboarding.consent.installHealthConnect` (title) and `onboarding.consent.installBody` | `onboarding.consent.openPlayStore`, `common.notNow`. Back from the store with it installed: the step shows again, and the person taps Connect |
| Refused | `onboarding.consent.permissionDenied` | `common.close`. The Connect button stays |
| Refused again (Android only: the saved answer was already `denied`) | `permissions.hc.cancelledTwiceTitle` (title) and `permissions.hc.cancelledTwiceBody` (**both new in the app**) | `permissions.hc.open` (**new in the app**), `common.notNow`. Needed because Android may no longer show its prompt. On return the app checks again: allowed gives Connected; otherwise this state stays |
| Only steps or only sleep allowed (Android) | Same as Connected; the app reads what was allowed (RF-155, built with this). If one of them was already allowed when the person taps Connect, the phone's prompt doesn't open and this page shows at once. The app never asks for the other one and doesn't call it refused; the person can allow it in Health Connect, and the app then reads it on return. | As Connected on Android: primary `common.close`, secondary `permissions.hc.open` |
| Unsupported, found only after the tap | `onboarding.consent.unsupported` | `common.close`. The Connect button and links are gone; Connected data says that this phone can't share health data |

The connected, refused and unsupported texts use the title of the step. No red, no warning icon.

**"Open Health Connect" on the Connected page (Android).** On Android 14 and later, Health Connect is inside the phone's settings and has no app icon, so people may not find it. "Close" stays the main button, because most people are finished here. Coming back from Health Connect shows the same page. In both places where the button shows, it opens Health Connect's own first page, not our app's page there, so people still have to find Hale in its list of apps. Malik adds those taps to the test guide.

**iPhone has only "Close" there.** The Health app has its own icon, so people can open it, but the place to check is a few taps inside it (2.4), and we have no confirmed link that opens it (R3). That is acceptable for the beta. Malik adds the steps in 2.4 to the test guide; the help screen 2.4 opens from Connected data (step 2e).

**5. A "yes" in Snap or say.** The step doesn't open, so the meal isn't interrupted. Connected data and the links cover it.

**6. With a country change** ([Your country](other-screens.md#your-country-22-dec-2026-halimat), RF-130).
- Already connected: after "Agree and continue", straight back to Me. No step. The same after turning health information off and on again.
- Not connected: the step follows "Agree and continue".
- The old "yes" returns without a question: no step; the row "Connected data" shows, with the Connect button on its page.
- The "yes" doesn't count: "Update the app to keep using your score", no step.
- "Continue without agreeing" or ✕ on the agreement: no step, no row "Connected data".

**7. New text.** English signed by Dr. Fatima, 23 Dec (below).

| Key | English | Azerbaijani (draft) | Japanese (draft) | Note |
|---|---|---|---|---|
| `me.connectHealth.title` | Bring in your steps and sleep | Addım və yuxu məlumatlarınızı qoşun | 歩数と睡眠のデータを取り込む | |
| `me.connectHealth.body` | The app reads your steps and sleep from {healthApp} for your score and suggestions. It never changes anything there. | Bu tətbiq balınızı hesablamaq və sizə təkliflər hazırlamaq üçün {healthApp} tətbiqindən addım və yuxu məlumatlarınızı oxuyur. Orada heç vaxt heç nə dəyişdirmir. | スコアと提案をつくるために、{healthApp}から歩数と睡眠のデータを読み込みます。{healthApp}のデータを変更することはありません。 | True for today's two data types. Changes when more are added |
| `me.connectHealth.next` | Next, your phone may ask what you want to share. | Sonra telefonunuz nəyi paylaşmaq istədiyinizi soruşa bilər. | このあと、共有するデータを選ぶ画面がスマートフォンに表示されることがあります。 | "May": sometimes no prompt opens |
| `me.connectHealth.connected` | Steps and sleep will show on Home once {healthApp} shares them. If nothing shows up, open {healthApp} and check that Hale is allowed. | {healthApp} tətbiqi addım və yuxu məlumatlarınızı paylaşandan sonra onlar Ana səhifədə görünəcək. Heç nə görünməsə, {healthApp} tətbiqini açın və Hale tətbiqinə icazə verildiyini yoxlayın. | {healthApp}から歩数と睡眠のデータが共有されると、ホームに表示されます。何も表示されない場合は、{healthApp}を開いて、Haleが許可されているか確認してください。 | Never "Connected": iPhone doesn't tell us |
| `me.privacy.connectHealthHelper` | Brings in your steps and sleep. | Addım və yuxu məlumatlarınızı tətbiqə qoşur. | 歩数と睡眠のデータを取り込みます。 | **Removed from the app in step 2e**, with its row (part 2) |
| `permissions.hc.cancelledTwiceTitle` | Turn on access in Health Connect | Health Connect tətbiqində icazəni açın | ヘルスコネクトでアクセスを許可する | English from 3.4 |
| `permissions.hc.cancelledTwiceBody` | To bring in your steps and sleep, open Health Connect and allow Hale. | Addım və yuxu məlumatlarınızı qoşmaq üçün Health Connect tətbiqini açın və Hale tətbiqinə icazə verin. | 歩数と睡眠のデータを取り込むには、ヘルスコネクトを開いて、Haleを許可してください。 | English from 3.4 |
| `permissions.hc.open` | Open Health Connect | Health Connect tətbiqini açın | ヘルスコネクトを開く | English from 3.4. **Long in AZ** (29 characters against 19): the button must wrap |

`{healthApp}` is `pillar.source.appleHealth` or `pillar.source.healthConnect`; no suffix on it in Azerbaijani.

**Azerbaijani and Japanese: Seima, 23 Dec 2026.** AI drafts, checked for meaning by Dr. Fatima (below); a native speaker of each language checks them next. The three `permissions.hc.*` texts replace the unsigned proposals in [native review batch 2](../localisation/native-review-batch-2.md), rows 249-251.

**Sign-off, Dr. Fatima, 23 Dec 2026** (guidance, not legal or medical advice). All 8 English texts are signed, `me.connectHealth.connected` with this new wording (the table has it now):

> Steps and sleep will show on Home once {healthApp} shares them. If nothing shows up, open {healthApp} and check that Hale is allowed.

- **Why the change:** iPhone doesn't tell the app about a refusal, and the row and links are gone after the tap. Someone who refused by mistake needs to know where to look.
- **Checked:** the app asks to read steps and sleep only, and never asks to write. "For your score and suggestions" matches the agreement screen (`onboarding.consent.pointUse`). If another data type or use is added, `body` comes back to me first.
- **The step opening by itself is fine:** only right after a "yes" that counts, once per "yes", and never after "Not now" without a new "yes". "Not now" must be as easy to see and tap as in setup.
- **"Not now" storing nothing is fine.** It changes nothing about the agreement.
- Seima's AZ and JA come to me for the usual check, the old proposals for `permissions.hc.*` included.

**Azerbaijani and Japanese checked for meaning, Dr. Fatima, 23 Dec 2026:** all 8 texts in both languages, with `me.connectHealth.next` in Azerbaijani changed to "Sonra telefonunuz nəyi paylaşmaq istədiyinizi soruşa bilər." Not native-approved: a native speaker of each language checks them before they ship.

**8. Large text and screen reader.**
- 17 pt text, buttons at least 48 pt. Labels wrap, never shrink. Every title of the step grows to 150% at most ([Connected data 5](connected-data.md#5-large-text-and-screen-reader), 27 Dec 2026).
- From 150% text size the title, text and buttons scroll together, and each state starts at the top (`SnapFrame` `largeTextStep`, as on the mismatch screen).
- **From 150%, on this page only, ✕ has its own line above the title**, at the end side, and the title uses the full width. Why: in Azerbaijani "məlumatlarınızı" (15 letters) is about 295 pt wide at 200%. Beside ✕ there are only 272 pt on a 360 pt screen, so the word would break in the middle; the full width is 328 pt. These are estimates: Malik checks on a device.
- The Azerbaijani buttons need no layout change: every word fits, and they wrap to 2 or 3 lines. The buttons grow; nothing has a fixed height.
- Order: title, ✕, text, primary, secondary; from 150%, ✕ comes before the title. Focus goes to the title when the step opens or the title changes. A result without a new title is announced, and focus goes to its text. "Loading…" is announced once.
- After closing: focus goes to the button or link that opened the step. If that is gone, to the title on Connected data or an area page, or the Steps row on Home. If the step opened by itself after a "yes" in Me, focus goes to "Health information for your score". On How your score works and Why your score moved, focus goes to the page title. After a country change, it goes to "Your country", where the person started.

**9. Test IDs.** `me.connectHealth` with `.title`, `.body`, `.next`, `.connect`, `.notNow`, `.close` (✕), `.busy`, `.openPlayStore`, `.openHealthConnect`, `.done` (the Close button), and `.state.connected`, `.state.notInstalled`, `.state.denied`, `.state.deniedAgain`, `.state.unsupported`. Button: `connectedData.connect` (before step 2e, the row `me.privacy.connectHealth`). Links: `home.today.connectHealth`, `area.detail.nextStep.connectHealth`; in "What counts" the existing `area.detail.addPart.<part>` stays.

**10. If time is short.** No longer needed: the step, its automatic opening, the Connect button and the links are all built.

**11. Checks for Malik.** "The Connect button" here is the one on Me → Connected data (since step 2e). "Continue without agreeing" in setup, then "yes" in Me and Connect: steps arrive without a restart. "Not now": nothing is read, the Connect button stays, no second offer. A "yes" that doesn't count: no step. A "yes" in Snap: the meal continues, and Connected data in Me has the Connect button. Skipped or refused in setup: the Connect button is there. Android refused twice: "Open Health Connect" works, and allowing there connects. Connected on Android 14 or later: "Open Health Connect" opens it, and Back returns to the same page; on iPhone that button isn't there. Azerbaijani at 200%: no word in a title breaks in the middle. Health Connect not installed. Country changed on a connected phone: no step. Unsupported phone: no step, no link, and Connected data has no Connect button. The prompt never answers: ✕, "Not now" and Back each close the step and the Connect button stays. A "yes" that comes after closing: steps arrive, the Connect button goes, no screen opens. Connect tapped again while the first request waits: one answer is enough and "Loading…" ends. Health information turned off while waiting: a late "yes" is not saved. Android, only steps or only sleep allowed: that one arrives. Android, all access removed later in Health Connect: the Connect button is back. Android, "Not now", then only steps allowed in Health Connect, then Connect: no prompt, the Connected page, steps arrive. Health Connect missing in setup, then installed and access allowed there: nothing is read and the Connect button stays; after Connect, steps and sleep arrive with no prompt. AZ and JA at 200% on 360 x 800 and iPhone SE.

### 7.2 People who are already connected: one question

Halimat, 1 Jan 2027. **Approved by the founder, 1 Jan 2027 ([decision 104](../product/decisions-log.md)); not built yet.** Picture: [activity-strength.html](wireframes/activity-strength.html), frame 8. It comes with step 2a.

Someone who connected earlier allowed steps and sleep. The new items are asked for **together, once**: workouts, weight and height, and on iPhone also birth year, sex and wheelchair use. Only the items that build really reads.

- **The page is the step of 7.1** with the texts signed for 2a: `me.connectHealth.title` "Bring in your health data" and the body for each phone. The main button is "Continue" (`common.continue`), because the person is connected already. Under it "Not now".
- **The last line is new, on this page only** (`me.connectHealth.nextNewItems`, in place of `me.connectHealth.next`; English by Dr. Fatima, 1 Jan 2027; Seima translates it): "Some of this is new. Your phone asks only about the new items, and you choose which ones to allow. If you choose "Not now", nothing changes." The page of 7.1 keeps its own line.
- **Open check for Sulaman, before this is built:** the line is true only if the phone's window asks for the new items alone, on iPhone and in Health Connect. Every item the page names must be in that build. If either isn't so, the text goes back to Dr. Fatima.
- **Only when the health agreement is granted.** If the agreement has to be asked again, that comes first, and this page never replaces it.
- **When:** once, the first time the person opens the Activity page after the update. Never at app start, in the check-in or in the weekly review (rule 1). Only while health information is on and this phone is connected. Not with the wheelchair answer "Yes" or no answer: Activity doesn't use workouts then, so these people find it on Connected data.
- **"Continue"** opens the phone's own window, with the new items only. Steps or sleep refused earlier aren't asked for again. Afterwards the page closes, whatever the answer was, and the Activity page is there. No result page: an iPhone doesn't tell us, and the data shows where it belongs.
- **"Not now", ✕ and Back** close the page and change nothing. It doesn't come back by itself.
- **Later, on Connected data:** on iPhone, an outline button "Bring in your health data" opens this page, until the phone's window has been shown once. On Android the button "Open Health Connect" is there already.
- **Birth year, sex, height and wheelchair use** are saved only after the person says yes to each. That happens in Profile, when the person opens it ([profile 10](profile.md#10-details-found-in-the-health-app-2a)). It never follows this page by itself.
- **Screen reader and large text:** as 7.1, part 8. After closing, focus goes to the title of the Activity page, or to the button on Connected data.
- **Tests (Malik):** shows once; "Not now" and then a restart: doesn't show; agreement off, paused or to be asked again: doesn't show, and the agreement comes first; the phone's window lists only the new items; a new person who connects for the first time gets all items in 7.1 and never this page; refused: Activity looks like "no permission" in [area detail 4.6](pillar-detail.md#46-activity-with-recorded-workouts-every-state).

## 8. Purpose strings (system prompt text)

English source; Seima translates for AZ and JA (`InfoPlist.strings`; on Android the system texts are Google's, so only our screens need text).

| Key | English |
|---|---|
| `NSHealthShareUsageDescription` | "Hale reads the items you choose, such as steps and sleep, to build your score. Detailed records stay on your phone." |
| `NSCameraUsageDescription` | "Hale uses the camera when you take a photo of a meal or a lab report. Photos are deleted after they're read." |
| `NSPhotoLibraryUsageDescription` | "Hale opens your photos only when you choose a meal photo. The photo is read, then deleted." |

`apps/mobile/app.config.ts` sets `photosPermission` for `expo-image-picker` to this string (text in `apps/mobile/locales/en.json`). "Choose from gallery" still uses the system photo picker and the app never shows its own photo-library prompt (section 4); the string is there because the image-picker plugin writes it into the iOS build. Seima translates it with the others.

No `NSHealthUpdateUsageDescription` (we don't write to Apple Health), and no microphone or speech recognition string (voice uses the keyboard's dictation, section 5).

## 9. Large text, languages, screen readers

- Primers are bottom sheets at default text and full-height at 150% and above (same rule as the confirm sheet). "Continue" stays in a sticky footer, always visible.
- Settings paths ("Settings → Apps → Hale → Camera") are written as text, wrap at the arrows, and the arrows are read as "then" by screen readers.
- AZ settings paths use the names Android and iOS show in Azerbaijani where they exist; where the system has no Azerbaijani, keep the English names in quotes **(Seima to decide)**. JA uses the Japanese system names (設定 → アプリ → Hale → カメラ).
- The rationale screen (3.3) is long; at 200% it's a simple scrolling page with headings that screen readers can jump between.

## 10. Test cases (for Malik, Maestro where possible)

| # | Case | Expected |
|---|---|---|
| P1 | Fresh install, Android 13, Health Connect not installed | Install state; after installing and returning, the Connect flow continues |
| P2 | Health Connect screen → "Read privacy policy" while the app is not running and not signed in | Rationale screen opens, offline, in the app or phone language, back returns to Health Connect |
| P3 | Same on Android 14+ (system Health Connect) | Same screen via the activity alias |
| P2b | Rationale screen content, offline, each language | The "Health Connect data" section word for word from the policy file, only the lines whose condition is true for this build, no brace anywhere. Before a store release also: the full bundled policy under it; version number equals the published policy |
| P2c | Merged release manifest | Only the read permissions in 3.2; no `WRITE_*`, no calorie or nutrition permission, no background or history permission; each permission has a row in the policy section |
| P4 | Cancel Health Connect twice | "Turn on access in Health Connect" screen; "Open Health Connect" lands on Health Connect's own first page |
| P5 | iOS: deny all Health reads | No error; areas show "—"; after 24 hours the Activity item suggests checking access |
| P6 | Camera denied, tap "Take a photo" | Off sheet; "Choose from gallery" works with no permission prompt |
| P7 | Tap "Say it" on a fresh install | No microphone or speech prompt; the text field opens with the keyboard; the app's permission list in system settings has no Microphone |
| P8 | Notifications denied at onboarding | No message; one Home card after day 7; never again after "Not now" |
| P9 | Primer screens | Only one button ("Continue"); no "Not now" on any primer |
| P10 | AZ and JA, 200% text, every primer and off sheet | Nothing truncated; "Continue" visible without scrolling |
| P11 | Change permissions in system settings, return to Me | Status words update |
| P12 | The page (3.3) opened while Hale is open in the middle of a check-in, then "Back to Health Connect", and the same with Android's own Back | Both lead to the Health Connect page the person came from. Hale, opened from its icon, still has the check-in with its answers |
| P13 | The same with app lock on and Hale locked; and signed out; and before onboarding | The page opens without unlocking or signing in, with nothing personal on it. Back leads to Health Connect. Hale is still locked, signed out or at the start of setup |
| P14 | The page at 200% on 360 x 800, light and dark, scrolled to the end; with TalkBack | "Back to Health Connect" is always on the screen, in full. TalkBack jumps from heading to heading; the arrows are read as "then" |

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
