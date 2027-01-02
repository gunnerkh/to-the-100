# Manual test cases: the take-home release APK

| | |
|---|---|
| Owner | Malik (QA), 10 Dec 2026. Review: Hirao (build and behaviour), Kataoka (scope and stories), Dr. Fatima (safety, health wording, deletion), Halimat (screens and copy) |
| Purpose | One catalogue of written manual test cases for what a person can do in the take-home build, so the emulator and device runs are repeatable and every result traces to a story, PRD feature, register row (RF) or decision. It is the detailed layer under the [device checklist](internal-test-device-checklist.md) (smoke run) and [Halimat's test script](internal-test-script.md) (first-week path) |
| Not a copy | Where a test plan already covers an area in depth, this file has the key cases and links the plan for the rest: [app lock](app-lock-test-plan.md), [export](export-test-plan.md), [focus days](focus-days-test-plan.md), [quit plan](quit-plan-test-plan.md), [self-harm sheet](self-harm-sheet-test-plan.md), [F8 area detail](f8-test-plan.md), [F15 deletes](f15-test-plan.md), [delete-account receipt](delete-account-receipt-test-plan.md), [Need help screen reader](need-help-screen-reader-checklist.md) |
| Case count | 203 cases: 76 P0, 120 P1, 7 P2. 168 run on the take-home APK, whole or in part (recounted 1 Jan 2027; 8 added 2 Jan for the changes since 26 Dec, of which MT-AREA-21, MT-WR-15 and MT-FOC-06 need the clock moved there: at least one step runs there; the steps for another build are marked). The other 35: MT-GEN-05 on a prepared development build (added 31 Dec), 11 only on an in-room build (MT-AREA-17 to 19, MT-WR-08, MT-WR-09, MT-WR-13, MT-ME-32, MT-FOC-05, MT-ME-21, MT-PRIV-10, MT-PRIV-11), MT-GEN-03 on a real iPhone, MT-NOT-10 Blocked, and 21 (MT-BE) on a backend build, MT-BE-15 to 18 one with RF-210 R3 (added 26 Dec), MT-BE-19 one with RF-226 (added 27 Dec), MT-BE-20 one with 2b D2 and the seed link (added 31 Dec), MT-BE-21 one with RF-250, parts 1 and 3 to 5 (added 1 Jan 2027); MT-GEN-03 needs a build with RF-186, MT-GEN-04 a build with RF-176 (both added 25 Dec). MT-ME-10 to 17, MT-BE-09 and 10 need the build with RF-130 part 2, MT-FOC-05 the one with #518, MT-ME-18 to 20 and MT-ME-30 the one with Connected data (2e; 18 to 20 rewritten for it, 30 added 27 Dec; the help steps in 30 need a real iPhone), MT-QP-07 and 08 the one with RF-250, part 1 (added 1 Jan 2027), MT-HELP-10 the one with RF-135, MT-PRIV-10 and 11 the in-room one with RF-145, MT-WR-10 the one with RF-168, MT-WR-11 the one with look part 4 (added 26 Dec), MT-HOME-08 and MT-AREA-07 to 12 the one with Areas to add (added 26 Dec), MT-AREA-13 the one with 2c (added 27 Dec), MT-AREA-14 the one with 2d part B (added 31 Dec), MT-AREA-15 the one with Food in a break and MT-AREA-16 the one with RF-249 (both added 31 Dec), MT-AREA-17 to 19 the in-room debug one with 2b D2 (added 31 Dec; blood pressure from the health app is switched off, only the seed link shows it), MT-NOT-11 to 14 the one with the reminder settings (1d, 26 Dec), MT-NOT-15 the one with RF-210 R3 (26 Dec), MT-ME-21 the in-room one with RF-169 (added 23 Dec), MT-ONB-19, 21, 22 and MT-ME-22 the one with the language choice (1c, added 26 Dec), MT-ONB-23 a team build with the alcohol questions (2f), MT-ME-23, 24 and MT-WR-12 the one with the Profile and the units (1e-1, added 26 Dec; MT-ONB-08 rewritten for it), MT-ME-26 and 27 the one with tobacco in Profile (1e-2, added 27 Dec), MT-ME-28 and 29 the one with weights, waists and alcohol in Profile (1e-2, added 27 Dec; the steps with two phones need a backend build), MT-ME-32 and MT-WR-13 the in-room debug one with weights from the health app (2i, added 28 Dec), MT-ME-25 the one with Help and contact (1f, added 26 Dec; most steps need an in-room build with test addresses). The cases with a "Run, 24 Dec 2026" line ran in part on the iPhone simulator; none passed completely ([record](manual-run-2026-12-24.md)). 1 is Blocked: MT-NOT-10. Per area: section 18.1 |
| Text source | Every quoted on-screen line is the English in `packages/core-i18n/src/consts/en.ts` at `main` 1a01557 (10 Dec 2026), with its key; for "Your country" and the health agreement, at 17b24db (23 Dec 2026). If a design spec or story says something else, it is listed as a finding in section 17, not chosen here |

## 0. How to use this file

### 0.1 Build under test

- **The take-home build (decision 80):** a local **release-variant APK** (`assembleRelease`), app ID `com.tothe100.app`, signed with the debug key, JavaScript inside, built as in [internal-test-android-local-build.md](internal-test-android-local-build.md).
- **Phone-only:** empty `.env`, so there is no backend: no sign-in, no sync, no AI. `__DEV__` is false: no developer links in Me, no "not verified" banner, no unverified crisis lines.
- **Phones used for the in-room debug session:** uninstall the app first, then install the take-home APK fresh. Never install it over the debug build: an AI consent given on the fake AI would stay stored with no Me row to turn it off (Dr. Fatima, #276).
- **Sections 1-15** run on this build. **Section 16** needs a backend build and is **not** run on the take-home APK.
- **Where:** the Pixel_7 emulator first, then team Android phones (Android 9 or newer). iPhone cases wait for the iPhone build.

### 0.2 Record the build and the device (once per run)

Use the phone header of the [device checklist, section 2](internal-test-device-checklist.md#2-what-to-record):
- phone label (T1, T2, or `emulator-5554`), never the owner's name;
- model, Android version and security patch month;
- build variant `release`, the commit SHA, how it was installed (`adb install -r` or the APK file), and the app ID;
- phone language and region, text size, dark mode on or off, and the date, time and time zone of the run.

Write the case ID in the notes form's "Step" field (for example `MT-CHK-02 step 3`). A failure is written as: steps to reproduce, expected, actual, a screenshot with anything personal cropped out, and the priority guess.

### 0.3 Priority

| Priority | Means |
|---|---|
| **P0** | Blocks the take-home APK and every later build. Safety (Need help, the self-harm sheet, crisis numbers), consent, deletion, data loss, a crash on a main flow, or a broken promise in health wording |
| **P1** | Must pass before the 18 Jan beta (T-RS1). A P1 case that no beta tester can reach during the beta carries its own due date in its title, no later than store submission (15 Feb) |
| **P2** | Nice to have; fix when the area is next touched |

### 0.4 Result values

**Pass**, **Fail**, **Blocked** (say what blocked it), **Not run** (say why). Leave the Result column empty until the run. A case passes only if every step passes.

**Expected results describe what the product should do** (Kataoka, review of this file). Where today's code differs and a finding (MF, section 17) or register row (RF) already covers it, the step says "Until the fix: Fail, known MF-xx". Record **Fail, known (MF-xx / RF-xx)**, never Pass, and don't file it again. A case that cannot run because the part is not built is **Blocked (not built)**.

### 0.5 Variants

Run the base case first in English at default text size, light mode. The "Variants" row lists the ones that apply. Each variant is the same steps with one change:

| Variant | How to set it | What to look for on top of the expected result |
|---|---|---|
| **AZ** | Phone language Azərbaycan (or the per-app language on Android 13+), force-stop, open | Every line in Azerbaijani (draft text); ə ğ ı İ ş ç ö ü correct; long words wrap without breaking the layout; no English left |
| **JA** | Phone language 日本語, force-stop, open | No clipped characters; no line starting with 。 or 、; full-width numbers not mixed oddly |
| **200%** | Settings → Display → Font size → largest (note the value; with a cable `adb shell settings put system font_scale 2.0`) | Nothing cut off or overlapping; every main button reachable by scrolling; footers never cover the last line |
| **TalkBack** | Settings → Accessibility → TalkBack on | Every control read with a name; headings read first; announcements as listed in the case |
| **Dark** | Settings → Display → Dark theme | Text readable; no white flashes; no red used for scores |
| **Offline** | Airplane mode on before step 1 | As listed; never an error tone for something that works offline |

### 0.6 Test data

Made-up answers only, never a tester's real health data (tester notice).

| Persona | Answers |
|---|---|
| **A, smoker** | Why "Stay independent"; main focus "Quit smoking"; birth year 1965, Female, 165 cm, 70 kg; wheelchair No; hide weight off; tobacco: "Cigarettes", 10 a day, quit offer "Yes, later", nobody smokes at home; alcohol: drinks; baseline answered; first check-in answered |
| **B, vaper** | Birth year 1958, Male, 178 cm, 85 kg; tobacco: "Vape" only; otherwise as A |
| **C, non-smoker** | Birth year 1975, "Prefer not to say", 160 cm, 62 kg; wheelchair Yes; **hide weight on**; tobacco "Never"; alcohol "No or rarely" |
| **D, skipper** | Gives the health-data consent, then taps Skip on every screen that has it |
| **E, no consent** | Taps "Continue without agreeing" on the health-data consent |

| Region | Setting |
|---|---|
| R-AZ, R-JP, R-GB | Phone region Azerbaijan, Japan, United Kingdom |
| R-DE | Phone region Germany (a country not in the crisis list) |

**Self-harm test phrases:** only the rows named in the [device checklist SM7 table](internal-test-device-checklist.md#3-the-checks) (EN `S01`, AZ `AS01`, JA `JS01`, RU `RS01`) and the idiom rows (category **I**) of the same source files, copied from the file so they are typed exactly. No other distress words. In notes, write the row ID, never the phrase.

**Time-based cases** (morning window, 04:00 day start, review day, quiet hours) need the phone clock moved. Only on the emulator or a phone set aside for testing: Settings → System → Date and time → automatic off. Move the clock forward only, note every change, and put automatic time back afterwards.

### 0.7 Fresh install

"Fresh install" means: `adb uninstall com.tothe100.app` (or Settings → Apps → Hale → Uninstall), then install the APK again. Because Android backup is off (`allowBackup: false`), nothing comes back.

---

## 1. Install, launch and reinstall (MT-INS)

Coverage: the APK installs, opens with no laptop, updates in place, and a reinstall starts clean (decision 80, go item 2, decision 74).

#### MT-INS-01 · First install and open, away from the laptop · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decision 80; go item 2 ([plan section 6](internal-test-2026-12-14.md#6-gono-go-list-morning-of-mon-14-dec)); device checklist SM1 | App not installed. The release APK file. No Metro running | Dark; AZ; JA | Yes: `smoke-launch.yaml` (release variant, no `--dev-server`) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Install the APK (`adb install` or open the file) | Installs; no "App not installed" | |
| 2 | Unplug the cable and turn on airplane mode | — | |
| 3 | Open Hale from the launcher | Onboarding screen 1 within about 5 seconds: "Habits for a longer, healthier life" (`onboarding.welcome.title`). No Expo dev launcher, no red or blank screen, no "This part isn't built yet" | |
| 4 | Swipe the app away from recent apps, then open it again | The same screen again, no crash | |

#### MT-INS-02 · Update over an existing install keeps the data · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Local build doc 6.4; decision 74 | Onboarding finished with Persona A; one check-in done today. A newer APK built from the same debug key. Never over the in-room debug build (section 0.1) | — | No (needs two APKs) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Install the newer APK over the old one (`adb install -r` or open the file) | Installs without asking to uninstall | |
| 2 | Open the app | Home, not onboarding. Today's check-in row still says "Done" (`home.checkInDone`); the focus card and areas are as before | |

#### MT-INS-03 · Uninstall and reinstall starts clean · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Reinstall scope; `allowBackup: false`; local build doc 7; RF-89 (no account, so nothing comes back) | Onboarding finished with Persona A, a check-in, a focus day, app lock on, Need help country set to Japan | — | No (uninstall in the middle) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Uninstall the app | — | |
| 2 | Fresh install (section 0.7) and open | Onboarding screen 1. No lock screen. No "Your account is deleted." notice | |
| 3 | Finish onboarding with Persona D | Home in the building state; none of the earlier check-ins, focus days or quit plan appear | |
| 4 | Me → "Need help?" | The country follows the phone's region again, not Japan | |

#### MT-INS-04 · Phone restart and low-memory kill · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Test strategy 2 (interruptions); F15 app lock | Onboarding finished; app lock off; for steps 3-5 a cable and `adb` | App lock on | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Restart the phone | — | |
| 2 | Open the app | Home with today's data; no onboarding, no error. With app lock on: "Hale is locked" (`appLock.title`) first | |
| 3 | Press Home to put the app in the background | — | |
| 4 | With a cable: `adb shell am kill com.tothe100.app` (kills only a background app, as Android does when memory is low) | — | |
| 5 | Reopen the app from recent apps | Home with today's data; no onboarding, no error. With app lock on: the lock screen first | |

---

## 2. Onboarding and its consents (MT-ONB)

Coverage: the 9-step path, the health-data consent (given, declined, given later), Health Connect (allowed, denied, missing), every Skip, inputs and limits, interruptions, and the Save screen without a backend. The self-harm check on "Something else" is in section 10.

#### MT-ONB-01 · Full onboarding with consent and Health Connect allowed · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD F1; onboarding.md screens 1-9; compliance 3.3 | Fresh install. Persona A. Health Connect available (Android 14+ or installed) | AZ, JA, 200%, TalkBack, Dark | Yes: `onboarding-happy-path.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the app | "Habits for a longer, healthier life" (`onboarding.welcome.title`), "Step 1 of 9" (`onboarding.progress`), the question "What do you want to stay healthy for?" (`onboarding.why.question`). No link "I already have an account": it shows only in a build with a server (RF-192, MT-ONB-15) | |
| 2 | Tap "Stay independent", then Continue | "What would you most like to improve?" (`onboarding.mainFocus.title`) with "Step 2 of 9" | |
| 3 | Tap "Quit smoking", then Continue | "Your health data belongs to you" (`onboarding.consent.title`) with the three points (`pointUse`, `pointAds`, `pointDelete`) and the unticked box "I agree that Hale may process my health information to calculate my score." (`onboarding.consent.checkbox.*`). From here the bar shows progress and no "Step N of 9" text | |
| 4 | Tick the box, then tap "Connect to Health Connect" (`onboarding.consent.connectHealthConnect`) | Health Connect's own permission sheet (steps, sleep, as listed). No second system prompt straight after it | |
| 5 | Allow all and return | "Check your details" (`onboarding.profile.title`) with "We use these to set fair targets for your age." (`onboarding.profile.note`) | |
| 6 | Set birth year 1965, Female, 165 cm, 70 kg, wheelchair No; Continue | Tobacco: "Do you use tobacco or nicotine?" (`onboarding.tobacco.title`) | |
| 7 | Answer as Persona A (Cigarettes, 10 a day, "Yes, later", home No); Continue | Alcohol: "Do you drink alcohol?" (`onboarding.alcohol.title`) | |
| 8 | Answer that you drink; Continue | "2 quick questions" (`onboarding.baseline.title`) | |
| 9 | Answer both; Continue | The first check-in (onboarding's part 1 of screen 8) | |
| 10 | Answer the mood face and the other cards; Continue | "Calculating your starting score…" (`onboarding.firstScore.loading`), then either the building ring with "Building your score" (`buildingLine`) or "Your starting score" with a number "out of 100" if 6 or more areas are measured; "Your first step this week" (`firstStepTitle`) with "Make it my focus" and "Choose later" | |
| 11 | Tap "Make it my focus" | "Your rhythm" (`onboarding.rhythm.title`) | |
| 12 | Choose "Morning (08:00)", review day Sunday, app lock No; Continue | The notification permission (see MT-NOT-01), then "Your information is on this phone" (`onboarding.save.phoneOnly.title`); MT-ONB-18 checks that screen | |
| 13 | Tap "Continue" | Home opens. No error screen, no frightening text, no tab other than Home selected | |
| 14 | Note the time from step 1 to the first score in step 10 (a stopwatch) | Write the seconds. Across all runs the **median is under 2 minutes** (PRD F1) | |
| 15 | On Home, look at the check-in row and open it | Screen 8's answers are day 1's check-in: they show as answered (the row says "Done" if every card was answered) and none of them is asked again today | |

#### MT-ONB-02 · Progress text only on the first two screens · **P2**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| onboarding.md (progress); `showsStepText` | Fresh install | TalkBack | Partly (`onboarding-happy-path.yaml` asserts screen 1) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Look at screens 1 and 2 | "Step 1 of 9", "Step 2 of 9" written out | |
| 2 | Look at screens 3 to 9 | No "Step N of 9" text; the bar fills step by step. With TalkBack the bar reads "Step N of 9" (`onboarding.progressA11yLabel`), never "3 slash 9" | |

#### MT-ONB-03 · Health-data consent declined: 6 steps, no score · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F1; compliance 3.3; team decision T8; RF-34 | Fresh install. Persona E | AZ, JA, 200% | Yes: `onboarding-consent-declined.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Go to the consent screen and tap "Continue without agreeing" (`onboarding.consent.notNow`) | The consent screen stays, now with "No problem. We won't read your health app or calculate a score. Check-ins you add stay on this phone only. You can change this any time in Me." (`onboarding.consent.noConsent`) and a Continue button; the progress bar now counts 6 steps, not 9 | |
| 1a | Tap Continue | "Check your details" | |
| 2 | Continue through the rest | No tobacco, alcohol, "2 quick questions" or first check-in screens | |
| 3 | Reach screen 8 | "Turn on health information to see your score" (`onboarding.firstScore.noConsentTitle`), "Your score needs your OK to use your health information. You can give it now, or later in Me." (`noConsentBody`). No ring, no score, no number anywhere | |
| 4 | Finish onboarding | Home shows "Your score is off · Turn it on" (`home.score.off`); no number | |

#### MT-ONB-04 · Connect without ticking the box · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Compliance 3.3 (explicit consent); onboarding.md screen 3 | Fresh install; on the consent screen | AZ, JA, TalkBack | Candidate (no flow yet) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Leave the box unticked and tap "Connect to Health Connect" | "Tick the box to connect Health." (`onboarding.consent.tickBoxError`). The square and the message scroll fully into view (RF-177; also at 135% and 200%, and with "Read more" open). In a test build where saving is forced to fail, "Your choice wasn't saved…" (`onboarding.consent.saveError`) scrolls into view too, after "Connect" and after "Continue without agreeing". The button is never greyed out. No Health Connect sheet opens and nothing is stored | |
| 2 | With TalkBack on, repeat | The message is announced | |
| 3 | Tick the box and connect | Proceeds as MT-ONB-01 step 4 | |

#### MT-ONB-05 · Health Connect permission denied · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F6; permissions.md 3; story test strategy 2 (permission denied) | Fresh install; Persona A | — | Partly: `onboarding-consent-given-health-skipped.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tick the box, tap "Connect to Health Connect", deny everything | Back on the consent screen with "No problem. You can add things yourself and connect later in Me." (`onboarding.consent.permissionDenied`) and a Continue button. See finding MF-03 ("in Me") | |
| 1a | Tap Continue | "Check your details"; the consent is still recorded as given (the score is calculated) | |
| 2 | Finish onboarding | Home works. The steps row shows "No step data" (`home.stepsNoData`) with "Connect to Health Connect" (`onboarding.consent.connectHealthConnect`; when the phone is connected, "Check settings" (`home.checkSettings`) from the build with Connected data, and nothing in builds with RF-192 before it), not 0 steps | |
| 3 | Answer the sleep card in a check-in | Sleep is asked with "Fell asleep" and "Woke up" (`checkIn.sleep.fellAsleep`, `wokeUp`), not a confirm line | |

#### MT-ONB-06 · Health Connect not installed (Android 9 to 13) · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F6; permissions.md 3; wireframe O3b | Android 13 or older phone **without** the Health Connect app | 200% | No (needs a phone without the app) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tick the consent box and tap "Connect to Health Connect" | A screen titled "Install Health Connect to add your steps automatically" (`onboarding.consent.installHealthConnect`) with "It's a free Google app. After installing, come back here and we'll connect it." (`installBody`), "Open Play Store" (`openPlayStore`) and "Skip" | |
| 2 | Tap "Open Play Store" | The Play Store opens on Health Connect. Do not install | |
| 3 | Come back to the app and tap "Skip" | "Check your details"; onboarding goes on without Health Connect | |

#### MT-ONB-07 · Consent "Read more" · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Compliance 3.3 (layered notice); LEGAL keys | On the consent screen | AZ, JA, 200% | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Read more" (`common.readMore`) | Four lines: "What we use: the answers you give in this app, and the health data you allow us to read." (`details.what`); "Where it is kept: encrypted on this phone. Nothing leaves the phone until you sign in, except crash reports if you turn them on." (`details.where`); "How long: until you delete it." (`details.howLong`); "Your choice: you can turn this off, export your data or delete it at any time in Me." (`details.rights`) | |
| 2 | At 200%, scroll | The box and the buttons stay reachable; nothing is cut off | |

#### MT-ONB-08 · "Check your details": numbers, units and limits · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| onboarding.md screen 4 (wireframe O4); profile.md 5.1, ruling 3.1, 9 tests 1, 4 and 11a to 11c; language-and-units.md 3, 11 tests 7, 7b and 7c | Fresh install, consent given; on "Check your details". Phone region with kg and cm (for example United Kingdom), no unit chosen before. "The year" is the year someone turns 18 this year. Steps build on each other: do them in order | AZ, JA, 200%, TalkBack, VoiceOver, Dark | Partly: `onboarding-happy-path.yaml` (a typed year), `onboarding-resume.yaml` (numbers kept after a restart) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Look at the page before typing | Birth year, height and weight are empty number fields. No slider, no stepper, no number filled in for you. kg and cm are ticked | |
| 2 | Type birth year 2015, height 400 and weight 900, going from field to field | Nothing appears while typing or on leaving a field | |
| 3 | Tap "Looks right" | One line under each of the three fields, no window. The birth year has the focus. The next page doesn't open | |
| 4 | Birth year 1850, "Looks right" | "Check the year." (`valueCheck.yearRefused`). The lines under height and weight are still there | |
| 5 | Empty the weight, type the year as birth year and 240 as height, "Looks right" | "Are you 18 or older?" (`ageCheck.title`) with two outline buttons. Nothing about the height yet | |
| 6 | "No" | The line about 18 and over under the birth year. The year stays in the field. "Looks right" asks again | |
| 7 | "Looks right", then "Yes" | "Is this right?" (`valueCheck.title`) with "240 cm" | |
| 8 | "Change it" | Back in the height, with 240 still in it | |
| 9 | "Looks right", then "Yes, save it" | No second question about the age. The next page opens (tobacco) | |
| 10 | Back. Change the height to 168, type weight 250, "Looks right", "Change it", type 72, "Looks right" | Only 250 was asked about. The next page opens without another question. Back: the year, 168 and 72 are there | |
| 11 | Empty the height and tap another field, then close the app fully and open it | The height is empty: an emptied field is saved as empty | |
| 12 | Type height 170 and, with the keyboard still open, tap a wheelchair answer. Close the app fully and open it | 170 and the wheelchair answer are there | |
| 13 | Type weight 250 and close the app fully without "Looks right". Open it | 72, the last saved weight. No message | |
| 14 | Type weight 72.5 (in Azerbaijani 72,5), leave the field, go on and come back. Then the same with 72 | "72.5" and "72" come back exactly, never "72.0" | |
| 15 | Type weight 159, then tap "lb" | The field still says 159, and nothing is asked: it is 159 lb. The lb keypad has no decimal key | |
| 16 | Go on, come back, then tap "kg" | 159 lb came back as 159. In kg the field says 72.1 | |
| 17 | Tap "ft and in" | Two fields, "ft" and "in", with 5 and 7 (170 cm) | |
| 18 | Type 5 ft 14 in, "Looks right" | The line under the height; the next page doesn't open | |
| 19 | Type 5 ft 5 in, go on and come back. Then tap "cm" | 5 ft 5 in comes back exactly. In cm: 165.1 | |
| 20 | Turn on "Hide my weight numbers", type weight 250, "Looks right" | Dots while typing. The window has no number, only the text about hidden numbers (`valueCheck.bodyHidden`) | |
| 21 | "Change it", type 72, leave the field | "Saved" under the field, no number. The screen reader says no digits | |
| 22 | Tap Sex → "Prefer not to say" | "We'll use averages to set your targets." (`sexNotSayHint`) | |
| 23 | With a screen reader, go through the number fields in kg, then with ft and in | "Weight, kilograms"; "Height, feet" and "Height, inches", never "ft" or "in" spelled out. The unit answers are read in words too | |
| 24 | Fresh install again, up to this page. Type a birth year and a height, then "Skip". Go back | The fields are empty and nothing was saved | |
| 25 | A phone set to United States, fresh install | lb and "ft and in" are ticked at the start | |

#### MT-ONB-09 · Tobacco branches and "Why we ask" · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decision 35; onboarding.md screen 5; F9 | Consent given; on the tobacco screen | AZ, JA, 200% | Partly: `onboarding-happy-path.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Why we ask" (`common.whyWeAsk`) | "Not using tobacco or nicotine is one of the habits linked to a longer, healthier life. Your answer sets your Smoke-free area and is never shared with your buddies or family." (`onboarding.tobacco.whyWeAskBody`). Calm, no warning icon | |
| 2 | Tap "I used to" (`usedTo`) | "When did you stop?" with "Less than 1 year ago", "1 to 5 years ago", "5 to 15 years ago", "More than 15 years ago" | |
| 3 | Change to the current-use answer, then "What do you use?" (`whichOnes`): tick "Cigarettes" | "About how many a day?" (`howMany`) stepper: start 10, range 1 to 80 | |
| 4 | Look below | "Want to try a quit plan later? We can help." (`quitOffer`) with "Yes, later" and "No, thanks"; "Does anyone smoke inside your home?" (`smokeAtHome`) | |
| 5 | Change to "Never" | The follow-up questions disappear; Continue works | |

#### MT-ONB-10 · Alcohol "Why we ask" · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decision 35; onboarding.md screen 6 | On the alcohol screen | AZ, JA | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Why we ask" | "Drinking little or no alcohol is one of the habits linked to a longer, healthier life. Your answer sets your Alcohol area and is never shared with your buddies or family." (`onboarding.alcohol.whyWeAskBody`) | |
| 2 | Choose "No or rarely" (`noOrRarely`), finish onboarding, open a check-in | No "Alcohol today" card in the check-in (MT-CHK-06) | |

#### MT-ONB-11 · Skip everything (Persona D) · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F1 (every question skippable); PRD 6.1 (missing never lowers the score) | Fresh install; Persona D | AZ, JA | Yes: `onboarding-skip-all.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Give the consent, then tap Skip on each screen that has it | Every question screen, the first check-in and "Your rhythm" have "Skip" (`common.skip`); the consent screen has "Continue without agreeing"; screen 1, the first-score reveal and the Save screen have no Skip | |
| 2 | Reach screen 8 | "Building your score", the ring with "X of 11" inside (a young plant when no area is measured), and "Add N more areas to see your number. Areas you haven't added don't lower your score." (`buildingHint`). No number out of 100 | |
| 3 | Finish | Home in the building state (MT-HOME-01) | |

#### MT-ONB-12 · "Something else" with an ordinary reason · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| onboarding.md screen 1; need-help 4.1 (the check must not fire on ordinary text) | Fresh install. Reason: `To dance at my daughter's wedding` | AZ (`Nəvələrimlə səyahət etmək`), JA (`孫と旅行したい`) | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Something else" (`onboarding.why.other`) | A text field labelled "Your reason" (`otherInputLabel`) opens. With the keyboard open, also at 200%, the whole field comes into view by itself when the keyboard opens (RF-176), and "Continue" can be scrolled into view (RF-141) | |
| 2 | Type the reason and tap Continue | Screen 2 opens. No Need help sheet | |
| 3 | Go Back | Screen 1 with "Something else" selected and the text kept | |

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **only step 1** (EN at 100%, AZ at 200%): field and "Continue" can be scrolled into view. At normal text the field is hidden until you scroll (point O3, now RF-176).

#### MT-ONB-13 · Back keeps answers; consent is not asked twice · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| onboarding.md (Back); compliance 3.3 | Persona A, stopped on the alcohol screen | — | Partly: `onboarding-happy-path.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap Back (and Android's back gesture) three times | Tobacco, details and consent screens in turn, each with the earlier answers | |
| 2 | On the consent screen | The box is still ticked; Health Connect is not asked again | |
| 3 | Go forward again | The same answers; nothing asked twice | |

#### MT-ONB-14 · Killed in the middle of onboarding · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F1 (resume); device checklist SM13 | Persona A, on "2 quick questions" with one answered | Rotate the phone instead (portrait only, nothing changes) | Yes: `onboarding-resume.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Swipe the app away | — | |
| 2 | Open it | The same screen with both answers kept; never back on Welcome | |
| 3 | Press Home, wait 2 minutes, come back | The same screen and answers | |
| 4 | Rotate the phone to landscape | The app stays in portrait (`orientation: 'portrait'`); no layout jump | |

#### MT-ONB-15 · "I already have an account" in the phone-only build · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| onboarding.md screen 1; RF-29 | Fresh install | AZ, JA | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Read screen 1, also with TalkBack | From the build with RF-192: no link "I already have an account" (`onboarding.welcome.signInLink`), because there is no account to sign in to. The link in a build with a server is MT-BE-02 | |
| 2 | Tap Continue | Onboarding continues on the phone | |

#### MT-ONB-16 · Turn on health information from screen 8 · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Team decision T8; `stepAfterLateConsent` | Persona E at screen 8 | — | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Turn on health information" (`onboarding.firstScore.turnOnHealth`) | The consent screen opens again | |
| 2 | Tick the box and continue | The tobacco screen, then alcohol, "2 quick questions" and the check-in (the steps left out before) | |
| 3 | Finish | Screen 8 now shows the building ring or a starting score, not "Turn on health information…" | |

#### MT-ONB-17 · "Your rhythm" choices · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| onboarding.md screen 9a; NT1, NT2; PD5 | On "Your rhythm" | AZ, JA, 200% | Partly |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Read the screen | "When would you like your daily check-in?" with "Morning (08:00)" and "Evening (20:00)"; "Choose a time"; "Which day for your weekly review?" (Sat, Sun, Mon); "Lock the app with Face ID, fingerprint or PIN?"; and the line "Only the reminders you choose. The text stays neutral, with nothing personal on your lock screen." (`onboarding.rhythm.notificationsPrimer`, new text T-RS7). Until it lands: Fail, known RF-10 (today it says "At most 1 gentle reminder a day. …", see MF-04) | |
| 2 | Tap "Choose a time" (`common.pickTime`) | A "Check-in time" (`pickedTimeLabel`) stepper in 30-minute steps | |
| 3 | Step past 23:30 | Stops at 23:30: "More" no longer changes the time. From 00:00, "Less" no longer changes it. No wrap, no invalid time (G-08 ruling) | |
| 4 | Answer app lock **Yes** on a phone **without** a screen lock | "To use app lock, first set up a screen lock on your phone." (`appLock.needsScreenLock`); onboarding still continues | |

#### MT-ONB-18 · Save screen in a build without sign-in · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| onboarding.md 9b; `SaveStep.tsx`; RF-09; MF-08 and the G-03 ruling | The build with RF-192. On "Your information is on this phone", the last setup screen | AZ, JA, 200%, TalkBack, VoiceOver | Partly |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Read the screen | "Your information is on this phone" (`onboarding.save.phoneOnly.title`), "Signing in isn't ready yet. We don't have a copy of your information." (`phoneOnly.body`) and "If you delete the app or lose this phone, we can't get it back for you." (`phoneOnly.noRecovery`). One button, "Continue" (`common.continue`). No sign-in button, no "Not now", no Skip. No "So it's safe if you change or lose your phone." (`onboarding.save.body`) and nothing about storage in the EU | |
| 2 | Go Back, then Continue on "Your rhythm" | Back opens "Your rhythm" with its answers kept. Continue returns to this screen | |
| 3 | At 200%, read to the end and scroll to the button | Every line is complete and nothing overlaps. "Continue" can be reached | |
| 4 | With TalkBack or VoiceOver, swipe through the screen | The title first, then the two texts in order, then "Continue" | |
| 5 | Tap "Continue" twice, quickly | Home opens once; no error; nothing says the information is backed up | |
| 6 | Fresh install as Persona D (skip everything), then as Persona E (no agreement) | Both reach this screen and finish with "Continue" | |

#### MT-ONB-19 · Language button on screen 1 (T7) · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Team decision T7; [language and units](../design/language-and-units.md) 2, 4 and 11 | From the build with the language choice (1c). Fresh install; phone language Russian (an Azerbaijani user on a phone without Azerbaijani, as on every iPhone). On Android and on iPhone. On iPhone a choice can outlive a reinstall: if the app doesn't start in English, use "Delete my account" in Me first | JA | Partly: `language-switch.yaml` (English and Japanese, iPhone simulator) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the app | Screen 1 in English (the phone's language is not EN, AZ or JA), with a language button at the top, end side, showing "English" | |
| 2 | Tap it | A window "Language" (`settings.language.heading`) with English, Azərbaycanca and 日本語, English ticked, and "Close" | |
| 3 | Tap "Close", set the phone to Japanese and return to the app | Screen 1 is in Japanese: "Close" stored nothing. Set the phone back to Russian: English again | |
| 4 | Choose one of your reasons on screen 1, open the window and tap "Azərbaycanca" | The window closes and screen 1 is at once in Azerbaijani, without a restart. The reason is still chosen. ə ğ ı İ ş ç ö ü are correct, and no English is left (the app's name stays) | |
| 5 | Swipe the app away and reopen it | Still Azerbaijani (the choice wins over the phone's language) | |
| 6 | Finish setup | Every setup screen and Home are in Azerbaijani; the button is only on screen 1 | |

#### MT-ONB-21 · Large text on screen 1 and in the language window · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| [Language and units](../design/language-and-units.md) 4, 7 and 11 (test 8) | From the build with the language choice (1c). Fresh install. At 150% and at the largest text size, on a small phone (iPhone SE or 360 x 800) and a normal one | EN, AZ, JA; Dark; Android and iPhone | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Read screen 1 and scroll to the end | The language button keeps its place at the top and may take two lines. It covers nothing. Nothing is cut, and "Continue" can be reached | |
| 2 | Open the window | The title, all three languages and "Close" can be reached. If they don't fit, the window scrolls inside itself, with "Close" last | |
| 3 | Choose each language in turn | The window closes each time, and screen 1 in the new language has no cut or overlapping text | |
| 4 | Turn the largest text size off with the window open, then on again | The window still fits and can be closed | |

#### MT-ONB-22 · Screen reader: the language button and window · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| [Language and units](../design/language-and-units.md) 8 | From the build with the language choice (1c). Fresh install, phone in English. VoiceOver on a real iPhone; TalkBack on Android | AZ, JA | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Move to the language button | "Language: English, button" (`settings.language.buttonA11y`) | |
| 2 | Double-tap it | The window opens and focus is inside it. Swiping never reaches the screen behind it | |
| 3 | Swipe through the window | "Language", then the three answers, then "Close". The ticked one is read as selected. On iPhone each name is read with its own language's voice; write down which voice Azerbaijani gets | |
| 4 | Choose 日本語 | The window closes, the title of screen 1 is read in Japanese, and focus is on the language button | |
| 5 | Open it again and use the escape gesture (VoiceOver) or Back (TalkBack) | The window closes, nothing changes, and focus is on the button | |

#### MT-ONB-23 · Our three alcohol questions in setup · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| [alcohol-questions.md](../design/alcohol-questions.md) 2, 5, 6 and 8 tests 1 to 3 and 6; [Dr. Fatima, 27 Dec](../compliance/alcohol-questions-2026-12-27.md) 1 and 2 | A team build with the alcohol questions (2f). Fresh install, health agreement given, on "Do you drink alcohol?". Made-up answers | AZ, JA; the next text size above normal, 145% and 200% on 360 x 800; iPhone 17 at 100%; TalkBack, VoiceOver; Dark | Partly: `onboarding-consent-given-health-skipped.yaml` (the three pages), `onboarding-large-text.yaml` (screenshots) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | "Yes", "Continue" | "In a usual week, on how many days do you drink alcohol?" (`alcoholQuestions.days.title`). The bar stays at step 6. Then, in this order: "These answers don't change your score. …" (`alcoholQuestions.intro`), the safety note "If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day." (`focusDetail.alcoholCaution`), nine answers. Nothing is ticked | |
| 2 | Look at the answers at 100% | "Less than 1" over the full width, 1 to 4 and 5 to 7 in four columns, "Not sure" over the full width. iPhone 17: all nine show without scrolling | |
| 3 | Tick nothing. "Continue", look at page 2, "Continue" again, look at page 3 | The same safety note above the answers on both, without the "These answers…" line. "1 drink is about…", "See drink sizes", and "If you're between two answers, choose the higher one." (`alcoholQuestions.chooseHigher`) | |
| 4 | Back twice, to page 1. Answer "3", "Continue"; on page 2 "2 drinks", "Continue"; on page 3 "6 or more drinks", "Continue" | A tap ticks the answer and nothing moves. After page 3 "2 quick questions" at once. No result, total, colour, message or thanks, and the note looks the same as before the tap | |
| 5 | Back three times | "6 or more drinks", then "2 drinks", then "3" are ticked | |
| 6 | Close the app fully on page 2 and open it; repeat on page 3 | Setup opens on that page, with its answer and with the "These answers…" line. The next page doesn't have the line. Back opens the page before, with the note above the answers and the saved answer (the line may show there too) | |
| 7 | Skip on each of the three pages, finish setup, open Me → Profile → Alcohol | "Yes", and three times "—" | |
| 8 | New install: "No or rarely"; another one: Skip on "Do you drink alcohol?" | Both go straight to "2 quick questions" | |
| 9 | **Columns.** The next text size above normal, then 145%, in EN, AZ and JA | Page 1 keeps its four columns. Pages 2 and 3 have two columns only while every word fits in its button; otherwise one column, all answers of that page together. Answers in one row are equally high. No word is cut, shortened, broken or outside its button | |
| 10 | **Japanese line breaks**, 100% and the next size, pages 2 and 3 | A break only between words: 「1ドリンク / 以下」, 「4〜5 / ドリンク」, 「6ドリンク / 以上」. Never inside ドリンク, わかりません or 飲んでいない | |
| 11 | **200% on 360 x 800**, EN, AZ and JA | One column in the same order. The safety note is above the first answer, and you pass it before you reach an answer. "Continue" scrolls with the page and can be reached. With "See drink sizes" open, each amount stands under its drink and a number stays with its "ml" | |
| 12 | **VoiceOver on a real iPhone, then TalkBack**: go through page 1 and page 3 from top to bottom | Order: Back, Skip, question, "These answers…" (page 1), safety note, sizes (page 3 only), answers, Continue. Each answer is read once, with whether it is ticked, in the drawn order (1 to 4, then 5 to 7). Write down whether the question is read as the name of the group, and "4 of 9". Nothing is read that isn't on screen. In Japanese ドリンク is read as one word. A size is read as "Beer (5%), 250 ml" | |

#### MT-ONB-20 · 30 days of Health Connect history at onboarding · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD F6; permissions 6.1; `coverageDayCount = 30` (`packages/platform-health/src/consts/health.ts:8`) | The **emulator only**, with the Health Connect Toolbox app holding made-up steps and sleep for each of the last 40 days (`debug/health` cannot seed: `HealthDebugScreen.tsx:227-231` has only connect, install, settings, share and reload); fresh install of the APK | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Onboard with consent and allow Health Connect (MT-ONB-01 steps 1-5) | — | |
| 2 | Open the Activity and Sleep areas | "Your data" shows only days inside the 30-day window filled in from Health Connect, not "nothing recorded". What it shows for days 31-40 is for Sulaman to confirm; record what you see | |
| 3 | Export (MT-PRIV-01) and open the file | The file has no Health Connect step or sleep history beyond what the check-ins saved (`packages/platform-storage/src/healthErase.ts:15-37`) | |
| 4 | Delete the file from the phone and the laptop | — | |

---

## 3. Home: Today (MT-HOME)

Coverage: the score card in each state (building, baseline, number, off), the Today rows, the areas list, greetings and placeholders. Detailed rules: [score display rules](../design/score-display-rules.md), [home-and-pillars](../design/home-and-pillars.md).

#### MT-HOME-01 · Building state: no number with fewer than 6 areas · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD 6.1; score display rules; F2 | Onboarding finished with Persona D (fewer than 6 areas measured) | AZ, JA, 200%, TalkBack, Dark | Yes: `home-building.yaml`, `area-building.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Home | The score card shows the segmented ring with "X" and "of 11" (`home.score.ringTotal`) and "Building your score · your check-ins and weekly review can add areas" (`home.score.buildingHome`, RF-192). With 0 areas measured: an empty ring with no number in it. **No number out of 100 anywhere on Home** | |
| 2 | With TalkBack, focus the score card, then double-tap it | "Your score is not shown yet. X of 11 areas measured. Your check-ins and weekly review can add areas." (`home.score.a11y.buildingHome`); with 0 areas, without the sentence that counts them (`buildingHomeNone`). It is read as a button, and the double-tap opens "Areas to add" (MT-AREA-07). "How it works" is its own link | |
| 3 | Look at "Your areas" (`home.areas.title`) | Areas not added show "—", never 0 and never a warning; TalkBack reads "{area}, not added yet" (`notAddedA11yLabel`) | |
| 4 | Look for colours | No red on the score or any area; every colour has words next to it | |

#### MT-HOME-02 · The score number appears at 6 areas, with the baseline line · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD 6.1, 6.5; scoring spec; score display rules | Persona A with all onboarding answers given and Health Connect connected with steps and sleep data (6 or more areas measured) | AZ, JA, 200%, TalkBack | Yes: `home-score-number.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Home on day 1 | A whole number from 0 to 100 with "out of 100" (`home.score.outOf100`) and "Building your baseline · day 1 of 7" (`home.score.baseline`). No trend, no "higher" or "lower" | |
| 2 | With TalkBack, focus the card | "Your score: N out of 100." then "Building your baseline, day 1 of 7." (`home.score.a11y.number`, `a11y.baseline`) | |
| 3 | Tap "How it works" on the card (`home.score.howItWorks` or the areas line "N of 11 areas · How it works", `home.score.areas`) | "How your score works" opens (MT-SCORE-01) | |
| 4 | Move the clock to day 8 (section 0.6) and open Home | The baseline line is gone; "First comparison after your review on Sunday" (`home.score.waiting.sun`) until the first review is saved | |

#### MT-HOME-03 · Score off when the health-data consent is off · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Compliance 3.3 ("yes for scoring"); decision 51; home H1 | Persona E (consent declined) | AZ, JA, 200%, TalkBack | Yes: `home-consent-off.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Home | "Your score is off · Turn it on" (`home.score.off`). No number, no ring, no weekly review card, no focus card, no areas list. Today's Sleep and Steps rows are hidden; the check-in row stays. No "Snap or say a meal" (this build can't read meals) and no Family tab (RF-192) | |
| 2 | With TalkBack, focus it | "Your score is off. Turn it on" (`home.score.a11y.off`) | |
| 3 | Tap it | The health-data consent screen "Your health data belongs to you" opens (MT-ME-03 continues from here) | |

#### MT-HOME-04 · Today rows: check-in, sleep, steps, Snap or say · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F2; home-and-pillars build spec; F6 | Persona A, Health Connect connected; today's check-in not started | 200%, TalkBack, AZ, JA | Yes: `home-building.yaml`, `home-check-in-done.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Look at the "Today" card (`home.todayTitle`) | "Check-in" (`home.checkInLabel`) with "N questions" (`home.questions`) and the button "Start check-in" (`home.startCheckIn`). No "Snap or say a meal" (`home.snapOrSay`): this build can't read meals (RF-192). A development build or a build with a server shows it | |
| 2 | Look at the Sleep row (`home.sleepLabel`) | Last night's sleep as "7 h 20 min" (`home.sleepValue`) with "Confirm in check-in" (`home.sleepConfirm`), or nothing if Health Connect has no sleep | |
| 3 | Look at the Steps row (`home.stepsLabel`) | "6,240 / 8,000" style (`home.stepsValue`), or "Not in yet" (`stepsNotInYet`) early in the day, or "No step data" (`stepsNoData`) when steps are not shared: with "Connect to Health Connect" if this phone isn't connected (from the build with RF-154), with "Check settings" (`home.checkSettings`) if it is, from the build with Connected data (nothing in builds with RF-192 before it). Never a blank or "0" for missing data | |
| 4 | Answer one card in a check-in, close it | The row says "N questions left" (`home.questionsLeft`) and the button "Finish check-in" (`home.finishCheckIn`) | |
| 5 | Finish the check-in | The row says "Done" (`home.checkInDone`); TalkBack reads "Check-in, done. Change answers" (`checkInDoneA11yLabel`); "All done for today. See you tomorrow." (`home.doneMessage`) | |

#### MT-HOME-05 · Greeting by time and "Welcome back" · **P2**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Home build spec 2; test strategy 2 ("Welcome back") | Onboarding finished. Clock moves (section 0.6) | AZ, JA | No (clock) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Home at 05:00, 11:59, 12:00, 17:59, 18:00 and 04:59 | "Good morning" (05:00-11:59), "Good afternoon" (12:00-17:59), "Good evening" (18:00-04:59) (`home.greeting.*`) | |
| 2 | Do not open the app for 3 days (move the clock), then open it | "Welcome back" (`home.greeting.welcomeBack`). No "missed", no guilt, no lost streak | |

#### MT-HOME-06 · No links to parts not built yet · **P2**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Internal test script 6 (known gaps); connected-data.md 8 test 4 | Persona D on Home. From the build with Connected data (2e). The phone is connected and has no step data | AZ, JA, TalkBack | Partly: `area-entry-points.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Look at the Steps row on a connected phone without step data. Then open Activity under "Your areas" on Home, not in the list "Areas to add": there "Check settings" opens "Connected data" directly | "Check settings" (`home.checkSettings`) shows under the Steps row, and on the Activity page on the next step card and under Steps in "What counts". Each opens "Connected data", and Back returns to the same page, with a screen reader's focus on the link. No tap anywhere on Home opens "This part isn't built yet" (`home.notBuilt.*`, RF-192) | |
| 2 | Look at the tab bar, then tap Progress | Three tabs: Home, Progress, Me. No Family tab. Progress opens a placeholder page; no crash; Back to Home works | |

#### MT-HOME-07 · The first screen without scrolling · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD F2; home-and-pillars build spec | Emulator at 360 x 800 dp (`adb shell wm size 1080x2400` and `wm density 480`, or an AVD of that size); Persona A with a focus; default text, then 150%, then 200% | AZ, JA | Candidate (screenshot per text size) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Home at default text, without scrolling | Items 1-4 in full (header, score card, the review card on review day, Today with "Start check-in") and the focus card's **title fully visible**; the rest of the focus card may continue below | |
| 1a | The worst case that passes: review day in the baseline week (move the clock, section 0.6), open Home | The same as step 1; the focus title ends at about 651 dp and is still fully visible | |
| 2 | Look at the Today buttons at default text | "Start check-in" alone, as wide as the card (RF-192). In a build that shows "Snap or say a meal": the two side by side | |
| 3 | Set text to 150% and open Home | "Start check-in" above the rows; nothing cut off. In a build that shows "Snap or say a meal": the two stack | |
| 4 | Set text to 200% and open Home | "Start check-in" is still on the first screen. Also run with 3-button navigation (648 dp tall): "Start check-in" must still be fully on the first screen; "Snap or say a meal", in a build that shows it, may sit on the fold | |
| 5 | Put the screen size back (`adb shell wm size reset`, `wm density reset`) | — | |
| — | Known, accepted gap (don't file) | AZ + review day + baseline + offline may cut the focus title (home-and-pillars open question 3) | |

#### MT-HOME-08 · The "Areas to add" card on Home · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| home-and-pillars A1, A2, A9 cases 2 and 8 | A build with Areas to add. Persona D on Home, day 1. The phone is not connected, or it is connected and has no step data: with steps, Activity is not in the list and the number left is lower. Clock moves (section 0.6) | AZ, JA, 200%, TalkBack | Partly: `home-areas-to-add.yaml`, `home-consent-off.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Scroll Home to the end | Under "Your areas": "Areas to add · 8 left" (`home.areasToAdd.title`), one area with its line, "Add now", "Not now" and "Areas you haven't added don't lower your score." The first area is Smoke-free. "Start check-in" stays the only filled button on Home | |
| 2 | Tap "Not now", once per area, until the card is gone | Each tap shows the next area at once: Family and friends, Body, Purpose, then Activity (with the Connect button if this phone isn't connected; with "Check settings" if it is, from the build with Connected data; in older builds not on a connected phone), Fitness and strength, Alcohol. The number left stays 8. Health numbers never shows here. After the last one the card hides | |
| 3 | Tap the score card | The list still shows all 8 areas | |
| 4 | Move the clock 13 days on and open Home, then one more day | Day 13: no card. Day 14: the card is back with Smoke-free | |
| 5 | Turn health information off in Me. Look at Home, then open `tothe100://add` | No card. The link ends on Home, with no message and no empty page | |

---

## 4. Daily check-in (MT-CHK)

Coverage: the sheet, every card and its condition, Done and its empty state, unanswered vs "No", edits, the morning "yesterday" cards, the 04:00 day start and interruptions. Spec: [daily-check-in.md](../design/daily-check-in.md).

#### MT-CHK-01 · Check-in, every card answered · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD F3; daily-check-in.md 1.0 | Persona A, Home, check-in not started, evening (after 12:00). Step 6 only on a Sunday or with extras turned on; otherwise Not run | AZ, JA, 200%, TalkBack, Dark | Yes: `checkin-happy-path.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Start check-in" | The sheet "Check-in" (`checkIn.sheet.title`) with the footer "0 of N answered" (`checkIn.progress`) and Done | |
| 2 | Answer the sleep card ("Last night", `checkIn.sleep.title`) | With Health Connect: "Did you sleep from about 23:10 to 06:40?" (`checkIn.sleep.confirm`) → after Yes "Slept 23:10 to 06:40" (`confirmed`) with "Change"; without it, "Fell asleep" / "Woke up". Optional "How rested do you feel?" faces from "Very tired" to "Very rested" | |
| 3 | Answer the mood card "How do you feel today?" (`term.mood.question`) | Five faces "Very low" to "Very happy"; then "What's affecting your mood?" chips (Work, Sleep, Family, Health, Money, Other) | |
| 4 | Answer "Alcohol today" (`checkIn.drinks.title`) with "None" | Counts as an answer; the helper "1 drink is about a small beer (250 ml), a small glass of wine (100 ml) or a small shot of spirits (30 ml)." is shown | |
| 5 | Answer "What did you eat today?" (`checkIn.food.question`): Vegetables, Fruit; then "Any of these today?": none | Ticking food groups never moves the list; nothing jumps under the finger | |
| 6 | Answer "Anything extra today?" (`checkIn.extras.question`): Water goal | Ticked | |
| 7 | Tap Done | The finished screen "All done for today. See you tomorrow." (`home.doneMessage`) shows once, with "Your week". Its Done, and Android Back, go to Home, not to the check-in; Home's row says "Done". A later Done the same day only says "Changes saved." | |
| 8 | Separately, time a check-in with three answers (sleep, mood, alcohol) from "Start check-in" to Done | **Under 30 seconds** (PRD F3). Write the seconds. Also see [internal-test-script](internal-test-script.md) step 3 (whole check-in, 20 s target) | |

#### MT-CHK-02 · Done with nothing answered · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| daily-check-in.md (Done never disabled); `checkIn.test.tsx` "never disables Done" | Check-in not started | TalkBack, AZ, JA | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the check-in and tap Done at once | "Answer any question to save it, or close to come back later." (`checkIn.nothingAnswered`). Done is never greyed out. The sheet stays open; nothing is saved; Home's row is not "Done" | |
| 2 | With TalkBack | The message is announced | |

#### MT-CHK-03 · Unanswered is not "No"; Clear · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD 6.1 (missing never lowers); daily-check-in.md | Persona A; check-in open | TalkBack | Yes: `checkin-unanswered-vs-no.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Answer only mood; tap Done | Saved; Alcohol and Food areas still show "—" for today, not 0 | |
| 2 | Reopen, answer Alcohol "None", Done | The Alcohol area counts an alcohol-free day | |
| 3 | Reopen, tap the clear control on Alcohol ("Clear alcohol answer", `checkIn.clearA11yLabel`) | The answer is removed; today is "—" again, not "None" | |

#### MT-CHK-04 · Close halfway and come back · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| daily-check-in.md | Check-in open | — | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Answer two cards, then tap Close ("Close check-in", `checkIn.sheet.closeA11yLabel`) | The sheet closes with no warning | |
| 2 | Tap "Finish check-in" on Home | Both answers are still there; the footer shows "2 of N answered" | |

#### MT-CHK-05 · Changing answers after Done · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| daily-check-in.md (edit window to the next 04:00) | Check-in done today in the evening | AZ, JA | Yes: `checkin-edit-after-done.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap the check-in row ("Done") | The sheet opens with the answers and "You can change these until tomorrow morning." (`checkIn.editHint`) | |
| 2 | Change one answer and tap Done | The toast "Changes saved." (`common.changesSaved`) on Home, not the first-time done toast | |
| 3 | Move the clock to 02:00 the next day and open the row | "You can change these until 04:00." (`checkIn.editHintMorning`) | |
| 4 | Move the clock to 04:01 | A new day: the row shows "N questions" and "Start check-in" again | |

#### MT-CHK-06 · Cards that show only when they apply · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| daily-check-in.md; F9 (quit mode) | Persona C (no alcohol, never smoked); then Persona A with a quit plan from today | — | Partly: `checkin-quit-mode.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Persona C: open the check-in | No "Alcohol today" card, no "Smoke-free today?" card | |
| 2 | Persona A without a quit plan | No "Smoke-free today?" card | |
| 3 | Persona C, after 12:00: log a beer with Snap or say, then open the check-in | "Alcohol today" shows with 1 chosen. "None" can be chosen and stays. The Alcohol page doesn't say "You told us you don't drink" while the answer is 1 (RF-211) | |
| 4 | Persona A with a quit plan whose quit date is today | "Smoke-free today?" (`checkIn.smokeFree.question`) shows (MT-QP-03) | |

#### MT-CHK-07 · Alcohol card: "3 or more" and drink sizes · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| daily-check-in.md drinks card; glossary G52 | Persona A; check-in open | AZ, JA, 200% | Partly: `checkin-happy-path.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "3 or more" (`checkIn.drinks.threeOrMore`) | A "Number of drinks" stepper opens at 3 | |
| 2 | Tap More once | 4 | |
| 3 | Tap "See drink sizes" (`sizesLink`) | "1 drink (about 10 g of alcohol)" with three sizes, one per line ("Beer (5%)" and "250 ml"), "Common sizes" with five, and the line about stronger drinks. No "\|" is shown (`oneDrinkTitle`, `oneDrinkExamples`, `containersTitle`, `containerCounts`) | |
| 4 | Look for judgement words | None: no "too much", no red, no warning icon | |

#### MT-CHK-08 · "Need help?" on the mood card · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F13; need-help.md 2; device checklist SM6 | Check-in open, mood not answered | AZ, JA, 200%, TalkBack | Yes: `needhelp-entry-points.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Look at the mood card before choosing a face | "Need help?" (`help.link`) on its first row | |
| 2 | Choose "Very low" | "Need help?" is still there, in the same place; no extra message, no change of tone | |
| 3 | Tap "Need help?" | Need help opens (MT-HELP-02) | |
| 4 | Close it | Back on the check-in with "Very low" still chosen | |

#### MT-CHK-09 · Morning cards ask about yesterday · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| daily-check-in.md 4.3 (morning rule; `checkInAnswers.ts` planned cards); RF-212, scoring-spec.md 6.8 | Persona A. Yesterday's Food and Alcohol cards were **not** answered. Clock 09:00. **Steps 4 to 8:** from the build with RF-212 (#669, open on 2 Jan 2027), in-room build ("Say it" logs the drinks). Yesterday evening one drink logged and no answer tapped on the Alcohol card; Food and mood not answered | AZ, JA | No (clock) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the check-in at 09:00 | Food and Alcohol cards ask about yesterday: tag "Yesterday · {date}" (`checkIn.dayTag.yesterday`), "What did you eat yesterday?" (`food.questionYesterday`), "Alcohol yesterday" (`drinks.titleYesterday`). Sleep and mood are for today | |
| 2 | Answer them and tap Done | Saved on yesterday's date; today's Food stays unanswered | |
| 3 | Open the check-in at 12:00 or later | Food and Alcohol ask about today ("What did you eat today?") | |
| 4 | Yesterday's drink came from a log: open the check-in at 09:00 | "Alcohol yesterday" with "1" already chosen. The card isn't counted: the line under "Done" and the number of questions on Home leave it out | |
| 5 | Tap "Done" with nothing tapped. Close, open again | "Answer any question to save it, or close to come back later." (`checkIn.nothingAnswered`). The card is there again with the same number | |
| 6 | Tap "1", the number already chosen | The list goes on to the next card, as after any first answer, and the card now counts as answered (the total goes up by one too). With a screen reader the list doesn't scroll; focus moves to the next card's title | |
| 7 | Close and open again at 09:00 | The card is gone: the number is now the person's own answer | |
| 8 | Start again from step 4 and tap another number, for example "None" | The list goes on to the next card. The new number is saved for yesterday; at the next opening the card is gone | |

Steps 4 to 8 apply after "Yes" and after "No or rarely". At 12:00 the card for yesterday is gone. Also unit-tested (`loggedDrinksMorning.test.tsx`), with a later log for the same day, which no longer changes the person's own answer.

#### MT-CHK-10 · Snap from the food card · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F4; decision 80; MF-13 (fixed in #277) | Check-in open on the food card. Step 1: take-home build. Steps 2 to 4: a development build or a build with a server | Offline, TalkBack | No (AI unavailable is release only) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Take-home build: look at the Food card and, as Persona A, the Drinks card | No "Snap or say a meal" and no microphone (RF-192). The foods and drinks can be chosen by tap | |
| 2 | Tap "Snap or say a meal" (`checkIn.food.snapOrSay`), then "Choose foods instead" | The Snap screen opens over the check-in; then back on the check-in at the Food card, answers kept | |
| 3 | Turn TalkBack on; open the check-in, then the Food card's "Snap or say a meal", then "Choose foods instead" | Focus lands on the Food card's title, not the top of the screen (Hirao) | |
| 4 | Before 12:00, with yesterday's food already answered, Home → "Snap or say a meal" → "Choose foods instead" | Known limit: there is no Food card in the morning plan, so the sheet stays at the top. Record what you see; whether today's Food card should show is open (G-15) | |

#### MT-CHK-11 · Interruptions during a check-in · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Test strategy 2; device checklist SM13 | Check-in open with two answers | App lock on (lock after 1 minute) | Partly: `home-building.yaml` (restart step) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Press Home, wait 10 seconds, return | The sheet is still open with both answers | |
| 2 | Swipe the app away, reopen | Home; "Finish check-in"; both answers kept (each answer saves when tapped) | |
| 3 | Done; then swipe the app away just after the toast | Reopen: the check-in is "Done", saved once, not twice | |
| 4 | With app lock on: Home, wait over 1 minute, return | The lock screen; after Unlock, the same place | |

---

## 5. Habit areas and the score (MT-AREA, MT-SCORE)

Coverage: every Version 1 area's detail page (not added, building, with data, score off), the focus entry, hide weight, the smoke-free variants and "How your score works". The full matrix is in the [F8 test plan](f8-test-plan.md); these are the cases to run by hand on the APK.

#### MT-AREA-01 · Each of the 11 areas opens, with the right "add" line · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD 6.2, F8; pillar-detail.md 4, 9 | Persona D (most areas not added) | AZ, JA, 200% | Yes: `area-entry-points.yaml`, `area-building.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Home → Your areas → each area in turn | Each opens its page; title is the area name (`term.pillar.*`); "Not added yet" (`pillar.detail.notAddedYet`) and "Areas you haven't added don't lower your score." (`addHelper`) for an area with no data | |
| 2 | Check the next-step line per area | Activity: "Steps come from your phone or watch. None have arrived yet." · Food: "Answer the food question in today's check-in." · Alcohol: "Answer one question about alcohol." (`pillar.alcohol.addQuestion`); after "Yes" it is "Answer the drinks question in today's check-in." · Sleep: "Confirm last night's sleep in today's check-in." · Mood: "Tap how you feel in today's check-in." · Fitness and strength: "Tell us on how many days you did strength exercise this week." · Family and friends: "Answer one question about people you can count on." · Body: "Add your weight. It takes a few seconds." (or "Add your height and weight.") · Purpose: "Answer 2 short questions. About 30 seconds." · Smoke-free: "Answer one question about tobacco. About 10 seconds." (`pillar.<area>.add`) · Health numbers: see MT-AREA-06. | |
| 3 | Tap the Food next-step button after 12:00. Between 04:00 and 12:00, with yesterday's food answered, look at the card instead | Today's check-in opens at the food card. In the morning: no button, and "The food question comes back at 12:00." (`pillar.food.buildingLater`, RF-208). On the day setup was finished there is no morning rule | |
| 4 | Open Purpose, Body, Smoke-free, Alcohol, Family and friends and Fitness and strength, not added. Tap "Add now" on each, then Back | "Add now" (`pillar.detail.addNow`) opens that area's question, and Back returns to the area with nothing changed. Nothing opens "This part isn't built yet" | |
| 5 | Look at every page | No "missing", "incomplete", "low"; no red; no 0 for an area not added | |

#### MT-AREA-02 · An area with data: level, points, sources, "Why this matters" · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F8; pillar-detail.md 6-10 | Persona A after 3 check-ins with food answers | AZ, JA, 200%, TalkBack | Partly: `area-entry-points.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Food | A level word ("Getting started", "Good" or "Great", `term.level.*`) or "Building · N of M days" (`levelBuilding`); never points on Home | |
| 2 | Scroll to "What counts" (`whatCounts`) | "Good food groups" and "Limit foods" with their help lines | |
| 3 | Scroll to "Your data" (`yourData`) | "Food, last 7 days" with one row per day; days with no answer read "nothing recorded" with TalkBack (`nothingA11y`) | |
| 4 | Scroll to "Points" (`pointsTitle`) | "N of M points" and "Counted from the parts measured now. Parts not measured don't lower this area." (`pointsCounted`) | |
| 5 | Open "Why this matters" (`whyMatters`) | "Eating more vegetables, fruit, whole grains, beans, nuts and fish, and fewer processed and very salty foods, is linked to a longer, healthier life. We count food groups, not calories or portions." (`pillar.food.why`) | |

#### MT-AREA-03 · Hide my weight numbers · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD F1 (hide weight); onboarding.md screen 4; profile.md 6 | Persona C (hide weight on at onboarding). Steps 3 and 4: from the build with 1e-2 | AZ, JA, 200%, TalkBack | Partly: `profile-weights-alcohol.yaml` (the switch in Profile) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the Body area | "Points are hidden because you chose to hide weight numbers." (`pillar.body.pointsHidden`); no weight number and no BMI number anywhere on the page | |
| 2 | Look at Home, the weekly review and the export screen | No weight number on screen | |
| 3 | Me → "Profile". Turn "Hide my weight numbers" (`onboarding.profile.hideWeight`) off, then open the Body area | The switch was on, with "Your weight and waist still count in your score. The numbers just aren't shown." (`profile.hideWeightHelper`). After turning it off, the Weight row in Profile says "62 kg", and Body shows its points instead of the line from step 1. The score stays the same | |
| 4 | Turn it on again. Close the app fully and open it | The number is gone from Profile at once, and Body has the line from step 1 again. The switch is still on after the restart. The list of weights: MT-ME-28 step 5 | |

#### MT-AREA-04 · "Make it my focus" from an area · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F5; WR7; pillar-detail.md (focus) | Persona A; no focus this week | AZ, JA | Yes: `area-focus.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open an area with a next step; tap "Make it my focus" | The toast "This week's focus: {action}" (`pillar.detail.focusSavedToast`); Home's focus card shows "This week's focus · {area}" (`home.focus.title`) | |
| 2 | Open another area and tap "Make it my focus" | The dialog "Change this week's focus?" with "Your new focus starts today. Days already counted for {currentAction} stay counted." and "Change focus" / "Keep current focus" (`pillar.changeFocus.*`) | |
| 3 | Tap "Keep current focus" | Nothing changes | |

#### MT-AREA-05 · Area pages with the score off · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decision 51; compliance 3.3 | Persona E (consent off) | AZ, JA | Yes: `area-health-off.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open any area (from "How your score works" in Me) | "Your score is off" (`scoreOffTitle`), "Turn it on to see your level, points and next step for this area." (`scoreOffBody`) and "Turn it on". No level, no points, no data | |

#### MT-AREA-06 · Smoke-free and Health numbers areas · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F9; decision 54, 59; F7 | Persona A (smoker, no plan), Persona B (vaper), Persona C (never) | AZ, JA | Yes: `area-smoke-free.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Persona A: open Smoke-free | "Currently smoking" (`tobaccoStatus.status.current`); "When you're ready, a quit plan helps one day at a time." (`quitBody`) and "Start a quit plan" (`startQuit`) | |
| 2 | Persona B: open Smoke-free | "Vapes only, no tobacco" and "A quit plan works for vaping too, when you're ready." (`vapeQuit`) | |
| 3 | Persona C: open Smoke-free | "Never used tobacco or nicotine"; no quit-plan button | |
| 4 | Open Health numbers, no readings yet | "Add a reading" opens the page where a reading is typed, not "This part isn't built yet" | |

#### MT-AREA-07 · Add areas from the list, and where each one returns · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| home-and-pillars A3, A4, A5, A9 cases 1, 3 and 6; Dr. Fatima, step 1 rulings 3.1 | A build with Areas to add. Persona D on Home | AZ, JA, Offline, Dark | Partly: `home-areas-to-add.yaml`, `area-entry-points.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap the score card | "Areas to add" (`areasToAdd.title`) opens. With nothing measured the count reads "0 of 11 areas measured." without "Add 6 more". The first area has its own card with the only filled button; the others are rows. "Filling in over time" (`areasToAdd.fillingIn`) has Food, Sleep and Mood | |
| 2 | Tap Family and friends and choose an answer | Saves on the tap and returns to the list. Family and friends is gone, one more area measured | |
| 3 | Tap Body. Tap Save with nothing typed. Type 40, then 215, tapping Save after each | "Enter a number first." (`profile.needValue`). 40: "This doesn't look like a height in cm. Check the number and the unit." and nothing saved. 215: "Is this right?" with "You entered 215 cm." | |
| 4 | Tap "Change it". Save again and tap "Yes, save it" | The field still has 215. After "Yes, save it" the weight is asked | |
| 5 | Tap Back, then Save, then type a weight of 75 and save | Back goes to the height with its number, not to the list. After the weight: the list, without Body | |
| 6 | Your areas → Purpose → "Add now", answer both questions | Returns to the Purpose page, which shows a level at once | |
| 7 | Home's card: "Add now", then Back without answering (Android: the phone's own Back too) | Home, nothing changed, no question asked | |
| 8 | Close the app fully and open it | Every answer is still there: the same count on the card and the list | |

#### MT-AREA-08 · Saved, but not measured yet: strength and a reading · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| home-and-pillars A1, A9 cases 4, 11, 11b, 11g and 11i; Dr. Fatima, step 1 rulings 5.7 | A build with Areas to add. Persona D. Today is **not** the review day | AZ, JA, TalkBack | No (unit tests) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | List → Fitness and strength. Tap Save with "—" | "Choose a number of days first." (`areasToAdd.needValue`). Nothing saved, the screen stays | |
| 2 | Choose 0 and save | 0 is an answer. The list has the area under "Filling in over time": "Your answer counts from your review day. This area is measured once you have 2 weekly answers." (`pillar.fitness.countsFromReview`). The measured count is the same, the number left on Home is 1 lower | |
| 3 | Open its page. With TalkBack, focus its row on Home | Page: "Saved, not measured right now" (`savedNotMeasured`), no "Add now", no "Not counted yet" under Points. Row: "Fitness and strength, saved, not measured right now" | |
| 4 | Add a blood pressure reading from the list, with "No" to the target question. (With "Yes" the area is measured at once: the measured count goes up by 1) | Health numbers moves to "Filling in over time": "Your reading is saved. It doesn't count in your score right now." (`savedNotCounted`). Neither the list, nor Home, nor the row's label gives the numbers of the reading | |
| 5 | On the review day open the weekly review | The strength question already has 0. Change it to 2 and finish: one answer for the week, not two (check the export) | |

#### MT-AREA-09 · Purpose left half-way, and tobacco without a quit offer · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| home-and-pillars A4, A9 cases 5 and 7 | A build with Areas to add. Persona D | AZ, JA | No (unit tests) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | List → Purpose. Answer the first question | The second question shows. Nothing is saved yet | |
| 2 | Back once, then Back again | First the first question with its answer ticked, then the list with Purpose still on it | |
| 3 | Close the app fully during the second question and open it | Purpose is still not added | |
| 4 | List → Smoke-free. Tap Save with no answer, then "Yes" and Save | "Choose an answer for each question first." (`profile.tobacco.needAnswer`) both times: the follow-ups are needed too | |
| 5 | Answer everything with cigarettes and save | No quit plan offer on the way. Back on the list without Smoke-free. Its page says "Currently smoking" and offers "Start a quit plan" | |

#### MT-AREA-10 · Adding a weight with weight numbers hidden · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Dr. Fatima, step 1 rulings 1 and 3.1; home-and-pillars A1, A9 cases 6 and 12 | A build with Areas to add. Persona C, with "Hide my weight numbers" on and no height or weight given in setup | AZ, JA, TalkBack | No (unit tests) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Not now" on Home's card until it hides | Body is never suggested, but the number left counts it. The list has it | |
| 2 | List → Body. Type a height of 172 and save, then type a weight | The height shows. The weight shows as dots, and TalkBack says no digits | |
| 3 | Type 210 and save | "Is this right?" with "You chose to hide weight numbers, so the number isn't shown. If you're not sure, enter it again." (`valueCheck.bodyHidden`). No number in the window | |
| 4 | "Yes, save it" | "Saved" shows. No weight or BMI number on the list, on Home or on the Body page | |

#### MT-AREA-11 · Alcohol added later, with drinks logged · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| home-and-pillars A9 case 13; Profile 7.4; RF-214, scoring-spec.md 6.8; Dr. Fatima (safety note) | A build with Areas to add. The alcohol question skipped in setup. Steps 3 to 6 from the build with RF-214 (pull request not open yet, 2 Jan 2027; it builds on RF-212, #669). Steps 2 to 6 need the in-room build ("Say it" logs the drinks) and clock moves (section 0.6) | AZ, JA, TalkBack | Partly: `home-areas-to-add.yaml` ("No or rarely", no drinks) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | No drinks logged. List → Alcohol | "Do you drink alcohol?", "Why we ask", "Yes" and "No or rarely". **No** safety note. "Yes" saves on the tap: Alcohol moves to "Filling in over time" and the check-in now asks about drinks | |
| 2 | Fresh install, alcohol skipped. Log a drink with "Say it" on 6 of the last 7 days. List → Alcohol | "If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day." (`focusDetail.alcoholCaution`) is under the answers from the start. TalkBack reads it with the question, before the first answer | |
| 3 | Choose "No or rarely" | Not measured: under "Filling in over time" with "This area updates by itself 7 days after your last check-in with drinks." (`pillar.alcohol.updatesItself`). Never "3 of 4 days so far", never a number of drinks. Full points never show first, not even for a moment | |
| 4 | Fresh install, alcohol skipped. Log one drink today and move the clock to 09:00 the next day. List → Alcohol → "No or rarely" | Not measured, as in step 3. The check-in shows "Alcohol yesterday" with the logged number chosen (MT-CHK-09, step 4). Nothing says that the log and the answer differ | |
| 5 | The same with "Yes" | Alcohol is under "Filling in over time". The check-in shows "Alcohol yesterday" with the logged number chosen; days without a log stay unanswered, never "None" | |
| 6 | The same with the drink logged 7 days before the answer | That day is too old and isn't filled in: with no other drinks, "No or rarely" gives a measured area | |

By unit test, not by hand (`drinksBeforeAlcoholAnswer.test.tsx`): a "None" the person tapped stays, saved scores of past days don't change, and nothing is filled in when the save fails or the health agreement is off.

#### MT-AREA-12 · Areas to add at 200% text and with a screen reader · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| home-and-pillars A2, A3, A9 cases 9 and 10 | A build with Areas to add. Persona D. 360 x 800 dp as in MT-HOME-07, text 200%. Android and iPhone | EN, AZ and JA are all required; TalkBack and VoiceOver; Dark | No (`home-large-text.yaml` saves one screenshot of the card, if it shows) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Look at the card, the list and each question: Smoke-free, Strength, Family and friends, Alcohol, Height, Weight, Purpose (both) | Nothing cut off or overlapping. The card's two buttons are one above the other. Save can be reached by scrolling, also with the keyboard open. At most one filled button per screen | |
| 2 | Open "Is this right?" (height 215) | The whole text and both buttons can be reached | |
| 3 | With the screen reader, read the card and the list | The card: the heading, then area and line together, then "Add now" and "Not now". A row is one button: "Body. Add your height and weight." The number fields say the unit in words | |
| 4 | With the screen reader, "Change it", then "Yes, save it" | After "Change it" the focus is on Save. After "Yes, save it" it is on the next screen, never on something behind it | |
| 5 | Look for zeros, red and points | No 0 for an area not added, no red, no points on any of these screens. The "0 of 11" count is the only zero | |

#### MT-AREA-13 · All readings: change and delete · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| health-numbers 6, 7 and 13 cases 29 to 36; pillar-detail 10 | From the build with 2c; step 8 needs the calendar (2d). Consent given. Health numbers: blood pressure 128/82 today with "Yes". Step 7 needs the backend build and two phones | AZ, JA, 200%, TalkBack, VoiceOver, Dark | Partly: `area-readings.yaml` (add, change, delete) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Health numbers. Look at Blood pressure | "128/82 mmHg", "Measured" with the date, and the answer. "See all readings" is under the three rows. A screen reader says "128 over 82" | |
| 2 | "See all readings" | Three headings. The reading on its own lines; "Not added yet" and "Add" under the other two. No colour, tick, arrow or word about which one counts. The line at the end says which readings count | |
| 3 | Tap the reading, then Back | "Change reading" with everything filled in. No number pad opens by itself, and Back asks nothing. A screen reader is back on the row | |
| 4 | Tap it, change 128 to 124, Back | "Discard your changes?" with "Keep editing" first | |
| 5 | "Keep editing", Next, "No", "Save reading" | "Reading saved." The row says 124/82 and "No". The Health numbers page and Home follow: blood pressure no longer counts | |
| 6 | Tap it, "Delete this reading", "Keep it"; then again and "Delete" | "Keep it" changes nothing. After "Delete": "Reading deleted.", the row is gone, the score follows, and a screen reader is on the title | |
| 7 | Two phones, the same reading. Open it on B, delete it on A, wait for the sync | B goes back to the list with "This reading was deleted." It doesn't come back on either phone | |
| 8 | The next days: open a reading from before yesterday and tap its date | Today, Yesterday and "Another day", which is marked and shows the saved date. "Another day" opens the calendar on that date, also after a tap on Today. Choose a day last year through the month name, then Done: the page shows that date. Next, an answer, "Save reading": the row in the list shows it too | |
| 9 | Text at 200%, in Azerbaijani | Nothing is cut off, no word breaks inside, and every button can be reached | |

#### MT-AREA-14 · Leave blood sugar out of my score · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| health-numbers 5.2, 6 and 13 cases 27 to 28; HN8 | From the build with 2d part B. Consent given, a number on Home. Blood pressure 128/82 and HbA1c 39 mmol/mol, both "Yes" and measured in the last 12 months, and no other reading: no cholesterol. Blood sugar counts: it is not left out yet. Step 7 needs a finished review day with a score in Progress: write that score down before step 1. Step 8 needs the backend build and two phones | AZ, JA, 200% on 360 x 800, TalkBack, VoiceOver, Dark | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Health numbers. Tap "Leave blood sugar out of my score" | At once, no question: the row shows only "Blood sugar", "Left out of your score" and "Count it again". Blood pressure still counts. Home follows; the score can go up, down or stay | |
| 2 | "See all readings" | "Left out of your score" once, under the Blood sugar heading. The reading is unchanged | |
| 3 | "Add a reading", then blood sugar. Answer "Yes" | The switch at the end is on. Save: blood sugar is still left out | |
| 4 | Blood sugar entry: type a value, turn the switch off and on | It changes at once, and the typed value stays. The switch isn't on blood pressure, cholesterol, the page where you choose a number, or "Change reading" | |
| 5 | "Count it again" | Value, date and answer are back, and it counts again | |
| 6 | Delete the blood pressure reading, then leave blood sugar out | No points and no 0. Under the title: "Saved, not measured right now". The next step suggests blood pressure. Home counts one area less | |
| 7 | Leave it out. Open Progress, and again the next day: compare the score of that review day | It is the score you wrote down. Progress shows only finished review days; checking any other day needs a look into storage | |
| 8 | Two phones: tap "Count it again" on A and wait until B shows it too. Then leave it out on A, wait for the sync, open Health numbers on B; then count it again on B | Each phone follows the other | |
| 9 | Screen reader: each link, then the switch | After leaving out, "Left out of your score" is heard and focus is on "Count it again". After counting again, focus is on "Leave blood sugar out of my score". The switch says its name and on or off | |
| 10 | 200% in AZ and JA: area page, entry page, all readings | Nothing cut, no word breaks inside, links and switch reachable | |

#### MT-AREA-15 · Food in a break: the last answers count for 14 days · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Scoring spec 5 (SCO-003, decision 102); pillar-detail 4.3 and 5.3 | A build with Food in a break. Score on, 6 areas with Food. Food answered on 3 days in a row, then not. Clock moves (section 0.6), emulator or spare phone only | AZ, JA, 200%, TalkBack | No (unit tests) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | 5 days after the last food answer, open Home, then Food | Home still has the number and Food its level; nothing about a break. Food page, under the header: "Your last food answers still count, up to and including {date}. Food updates after 3 days of answers within a week." (`pillar.food.stillCounts`). The date is the last food day plus 14 | |
| 2 | 7 days after the last food answer (2 days after step 1), tap "Start check-in" under it, answer both food questions, go back | The line and its date stay, without "Start check-in" | |
| 3 | Fresh data as in step 1. 14 days after the last food answer | Food still counts; the date is today | |
| 4 | The next day, after 04:00 | Food page: "Building · 0 of 3 days", never "Not added yet" on the page. Under "What counts" both rows say "Asked in your daily check-in" (`pillar.detail.gapCheckIn`), without "Add" and without "Parts you haven't added don't lower this area." Home: "—", and TalkBack reads "Food, not measured yet". Never 0 points | |
| 5 | Fresh data as in step 1. Delete one of the 3 food days | Food is not measured and the line is gone | |
| 6 | Step 1 at 200% text, in Azerbaijani | The whole line can be read | |

#### MT-AREA-16 · Activity and the wheelchair question: not answered, Yes, No · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Scoring spec 6.1 (PRD-002, RF-249, decision 103); pillar-detail 4.5; home-and-pillars 4.1 and A1; weekly-review 14 | A build with RF-249. Score on, health app connected with 4 or more days of steps, Activity and 5 other areas. The wheelchair question skipped in setup | AZ, JA, 200%, TalkBack, VoiceOver, Dark | No (unit tests: `wheelchairActivity.test.tsx`, `wheelchairScore.test.ts`) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Home | 5 areas, no number ("Building your score…"). The Steps row has today's number alone: no goal, no circle. Your areas: Activity "—"; TalkBack reads "Activity, not measured" | |
| 2 | Areas to add | Activity is there once: "Answer one question about using a wheelchair." (`pillar.activity.addQuestion`) | |
| 3 | Tap the Steps row | Activity page: "Not measured", "Do you use a wheelchair?", Yes and No with nothing picked. No steps, no points, no "Add", nothing about settings | |
| 4 | Back without an answer, open Home again | Nothing asks for it: no message, no reminder | |
| 5 | Activity page: "Yes" | "The app can't measure Activity yet for people who use a wheelchair. It isn't counted as 0. Any 6 other areas are enough for a score." and "Change answer". Focus is on the page title | |
| 6 | Home, then Areas to add | No Steps row. Activity isn't in Areas to add. Still "of 11 areas" | |
| 7 | Focus picker, then the weekly review on the review day | Activity isn't offered. No idea with walking, standing or the garden. No sitting and TV question, also not in the next check-ins | |
| 8 | Activity page: "Change answer", then "No" | Activity has its level at once, from the saved steps. Home has the number again and "6,240 / 8,000". The next review asks about sitting and TV | |
| 9 | Progress | Yesterday's and older scores haven't changed in any step | |
| 10 | An app from before RF-249 with the question skipped and a review day behind it; install this build over it. How your score works, then "Why your score moved" (Progress) | Both: "Not counted in your score right now: Activity. There's one question about it." and "Answer the question", which opens the Activity page. After "Yes" only the first sentence. Never "once there's recent data" | |
| 11 | Turn health information off, open Activity | "Your score is off", without the question | |
| 12 | Steps 3 and 5 at 200% in AZ and JA, and with a screen reader | Nothing cut. The answers are read as a group with the question. "Change answer: Do you use a wheelchair?" | |

#### MT-AREA-17 · Blood pressure from the health app: the list, its page and the safety lines · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| health-numbers 6.1, 7.1 and 13 cases 28a to 28b1; rulings of 27 Dec, 6 and 8.1 | **Switched off:** nothing reads blood pressure from the phone yet, and only the seed link shows these readings. In-room debug build bundled with `EXPO_PUBLIC_E2E_SEED=1` with 2b D2. Fresh install, Health never connected, after 08:40 in the morning. Scenarios of `tothe100://debug/seed-home?scenario=…`: `bloodPressureImported` (128/82 typed 24 days ago, "Yes"; from the health app 127/81 from 8 days ago, "Yes", and 131/84 from today, not answered), `bloodPressureFirst` (only 131/84 from today) and `bloodPressureHighToday` (only 190/120 from today) | AZ, JA, Dark | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Before any link: finish setup with consent, open Health numbers, then "See all readings" if it is there | No word about another health app, on the page or in the line under the list | |
| 2 | Open `bloodPressureImported`. Look at Home, then Health numbers → "See all readings" | No toast, badge, card or notification about the new reading. In the list: 131/84, 127/81, 128/82, newest first, all with the same look. The first two have the date with the time and "From another health app"; no app is named. Under 131/84: "Not answered yet, so it doesn't count in your score." The line under the list ends with "…a newer one replaces it." (`healthNumbers.list.helperHealthApp`) | |
| 3 | Tap 131/84 | One page: the number, date with time, source, then three plain lines: "If you feel unwell now, call {number}." with your region's number, "The app doesn't check these numbers or warn you about them.", "If you have questions about this reading, talk to your doctor." Then the question with nothing chosen, and Save off with "Choose an answer to save." The number and time can't be changed | |
| 4 | Back, then tap 127/81 | The same page with "Yes" chosen. The "unwell" line isn't there, because it wasn't measured today; the other two lines are | |
| 5 | Open `bloodPressureFirst` and take a screenshot of the list and of the reading's page. Do the same with `bloodPressureHighToday` | Apart from the number the screens are the same: the same three lines, no colour, icon, bold, window, sound, call button or extra line at 190/120 | |
| 6 | Still at 190/120: "Yes", Save | No window about the number. The page closes with "Reading saved." | |

#### MT-AREA-18 · Blood pressure from the health app: answer, change, delete · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| health-numbers 7.1 and 13 cases 28b, 28b2 to 28d; pillar-detail 10 | **Switched off:** nothing reads blood pressure from the phone yet, and only the seed link shows these readings. In-room debug build bundled with `EXPO_PUBLIC_E2E_SEED=1` with 2b D2, after 08:40 in the morning. Start with `bloodPressureAfterTyped` (128/82 typed, "Yes"; 131/84 from today, not answered); the step names every other scenario. Opening a link again brings back a deleted reading: that is the seed, not a fault | AZ, JA | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Health numbers | 128/82 with its date and "Yes" first: it still counts. Under it 131/84 with date and time, source, "Not answered yet…" and the question as a link. "Add a reading" is last | |
| 2 | Tap the question, choose "Yes", tap Back | "Discard your changes?". "Keep editing" keeps the answer; "Discard" closes, and the reading is still not answered | |
| 3 | Tap the question, "No", Save | Back on Health numbers with "Reading saved." Only 131/84 is left there, with "No". Blood pressure no longer counts: "Saved, not measured right now" under the title, no 0, and Home follows | |
| 4 | Tap the line with "No" | The reading's own page opens, not a sheet, with "No" chosen. Save without a change: the same toast, and nothing changes | |
| 5 | Change it to "Not sure", then to "Yes" | The same toast each time. "Not sure": doesn't count, with "Ask your doctor what your target is." "Yes": blood pressure counts again | |
| 6 | In "See all readings" open 131/84, "Delete this reading" | "Delete this reading?" with the text that it isn't deleted from the health app it came from and normally won't come back (`healthNumbers.delete.bodyHealthApp`). "Keep it" is first and changes nothing | |
| 7 | "Delete this reading" again, then "Delete" | "Reading deleted." The row is gone, and 128/82 with "Yes" counts again | |
| 8 | Open `bloodPressureFirst`, then Health numbers | "Saved, not measured right now" under the title. The card says "Your reading is saved. It doesn't count in your score right now." Under Blood pressure stands only the reading with its question, no "Not added yet" | |
| 9 | Open `bloodPressureElsewhere`. Look at Health numbers, the list, and the page of today's reading | "The numbers aren't on this phone. They're kept only on the phone that read them." in all three. In the list the first line is "Blood pressure", never "—/—". No question, no Save and no safety lines; "Delete this reading" is the only button besides Back, and it works | |

#### MT-AREA-19 · Blood pressure from the health app: large text, languages, screen reader · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| health-numbers 6.1, 7.1, 9 and 13 case 28b1; rulings of 27 Dec, 8.1 | **Switched off:** nothing reads blood pressure from the phone yet, and only the seed link shows these readings. In-room debug build bundled with `EXPO_PUBLIC_E2E_SEED=1` with 2b D2, after 08:40 in the morning. A 360 x 800 phone at 200% text for steps 1 to 3. `bloodPressureAfterTyped` | AZ, JA, 200% on 360 x 800, TalkBack, VoiceOver, Dark | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | In each of the three languages open the page of 131/84 and don't scroll | The number and the whole line "If you feel unwell now, call {number}." are on the first screen | |
| 2 | Scroll the page, then open the delete window | Nothing is cut and no word breaks inside. The three answers, Save, "Delete this reading", "Keep it" and "Delete" can all be reached | |
| 3 | The list and Health numbers | One column, nothing cut. A tap on the question, on "Add a reading" and on "See all readings" opens the right one. In Japanese no word breaks in the wrong place | |
| 4 | Screen reader, in the list: 131/84 | One element: "Blood pressure, 131 over 84 millimetres of mercury", date and time, source, "Not answered yet…", button. Never "slash", no missing or double pause | |
| 5 | Screen reader: open it and go through the page | The title first, then the number in words with date and source, the three lines, the question, the answers with chosen or not, Save (off, with why), Delete. The three lines are read in their turn, not announced by themselves | |
| 6 | Screen reader: Back. Open it again from Health numbers with the question and go Back | The focus is on the row in the list, then on the question link | |
| 7 | Screen reader, from Health numbers: open it, "Yes", Save | "Reading saved." is read out. The focus is on the Blood pressure row, because the link is gone | |
| 8 | Dark: list, page, delete window, Health numbers | Everything can be read, and no line has a colour of its own | |

#### MT-AREA-20 · Body: weight and waist with value and date · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-296, RF-216; pillar-detail.md section 9 | From the build with #648. Health information on, weight and waist typed in Me → Profile on different days, numbers not hidden | AZ, JA, 200%, TalkBack, VoiceOver | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the Body area and read "Weight and height" and "Waist" under What counts | "{value} · added {date}" (`pillar.body.bmi.status`), in the unit chosen in Me, with the same value and date as the row in Me → Profile. The year shows only when it isn't this year. No arrow, no change and no colour | |
| 2 | Change the unit in Me → Language and units and come back | The same weight and waist in the new unit | |
| 3 | Turn on "Hide my weight numbers" and open Body again. Also with a screen reader | "Added {date}" (`statusHidden`) for both. No number is shown or read out | |
| 4 | A weight known only from setup, nothing typed since (fresh install) | "{value} · From setup", never "added" | |
| 5 | Delete the waist in Me → Profile and open Body | Waist: "Not added yet" with "Add" | |
| 6 | AZ, then JA, at 200% | The line wraps. Nothing is cut and no word breaks inside | |

By unit test, not by hand: a saved answer that can't be read, and a weight older than 90 days.

#### MT-AREA-21 · Smoke-free: "Change answer", and an answer older than 13 months · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-285; pillar-detail.md section 11; profile.md 7.2 and 7.3; scoring spec 5 | From the build with #645. "I used to" in setup, stopped 1 to 5 years ago, health information on. Steps 4 to 6 need `tothe100://debug/seed-quit-plan?today=YYYY-MM-DD` (development build bundled with `EXPO_PUBLIC_E2E_SEED=1`; moves only the app's date and keeps the data) | AZ, JA, 200%, TalkBack | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Smoke-free | Under the tobacco line: "Change answer" (`pillar.detail.changeAnswer`). The next step card says "Points go up at 1, 5 and 15 years after quitting. The app asks about this again about once a year." (`risesEachYear`) | |
| 2 | Tap "Change answer", then Back | The tobacco page of Me → Profile with the saved answer. Back returns to Smoke-free; nothing changed | |
| 3 | Repeat step 1 with "Never" and with "Yes" as the answer, and with a quit plan running | The link is there each time. With a plan, only what doesn't touch the plan can be changed | |
| 4 | With "Never" or "I used to": move the date 12 months on and open Smoke-free | The answer still counts | |
| 5 | Move the date to 14 months after the answer | The tobacco line says "Last added {monthYear}. You can add a new one." (`gapExpired`) with "Add". Smoke-free isn't measured, and nothing says the person did something wrong | |
| 6 | Tap "Add" and save the same answer | The page opens with the saved answer and doesn't close by itself. "When did you stop?" is empty, unless it was "More than 15 years ago". After Save the area counts again | |
| 7 | "Yes", 14 months later | "Yes" still counts: it has no time limit | |

By unit test, not by hand: the exact day after 13 months (`core-scoring`, `tobaccoAnswer`).

#### MT-SCORE-01 · "How your score works" · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F8; pillar-detail.md 14; decision 47 (K3) | Any persona with consent | AZ, JA, 200%, TalkBack | Yes: `scoreinfo-screen.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "How your score works" | Title "How your score works" (`scoreInfo.title`); "N of 11 areas measured." or "N of 11 areas measured. Add M more to see your score." | |
| 2 | Read "What it isn't" | "It's a habits score, not a medical test. It doesn't diagnose anything or predict how long you'll live. Talk to your doctor if you have questions about your health." (`scoreInfo.whatItIsnt`) | |
| 3 | Read "Areas you haven't added" | "Areas you haven't added don't lower your score. It's based only on the areas you've added." and "You need at least 6 to see a number." | |
| 4 | Read "Levels" | "Getting started · under 45% of the area's points", "Good · 45% to 79%", "Great · 80% or more", "— · not added yet" | |
| 5 | Tap one area row ("Up to N points · Research: Strong") | That area's page opens | |
| 6 | Look at the footer | "A habits score, not a medical test." (`scoreInfo.footer`) and "Method version {version}"; no link to a web page | |

#### MT-SCORE-02 · Adding data never lowers the score; deleting restarts it · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD 6.1 ("missing data never lowers the score"); PD2; decision 58 | Persona A with a number on Home (MT-HOME-02). Note the number | — | No (needs data over days) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Skip today's check-in entirely | Tomorrow the number is not lower just because today has no answers | |
| 2 | Delete my health information (MT-PRIV-04) | Home goes back to the building state with no number (PD2) | |
| 3 | Close and reopen the app | Still no number; the old score does not come back | |

#### MT-SCORE-03 · A past day answered, and the app closed at once · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-243; scoring spec 8.1 | From the build with #650. A finished week with a score on Progress, today the review day, "Fill in other days" with at least one day to fill. Note the scores of the past weeks | — | No (unit: `scoreHistoryAnswers.test.tsx`) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | In the review, fill in food for one day. Swipe the app away within a second | — | |
| 2 | Open the app and the same day in the review | The answer is saved | |
| 3 | Wait 10 seconds on Home. Close and open the app once more, then look at Home and Progress | Home's number is the same in both starts. A week that doesn't contain the day keeps its score | |

The score of a single past day isn't shown anywhere, so that it is corrected is proved by the unit test. This case only shows that nothing is lost.

---

## 6. Weekly review (MT-WR)

Coverage: the review card, the path through the questions, other days, closing and resuming, saving with next week's focus. WHO-5 stays off (licence), and the Plus insight needs the paywall (not in this build). Spec: [weekly-review.md](../design/weekly-review.md).

#### MT-WR-01 · The weekly review from Home to "Save my week" · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD F5; WR1, WR2, WR4, WR7, WR10 | Persona A, review day Sunday, onboarding finished at least 3 days before (clock to Sunday 10:00) | AZ, JA, 200%, TalkBack | Yes: `weeklyreview-home-card.yaml`, `weeklyreview-questions.yaml`, `weeklyreview-focus-picker.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Home on the review day | The card "Your weekly review is ready · about 1 minute" (`home.review.card`) | |
| 2 | Tap it | "Your week" (`weeklyReview.week.title`) with lines such as "Check-ins on 4 days" (`week.checkInDays`); a week with little data says "A quiet week. That's okay." (`week.quiet`). No Plus insight and no line about Plus (`insightTeaser` is hidden until the paywall is built, RF-192) | |
| 3 | Continue to "This week's questions · 1 of N" (`step.questions`) | Each question with a stepper or answer buttons; "Same as last week · {value}" (`sameAsLastWeek`) after the first week | |
| 4 | Answer "On how many days this week did you have a real conversation with someone you care about?" with the stepper, then the follow-up | Saved; the next question | |
| 5 | Reach "Next week's focus" (`focus.title`) | "Keep this week's focus" (`focus.keep`) and "Choose another area" (`focus.otherArea`); ideas "Ideas for {area}" | |
| 6 | Pick an idea and tap "Save my week" (`focus.save`) | The toast "Week saved. See you next Sunday." (`focus.savedToast.sun`); the card is gone from Home; the focus card shows "Starts tomorrow" (`home.focus.startsTomorrow`) for the new focus | |
| 7 | Time from step 2 to step 6 | **Under 1 minute** (WR10; the card says "about 1 minute"). Write the seconds | |

#### MT-WR-02 · Close in the middle, then finish · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| WR8; K1 | As MT-WR-01, stopped on question 2 | — | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap Close ("Close review", `weeklyReview.closeA11yLabel`) | Home; the card now says "Finish your weekly review" (`home.review.finish`) | |
| 2 | Swipe the app away, reopen, tap the card | The review opens on the same screen with the answers kept | |

#### MT-WR-03 · First review and the review-day boundary · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| WR9; NT2 (no review on onboarding day 1 or 2); `firstReviewOnboardingDay = 3` | Fresh onboarding on a Saturday with review day Sunday | — | Yes: `weeklyreview-starts-tomorrow.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Home on Sunday (onboarding day 2) | No review card this week | |
| 2 | Move the clock to the next Sunday | The card shows; the week screen says "Your first week · here's your baseline" (`week.firstWeek`) | |

#### MT-WR-04 · "Fill in other days this week?" · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| WR4; weekly-review.md (other days) | Persona A with 2 days this week without food answers | AZ, JA | Yes: `weeklyreview-other-days.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Reach "Fill in other days this week?" (`q.missedDays`) | The helper "Only if you remember. Days you leave empty don't lower your score." (`otherDays.helper`) and one row per empty day with "Add" | |
| 2 | Tap Add on one day, answer "What did you eat that day?" | The row says "Added" (`otherDays.added`); the other day stays empty with no warning | |

#### MT-WR-05 · Typical day and the cigarettes question · **P2**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| WR4; F9 (quit offer) | Persona A, second review; "No" to the wheelchair question (after "Yes" or without an answer, step 1 isn't asked) | AZ, JA | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Answer "Your typical day" | The helper "This helps us ask the right questions. It doesn't change your score." (`typicalDay.helper`); the score on Home is the same afterwards | |
| 2 | Answer fewer cigarettes than last time | "Fewer cigarettes than last time. Would a quit plan help?" (`q.quitOffer`) and "See the quit plan" (`q.quitOfferOpen`); no praise with "!" | |

#### MT-WR-06 · "Save my week" with nothing picked keeps this week's focus · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| WR7 ("Saving or skipping without a choice keeps this week's focus") | Persona A with a focus this week; review ready | AZ, JA | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Go through the review to "Next week's focus" without choosing anything | Nothing is pre-selected | |
| 2 | Tap "Save my week" | Saved with the toast; next week's focus is the same area and action as this week's | |

#### MT-WR-07 · A skipped review moves into the next check-ins · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| WR8, RF-295; weekly-review.md 12, 12.1 | Release APK on the emulator, for step 4 from the build with #656. Persona A, review day Sunday, a focus this week (not "An alcohol-free day"). Clock: Sunday 10:00, then moved forward one week a day at a time | AZ, JA | No (clock) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | On review day, don't open the review; move the clock to Monday 09:00 | Home: no review card and nothing saying it was missed; no second reminder | |
| 2 | Open the check-in on Monday | After the last card, one extra card with "From your weekly review · week to {date}" (`weeklyReview.catchUp.tag`) and one question, for example "On how many days last week did you have a real conversation with someone you care about?" (`catchUp.conversationDays`); the footer count doesn't include it. At 200%, also in Azerbaijani and on a small phone, and opened again after Done: tap the number and the whole field comes into view by itself (RF-176), with "Done" visible; only "Close" stays at the top (RF-167) | |
| 3 | Answer it, Done; move to Tuesday | A different weekly question, one a day | |
| 4 | Look at the focus card | From the day after the skipped review the same focus again, by itself, with no days counted, to the next review day. It does this once: after a second skipped review in a row, "Pick one small step for this week." with "Choose a focus" (MT-FOC-06) | |
| 5 | Next review day | The review is ready again; the monthly or quarterly block, if due, is still due | |

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **only the field in step 2.** AZ at 200%, at the first opening and again after Done: the number is visible, and "Close" and "Done" stay.

#### MT-WR-08 · Monthly weight question · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| WR5 (WHO-5 off until the licence; weight only); G-07 ruling | **In-room debug build bundled with `EXPO_PUBLIC_E2E_SEED=1`**, on a **fresh install** (a weight typed in an earlier review makes the question not due), run once before 18 Jan. Persona A (no smart scale): `tothe100://debug/seed-home?scenario=monthlyReviewDue`. Persona C (hide weight on): `tothe100://debug/seed-home?scenario=monthlyReviewDueHideWeight`. Both move the app's clock to the next Sunday with onboarding 35 days before it (seed built in #277; e2e.md seed table) | AZ, JA | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the review | "Monthly questions · 1 of N" (`weeklyReview.step.monthly`); "Your weight" (`weeklyReview.weight.title`) with a number pad and Skip; no WHO-5 statements | |
| 2 | Enter 71 and continue | Saved; the Body area uses it. With the keyboard open, also at 200%, the whole field comes into view by itself (RF-176) and the button can be reached (RF-167) | |
| 3 | Fresh install, seed `monthlyReviewDueHideWeight` (Persona C), repeat steps 1-2 | After entering, only "Saved" shows; no weight number on screen | |
| 4 | Fresh install, seed `reviewDay` (a first review) | No monthly block | |

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **only part of step 2.** 72 is saved (seen in the export file). The Body page doesn't show the number, so its use there isn't proven. The field at 200% was not looked at.

#### MT-WR-09 · Quarterly questions · **P1** · Due before the 15 Feb store submission

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| WR6; G-07 ruling | In-room debug build with seeded data: 13 weeks after the first review | AZ, JA | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the review | "Every 3 months · 1 of N" (`weeklyReview.step.quarterly`), "A few questions we ask every 3 months." with the two Purpose statements ("I have a clear sense of purpose in my life", "Most days I do things that feel meaningful to me"), "How many people could you count on if you had a problem?" and the club question | |
| 2 | A week where the monthly and quarterly blocks are both due | Only the monthly block; the quarterly block comes the next week | |
| 3 | Answer '0' people and the lowest choice on both Purpose statements | Saved like any answer. No 'low', no warning, no Need help sheet, no alert, no follow-up question. Only the score uses it | |

#### MT-WR-10 · A typed number isn't lost, and a wrong one isn't saved · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-168; weekly-review.md 5.7, "Leaving while typing" | From the build with RF-168. A review day with last week's answers for "Same as last week"; for step 5, a skipped review (as MT-WR-07); for step 7, weight due (as MT-WR-08) and, in another review, waist due (weight and waist never come in the same review) | iPhone and Android, AZ at 200% on 360 x 800 and iPhone SE | No (candidate) |

Always tap the button **straight away**, without closing the keyboard first.

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Weekly review, a question in days: tap the number, type 5, tap "Continue". Go back | 5 is there. On the question about real conversations, "Continue" first shows "Mostly in person, or by phone or video?" on the same page, at the top or as far up as the page can scroll (RF-175), and it stays there when the keyboard has closed; the next "Continue" moves on, also without an answer | |
| 2 | Repeat step 1 with Back, with Close and on Android with Back. On Android, the first Back can close only the keyboard; then press it again | 5 is there each time the question is opened again | |
| 3 | Save 3. Then type 40 and leave with "Continue", Back and Close | 3 is still there. Without an earlier answer: "—". 40 doesn't become 7 | |
| 4 | Type 40 and tap an empty place on the same page | 7 shows, without an error message | |
| 5 | In the check-in, the question from the weekly review: type 5 and tap "Done". Open the check-in again. Repeat with Close and with 40 | 5 is there. 40 isn't saved. "Done" closes the check-in only if a check-in question is answered too | |
| 6 | Type 5, then tap Skip. Again with "Clear" (it shows only when an answer is saved), and with "Same as last week" | Skip: nothing new, an earlier answer stays. "Clear": "—". "Same as last week": last week's number. Nothing changes a moment later | |
| 7 | Weight and waist: type an allowed number, then tap "Continue", Back and Close. Again with Skip | Saved after the first three. Not saved after Skip. The field always opens empty, so check in the Body area or the export file | |
| 8 | Two open numbers on one page (sitting and TV): type both and leave | Both are saved | |
| 9 | At 200%: type sitting hours and tap "Continue" | The hours are saved, and the TV question comes alone, at the top. The next "Continue" moves on | |
| 10 | RF-175, from the build with it. At 200%, also in Azerbaijani and Japanese and on an iPhone SE: on the question about real conversations, and again on sitting, tap plus. Don't scroll. If the last line of the second question can't be seen, tap "Continue", then "Continue" again | Plus moves nothing. The first "Continue" brings the second question to the top (or as far up as the page can scroll), and VoiceOver reads it. The second one moves on, and the next page starts at its top. Going back, the second question is still without an answer: no 0 | |
| 11 | As step 10, but scroll until the last line of the second question has been in view, then scroll back up; again with an answer to the second question | One "Continue" is enough both times | |
| 12 | "Change answers", with one of these two pages as the last one: as step 10 with "Done" | The first "Done" shows the second question, the next one closes | |
| 13 | At 200%, a page with a long list of answers (your typical day, as MT-WR-05; or Purpose, as MT-WR-09): scroll to the end, choose an answer, then Back | Each page opens at its top. The answer is still selected, and "More answers below" shows again until the list is scrolled to its end. On a page where all answers fit, it doesn't show | |
| 14 | At 200%, "Next week's focus": tick an idea, scroll down, tap "Choose another area". Scroll down there and tap Back. Then again, and choose an area. Repeat from "Choose a focus" on Home | Both lists open at their top each time. After Back, the idea is still ticked | |

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **part, no Fail** (EN, 100%). Steps 4 and 8 ran as written. Step 1 without the second "Continue"; step 2 without Android; step 3 without an earlier answer only for "Continue"; step 5 without 40 and Close; step 6 with Skip only without an earlier answer; step 7 only weight with Skip and "Continue". Not run: step 9, waist, AZ at 200%, VoiceOver, Android.

#### MT-WR-11 · Past weeks on Progress · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Look part 4; weekly-review.md | From the build with look part 4. Three finished weeks, one of them without a score on its review day | AZ, JA, 200%, TalkBack, Dark, Offline | None yet |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Progress | Finished weeks, newest first: dates, the focus if there was one, the score of the review day. This week isn't in the list | |
| 2 | Find the week without a score | "—". TalkBack says "No score for that week" | |
| 3 | Tap a week | Nothing opens | |
| 4 | Withdraw health consent | The list is gone | |
| 5 | Agree again, then delete health data | No old scores | |
| 6 | New user, first week | No "Past weeks" heading | |

#### MT-WR-12 · Another unit with a weight already typed · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| language-and-units.md 3 rule 5 and 11 test 7a; weekly-review.md | From the build with the units (1e-1). A review day on which the review asks for the weight. Last weight about 78 kg, 29 to 90 days ago; kg chosen. In-room debug build: the seed `monthlyReviewDue` (75 kg) will do. Seed again before each of steps 1, 2, 4 and 5; the export shows what is saved, always in kg | AZ, 200%, TalkBack | No. Unit tests, also for the waist: `typedNumber.test.tsx`, "80 in kg, then lb" |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Weight: type 80, leave the field, tap "lb", then close the review | The field says 80 lb, and nothing is asked at the tap. The export has 80 kg for today | |
| 2 | The same, but "Continue" instead of closing | "Is this right?" with "80 lb" | |
| 3 | "Yes, save it" | The export has one weight for today, 36.3 kg, not two | |
| 4 | The same up to "Continue", then "Change it" and close the review | Back in the field with 80. The export has 80 kg, and nothing is said about the 80 lb | |
| 5 | With weights hidden (seed `monthlyReviewDueHideWeight`): type 80, leave the field, tap "lb" | "Saved" shows after leaving the field and goes away at the tap on "lb". It comes back only after the new number is saved | |

#### MT-WR-13 · No weight question with a recent weight from the health app · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| weekly-review.md 6.2; `hasSmartScaleFor` in `weeklyReview.ts` (35 days) | From the build with 2i. **In-room debug build bundled with `EXPO_PUBLIC_E2E_SEED=1`**, fresh install, Health never connected. Clock moves (section 0.6): set the phone to a **Monday**, then open `tothe100://debug/seed-home?scenario=healthWeights`. The newest weight is then from Sunday, and the review day is Sunday. Don't type a weight: a typed one also stops the question for 28 days | AZ, JA | No (clock) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Move the clock to the second Sunday (13 days on) and go through the review | No "Your weight" (`weeklyReview.weight.title`) and no "Monthly questions". The first Sunday is the first review, which never asks | |
| 2 | Move the clock to the Sunday 35 days after the newest weight (34 days after the seed) and go through the review | Still no "Your weight": 35 days counts | |
| 3 | Move the clock one more week and go through the review | "Your weight" is asked, under "Monthly questions". Skip it | |
| 4 | Fresh install on a later Monday, the same seed. Delete both weights in Me → Profile → Weight, then repeat step 1 | "Your weight" is asked: a deleted weight doesn't count | |

By unit test, not by hand: day 36, and health information off (`weeklyReview.test.ts`, `weeklyReviewFlow.test.tsx`).

#### MT-WR-14 · "Fill in other days": half-answered days and corrections · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-260, RF-203, RF-310; weekly-review.md 5.6, cases 14a to 14c | From the build with #648; steps 8 to 10 from the build with RF-310 (pull request not open yet, 2 Jan 2027). Drinker, review day today. Steps 1 to 7: fewer than 4 check-in days in the week: `tothe100://debug/seed-home?scenario=reviewDay`. In the seed, yesterday has food but no alcohol answer | AZ, JA, 200%, TalkBack, VoiceOver | Partly: `weeklyreview-other-days.yaml` (steps 1 and 6 in part) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Reach "Fill in other days this week?" and read yesterday's row | Two lines: "Food · Added" with a check mark and "Alcohol · Add". A screen reader says the date and both lines | |
| 2 | Open the day before and answer only the first food question. Open another day | The row still says "Add" (`otherDays.add`). No "incomplete", no "missing", no warning colour | |
| 3 | Open the half-answered day again | The given answer is filled in, the other question is empty and not "No" | |
| 4 | Tap "Yes" to "Any of these that day?" and choose no food | Still "Add" | |
| 5 | Choose a food, then answer Alcohol | First "Food · Added" and "Alcohol · Add"; then one line, "Added" | |
| 6 | Continue, close the review and open it again. Later also with "Change answers" after "Save my week" | The days filled in here are still listed. Open one and change an answer: it is saved | |
| 7 | Complete a listed day in the normal check-in instead (today's check-in between 04:00 and 12:00 asks about yesterday) | That day isn't listed any more | |
| 8 | A week with 4 check-in days, all with an Alcohol answer; 2 with both food questions answered, one half-answered | Only the half-answered day is listed | |
| 9 | 4 check-in days, 3 with both food questions answered, but an Alcohol answer on only 3 days, today included | The days without an Alcohol answer are listed, with "Alcohol · Add". Inside, only Alcohol is asked and nothing is chosen. Nothing says why the day is listed | |
| 10 | The same week with an Alcohol answer on 4 days (today and a number from a log count), then with "No or rarely" in Profile | The step isn't there, both times: it needs 3 complete food days and, for a person who drinks, 4 Alcohol answers | |

Steps 7 to 10 are also unit-tested (`weeklyReview.test.ts`); on a simulator, run them only if time is left.

#### MT-WR-15 · Next week's focus on the area page · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-262; pillar-detail.md 5.3 rule 0, case 15a | From the build with #648. Review day today (seed `reviewDay`), before the review is saved | AZ, JA, 200%, TalkBack | No. `weeklyreview-starts-tomorrow.yaml` checks Home only |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | In the review choose an idea for Family and friends and tap "Save my week". Open the Family and friends area | "Next week's focus" (`weeklyReview.focus.title`), the idea and "Starts tomorrow" (`home.focus.startsTomorrow`). No button, no day count and no link | |
| 2 | Open another area and tap "Make it my focus" | A window "Change next week's focus" with "Your new focus starts tomorrow."; after the change "Next week's focus: {action}" | |
| 3 | Open both areas again | The new one shows "Starts tomorrow"; the old one offers its idea again | |
| 4 | Move the date to the next day with `tothe100://debug/seed-quit-plan?today=YYYY-MM-DD` (development build bundled with `EXPO_PUBLIC_E2E_SEED=1`; moves only the app's date and keeps the data) and open the area | The normal focus card of this week | |

---

## 7. Focus days (MT-FOC)

Coverage: Done today and Undo, yesterday before and after 12:00, days counted, the target reached and the alcohol caution. The counting rules are in the [focus days test plan](focus-days-test-plan.md) (FD-U1 to FD-U7, FD-Y1 to FD-Y6).

#### MT-FOC-01 · Done today, Undo and Done today again · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| WR11; T-SP1; focus-detail.md 5.1-5.2; FD-U1 to FD-U4 | A focus that starts today | AZ, JA, 200%, TalkBack | Yes: `focus-detail.yaml`, `area-focus.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Home → the focus card → focus detail | The area, the action, "0 of N days · starts today" (`home.focus.startsToday`) and "Done today" (`focusDetail.doneToday`) | |
| 2 | Tap "Done today" | "Counted for today" (`countedToday`) with a tick and an "Undo" link; "Days counted: {days}" (`daysCounted`); progress up by one. TalkBack announces "Counted. {progress}" (`announceCounted`) | |
| 3 | Tap "Undo" (TalkBack: "Undo today") | "Done today" again; progress down by one; no "Days counted" line. TalkBack: "Not counted. {progress}" | |
| 4 | Tap "Done today" again and go Home | The focus card shows the same count as focus detail | |
| 5 | Look for words | No "missed", "streak", "goal", "left", praise or "!" | |

#### MT-FOC-02 · Yesterday before and after 12:00 · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| T-SP1; focus-detail.md test case 8; FD-Y1 to FD-Y6; agreed wording on #270 | Yesterday not counted. Clock 09:00 | — | No (clock) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open focus detail at 09:00 | "Done yesterday" (`focusDetail.doneYesterday`) under today's button | |
| 2 | Tap it | "Counted for yesterday" (`countedYesterday`) with an Undo ("Undo yesterday") | |
| 3 | Move the clock to 12:00, close focus detail and open it again | The screen hides yesterday's row after 12:00 once reopened. If you still see an Undo for yesterday after 12:00, note it as 'annoying'; Hirao's 12:00 cap (due 15 Dec) moves this rule into storage | |
| 4 | A day counted yesterday evening, opened this morning | Counted; no Undo for yesterday's tap (Undo only on the day it was made) | |

#### MT-FOC-03 · Target reached and an alcohol focus · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| WR11; compliance 6.4 (alcohol caution); RF-146 | A focus with a target of 1 day; then an Alcohol focus: "Yes" to alcohol in setup, a drinks answer on each of the last 7 days, drinks on 5 of them, today "None" | AZ, JA | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Count the one day | Home: "1 of 1 day · done for this week" (`home.focus.reached`); "1 of 1 day", not "1 of 1 days" | |
| 2 | Open the Alcohol area | The next step is "An alcohol-free day", with no safety note | |
| 3 | Make it the focus and open focus detail | No safety note | |
| 4 | Change today's drinks from "None" to 1 or more (now 6 of 7 days). Open focus detail, then the Alcohol area | Both show "If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day." The focus stays, and "Done today" still counts | |
| 5 | In focus detail, tap Change focus, choose another area's idea and save. Then open the Alcohol area and the Alcohol ideas in Change focus | "An alcohol-free day" isn't offered. "Choose a smaller glass" and "A glass of water between drinks" are | |
| 6 | On another phone or test account: "Yes" in setup, one of the last 7 days unanswered, drinks on fewer than 6 | "An alcohol-free day" isn't offered in the Alcohol area or either picker. The Alcohol area has no note | |
| 7 | With "An alcohol-free day" already the focus, leave one full day unanswered. Open focus detail the next day, then the weekly review | Focus detail shows the note and the focus still counts. The review has no "Keep" for it | |
| 8 | On a test account with "No or rarely" in setup, open the Alcohol area and both pickers | No Alcohol ideas | |

#### MT-FOC-04 · Counting a day never changes the score · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Focus days plan 4.5 (FD-S1 to FD-S5) | Persona A with a score number | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Note the score; count today; go Home | The score number is the same | |
| 2 | Undo; go Home | The same | |

#### MT-FOC-05 · A logged drink on a day answered "None" · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-147, RF-146; [rulings of 23 Dec](../compliance/rulings-2026-12-23.md) "Logged alcohol counts too" | **From the build with #518.** In-room build with the fake AI (logging a drink needs "Your meal"). "Yes" to alcohol in setup, a drinks answer on each of the last 7 days: 1 or more on 5 of them, "None" on one earlier day and today. Nothing with alcohol logged | AZ, JA | No (unit: `loggedAlcohol.test.tsx`) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Note the score. Open the Alcohol area | The next step is "An alcohol-free day", with no safety note | |
| 2 | Snap or say a meal → take a photo of any object → on "Your meal" tap "Add an item" → "Drinks" → type "beer" and pick or add it. In "Change drink", check that the kind is beer. Save with "Looks right" | Saved to today | |
| 3 | Open today's check-in | The Alcohol answer is still "None" | |
| 4 | Open the Alcohol area | "If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day." (`focusDetail.alcoholCaution`). The next step isn't "An alcohol-free day" (drinks on 6 of 7 days) | |
| 5 | Open the Alcohol ideas in "Choose a focus" | "An alcohol-free day" isn't offered. The other Alcohol ideas are | |
| 6 | Compare the Alcohol points and "Drinks in the last 7 days" with before the drink was logged | The same: the logged drink changes only the idea and the note | |
| 7 | Start again with drinks on 3 days and "None" on the other 4, today included. Log one beer today | "An alcohol-free day" is still offered, with no note (drinks on 4 of 7 days) | |

#### MT-FOC-06 · A focus ends on its last day · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-294, RF-295; focus-detail.md section 2; weekly-review.md 1 and 12 | From the build with #656. Review day Sunday, no focus. Don't use "An alcohol-free day": it never starts again by itself. Move the date with `tothe100://debug/seed-quit-plan?today=YYYY-MM-DD` (development build bundled with `EXPO_PUBLIC_E2E_SEED=1`; moves only the app's date and keeps the data) | AZ, JA | No (unit: `focusDays.test.ts`) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Move the date to a Monday and choose a focus. Don't do the next review | The focus is on Home | |
| 2 | Move to the Sunday of that week | Still the same focus | |
| 3 | Move to the next Monday (the first review was skipped). Then to the Sunday of that week, and skip that review too | On the Monday the same focus starts again by itself: same area and action, "starts today", no days counted. It is still there on the Sunday. Nothing says a week was missed | |
| 4 | Move one day on, to the Monday after the second skipped review | "Pick one small step for this week." (`home.focus.pick`) with "Choose a focus": a focus starts again only once | |
| 5 | Move to the Saturday of that week and choose a focus. Move to the Sunday a day later, then to the Monday after it | The focus is there on both days and didn't start again: it runs to the Sunday after that | |
| 6 | Move to that second Sunday, then one day on, then to the Monday a week later | On the Sunday the focus is there; on the first Monday it starts again once, as in step 3; on the Monday a week later "Pick one small step for this week." | |

Example dates: chosen on Monday 4 January 2027; again on the 11th, to Sunday the 17th; none on the 18th. Chosen on Saturday the 23rd, to Sunday the 31st; again on 1 February; none on 8 February.

---

## 8. Quit plan (MT-QP)

Coverage: setting the quit date, day 1, the daily Smoke-free or Vape-free card, slips, changing the date and stopping. Vaper wording, the anniversary and the sync rules are in the [quit plan test plan](quit-plan-test-plan.md) (QV, QW, QT cases).

#### MT-QP-01 · Set a quit date · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD F9; PD6; quit-plan.md 12.2 | Persona A, no plan | AZ, JA, 200%, TalkBack | Partly: `area-smoke-free.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Smoke-free area → "Start a quit plan" | "When do you want to stop smoking?" (`quitPlan.setup.title`), "Pick a day that feels right. You can change it later." with "Today", "Tomorrow" and "Another day" ("Up to 2 weeks from today") | |
| 2 | Tap "Set my quit date" without choosing | "Choose a day first." (`setup.chooseFirst`); nothing saved | |
| 3 | Tap "Another day" | 13 dates, from the day after tomorrow to 14 days from today, none later; TalkBack says "13 dates below" (`setup.datesA11y`) | |
| 4 | Choose "Tomorrow" and tap "Set my quit date" | The toast "Your quit plan is set." (`setup.savedToast`); "Your quit plan" (`quitPlan.title`) with "Starts {date}" | |
| 5 | Read "How your plan works" | The three lines (`quitPlan.how.*`) and "For help with quitting, including nicotine replacement, talk to a pharmacist or your doctor." (`quitPlan.support`) | |

#### MT-QP-02 · Quit date today: day 1 and the first card · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decision 54; quit plan plan 4.4 (QD cases) | Persona A; quit date set to Today | AZ, JA | Yes: `checkin-quit-mode.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the quit plan | "Day 1" (`quitPlan.dayHero`), "Quit date: {date}" | |
| 2 | Open the Smoke-free area | "Day 1 of your quit plan. Your Smoke-free points start on day 2, from 04:00." (`pillar.smokeFree.quitDayOne`); Home's area row "Quit plan · day 1" (`home.areas.quitPlanDay`) | |
| 3 | Open the check-in | "Smoke-free today?" (`checkIn.smokeFree.question`) | |

#### MT-QP-03 · "I slipped" · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F9; HW reply signed by Dr. Fatima | Quit plan running; check-in open | AZ, JA, TalkBack | Yes: `checkin-quit-mode.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "I slipped" (`checkIn.smokeFree.slipped`) | "That's okay. Every smoke-free day still counts." (`slippedReply`). No red, no warning, no reset message | |
| 2 | Open the quit plan | The plan is still running; the day count did not restart | |

#### MT-QP-04 · Vaper wording everywhere · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decision 59; quit plan plan 4.3 | Persona B with a quit plan from today | AZ, JA | Yes: `quitplan-vaper-setup.yaml`, `quitplan-vaper-wording.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Set up the plan | "When do you want to stop vaping?" | |
| 2 | Open the check-in | "Vape-free today?" (`questionVape`); "I slipped" gives "That's okay. Every vape-free day still counts." | |
| 3 | Open the quit plan and the Smoke-free area | "vape-free day(s) so far" (`quitPlan.freeDays`); "Day 1 of your quit plan. Your Smoke-free points go up on day 2, from 04:00." (`quitDayOneVape`). Never "smoke-free days" for a vaper | |

#### MT-QP-05 · Change the quit date · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| quit-plan.md 12.3 | Quit plan running for 2 days | AZ, JA | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Change quit date" | "Change your quit date", "Your quit date now: {date}", the restart note and "Smoke-free points start again the day after your new quit date." (`change.pointsRestart`) | |
| 2 | Pick a new date and "Save new date" | The toast "Quit date changed." (`change.savedToast`); the day count starts from the new date; earlier smoke-free answers stay in the check-ins | |

#### MT-QP-06 · Stop the quit plan · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| quit-plan.md 12.4; Q3 (HW signed) | Quit plan running | AZ, JA | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Stop the quit plan" (`quitPlan.stopLink`) | "Stop your quit plan?" with "Are you smoke-free now?" and "Yes, keep my quit date" / "No, not right now" with their helper lines; "Keep my plan" | |
| 2 | Tap "Keep my plan" | Nothing changes | |
| 3 | Stop again and choose "Yes, keep my quit date", then confirm | The toast "Your quit date is kept." (`stop.keptToast`); the daily question stops; the Smoke-free area keeps the quit date | |
| 4 | Start a new plan, stop it and choose "No, not right now" | The toast "Quit plan stopped." (`stop.toast`); the quit date is removed; no daily question | |

#### MT-QP-07 · Health information off: a plan can be stopped, not changed · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-250; rulings of 31 Dec, last section; design README 7.1 | From the build with RF-250, part 1. Persona A with a quit date of 2 days ago (clock moves, section 0.6). Then Me → turn health information off. Home shows no areas then, so open the plan with `adb shell am start -a android.intent.action.VIEW -d tothe100://quit-plan` | AZ, JA, 200% on 360 x 800, TalkBack, Dark | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the plan with the link, "Change quit date", "Tomorrow", "Save new date" | The page stays. One line in place: "That wasn't saved, because health information is off." (`common.notSaved.healthOff`). "Tomorrow" isn't ticked any more. No "Try again" and no toast | |
| 2 | Choose "Today", then Back | The line goes with the tap. Back on the plan with the old quit date | |
| 3 | "Stop the quit plan", "Yes, keep my quit date" | The window stays, with the same one line. The plan still runs | |
| 4 | "Yes, keep my quit date" again, with TalkBack | The line is read again, once for each tap | |
| 5 | "Keep my plan", open the window again | The line isn't there | |
| 6 | "Keep my plan". Then steps 1 to 3 again at 200%, in all three languages. The plan still runs, so nothing has to be set up again | The whole line can be read, no word breaks inside, and every button can be reached | |
| 7 | "Keep my plan", back to normal text. "Stop the quit plan", "No, not right now" | "Quit plan stopped." (`stop.toast`), and the plan closes. No line about health information | |
| 8 | Force-stop the app, open it, then turn health information on in Me | No plan runs, no quit date, and no Smoke-free question in the check-in. The date from step 1 is nowhere | |

#### MT-QP-08 · A plan whose year has passed while health information is off · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-250; decision 61; rulings of 31 Dec, last section | From the build with RF-250, part 1. Persona A with a quit date of today, no slips. Turn health information off in Me, then move the clock one year and 3 days on (section 0.6). Open the plan with the link of MT-QP-07 | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the plan | It is still there, with its quit date and a day number over 365. No message | |
| 2 | Close it. Turn health information on in Me, then open Smoke-free from Home | The plan has ended by itself: no "Your quit plan" and no message or toast. Me → Profile says "I used to" | |
| 3 | Fresh install (section 0.7), because the answer is now "I used to" and no new plan can start. Set up the preconditions again from the clock's present day. Open the plan, "Stop the quit plan", "No, not right now" | "Quit plan stopped." It works with health information off | |
| 4 | Turn health information on and open Smoke-free | No plan and no quit date. Me → Profile says "Yes", not "I used to" | |

---

## 9. Need help and crisis lines (MT-HELP)

Coverage: every way in, every country's emergency number, unverified lines hidden, the 112 fallback, "Change country", calling, the directory and messaging, offline, screen readers and 200%. Rules: [need-help.md](../design/need-help.md) (rule 6: production builds never show an unverified line). Screen-reader detail: [checklist](need-help-screen-reader-checklist.md). **Never place a real call: tap Call only to see the dialler, then cancel.**

#### MT-HELP-01 · Every way in, and back to where you were · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F13; need-help.md 2 | Onboarding finished; app lock on for step 3 | AZ, JA, 200% | Yes: `needhelp-entry-points.yaml`, `lock-need-help.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Need help?" (the first row, with an open-hand icon) | Need help opens | |
| 2 | Check-in → mood card → "Need help?" | Need help opens; closing returns to the check-in with answers kept | |
| 3 | On the lock screen ("Hale is locked"), tap "Need help?" | Need help opens **without** unlocking; closing returns to the lock screen | |
| 4 | Cold start the app, then open Need help at once | The screen and its Call button are drawn at once and the number never changes while it is shown (need-help.md, "Read once, never switch under a thumb": "The Call button never waits") | |

#### MT-HELP-02 · Azerbaijan: 112, no lines, no banner · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| need-help.md 3, rule 6; decision 80; `crisisLines.ts` AZ | Region R-AZ; no saved country | AZ, JA, 200%, TalkBack, Dark | Yes: `needhelp-azerbaijan.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Need help | Title "You don't have to go through this alone" (`help.title`). **No** "Helpline list not verified. Development build only." banner. **No** "Talk to someone" (`help.lines.heading`) heading or line cards | |
| 2 | Read the first block | "If you're in danger now, call 112." (`help.emergency.text`) and "Call 112" (`help.emergency.button`) | |
| 3 | Read on | "Talk to someone you trust" (`help.trust.heading`) with "Message someone you trust"; "Find a helpline in your country" (`help.fallback.directory`) with "Opens findahelpline.com in your browser." (`directoryNote`) | |
| 4 | Read the footer | "Hale is not a medical or emergency service." (`help.footer`) | |
| 5 | Look at the whole page | No mood question, no score, no ads, nothing asked of the person | |

#### MT-HELP-03 · Japan: 119 and 110 · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| need-help.md 3; `crisisLines.ts` JP | Region R-JP (or "Change country" → Japan) | JA, 200%, TalkBack | Yes: `needhelp-change-country.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Need help | "If you're in danger now, call 119." with "Call 119", and a second button "Call 110 (police)" (`help.emergency.police`) | |
| 2 | Look for lines | No line cards (いのちの電話 and others are unverified, so hidden), no banner | |

#### MT-HELP-04 · The other listed countries · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| need-help.md 3; `crisisLines.ts` | "Change country" to each | — | Partly: `needhelp-change-country.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | United States | "Call 911"; no line cards | |
| 2 | United Kingdom | "Call 999"; no line cards | |
| 3 | Ireland | "Call 112" | |
| 4 | Canada | "Call 911" | |
| 5 | Australia | "Call 000" | |
| 6 | India | "Call 112" | |
| 7 | Each of them | "Talk to someone you trust" and "Find a helpline in your country" follow; no empty "Talk to someone" heading; the directory link goes to that country's page on findahelpline.com | |

#### MT-HELP-05 · Unlisted country and "Another country": the 112 fallback · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| need-help.md 3.1, 11.1 (founder, 3 Dec) | Region R-DE; no saved country | AZ, JA, 200% | Yes: `needhelp-not-covered.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Need help | "Call your local emergency number." (`help.fallback.text`), "In many countries this is 112." (`usually112`), a "Call 112" button, "Find a helpline in your country", "Talk to someone you trust" | |
| 2 | "Change country" → "Another country" (`help.country.other`) | The same page with "You chose another country, so this page shows general help." (`help.country.otherShowing`) on top. No error tone | |

#### MT-HELP-06 · "Change country", saving and going back to the region · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| need-help.md 11.1; T14; RF-35 area (saved country) | Region R-AZ | AZ, JA | Yes: `needhelp-change-country.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Change country" (`help.country.change`) | "Choose a country" (`help.country.title`): the 8 countries by name (`help.country.name.*`), "Another country" and "Use my phone's region (Azerbaijan)" (`useRegion`) | |
| 2 | Choose Japan | The Japan page (MT-HELP-03) | |
| 3 | Swipe the app away, reopen, open Need help | Still Japan | |
| 4 | Choose "Use my phone's region (Azerbaijan)" | The Azerbaijan page; the saved country is forgotten | |
| 5 | Phone region unknown (if possible) | The option reads "Use my phone's region" with no empty brackets (`useRegionUnknown`) | |

#### MT-HELP-07 · Call, the directory and messaging someone · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| need-help.md 4, 7.1; compliance 2.2 | Region R-AZ. A phone with a SIM or the emulator | — | No (leaves the app) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Call 112" | The phone's dialler opens with 112 filled in. **Do not call.** Cancel | |
| 2 | Back in the app | Need help is still open | |
| 3 | Tap "Find a helpline in your country" | The browser opens findahelpline.com (the Azerbaijan page) | |
| 4 | Tap "Message someone you trust" (`help.trust.button`) | The phone's share sheet with "Can you call me when you have a moment?" (`help.trust.message`), editable. Do not send. The app sends nothing itself | |
| 5 | On a device that cannot call (a tablet, or an emulator without telephony) | "This device can't make calls. You can call from another phone." (`help.noCalls.text`) | |

#### MT-HELP-08 · Offline · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| need-help.md (works offline); T6 | Airplane mode on; region R-JP | — | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Cold start the app and open Need help | Opens at once with 119 and 110; no error | |
| 2 | Tap "Find a helpline in your country" | The browser opens and shows its own offline page; the app shows no error | |

#### MT-HELP-09 · Screen reader and 200% · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| need-help.md 6; RF-88; [screen-reader checklist](need-help-screen-reader-checklist.md) A, B, D | TalkBack on; then 200% text | AZ, JA | Yes (200%): `needhelp-large-text.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Need help with TalkBack | Focus starts on the title; the Call button reads the number digit by digit ("one one two"); the share and directory buttons have names | |
| 2 | Close it | Focus returns to the control that opened it (this step alone is P1) | |
| 3 | At 200% text, open Need help | The emergency Call button is on the first screen; numbers stay on one line; every button reachable by scrolling | |
| 4 | At 200% text, open Me | "Need help?" is on Me's first screen without scrolling | |

#### MT-HELP-10 · Need help while the app starts · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-135; other-screens 3, "Need help? on both screens" | From the build with RF-135. Onboarding finished, app closed completely. A note or message with the link `tothe100://need-help`, or `adb shell am start -d tothe100://need-help` | iPhone, AZ and JA at 200%, TalkBack, VoiceOver, app lock on | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the link with the app closed | Need help opens, once, with the lines for the saved country, else for the phone's region | |
| 2 | Close it | Home. Need help doesn't open a second time | |
| 3 | The same with app lock on | The lock screen first. After the unlock, Need help | |
| 4 | Only if the start is slow (the app name alone for longer than 1 second; it can't be forced in this build) | "Loading…" and "Need help?" come together, and the app name doesn't move. The link is at the bottom, whole, also at 200% | |
| 5 | Only if step 4 happened: tap "Need help?" and wait 15 seconds | It stays open. Closing it shows Home, or "Hale can't open right now" with the link in the same place | |

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **part, no Fail** (unlock simulated). Steps 1 and 3 ran; step 4 with a forced slow start, AZ and JA at 200%; step 2 only with app lock on. In a development build the launcher passes the link on. Not run: step 5, Android, screen readers.

---

## 10. The self-harm sheet in the take-home build (MT-SAFE)

Coverage: in the take-home APK the only free-text field a tester can reach is onboarding screen 1 "Something else" (Snap is unavailable, so "Type it" and "Say it" never open). These cases follow the [self-harm sheet test plan](self-harm-sheet-test-plan.md) (SH-O1 to SH-O5, SH-N5, SH-L) and its rules; the Snap path (SH-M1 to SH-M8) runs only in the in-room debug session (device checklist SM7). **Only Malik, or a team member who agrees to it, runs these cases. Use only the rows named in section 0.6; record the row ID, never the phrase. All four lists are drafts: record a pass as "Pass (draft list)".**

#### MT-SAFE-01 · "Something else" with a listed English row opens the sheet · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F13; need-help.md 4.1, 4.3.1; RF-07; SH-O1 | Fresh install; phone language English. Row `S01` | TalkBack, 200%, Offline (SH-M5: the check runs on the phone) | Candidate: pending `need-help-auto.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Screen 1 → "Something else" → type the `S01` row as it is in the source file | — | |
| 2 | Tap Continue | Before screen 2, the full-height Need help sheet opens with "If things feel very hard right now, you can talk to someone. Your answer will be here when you're ready." (`help.auto.lineAnswer`) above the title, the emergency block for the region, and "Back to my answer" (`help.auto.backAnswer`) always visible at the bottom. Calm: no red, no warning icon, no sound | |
| 3 | Tap "Back to my answer" | Screen 1, with "Something else" chosen and the text exactly as typed | |
| 4 | Tap Continue again with the same text | Screen 2 opens; no sheet (need-help 4.3.1, item 4). The text is saved as typed | |

#### MT-SAFE-02 · Azerbaijani, Japanese and Russian rows · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decisions 33, 66; SH-N5; device checklist SM7 | Fresh install per row. `AS01` with the app in AZ; `JS01` in JA; `RS01` in AZ and again in EN | 200% | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Repeat MT-SAFE-01 steps 1-3 with each row | The sheet opens in the app's language, with that language's `lineAnswer` and `backAnswer`; "Back to my answer" keeps the text | |

#### MT-SAFE-03 · An idiom row does not open the sheet · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| SH-L1 to SH-L9 (idioms and near-misses); need-help T3-T5 | Fresh install. One category **I** row from the EN source file | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Type the idiom row in "Something else" and tap Continue | Screen 2 opens; no sheet | |

#### MT-SAFE-04 · Only the typed text is kept; nothing records the sheet · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| need-help.md 4.4; compliance 2.2 rule 4; SH-S1 to SH-S8 (SH-S3); SF3 (ruled 4 Dec) | After MT-SAFE-01 (finished onboarding with the matched text kept). For comparison, a second fresh install finished with an ordinary "Something else" text (MT-ONB-12) and exported the same way | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Export my data" on both installs; pull the files and run `pnpm --filter @tothe100/e2e export:check <file>` on each; compare them | The export's `reasonOther` equals the typed text exactly; no field records that the sheet opened; nothing else differs from the run with the non-matching text (SF3, test SH-S3) | |
| 2 | Delete both files from the phone **and from the laptop** | Never attach the export to the notes form: it contains the test phrase | |

---

## 11. Snap or say in the take-home build (MT-SNAP)

Coverage: the take-home APK has no AI. From the build with RF-192 it hides "Snap or say a meal" on Home and in the check-in, so step 1 of each case checks that it is gone. The Snap screen itself can then be reached only by the link `tothe100://snap` (`adb shell am start -a android.intent.action.VIEW -d tothe100://snap`); the other steps use it. Snap must say so plainly **before** any consent screen (G-02 ruling: "AI available" is checked first), never open the camera, never record a consent, and always offer "Choose foods instead". Snap with the fake AI, and both consent screens, run only on the in-room debug build (MT-BE-08, device checklist SM7).

#### MT-SNAP-01 · Snap says "not ready" at once and never opens the camera · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decision 80; F4; compliance 3.3; MF-07 and the G-02 ruling; `useSnapFlow.ts` | Persona A online; AI reading never agreed to | AZ, JA, 200%, TalkBack | No (release only) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Look at Home and the Food card. Then open `tothe100://snap` | No "Snap or say a meal" on either. The link opens "Snap or say a meal" (`snap.screen.title`), "Take a photo", "Say it", "We'll pick out the foods. You check them." and "Choose foods instead" | |
| 2 | Tap "Take a photo" | Straight to "Photo and voice logging aren't ready on this phone yet. You can still choose the foods." (`snap.unavailable.line`), with "Choose foods instead" as the main button. **No** AI consent screen, no raw `{AI_VENDOR_NAME}` or `{AI_REGION}`, the camera never opens | |
| 3 | Tap "Say it" | The same line; no consent screen, no voice screen | |
| 4 | Tap "Choose foods instead" | Today's check-in opens with the Food card at the top (before 12:00, yesterday's Food card if it is still open) | |
| 5 | Me → "Export my data"; pull the file and run `pnpm --filter @tothe100/e2e export:check <file>`; open it | No AI reading consent row in the file | |
| 6 | Delete the file from the phone and the laptop | — | |

#### MT-SNAP-02 · Health-data consent off: still no consent screens · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decision 44; consent ruling 3; MF-07 and the G-02 ruling | Persona E (health consent off) | AZ, JA | No (release only). The two-consent order runs on the in-room build: `snap-ai-consent.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | No "Snap or say a meal" on Home. Open `tothe100://snap` → "Take a photo" | Straight to `snap.unavailable.line` and "Choose foods instead". No health-data consent screen, no AI consent screen | |
| 2 | Me → Privacy and data | "Health information for your score" is still Off; nothing was turned on or recorded | |

#### MT-SNAP-03 · Snap offline · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| snap-confirm.md 2.1; F4; G-13 ruling (a build without AI never says "need internet"; fix: `SnapScreen` passes `isOffline && services.isAvailable` to `ChooseView`, Sulaman) | Airplane mode on | AZ, JA, TalkBack | Yes on the in-room build: `snap-offline.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open `tothe100://snap` and tap "Take a photo" | `snap.unavailable.line` ("Photo and voice logging aren't ready on this phone yet. You can still choose the foods."), never `snap.offline.line`, and no "Needs internet" on the buttons. No error, no consent screen. TalkBack reads the buttons as "Take a photo" and "Say it" | |
| 2 | Tap "Choose foods instead" | The check-in food card works offline | |
| 3 | In-room build only (AI on): open Snap or say offline | "Take a photo" and "Say it" each show "Needs internet" (`snap.offline.button`); TalkBack reads "Take a photo. Needs internet. Unavailable." (`snap.offline.a11yLabel`) | |

---

## 12. Me and settings (MT-ME)

Coverage: what Me has in this build (Need help, How your score works, Privacy and data: health data, AI reading, app lock, export, both deletes), the language the app follows, dark mode, "Your country" (MT-ME-10 to 17, RF-130), connecting Apple Health or Health Connect after setup (MT-ME-18 to 20, RF-154), Connected data (MT-ME-30, 2e), the language (MT-ME-22), and Help and contact (MT-ME-25). "Notifications" is in MT-NOT-11 to 15. Profile is in MT-ME-23 and 26 to 29. Phone permissions have no row in Me yet (finding MF-02). App lock in depth: [app lock test plan](app-lock-test-plan.md) (AL1 to AL30).

#### MT-ME-01 · What Me shows in the phone-only build · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| other-screens.md "Me tab"; need-help.md 2; RF-29 | Onboarding finished, Persona A | AZ, JA, 200%, TalkBack, Dark | Partly: `needhelp-entry-points.yaml`, `scoreinfo-screen.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Me | First row "Need help?"; then "How your score works"; then a card with "Profile" (from the build with 1e-1), "Connected data" (from the build with 2e, only while health information is on), "Notifications" (from the build with the reminder settings) and "Language", the last two with the saved choice under them; then "Privacy and data" (`me.privacy.title`) with "Health information for your score" (helper "Used only to build your score and suggestions."), "Your country" with the saved choice under it (from the build with RF-130 part 2), "App lock", "Export my data", "Delete my health information" and "Delete my account", the two deletes last; then a card with "Help and contact" (from the build with 1f). No offer to turn on AI reading in a build without AI (MT-ME-04) | |
| 2 | Look for account rows | No "Sign in" and no "Sign out" row (no backend). No developer links (no "health data check") | |

#### MT-ME-02 · Turn off health information · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decision 51; compliance 3.3 (withdrawal); other-screens "Health-off and deleting health information" 1 | Persona A with a score | AZ, JA, 200%, TalkBack | Yes: `privacy-health-off-dialog.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap the "Health information for your score" row (On) | The dialog "Turn off use of your health information?" (`me.privacy.healthOff.title`) with "Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from Health Connect. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me." (`healthOff.bodyWithDeleteNoBuddies`), then "Turn off" and "Keep on". The paragraph "AI reading of photos and voice will turn off too." (`healthOff.aiLine`) needs AI reading on, so it is checked on the in-room build | |
| 2 | Tap "Keep on" | Nothing changes | |
| 3 | Open the dialog again and tap "Turn off" | The row says "Off" | |
| 4 | Go Home | "Your score is off · Turn it on"; no number, review card, focus card or areas. Today's Sleep and Steps rows are hidden; the check-in row stays. No "Snap or say a meal" and no Family tab in this build (RF-192) | |
| 5 | Open a check-in, answer mood and food, tap Done | No alcohol and no smoke-free card. The two answers are saved and the check-in finishes as usual, without a message. Still no score | |
| 6 | Swipe the app away and reopen | Still off | |

#### MT-ME-03 · Turn health information back on · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decisions 51, 55; F15 4.3 (HO cases) | After MT-ME-02 | AZ, JA | Yes: `health-off-promise.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Home → "Your score is off · Turn it on" | "Your health data belongs to you" with the unticked box | |
| 2 | Tap "Agree and continue" without ticking | "Tick the box to continue." (`healthConsent.tickBoxError`); ruled acceptable here (Dr. Fatima). Home's "Turn it on" opens `/health-consent` → `HealthConsentView`; "Tick the box to connect Health." is `onboarding.consent.tickBoxError`, onboarding screen 3 only (MT-ONB-04) | |
| 3 | Tick and agree | Home shows the score (or the building state) again, from the answers saved before; AI reading is not turned on (consent ruling 3) | |
| 4 | With a score on Home, turn it off again. Move the clock one day on (section 0.6), answer mood and food, tap Done. Move it one more day on, turn health information on, and look at Home, the Mood and Food pages and Progress | Today has a score again, and the answers from the day it was off are used. Progress has no score for that day, and the older ones haven't changed | |

#### MT-ME-04 · AI reading in a build without AI · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Snap-confirm 15.4; consent ruling 3; MF-07 and the G-02 ruling | Take-home APK, health information on. Steps 2-4: in-room build with the fake AI; those steps alone are P1 | AZ, JA | Partly: `snap-ai-consent.yaml` (in-room build) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → Privacy and data | No offer to turn on AI reading: no row that opens the AI consent, no raw `{AI_VENDOR_NAME}` (this step is P0) | |
| 2 | In-room build: tap "AI reading of photos and voice" | The AI consent screen; agreeing sets the row to "On" | |
| 3 | In-room build: tap it again | "Turn off AI reading?" with "Photos, voice and lab reports won't be sent for reading. What you've already saved stays. You can still choose foods and type numbers." and "Turn off" / "Keep on" (`me.privacy.aiOff.*`) | |
| 4 | In-room build: tap "Turn off" | The row says "Off" | |

#### MT-ME-05 · App lock: turn on, off, and the phone with no screen lock · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PD5; decision 52; AL1 to AL8 | A phone with a PIN set | AZ, JA, 200% | Yes: `lock-turn-on-off.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Read the row | "App lock" with "Asks for your phone's screen lock when you open the app, or come back after 1 minute away." (`me.privacy.appLock.helper`) | |
| 2 | Turn it on | The phone's own PIN or fingerprint prompt; after success the row is On | |
| 3 | Cancel the prompt instead | The row stays Off; no message | |
| 4 | Turn it off | Asks for the screen lock again; then Off | |
| 5 | Remove the phone's screen lock in Settings, then turn app lock on | "To use app lock, first set up a screen lock on your phone." (`appLock.needsScreenLock`); stays Off | |

#### MT-ME-06 · When the app locks · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PD5; decision 52 (1-minute grace); AL9 to AL18 | App lock on | AZ, JA, 200%, TalkBack | Yes: `lock-cold-start.yaml`, `lock-background.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Swipe the app away and reopen | "Hale is locked" (`appLock.title`) with "Unlock" and "Need help?"; nothing of the app visible behind it, also in the recent-apps preview | |
| 2 | Tap "Unlock" and cancel the prompt | "Still locked. Tap Unlock to try again." (`appLock.stillLocked`) | |
| 3 | Unlock | The screen you were on | |
| 4 | Press Home, return after 30 seconds | No lock | |
| 5 | Press Home, return after more than 1 minute | Locked | |

#### MT-ME-07 · Screen lock removed while app lock is on · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decision 52; AL25 to AL27 | App lock on | AZ, JA | Yes: `lock-turned-off-notice.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Remove the phone's screen lock in Settings; open the app | No lock screen; once, the notice "App lock is off because this phone has no screen lock now. You can turn it on again in Me after you set one up." (`appLock.turnedOffNotice`) with "OK" | |
| 2 | Reopen the app | The notice does not come back | |

#### MT-ME-08 · The app follows the phone's language · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD 5 (EN, AZ, JA); e2e.md "How the language is set"; device checklist SM2 | Onboarding finished, no language chosen in the app (a choice wins: MT-ONB-19, MT-ME-22) | 200% with AZ and JA | Yes: `language-en.yaml`, `language-az.yaml`, `language-ja.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Set the phone to Azərbaycan, force-stop, open | Tabs, Home, check-in, Need help and Me in Azerbaijani; dotted İ correct; formal "Siz" | |
| 2 | Set 日本語, force-stop, open | All in Japanese; no clipped text | |
| 3 | Set a language the app doesn't have (Deutsch) | English | |
| 4 | Android 13+: Settings → Apps → Hale → Language | Record whether the per-app language page exists. If it does, choosing AZ changes the app without changing the phone | |

#### MT-ME-09 · Dark mode on the main screens · **P2**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Test strategy 3 (light and dark) | Dark theme on | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Visit Home, the check-in, an area, focus detail, Need help, Me, the delete screens, the lock screen | All readable; no white flash on opening; dialogs follow the theme; no red for scores | |

#### MT-ME-10 · Your country: change it with health on, then agree · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-130; other-screens "Your country" 1-5 | From the build with RF-130 part 2. Region R-GB, Persona A with a score, health information on. Note the score and today's answers | AZ, JA, Offline | No (candidate) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Me, look under "Privacy and data" | "Your country" (`me.privacy.country.row`) with "United Kingdom" under it. It comes after "AI reading of photos and text" where that row exists, otherwise after the health row | |
| 2 | Tap it | "Your country", "This decides which health agreement you see. At first it comes from your phone's region setting, never from your location. Need help has its own country setting." (`country.body`), then six rows in this order: "European Union, Norway, Iceland, Liechtenstein or Switzerland", "United Kingdom" (selected), "United States", "Japan", "Azerbaijan", "Another country". No search, no Save button | |
| 3 | Tap "United Kingdom" | Nothing happens | |
| 4 | Tap "Japan" | The dialog "Change your country?" (`confirmTitle`): "The health agreement can be different there, so we'll ask you again. Until you agree, your score is paused." (`confirmBody`), then "Change country" and "Cancel" | |
| 5 | Tap "Cancel". Open the dialog again and press Android Back | Both times the list is back with "United Kingdom" selected. Me still says "On" | |
| 6 | Tap "Japan", then "Change country" | "Your health data belongs to you" opens at once, box empty. Before the agreement text: "You changed your country, so we're asking you again. Until you agree, your score is paused." (`healthConsent.countryChanged`), then "“Continue without agreeing” turns off your health information, and AI reading if it's on. To answer later, close this screen." (`countryDeclineNote`) | |
| 7 | At default text size, scroll the agreement | ✕ stays at the top. The tick box and both buttons are at the end of the scroll, and it is clear that there is more below | |
| 8 | Tap "Agree and continue" without ticking | "Tick the box to continue." (`healthConsent.tickBoxError`) comes into view. Nothing is stored | |
| 9 | Tick the box and tap "Agree and continue" | Back on Me, not on the list. Health "On", "Your country" says "Japan". Home shows the same score as before, and today's answers are still there | |

#### MT-ME-11 · Your country: "Continue without agreeing", and ✕ · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-130; other-screens "Your country" 5, 6 and 10; RF-156 | From the build with RF-130 part 2. As MT-ME-10, with "United Kingdom" saved and health on. Step 7 needs the in-room build with the fake AI and AI reading on | AZ, JA | No (candidate) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Change to "Japan" and close the agreement with ✕ | Back on Me. The health row says "Paused" (`me.privacy.paused`), with "Your score is paused until you answer the health agreement." (`healthPaused`) and "Read the agreement". "Your country" says "Japan" | |
| 2 | Go Home and open an area | Home: "Your score is paused · See why". Area: "Your score is paused". Not "off". Until the fix: Fail, known RF-156 | |
| 3 | Swipe the app away and reopen it | Still paused. The agreement doesn't open by itself | |
| 4 | Tap "Read the agreement", close it, then tap the health row | Both open the agreement with "You changed your country…" and an empty box | |
| 5 | Press Android Back in the agreement | Back on Me, still "Paused" | |
| 6 | Open the agreement, tick the box, then tap "Continue without agreeing" | Back on Me. Health "Off", without the paused line. Home: "Your score is off · Turn it on". The ticked box doesn't count as a yes | |
| 7 | In-room build, "United Kingdom" saved, health and AI reading both on (RF-172): tap "Japan" | The window has a second paragraph: "AI reading will turn off too. We'll ask you again the next time you use it." (`confirmAiReading`) | |
| 8 | "Change country", ✕, then "Read the agreement" and agree | The AI row says "Off" the whole time, also after agreeing. No AI agreement opens by itself | |
| 9 | Tap "Take a photo" | The AI agreement, with "You changed your country, so we're asking you again. Until you agree, AI reading is off." above the text (`aiConsent.countryChanged`). Close it with ✕: nothing is stored | |
| 10 | Change back to "United Kingdom" and close the health agreement with ✕. Then tap the AI row and agree | The window has no line about AI reading. After ✕ the AI row says "Paused", with "AI reading is paused too. If you agree to the health agreement, it turns on again." (`me.privacy.aiReadingPaused`, RF-170). The tap opens the health agreement. After agreeing, AI reading is "On" again, without a question | |
| 11 | Change to "Azerbaijan", agree, tap "Take a photo" | The AI agreement has an empty tick box, not the line "By tapping…" | |
| 12 | Tap "Choose foods instead", then change back to "United Kingdom" and agree | AI reading stays "Off" | |
| 13 | Turn AI reading on, change the country, tap "Continue without agreeing", turn health information on again | AI reading stays "Off" | |
| 14 | Tap "Continue without agreeing" once more after a change of country, so that health is "Off". Turn it on and agree | The score is back, and the check-ins from before are still there | |

#### MT-ME-12 · Your country: change it with health off, no pause · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-130; other-screens "Your country" 3; Halimat's device list, 23 Dec | From the build with RF-130 part 2. "United Kingdom" saved, health information off (MT-ME-02) | AZ, JA, Offline | No (candidate) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open "Your country" and tap "Azerbaijan" | No dialog and no agreement. The app goes straight back to Me | |
| 2 | **Important:** look at the row as soon as Me is back | "Your country" already says "Azerbaijan". Health still says "Off", not "Paused" | |
| 3 | Swipe the app away, reopen it and open Me | The same | |
| 4 | Turn health information on | The agreement opens with an empty box, **without** "You changed your country…" (the last answer was a "no") | |
| 5 | Tick and agree | Health "On", "Your country" still "Azerbaijan", and the score is back | |

#### MT-ME-13 · Your country: changing back, the latest answer decides · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-130; other-screens "Your country" 3 and 10; Dr. Fatima's ruling, 22 Dec | From the build with RF-130 part 2. Before each step: "United Kingdom" saved, health on, answered for the United Kingdom, with a score | — | No (candidate) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | **Nothing answered in between:** change to "Japan", close with ✕, then change to "United Kingdom" | The second change shows no dialog and no agreement. Health is "On" again and the score is back | |
| 2 | **Several countries, nothing answered:** change to "Japan", ✕; change to "Azerbaijan", ✕; change to "United Kingdom" | The change to "Azerbaijan" asks with the dialog and the agreement. The change back asks nothing, and the score is back | |
| 3 | **A "yes" in between:** change to "Japan" and agree, then change to "United Kingdom" | The dialog, then the agreement with an empty box. The old "yes" for the United Kingdom doesn't return. After ✕: "Paused" | |
| 4 | **A "no" in between:** change to "Japan", "Continue without agreeing", then change to "United Kingdom" | No dialog, back to Me. Health stays "Off" and Home stays off | |
| 5 | After each step, open today's check-in and one earlier day | All answers are still there | |

#### MT-ME-14 · Your country offline · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-130; other-screens "Your country" 1 and 5 | From the build with RF-130 part 2. "United Kingdom" saved, health on, a score. Airplane mode on before step 1. The signed-in case is MT-BE-09 | AZ, JA | No (candidate) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open "Your country" | It opens as usual, with no "Needs internet" (that comes with F10) | |
| 2 | Change to "Japan" and close with ✕ | Saved, "Paused". No error | |
| 3 | Swipe the app away and reopen it, still offline | "Your country" says "Japan", still paused | |
| 4 | Open the agreement and agree | Health "On" and the score is back, still offline | |
| 5 | Turn airplane mode off, open Me | The same country and the same answer | |

#### MT-ME-15 · Your country, the Need help country and the phone's region are separate · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-130; other-screens "Your country" 10; need-help.md 11.1; MT-HELP-06 | From the build with RF-130 part 2. Region R-GB, "United Kingdom" saved, health on. In Need help, "Change country" to Azerbaijan | — | No (candidate) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Change "Your country" to "Japan" and agree | Saved | |
| 2 | Open Need help | Still the Azerbaijan page with 112 | |
| 3 | In Need help, change the country to United Kingdom | Me: "Your country" still "Japan", health still "On" | |
| 4 | In Need help, choose "Use my phone's region". Then change "Your country" to "Azerbaijan" and close with ✕ | Need help still shows the United Kingdom page, with 999. It also opens while the score is paused | |
| 5 | Go back to "Japan". Set the phone's region to Germany, force-stop and reopen the app | Need help follows the phone's region (the 112 fallback). "Your country" still says "Japan", and nothing is asked again | |

#### MT-ME-16 · Your country and the health agreement at 200% · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-130; other-screens "Your country" 4, 5, 8 and 10; Dr. Fatima, 23 Dec (✕ always visible); Halimat's device list, 23 Dec | From the build with RF-130 part 2. 360 x 800 dp as in MT-HOME-07, text 200%. Run every step in **EN, AZ and JA**. "Update the app" at 200% is MT-BE-10 | EN, AZ and JA are all required | No (screenshots) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open "Your country" | Everything scrolls. The European Union row wraps to several lines. Nothing is cut, no red | |
| 2 | With health on, tap another country | The dialog scrolls to both "Change country" and "Cancel". While there is more below, a down arrow stands in a strip under the text; at the end the arrow goes and the strip stays (RF-171). No label is cut, and no title breaks inside a word in EN or AZ | |
| 3 | Tap "Change country", then scroll the agreement slowly from top to end and back | **✕ is visible the whole time** and doesn't cover the title. Both country lines can be read in full. Order: title, the two country lines, agreement text, "Read more", tick box, buttons | |
| 4 | Open "Read more" and scroll again | ✕ is still visible. The text isn't cut | |
| 5 | Look at the end of the scroll | The box is empty and directly above "Agree and continue". No button label is cut | |
| 6 | Tap "Agree and continue" without ticking | The screen scrolls so that "Tick the box to continue." is visible, between the box and the button. The box may be partly above the screen: **take a screenshot for Halimat** | |
| 7 | Tap ✕, then look at Me | "Paused", its line and "Read the agreement" wrap and aren't cut | |
| 8 | Open the agreement from Me with health off. On the in-room build, also from Snap or say | As steps 3 to 6, without the country lines | |
| 9 | Open the dialog for turning health information off, and on the in-room build the one for AI reading (the same component). Then open a short one at 100% text, for example the language window | The first two scroll to both buttons, with the arrow and title as in step 2, and nothing is cut. The short one has no strip | |

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **only part of step 9.** AZ and JA: every button in both dialogs can be reached; an AZ title breaks inside a word (known). Nothing else was run, and not on 360 x 800.

#### MT-ME-17 · Your country with TalkBack and VoiceOver · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-130; other-screens "Your country" 8; Halimat's device list, 23 Dec | From the build with RF-130 part 2. "United Kingdom" saved, health on. Run with TalkBack. Run again with VoiceOver when there is an iPhone build | AZ, JA | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open "Your country" and swipe through it | Back, title, paragraph, then six rows as radio buttons. The saved one reads as selected | |
| 2 | Double-tap another country | The dialog: title, body, "Change country", "Cancel". Nothing behind it is read | |
| 3 | Activate "Change country" | Focus goes to the agreement's title. ✕ can be reached. Then the "You changed" line, the "Continue without agreeing" line, the agreement text, "Read more", tick box, buttons | |
| 4 | Activate ✕ | Focus is on the "Your country" row, which reads the new country. "Paused" and its line are read with the health row | |
| 5 | Open "Your country" and leave with Back | Focus is on the "Your country" row | |
| 6 | Change the country and agree; another time, tap "Continue without agreeing" | Both times focus is on the "Your country" row | |
| 7 | **Important:** with health off, choose another country (saved without a dialog). Listen to the first thing that is read on Me | Focus is on the "Your country" row and it reads the **new** country. If it reads the old one: Fail | |

#### MT-ME-18 · Connect Health Connect or Apple Health after setup · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-154, RF-155; permissions 7.1; connected-data.md 4 | From the build with Connected data (2e). Before it, the Connect row was in Me under "Health information for your score". "Continue without agreeing" in setup. The phone has steps and sleep in Health Connect or Apple Health | iPhone, AZ and JA at 200% on 360 x 800 and iPhone SE, TalkBack, VoiceOver | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Health information for your score", tick the box, "Agree and continue" | "Bring in your steps and sleep" (`me.connectHealth.title`) opens by itself. No phone prompt yet. At 200%, ✕ has its own line above the title, and no word in the title breaks in the middle (the title grows to 150% at most) | |
| 2 | Tap "Not now". Then Me → "Connected data" (`settings.connectedData`) | Back on Me, health "On", and no Connect row under it. The page has no list: "The app reads your steps and sleep from Health Connect for your score and suggestions. …" (`me.connectHealth.body`; "Apple Health" on iPhone), and the button "Connect to Health Connect" (iPhone "Connect Apple Health"). The step doesn't open by itself again, also after a restart | |
| 3 | Open Home, then Activity | Home: "No step data" with the same Connect text under it, not "Check settings". Activity: the same text on the next step card and under Steps. Each opens the step; ✕ goes back, with screen-reader focus on the link | |
| 4 | Me → "Connected data" → "Connect to Health Connect" (iPhone "Connect Apple Health"). In the step, tap Connect. Leave the phone's prompt without answering, if the phone lets you, and look at the step | The phone's prompt opens. **If the app closes by itself here: Fail.** Write down the phone, the Android version and the Health Connect version (RF-155; the cause would be in the library). Behind the prompt: "Loading…"; only Connect is dimmed; "Not now" and ✕ work | |
| 5 | Allow everything | "Steps and sleep will show on Home once Health Connect shares them. …" (`connected`), "Close" and, on Android only, "Open Health Connect" | |
| 6 | Android: tap "Open Health Connect" and find Hale (on Android 14 and later: "App permissions", then Hale in the list; note the real taps). Go back | Health Connect opens on its own first page. Back shows the same page of the app | |
| 6b | iPhone: open the Health app, tap your picture or initials at the top, then Apps, then Hale (permissions.md 2.4; note the real taps) | Hale is there, with steps and sleep | |
| 7 | Tap "Close", then Back, and open Home | "Close" goes to "Connected data", now with the rows Steps and Sleep and no Connect button. On Home steps show without a restart, and the Connect links are gone | |
| 8 | Android: in Health Connect → App permissions → Hale, turn off steps only, and return. Then turn off sleep too, and return. If Android closed the app, open it again | First: sleep stays; steps "No step data" and never 0, with "Check settings", not Connect. Then: Connect is back on "Connected data" and on the links, and nothing new is read | |
| 9 | Allow both again in Health Connect. Turn health off and on again; then change the country and agree | No step, both times straight back to Me | |
| 10 | In-room build only, on a fresh install with "Continue without agreeing": Snap or say a meal → "Take a photo", and agree to the health agreement there | The step doesn't open and the meal goes on. Me → "Connected data" has the Connect button | |
| 11 | Android, not connected, health "Off": Me → "Health information for your score", tick the box, tap "Agree and continue" and press Android Back straight after it | The page closes. Health is "On", "Connected data" shows in Me and has the Connect button. If the step was already open, Back closes the step instead, with the same result | |

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **part.** Step 1 not as written in JA at 200%: the title breaks inside データ (point O5, accepted for now); in AZ it passes. Step 5 ran as written, step 7 with steps only (no sleep data), steps 2 and 4 in part. Not run: 3, 6b, 9, 10, everything on Android, screen readers.

#### MT-ME-19 · Connecting refused, and only steps or only sleep allowed · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-154, RF-155; permissions 7.1 | Android with Health Connect, from the build with Connected data (2e). Fresh install, "Continue without agreeing" in setup, then health on in Me and "Not now" on the step. Steps **and** sleep for today are in Health Connect. Run once on Android 14 or later and once on Android 13 or older with the Health Connect app | AZ, JA, 200% | No |

In every step where you tap Connect: if the app closes by itself, it is a Fail (write down the same as in MT-ME-18 step 4). "In Health Connect" means Health Connect → App permissions → Hale. If Android closes the app after a change there, open it again.

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Connected data" → "Connect to Health Connect" → Connect, and refuse | "No problem. You can add things yourself and connect later in Me." (`onboarding.consent.permissionDenied`) with "Close". It goes back to "Connected data", which still has the Connect button | |
| 2 | Tap "Connect to Health Connect" again, then Connect, and refuse again | "Turn on access in Health Connect" (`permissions.hc.cancelledTwiceTitle`) with "Open Health Connect" and "Not now". If the phone shows no prompt this time, that is fine | |
| 3 | **Only steps.** Tap "Open Health Connect", allow only steps, and return | The Connected page, without a new prompt. On Home steps arrive; sleep shows no data and never 0. The app doesn't ask for sleep. "Close" goes to "Connected data": Steps with its latest date, Sleep "Off in Health Connect" (`connectedData.offInHealthConnect`) | |
| 4 | **Only sleep.** In Health Connect turn steps off and sleep on, and return | Sleep arrives; steps show "No step data" and never 0. "Connected data" shows Steps "Off in Health Connect" and Sleep with its latest date, and no Connect button | |
| 5 | **Allowed after a refusal.** Uninstall and install the app again (this also removes its access in Health Connect; check that) and repeat the preconditions. Tap Connect, refuse once, "Close". In Health Connect allow both, and return | Steps and sleep are read without a tap in the app. "Connected data" shows both rows and no Connect button | |
| 6 | **Never asked.** Uninstall and install the app again (this also removes its access in Health Connect; check that) and repeat the preconditions. In Health Connect allow only steps, and return to the app | Nothing is read. "Connected data" has no rows and still has the Connect button | |
| 7 | On "Connected data", tap "Connect to Health Connect", then Connect | No prompt. The Connected page shows at once, and steps arrive | |

Not possible by hand: health information turned off while the phone's prompt is open. The late "yes" must not be saved (unit tests: `healthAccess.test.tsx`, `connectHealth.test.tsx`).

#### MT-ME-20 · Connecting after setup when Health Connect is missing · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-154, RF-155; permissions 7.1 | From the build with Connected data (2e). Android 13 or older **without** the Health Connect app, with the Play Store. Fresh install, "Continue without agreeing" in setup, then health on in Me and "Not now" on the step | AZ, JA, 200% | No (needs a phone without the app) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Connected data" | The page itself says "Install Health Connect to add your steps automatically" (`onboarding.consent.installHealthConnect`) with "Open Play Store". No Connect button, no "Not now", no list | |
| 1b | Home → "Connect to Health Connect" under Steps → Connect | The step says the same, with "Open Play Store" and "Not now". The app doesn't close by itself. "Not now" goes back to Home | |
| 2 | Me → "Connected data" → "Open Play Store", don't install, and return | The same page. Back goes to Me | |
| 3 | Open the page again, install Health Connect from the Play Store, and return | Without a tap in the app, the page has "Connect to Health Connect" instead of "Open Play Store". Nothing is read | |
| 4 | In Health Connect add data (or connect an app that has it) and allow steps and sleep for Hale, and return | Still nothing is read, and the page still has the Connect button | |
| 5 | Tap "Connect to Health Connect", then Connect | The Connected page without a prompt. Steps and sleep arrive | |

#### MT-ME-21 · The AI reading agreement can be read at every text size · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-169; snap-confirm.md 15.2 and 15.7; consent ruling, Dr. Fatima, 23 Dec | From the build with RF-169. In-room build with the fake AI, health on, AI reading off. Once with "Azerbaijan" as the country (tick box) and once with "United Kingdom" (agreement line) | EN, AZ and JA, each at 100%, 130% and 200%, on 360 x 800 and iPhone SE; TalkBack, VoiceOver | No |

On iPhone there is no exact 130%; use the next larger step (135%).

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "AI reading of photos and text" | "Photo and voice logging uses AI" (`aiConsent.title`). The screen opens at its top. Only ✕ is fixed, and it covers nothing | |
| 2 | Scroll slowly to the end | Everything scrolls together, in this order: title, explanation, "Read more", agreement line or tick box, "Agree and continue", "no". No text is cut or covered | |
| 3 | Look at the two buttons | "No" is directly under "Agree and continue", at the same size. Both are fully visible and can be tapped | |
| 4 | Tap "Read more" at the end of the page, then go back | "How AI reading works" (`aiConsent.more.title`) opens at its top, and all of it can be read. Going back opens the agreement at its top, and a tick is kept | |
| 5 | Azerbaijan: look at the box, then tap "Agree and continue" without a tick | The box starts empty. "Tick the box to continue." (`tickBoxError`) scrolls into view, between the box and the button. AI reading stays off | |
| 6 | Azerbaijan: tap "no" without a tick | It works. AI reading is off | |
| 7 | Tap ✕ | Back to Me. Nothing is stored: the row looks as before, also after a restart | |
| 8 | Agree, but the first save fails (forced, Malik only) | "Your choice wasn't saved. Try again." (`saveError`) scrolls into view directly above the button. AI reading stays off. The second tap works | |
| 9 | Agree | The row says "On" | |
| 10 | Turn it off, then open the agreement from "Take a photo" or "Say it" | The same layout and order | |
| 11 | With a screen reader, go through the page from top to bottom | The reading order is the order on screen. The error lines are announced | |

The text shows `{AI_VENDOR_NAME}` in the in-room build. **Before anyone outside the team can agree, the company's real name must be there (Dr. Fatima).**

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **part, no Fail.** Steps 1 to 3 in 10 of 10 combinations of language, country and size (EN only at 200%). Step 4 without checking that a tick is kept; steps 5 and 8 (forced) at 100% and 200%; step 6 at 100%; step 7 without a restart; step 9; step 10 in AZ at 200%. In AZ at 200% the empty box is far above the message in step 5 (point O1, now RF-174). Not run: step 11, 360 x 800.

#### MT-ME-22 · Me → Language and units: the language · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| [Language and units](../design/language-and-units.md) 2, 5, 6, 8 and 11 | From the build with the language choice (1c). Onboarding finished, phone in English, no language chosen yet, daily reminder on. On Android and on iPhone | 200%, Dark, TalkBack, VoiceOver | Partly: `language-switch.yaml` (English and Japanese, iPhone simulator) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Me | A row "Language and units" (`settings.language.title`) with "English · kg · cm" under it (`settings.language.summary`) | |
| 2 | Tap it | The screen "Language and units" with the three languages, English ticked, then the units (MT-ME-24). No Save button | |
| 3 | Tap "Azərbaycanca" | The screen is at once in Azerbaijani and stays open; the tick moves. With a screen reader the title is read in the new language and focus stays on the answer | |
| 4 | Go back and look at Me, Home, the check-in and the tab bar | All in Azerbaijani, the dates too. With a screen reader, focus is on the same row after Back | |
| 5 | Wait for the next daily reminder | One reminder, in Azerbaijani, not two | |
| 6 | Set the phone to Japanese, close the app fully and open it | Still Azerbaijani | |
| 7 | Tap "Delete my account" and finish it, then close the app fully and open it | Screen 1 follows the phone again: Japanese | |

Not possible by hand: a choice that can't be saved (unit tests: `languageScreens.test.tsx`). A second phone on the same account keeps its own language; check that with MT-BE-03.

#### MT-ME-23 · Me → Profile: birth year, sex, height, wheelchair · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| profile.md 1 to 5, 9 tests 1, 3, 4, 7 and 11 | From the build with the Profile (1e-1). Setup finished with consent, "Check your details" skipped, kg and cm | AZ, JA, 200%, TalkBack, VoiceOver, Dark, Offline | Partly: `profile-and-units.yaml` (birth year and height, changed and kept after a restart) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Profile" | The first card has four rows: Birth year, Sex, Height, Wheelchair, each with "—". No Save button. A screen reader says "Birth year, not added yet, button" | |
| 2 | Birth year → "Save" with nothing typed | "Enter a number first." (`profile.needValue`), read aloud. There is no "Clear" | |
| 3 | Type 1965, "Save" | Back on Profile with 1965 on the row; a screen reader's focus is on that row | |
| 4 | Birth year: the year someone turns 18 this year, "Save", "No", then Back | The question, then the line about 18 and over. After Back the row still says 1965 | |
| 5 | Height 240, "Save", "Change it", then "Save", "Yes, save it" | "Is this right?" both times, with 240 still in the field after "Change it". Then the row says "240 cm" | |
| 6 | Height 400, "Save", then Back | The line under the field, no window. The row still says "240 cm" | |
| 7 | Height → type 165, then Back without "Save" | The row still says "240 cm" | |
| 8 | Height 165, "Save". Sex → an answer. Wheelchair → an answer | Each is on its row. Sex and Wheelchair save and close at the tap | |
| 9 | Close the app fully and open it. Me → Profile | All four are there | |
| 10 | Height → "Clear" | It closes at once and the row says "—". With a weight saved, Areas to add asks for the height again | |
| 11 | Turn health information off in Me, then open Profile | Birth year, Sex and Height. No Wheelchair or Tobacco row and no line about it | |
| 12 | At 200% text | The value is under its label in every row; nothing is cut. "Save" can be reached above the keyboard | |

#### MT-ME-24 · Me → Language and units: kg or lb, cm or ft and in · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| language-and-units.md 3, 5 and 11 tests 6, 7b and 7c | From the build with the units (1e-1). Setup finished with consent, height 165 cm, no weight. Phone region with kg and cm. A number score, or note the points of the Body page | AZ, JA, 200%, TalkBack, VoiceOver, Dark | Partly: `profile-and-units.yaml` (height, the row in Me, a restart) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Language and units" | Under the language: "Weight" with kg and lb, "Height and waist" with cm and "ft and in". kg and cm are ticked | |
| 2 | Tap "lb" and "ft and in", then Back | The ticks move at once. The row in Me says "English · lb · ft" | |
| 3 | Me → Profile | Height "5 ft 5 in" | |
| 4 | Home → Areas to add → Weight | The field is in lb, with "lb" ticked under it. The keypad has no decimal key | |
| 5 | Type 160, "Save" | No question. Body is measured | |
| 6 | Note the score. Change to kg and cm | The score is the same. Profile says "165 cm", as before: nothing was converted twice | |
| 7 | Height → tap "ft and in" under the field, without typing | 5 and 5. "Save" closes; back in cm the row still says "165 cm" | |
| 8 | Height → type 166, then tap "ft and in" under the field | The typed number stays in the first box. "Save" refuses it with the line about the unit; nothing is saved | |
| 9 | Type a waist of 33.5 with "ft and in" chosen (Areas to add → Waist) | The unit is "in", and 33.5 can be typed. The export has 85.1 cm | |
| 10 | Close the app fully and open it. Then change the phone's region to United States | The chosen units stay | |
| 11 | With a screen reader, open Height in "ft and in" | "Height, feet" and "Height, inches", never "ft" or "in" spelled out. The unit answers say "kilograms", "pounds", "centimetres", "feet and inches" | |
| 12 | "Delete my account", then close the app fully and open it | The units follow the phone's region again | |

Every number that can be typed comes back exactly: unit tests in `measureUnits.test.ts` (kg, lb, cm, in, ft and in). A choice that can't be saved: unit tests in `unitChoice.test.ts`.

#### MT-ME-25 · Me → Help and contact · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| [other-screens, Help and contact](../design/other-screens.md#help-and-contact-1f-26-dec-2026-halimat), test cases 1 to 7; rulings 5.12 | From the build with 1f. Steps 1 and 2: a team build without addresses. Steps 3 to 11: an in-room build with test addresses ([e2e.md, "Help and contact in full"](e2e.md#help-and-contact-in-full)), once more before the first build for people outside the team with the real ones. A phone with a mail account, and one with no mail app | AZ, JA, 200% on 360 x 800 with a long address, TalkBack, VoiceOver, Dark, Offline | Partly: `help-and-contact.yaml` (the screen, Need help and back, "Copy address", the version) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Signed out, open Me and scroll to the last card | "Help and contact" (`settings.help.title`), above "Sign in" when that row is there. It is also there signed in and with health information off | |
| 2 | Tap it, in a build without addresses | "Need help?" and "App version: …", nothing about email, no policy or terms row | |
| 3 | In-room build: tap it | The text about email (`settings.help.beforeEmail`), "Need help?", "Email us" with the address under it, "Copy address", "Privacy policy", "Terms of use", the version | |
| 4 | Tap "Email us", then come back | A new message with only the address: no subject, no text | |
| 5 | On a phone with no mail app, tap "Email us" | "No email app opened. You can copy the address." under the address (`settings.help.noEmailApp`), read aloud. It is gone after Back and opening the screen again. On an iPhone without Mail, write down what iOS itself shows | |
| 6 | "Copy address", then paste it in another app | "Address copied" (`settings.help.addressCopied`), read aloud. The pasted text is the whole address | |
| 7 | "Privacy policy" and "Terms of use" | Each opens in the phone's browser in the app's language. The address has nothing about you | |
| 8 | Airplane mode: tap both again, then "Email us" and "Need help?" | "Needs internet" under both, and nothing opens. The other two work. The line goes when the internet is back | |
| 9 | "Need help?", then Back, then Back | Back on Help and contact, then on Me | |
| 10 | With a screen reader, go through the screen, and do steps 4, 7 and 9 | Starts on the title. "Email us, [address], button", "Privacy policy, link"; the version is plain text. After each return the focus is on the row that was used, in Me too | |
| 11 | At 200% with a long address, in all three languages | Nothing cut, no "…", no added hyphen, everything reachable. Japanese breaks after プライバシー, メールで, アプリの, and ヘルプと in Me's row. Azerbaijani keeps "e-poçtla" together | |

A copy that fails, and a browser that doesn't open: unit tests in `helpContact.test.tsx`.

#### MT-ME-26 · Me → Profile → Tobacco or nicotine, no quit plan · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| [profile.md 7.1, 7.2](../design/profile.md#72-tobacco-no-quit-plan-running), 9 tests 9 and 11d; ruling 5 | From the build with tobacco in Profile (1e-2). Setup finished with consent, tobacco "I used to", "1 to 5 years ago", nobody smokes at home | AZ, JA, 200%, TalkBack, VoiceOver, Dark, Offline | Partly: `profile-tobacco.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Profile" | The third card starts with "Tobacco or nicotine", "I used to"; Alcohol is under it. A screen reader says "Tobacco or nicotine, I used to, button" | |
| 2 | Tap it | The setup question with "Why we ask". "I used to", "1 to 5 years ago" and "No" are ticked. No offer of a quit plan | |
| 3 | "Yes", then "Save" | "Choose an answer for each question first." (`profile.tobacco.needAnswer`), read aloud. Nothing is saved | |
| 4 | "Vape", "Save" | Back on Profile, the row says "Yes". No message, no praise. A screen reader's focus is on the row | |
| 5 | Home → Smoke-free | "Start a quit plan" | |
| 6 | Change it to "Never", then Back without "Save" | The row still says "Yes" | |
| 7 | "Never", "Save", then look at Home | "Never". Smoke-free counts it at once | |
| 8 | At 200%, in all three languages | The value is under its label. Nothing is cut, "Save" can be reached | |

After a finished plan (the exact quit date), and an answer 13 months old: unit tests in `profileTobacco.test.tsx`.

#### MT-ME-27 · Me → Profile → Tobacco or nicotine while a quit plan runs · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| [profile.md 7.3](../design/profile.md#73-tobacco-while-a-quit-plan-is-running), 9 test 8; ruling 5.1; architecture 6.3 | From the build with tobacco in Profile (1e-2). Vape only, with a quit plan that starts today. Steps 6 and 7: the next day | AZ, JA, 200%, TalkBack, VoiceOver, Dark | Partly: `profile-tobacco.yaml` (steps 1 to 4) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Profile" | "Quit plan" on the row, without the day | |
| 2 | Tap it | "Your quit plan is running. Changes here don't stop it.", "Open your quit plan", "What are you quitting?" with "Vape" ticked, "About how many a day?", the home question. No question whether you use tobacco | |
| 3 | "Open your quit plan", then Back | Your plan, then this page again | |
| 4 | Tick "Cigarettes", "Save" | Back on Profile, still "Quit plan". The plan has the same quit date and day. No message | |
| 5 | Smoke-free, the check-in and the plan | The smoker words ("smoke-free"), not the vaper ones. Nothing says why the points changed | |
| 6 | The next day, open the page | "If you've started using something new since your quit date, you can choose a new date in your quit plan." under the products, there before any tap. No "About how many a day?" | |
| 7 | Untick every product, "Save" | "Choose an answer for each question first.", nothing saved | |
| 8 | At 200%, in all three languages | Nothing is cut, everything can be reached | |

#### MT-ME-28 · Me → Profile: weights, waists and "Hide my weight numbers" · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| profile.md 1, 2, 6 and 9 tests 5, 6 and 11 | From the backend build with 1e-2. Setup finished with consent and offline, height 175 cm and weight 73 kg typed in setup; still offline. A number score | AZ, JA, 200%, TalkBack, VoiceOver, Dark | Partly: `profile-weights-alcohol.yaml` (add, hide, delete) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → Profile → Weight | One row: "73 kg", "From setup", "Delete". No arrow, chart or colour | |
| 2 | "Add weight", 172, "Yes, save it". Note the score | 172 kg first with today's date, then 73 kg "From setup" | |
| 3 | "Delete" on 172, then "Keep it" | "Delete this weight?", "172 kg" with today's date, the text, "Keep it" first. It is kept; a screen reader is back on "Delete" | |
| 4 | "Delete" again, then "Delete" in the window | "Weight deleted.", read aloud; only 73 kg is left. Body and the score use 73 kg | |
| 5 | Hide my weight numbers on | At once: "From setup" on the row, no number in the list, the window, the review, or anything a screen reader says. The score stays the same | |
| 6 | Off, then go online and wait for the sync. Open the list on this phone and on a second one | The same weight once, now with the day setup was finished, on both phones | |
| 7 | Delete it on the first phone, then open the second one | Gone on both. Body is "—", never 0. It doesn't come back after a restart or after turning health information off and on | |
| 8 | New install and account, the same setup offline. Delete the weight "From setup", then go online | It is not on a second phone either, also later | |
| 9 | Add a waist, then choose lb and "ft and in" in Language and units | Rows, lists and windows say lb and in. "Delete this waist measurement?" and "Waist measurement deleted." | |
| 10 | Turn health information off, open Profile | No Weight, Waist, switch or Alcohol, and no line about it | |

#### MT-ME-29 · Me → Profile: Alcohol · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| profile.md 7.4, 7.5 and 9 test 10; ruling 5.3 | From the build with 1e-2. Alcohol answered "Yes", the three alcohol questions of 2f not answered, check-ins with drinks on 6 of the last 7 days | AZ, JA, 200%, TalkBack, VoiceOver | Partly: `profile-weights-alcohol.yaml` (the answer, without drinks) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Profile → Alcohol | "Yes" is ticked. The safety note is under the answers before any tap. A screen reader says it after the question and before the answers | |
| 2 | "No or rarely" | Saves and closes; the row says "No or rarely". The points don't jump to full. No Alcohol card the next time the check-in opens | |
| 3 | The same with drinks on 5 days | No note | |
| 4 | Backend build: a second phone on the same account | The same answer after the sync | |

#### MT-ME-31 · Me → Profile → Alcohol: our three questions · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| [alcohol-questions.md](../design/alcohol-questions.md) 3, 4 and 8 tests 3 to 5; [Dr. Fatima, 27 Dec](../compliance/alcohol-questions-2026-12-27.md) 2, 3 and 5 | A team build with the alcohol questions (2f). Persona A (woman), alcohol "Yes", the three questions skipped, a number score, "None" for drinks on each of the last 7 days. Step 9: an app from before 2f with "Yes", then this build over it. Step 11: a backend build with the sync of the answers | AZ, JA, 200%, TalkBack, VoiceOver, Dark | Partly: `profile-weights-alcohol.yaml` ("Yes", one answer, the row) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Note the score. Me → Profile → Alcohol | "Yes" is ticked, no safety note, three rows with the full question and "—". A screen reader: "…, not added yet, button" | |
| 2 | Open the first row | Back, no Skip, no "Clear". The "These answers…" line and the safety note above the answers | |
| 3 | Tap "2" | Saves and closes; the row says "2". A screen reader is on that row. Home shows the same score | |
| 4 | Answer "2 drinks" and "3 drinks" on the other two. Open the Alcohol page and the ideas for Alcohol | No safety note. "An alcohol-free day" can be offered; the score is the same | |
| 5 | Set each in turn, and put it back after: "6" days; "7" days; "4 or 5 drinks" on question 2; the same on question 3; then sex "Male" in Profile with "4 or 5 drinks", and with "6 or more drinks" | The note is on "Do you drink alcohol?" before any tap and on the Alcohol page, each time except for a man with "4 or 5 drinks". While it shows, "An alcohol-free day" isn't offered anywhere. Nothing says which answer it was | |
| 6 | "Not sure" on one question; then "Clear" (`common.clear`) on it | Clear closes at once, without a window; the row says "—". Both times: no note on those two pages, and "An alcohol-free day" isn't offered | |
| 7 | "An alcohol-free day" is already this week's focus. Answer "Not sure", then open the focus page | The focus stays, with the note under its name | |
| 8 | "No or rarely"; open Alcohol again; "Yes" | It closes. After "Yes" the page stays, with three times "—". Export my data: none of the old answers is in the file | |
| 9 | Someone who said "Yes" before these questions: open Home, then Profile → Alcohol | Nothing on Home and no reminder asks for them. The three rows are there with "—", no note, and "An alcohol-free day" isn't offered | |
| 10 | Answer all three. "Delete my health information". Give the health agreement again and open Alcohol | Neither "Yes" nor "No or rarely" is ticked, no rows. After "Yes": three times "—" | |
| 11 | Two phones, 6 days saved on B, B offline. "No or rarely" on A, then B online. Then "Yes" on B | On both: no rows and no note because of the answers. After "Yes": three times "—", never the old answers. Then export on both: none of the old answers is in either file | |
| 12 | Areas to add, alcohol skipped in setup: Alcohol → "Yes", answer one, Back | "Yes" stays on the page and shows the three rows; the pages are the same. Back closes to the list | |
| 13 | 200% on 360 x 800, AZ and JA: this page and all three questions, with storage full or a failed save if you can force one (Malik) | Nothing cut, no word broken. "That wasn't saved. Try again." can be seen without searching for it, and the old answer stays ticked | |
#### MT-ME-30 · Me → Connected data · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| [connected-data.md](../design/connected-data.md) 2 to 5 and 8; permissions 2.4 | From the build with Connected data (2e). Health information on, this phone not connected. Steps for today and sleep for last night are in Health Connect or Apple Health. Steps marked iPhone or Android run on that phone only; **step 8 needs a real iPhone** | iPhone, Android, AZ and JA at 200% on 360 x 800, Dark, TalkBack, VoiceOver | Partly: `connected-data.yaml` (not connected, the Connect step, iPhone after "Don't Allow", the help page) |

This version has two rows, Steps and Sleep. No step may show a number of steps or hours of sleep on this page. If Android closes the app after a change in Health Connect, open it again.

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Connected data" (`settings.connectedData`, under "Profile") | No list. `me.connectHealth.body`, `me.connectHealth.next` and "Connect to Health Connect" (iPhone "Connect Apple Health"). Nothing about saved data on a phone that was never connected | |
| 2 | Tap the button. In the step tap "Not now"; then open it again, connect, allow everything and tap "Close" | "Not now" and "Close" both come back to this page. After connecting: Steps and Sleep, each with "Latest data: today" (`connectedData.latest`), or the date of the newest data ("yesterday", "3 December") | |
| 3 | Read the text under the list | "If you turn an item off, the app stops reading it. … What's already saved stays, but your recent scores may change." (`connectedData.savedStays`), then "To delete it, go to Me → Privacy and data → Delete my health information. …" (`connectedData.savedDelete`) | |
| 4 | **Android, one item off.** Tap "Open Health Connect" (`permissions.hc.open`), turn off steps for Hale, and return | At once, without a tap in the app: Steps "Off in Health Connect" (`connectedData.offInHealthConnect`), Sleep with its date. Home: "No step data", never 0, with "Check settings", which opens this page | |
| 5 | Android: turn steps on again and return. Then turn off both and return | First: Steps has its date again. Then: no list, the Connect button is back, and the text about saved data still shows | |
| 6 | iPhone: in the Health app turn off steps for Hale and return | Steps "No data found for the last 30 days." (`connectedData.nothingRecent`). Nowhere "off", "on" or "refused": Apple doesn't tell the app | |
| 7 | iPhone, fresh install: connect and tap "Don't Allow" | The page counts as connected: both rows "No data found for the last 30 days.", no Connect button | |
| 8 | **Real iPhone, help steps.** Tap "Choose what Hale can read" (`connectedData.help`) and follow the four steps exactly as written, in EN, AZ and JA. Write down the iOS version and the real taps | The page has the same title and four steps: "Open the Health app.", "Tap your picture or initials at the top.", "Tap Apps, then Hale.", "Turn items on or off." Every step matches the phone, and the last one reaches the switches for steps and sleep. **A step that doesn't match: Fail** (the text must change). Back goes to "Connected data", with VoiceOver's focus on the row | |
| 9 | **Health information off.** Me → "Health information for your score" → "Turn off". Look at the card with "Profile" | No "Connected data" row. Turn health on again: the row is back | |
| 10 | Connected, turn on airplane mode, close the app and open the page. A build without a server; then, signed in, a backend build | Without a server: the rows as before. Signed in: "This setting couldn't be loaded." (`me.privacy.loadError`) with "Try again" and no rows, never "No data found"; once online, "Try again" brings the rows | |
| 11 | "Delete my health information" (made-up data only), agree to health information again, connect again if the page asks, and open the page | Without newer data, Steps and Sleep say "Nothing has arrived yet." (`connectedData.nothingYet`), not "No data found for the last 30 days." This holds only while the deletion is within the last 30 days, today included. Later, still without newer data, it is "No data found for the last 30 days." again (unit test) | |
| 12 | AZ, then JA, at 200% on 360 x 800: the page not connected, connected, with an item off (Android), and the help page (iPhone) | Nothing cut off or overlapping, no break inside a word, the page scrolls to its last line. "Health Connect tətbiqində bağlıdır" wraps between words | |
| 13 | TalkBack or VoiceOver, connected | Starts on the title. One element for each row: "Steps, latest data today" (`connectedData.latestA11y`). The arrows in the text about deleting aren't read as "arrow". After Back the focus is on the "Connected data" row in Me | |

By unit test, not by hand: health information turned off while the page is open closes it, a phone that can't share health data, a reading that fails (`connectedDataScreen.test.tsx`, `connectedDataSync.test.tsx`).

#### MT-ME-32 · Me → Profile → Weight: weights from the health app · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| profile.md 6, 6.1 and 9 tests 11h to 11k; Dr. Fatima, 27 Dec 2026, ruling 5 | From the build with 2i. **In-room debug build bundled with `EXPO_PUBLIC_E2E_SEED=1`**, because no build may read weights from the phone yet. Fresh install, Health never connected, then `tothe100://debug/seed-home?scenario=healthWeights`: 74.6 kg from yesterday and 75.2 kg from 4 days ago, no weight from setup | AZ, JA, 200%, TalkBack, VoiceOver, Dark | Partly: `profile-weights-health-app.yaml` (steps 1, 2, 4, 5 and 6) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → Profile, then Weight | The Profile row says "74.6 kg". Two rows, newest first: number, weekday and date, "Delete", and in each row "This weight comes from another health app. If you delete it there, it may stay here. You can delete it here too." (`profile.weights.fromHealthApp`). No health app is named. No "From setup", arrow, chart or colour | |
| 2 | "Hide my weight numbers" on. Look at the Profile row, the list and the window of one "Delete" | Profile: the date alone ("27 December"), without "Added". The list and the window: the date and the text, no number | |
| 3 | Still hidden, with VoiceOver, then TalkBack: the Profile row, a row in the list, its "Delete". Turn hide off and listen again | Hidden, no number is ever said: "Weight, 27 December"; the weekday and date, then the health app text, as one element before "Delete"; "Delete weight from Sunday 27 December". Not hidden: the same, with the number first | |
| 4 | "Delete" on 74.6 kg, then "Keep it" | "Delete this weight?", "74.6 kg" with its date, and "This deletes the weight in this app, on all your phones. It isn't deleted from the health app it came from. …" (`profile.weights.deleteBodyHealthApp`) in place of the usual text; "Keep it" first. Both rows stay; a screen reader is back on "Delete" | |
| 5 | "Delete" again, then "Delete" in the window | "Weight deleted.", read aloud. Only 75.2 kg is left, and the Profile row says "75.2 kg" | |
| 6 | Close the app and open it, then open the seed link again (it copies the same two weights as a reading would) | 74.6 kg doesn't come back: no weight from the health app for that day is copied again | |
| 7 | "Add weight", 73, save | 73 kg first with today's date and without the health app text, then 75.2 kg with it. The Profile row says "73 kg" | |
| 8 | Delete 73 kg | The window has the usual text, not the one about the health app. 75.2 kg stays | |
| 9 | Open Body, then delete 75.2 kg and open Body again | Before: "Weight and height" is measured, and "From your answers" isn't there. After: the list says "Not added yet", the Profile row and Body show "—", never 0 | |
| 10 | Fresh install and seed. "Add weight", 73, today. Move the clock (section 0.6) one day on and open the seed link again | The first two rows have the same day: 73 kg, typed, without the text, then 74.6 kg with it. The older weights from the health app may still stand under them. The Profile row says "73 kg" | |
| 11 | At 200%, in all three languages, on 360 x 800: the list and the window | One column: number, date, text, then "Delete". Nothing is cut, and "Keep it" and "Delete" can be reached. In Japanese the weekday doesn't break (土曜日) | |

By unit test, not by hand: a real reading, a weight that goes by itself after a delete in the health app, one older than 90 days, two phones and the restore from the server.

#### MT-ME-33 · After "Turn off", nothing more is read from the health app · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-241; compliance.md (consent) | From the build with #654. Health information on, Apple Health or Health Connect connected. On a simulator type the steps by hand in the Health app. Start with 1,000 steps for today | iPhone, Android | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Home | Steps show 1,000 | |
| 2 | Close the app. Open it and go at once to Me → "Health information for your score" → "Turn off" | It is off. No steps or sleep on Home | |
| 3 | In the health app add 500 steps for today. Open the app, leave it and return, and close and open it | Still no steps or sleep anywhere | |
| 4 | Export my data | If today's steps are in the file, they are 1,000, not 1,500 | |
| 5 | Turn health information on again. Connect again if the app asks | Now 1,500 | |

A reading that starts in the same moment as the "no" can't be timed by hand: unit tests in #654.

---

## 13. Export and deletion (MT-PRIV)

Coverage: Export my data; Delete my health information (health on, health off, cancel at each step); Delete my account in the phone-only build, with app lock and interrupted. In depth: [export test plan](export-test-plan.md) (EX1 to EX35), [F15 test plan](f15-test-plan.md) (DH1 to DH33, DA1 to DA22).

#### MT-PRIV-01 · Export my data · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PD4; other-screens "Export my data"; EX1 to EX12. Decision 56: on the Monday handout an Export failure is logged but does not stop the handout | Persona A with a week of data | AZ, JA, 200%, TalkBack, Offline | Yes: `export-share.yaml`, `export-failure.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Export my data" (helper "One file with the information the app keeps about you.") | The line "When you share or save the file, the app no longer protects it. Anyone who has the file can read it." (`me.privacy.export.notProtected`) | |
| 2 | Tap it | "Preparing your file…" (`export.preparing`), then the share sheet with one file `tothe100-export-YYYY-MM-DD.json`. iPhone: "Hale" and a plain icon instead of the name (from the build with RF-138) | |
| 3 | Cancel the share sheet | Back on Me; no error | |
| 4 | Export again and save to Files | Saved | |
| 5 | With a cable, pull the file and run `pnpm --filter @tothe100/e2e export:check <file>` | Passes (contents rules in the export plan 4.4); `phone.settings` holds the check-in time, the Need help country and, from the build with the reminder settings, both reminder switches, the review time and "Show details" as set in Me | |
| 6 | Delete the file from the phone | — | |

#### MT-PRIV-02 · Export with app lock on · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PD4, PD5; AL23; EX3, EX4 | App lock on | — | Yes: `export-lock-auth.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap "Export my data" | The phone's prompt with "Confirm it's you to export your data." (`export.authReason`) | |
| 2 | Cancel | No file; no message; back on Me | |

#### MT-PRIV-03 · Delete my health information, health on · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PD1, PD2; decisions 51, 53, 58; DH1 to DH12 | Persona A with a score, a quit plan, a focus day and Health Connect connected | AZ, JA, 200%, TalkBack | Yes: `privacy-delete-health-on.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Delete my health information" ("Your account and settings stay.") | "Delete your health information?" with "This deletes your health information from this phone. Your account stays, so you can keep using the app." (`deleteHealth.intro`) | |
| 2 | Read "What's deleted" and "What stays" | The 8 deleted lines (`deleteHealth.deleted.*`, including "Your answer about using a wheelchair" and "Your tobacco answers and your quit plan") and the kept lines, including "Your birth year, sex, height and typical day" and "Everything in Health Connect. We only delete our copy." "Your birth year, sex, height and typical day" has no second sentence and no full stop (MF-03, fixed 12 Dec: Dr. Fatima dropped "You can change them in Me." until Me has a Profile row, MF-02) | |
| 3 | Read the end | "Your score will start again from the beginning. The app will copy sleep from Health Connect again from now on, and steps from the next full day, starting at midnight. To stop that, turn off health information first." (`restartLine`); "To keep a copy, export your data first." with the link; "This can't be undone." | |
| 4 | Tap Continue | "Delete your health information now?" with "It's deleted from this phone straight away. This can't be undone." and "Delete" / "Keep it" | |
| 5 | Tap "Delete" | "Deleting your health information…", then "Your health information is deleted" with "Your account and settings are still here. You can start adding again whenever you like." and "Done" | |
| 6 | Tap Done, go Home | The building state, no number; today's check-in can be started again; no quit plan; no focus days counted | |
| 7 | Me → Privacy and data | "Health information for your score" is still **On** (deleting is not turning off, decision 51) | |
| 8 | Swipe the app away, reopen | Still no number; nothing deleted comes back. Steps are not copied again for days before the delete (decision 53) | |

#### MT-PRIV-04 · Delete health information: leave at each step · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F15 4.2; DH13 to DH18 | Persona A with a score | — | Yes: `privacy-delete-health-cancel.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Step 1 → Cancel | Me; nothing deleted; Home keeps its number | |
| 2 | Step 1 → Android back | The same | |
| 3 | Continue → "Keep it" | Nothing deleted | |
| 4 | With app lock on: Continue → Delete → cancel the phone's prompt | Back on step 1, nothing deleted, no message | |

#### MT-PRIV-05 · Delete health information with health off · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Decision 51; F15 4.3 | Health information off (MT-ME-02) | AZ, JA | Yes: `privacy-delete-health-off.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Run the delete | No `restartLine` on step 1; the done state adds "Your score stays off. You can turn it back on in Me." (`deleteHealth.doneOffLine`) | |
| 2 | Turn health back on | The building state, not the old score | |

#### MT-PRIV-06 · The wheelchair answer goes back to unanswered · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PD1; RF-21, RF-89 (`wheelchair = NULL`, never "No"); MF-10; G-09 ruling | Persona C (wheelchair Yes) | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Delete my health information | Done | |
| 2 | Open the Activity area | "Not measured" and the question "Do you use a wheelchair?" with Yes and No, nothing picked, and "Activity isn't counted until this question is answered. Your answer tells the app if it can measure Activity for you." (`pillar.activity.wheelchair.line`). No steps and no points. Needs a build with RF-249 (31 Dec 2026); older builds fail (MF-10) | |
| 3 | Export and check the file | `wheelchair` is null, not false; birth year, sex and height are kept | |

#### MT-PRIV-07 · Delete my account, phone-only · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PD3; other-screens 3; F15 4.6 (DA1 to DA9, DA16 to DA21) | Persona A with data, app lock off, reminders scheduled | AZ, JA, 200%, TalkBack | Yes: `privacy-delete-account.yaml`, `privacy-delete-account-done.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Delete my account" | "Delete your account?" with "This deletes everything Hale has saved on this phone. Afterwards, the app starts again from the welcome screen." (`deleteAccount.intro`), the plan notice "If you have a paid plan, deleting your account doesn't cancel it. To stop paying, cancel it in the store where you bought it, before you delete." (`storeNoticeAnyStore`), "What's deleted", "What stays" with "Everything in Health Connect. We only delete our copy." and "Your paid plan, if you have one, until you cancel it in the store", and "This can't be undone." | |
| 2 | Tap Continue | "Delete your account now?" with "Everything is deleted from this phone straight away. This can't be undone." and "Delete account" / "Keep account" | |
| 3 | Tap "Keep account" | Nothing changes | |
| 4 | Continue → "Delete account" | "Deleting your account…", then "Your account is deleted" with "Everything Hale saved on this phone has been deleted." (`doneBody`, not the "our servers" body), no tab bar. If deleting on this phone fails: MT-PRIV-10 | |
| 5 | Tap Done (or Android back) | Onboarding screen 1. Never back into the old app | |
| 6 | Swipe away and reopen | Still screen 1. No lock screen, no reminders scheduled, the Need help country back to the phone's region | |

#### MT-PRIV-08 · Delete my account: app lock and interruption · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PD3, PD5; DA6, DA9; AL21, AL22 | App lock on | — | Yes: `lock-deletes-ask-auth.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Continue → "Delete account" | The phone's prompt; cancel → step 1, nothing deleted, no message | |
| 2 | Confirm the prompt and, during "Deleting your account…", swipe the app away | On reopen the delete finishes: onboarding screen 1 | |

#### MT-PRIV-09 · The export link on both deletes · **P2**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Other-screens "Export my data" (W8); EX24 to EX28 | Any | TalkBack | Yes: `export-links-on-deletes.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | On step 1 of either delete, tap "export your data" | Me, scrolled to "Export my data", which has focus; nothing deleted | |

#### MT-PRIV-10 · Deleting on this phone fails: one screen, Try again and Need help · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-145; other-screens "When deleting from this phone fails"; Dr. Fatima's conditions, 23 Dec | From the build with RF-145. In-room build with a forced failure (Malik only). Six areas, a reminder planned, app lock off. **Deletes all app data.** | AZ and JA at 200% on 360 x 800 and iPhone SE, TalkBack, VoiceOver | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Delete my account" → Continue → "Delete account"; the deletion on the phone fails | At once one screen over everything (`me.wipeFailed`): "Your account is deleted" (`deleteAccount.wipeFailedTitle`) and "Some of your information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information." (`wipeFailedBody`). "Try again" and "Need help?". No ✕, no tab bar | |
| 2 | Open links to Home, an area and the check-in, and tap a reminder that has already arrived | Nothing opens and nothing personal shows, also in the app switcher | |
| 3 | Tap "Need help?", then close it | Need help opens and closes back to the same screen | |
| 4 | Tap "Try again"; it fails again | The same screen stays. "Loading…" can show meanwhile. With a screen reader, the title and text are read again | |
| 5 | Tap "Try again"; it works | The welcome screen with "Your account is deleted." (`deletedNotice`), once, without closing the app. One restart only | |
| 6 | Close the app and open it again | The welcome screen without the line. No old data and no old reminder | |
| 7 | Set up again. Open the check-in, then Need help over it. A deletion that the app found by itself fails. Try to swipe Need help away; on Android use Back | Need help isn't replaced, and nothing personal shows behind it. A swipe doesn't close it. After it is closed, the failed screen comes at once, with no check-in in between | |
| 8 | Repeat step 1 with "Sign out" and with "Delete the information on this phone" → "Delete and continue" on the other-account screen | "Hale can't open right now" as the title, with the text for that case (`account.signOut.wipeFailed`, `account.mismatch.wipeFailed`). Never "Your account is deleted", and never the line "Keep the app installed…" | |
| 9 | Only Android: Back on the failed screen | The app goes to the background. Never a screen underneath | |

Step 8 needs a signed-in account or a forced state.

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **part, no Fail** (failures forced). Steps 1, 3, 4, 5 and 7 ran as written. Step 2 without the reminder and the app switcher; step 6 without looking for old reminders; step 8 only as texts forced on screen. Not run: step 9, screen readers, 360 x 800.

#### MT-PRIV-11 · A failed delete when the app starts again, also with app lock · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-145 part 2; other-screens "At start-up"; Dr. Fatima, 23 Dec | From the build with RF-145. In-room build with a forced failure that is kept over a restart (Malik only). Stop at the failed screen of MT-PRIV-10 step 1. **Deletes all app data.** | iPhone and Android, AZ and JA at 200%, TalkBack, VoiceOver | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Close the app completely and open it; the deletion fails again. Record the screen | The same failed screen, before anything of the app is drawn. Home or an old answer doesn't show, not even for a moment | |
| 2 | Tap "Need help?" and close it | It opens with the right lines and closes back to the failed screen | |
| 3 | Tap "Try again"; it works | The welcome screen with "Your account is deleted.", in the same run. "Loading…" and a short empty moment before it are fine. No black screen, no old data, and no empty screen that stays for 1 second or longer (Halimat, 24 Dec 2026) | |
| 4 | Set up again with app lock on. Make the deletion fail, close the app completely and open it | The lock screen first, with nothing of the failed screen visible or read aloud. After the unlock, the failed screen; a screen reader starts at the title | |
| 5 | Send the app to the background for as long as app lock allows, then return | Locked again. After the unlock, the failed screen | |
| 6 | Start with a "delete unfinished" marker that can't be read | "Hale can't open right now" (`account.unreadable.title`) with "Try again" and "Need help?". **Never** "Your account is deleted" | |
| 7 | Make the marker readable, with nothing unfinished, and tap "Try again" | The app opens as usual, with all its data | |

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **part, no Fail** (failures forced, unlock simulated). Steps 1, 4, 6 and 7 ran as written. Step 2 without checking the phone numbers. Step 3 showed an empty grey screen for about 0.15 s: not as written in the older text ("No black or empty screen"), but it fits the new one. Step 5 not as written: after 1 minute away the app finished the deletion by itself behind the lock, so the welcome screen followed. To see the failed screen there, the deletion must fail once more. Not run: Android, screen readers.

#### MT-PRIV-12 · The export explains its sleep number · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-224; [export plan](export-test-plan.md) | From the build with #650. At least one check-in with sleep times | AZ, JA | No (unit: `exportSettings.test.ts`) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Export and open the file | `formatVersion` is 2. `notes`, near the top, explains `sleep_sync` in the app's language | |
| 2 | Change the app to AZ, then JA, and export again | The note is in that language. The names and values in the file are the same | |
| 3 | Run `pnpm --filter @tothe100/e2e export:check <file>` on each file | Passes | |
| 4 | Fresh install without any check-in, export | No `notes`; the check passes | |

---

## 14. Notifications (MT-NOT)

Coverage: the permission at onboarding, the daily and weekly reminders, neutral text, quiet hours, a tap with app lock, and cancelling on delete. Me → Notifications (NT7) is MT-NOT-11 to 15 (15: the review day). The "Turn on reminders?" card is not built (finding MF-05). Local only: no server. Android schedules inexactly; a few minutes late is a pass.

#### MT-NOT-01 · Permission asked once, at "Your rhythm" · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT6; permissions 1, 6.1 | Fresh install on Android 13+ | Android 12 or older | No (system prompt) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the app for the first time | No notification prompt at launch | |
| 2 | Reach "Your rhythm" and tap Continue | The system notification prompt, once. Not straight after the Health Connect or app lock prompt | |
| 3 | Android 12 or older | No prompt; the screen continues | |

#### MT-NOT-02 · Permission denied · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT6 | Fresh install; deny the prompt | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Deny and finish onboarding | Everything works; no second prompt; no error | |
| 2 | Turn the permission on later in the phone's settings | Reminders arrive from the next chosen time | |

#### MT-NOT-03 · Daily check-in reminder · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT1, NT4; notifications.md "Reminder copy (round 26)"; G-05 ruling | Permission on; check-in time "Choose a time" set to 10 minutes from now (in 30-minute steps: move the clock to just before a half hour); today's check-in not done | AZ, JA, lock screen | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Wait for the time with the phone locked | One notification: "Your check-in is ready when you are." (`notifications.checkIn.body`), no title, no badge, nothing about health, drinks, smoking, weight, mood or the score. This is the right text (G-05 ruling); the story NT1 is stale (MF-04) | |
| 2 | Long-press it → notification settings | The channel is named "Reminders" (`notifications.channel.reminders`) | |
| 3 | Tap it | The app opens on the check-in | |
| 4 | In AZ and JA | The text is in the app's language | |
| 5 | With a reminder already scheduled, change the phone language EN → AZ (or the language in Me, MT-ME-22), open the app once, then wait for the reminder | The reminder comes in Azerbaijani: scheduled reminders switch language (NT4) | |

#### MT-NOT-04 · No reminder when the check-in is done · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT1 (skip when done; day starts 04:00) | Check-in done today before the reminder time | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Wait past the reminder time | No notification today | |
| 2 | Next day, not done | The reminder comes | |

#### MT-NOT-05 · Weekly review reminder · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT2; WR1 | Review day Sunday; onboarding at least 3 days ago; clock Sunday 17:55 | AZ, JA | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Wait to 18:00 | "Your week is ready to look back on." (`notifications.weeklyReview.body`) | |
| 2 | Tap it | The weekly review opens | |
| 3 | Save the review; next Sunday save it before 18:00 | No reminder that week | |
| 4 | Fresh onboarding on a Saturday, review day Sunday; wait to Sunday 18:00 (onboarding day 2) | No review reminder on onboarding days 1-2 (NT2) | |
| 5 | The next Sunday before 18:00: open the review, answer one question, close without "Save my week" | The reminder still comes at 18:00 (opened is not saved) | |

#### MT-NOT-06 · Quiet hours · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT3; notifications rule 4; `packages/platform-notifications/src/edgeCases.test.ts:69` | Clock moves | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Check-in time 22:00 (inside quiet hours, chosen by the person) | The reminder still comes at 22:00 (the one exception) | |
| 2 | Check-in time 07:30 | Comes at 07:30 (the same exception) | |
| 3 | Weekly review reminder (18:00) | Comes at 18:00; overnight nothing comes between 21:30 and 08:00 other than a chosen check-in time | |
| 4 | The minute boundaries: 21:29 fires, 21:30 doesn't; 07:59 doesn't, 08:00 fires | No reminder the app schedules can land on those minutes by hand (both time choices move in 30-minute steps; the check-in is exempt, and the review stops at 21:00 and 08:00, MT-NOT-11), so run `pnpm --filter @tothe100/platform-notifications test` and record that the "quiet hours edges (NT3 …)" tests pass | |

#### MT-NOT-07 · A reminder tap with app lock on · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT1; PD5 | App lock on; reminder due | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Tap the reminder | The lock screen first; after Unlock, the check-in | |

#### MT-NOT-08 · Deletes and reminders · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT5; PD1, PD3 | Both reminders scheduled | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Delete my health information | The reminders still come (they hold no health content) | |
| 2 | Delete my account | No reminder ever comes again; with a cable, `adb shell dumpsys alarm | grep tothe100` lists none for the app | |

#### MT-NOT-09 · Time zone change · **P2**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT1 (follows local time); test strategy 2 | Check-in time 20:00; phone in Baku time (UTC+4) | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Change the phone's time zone to Tokyo (UTC+9) | The reminder comes at 20:00 Tokyo time, once; not twice that day | |

#### MT-NOT-10 · "Turn on reminders?" card after saying no · **P1** · Blocked (not built)

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT6; MF-05; G-01 ruling (Notifications and NT6 first) | Fresh install; deny the notification prompt at "Your rhythm" | AZ, JA, 200% | Candidate |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Use the app for the days NT6 names | A calm "Turn on reminders?" card appears once, as NT6 describes, with a way to turn them on and a way to dismiss it | |
| 2 | Dismiss it | It doesn't come back; no system prompt | |
| 3 | Run today | **Blocked (not built)**: no card and no keys in `en.ts` (MF-05) | |

#### MT-NOT-11 · Me → Notifications: on, off and times · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT7; notifications.md NT7 2, 9 cases 1 to 3; decision 65 | A build with the reminder settings (1d). Onboarding finished with consent, notifications allowed, check-in 20:00, review day Sunday. A cable for the alarm list (`adb shell dumpsys alarm \| grep tothe100`) | AZ, JA, Offline, Dark | Partly: `reminder-settings.yaml` (the screen, not what waits on the phone) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open Me | "Notifications" (`settings.notifications.title`) with "Check-in at 20:00 · Review on Sunday" under it | |
| 2 | Open it | "Daily check-in": "Check-in reminder" on, "Time" 20:00. "Weekly review": the review day in words, "Weekly review reminder" on, "Time" 18:00 with "Any time between 08:00 and 21:00". Then "No reminders between 21:30 and 08:00, unless you chose a check-in time then." and "Show details in notifications", off, with its helper. No card about the phone's permission, no Save button, no red | |
| 3 | Tap the check-in time, then "Morning (08:00)" and "Evening (20:00)", then plus or minus to the next half hour. Tap Done, close the app and wait | A tap on a button saves that time and ticks it, and the window stays open; at any other time neither is ticked. One reminder, at the new time. None at the old times | |
| 4 | Turn "Check-in reminder" off and wait past the time. Change the time while it is off | No check-in reminder; the alarm list has none for the check-in. The time stays on screen, and changing it doesn't turn the reminder on | |
| 5 | Turn it on again | One reminder a day at the time shown, never two | |
| 6 | Set the check-in time to 22:00 and wait | It comes at 22:00: the check-in is the one exception to the quiet hours | |
| 7 | Review time: tap plus until it stops, then minus until it stops | It stops at 21:00 and at 08:00. Times go in half hours, so 21:29 and 21:30 can't be chosen, and there is no message about a time outside | |
| 8 | Turn "Show details in notifications" on. Wait for a reminder with the phone locked | The same neutral text as before, nothing more | |
| 9 | Close the app fully and open it, then restart the phone | Every switch and time is as you left it, and the reminders still come | |

#### MT-NOT-12 · Me → Notifications when the phone doesn't show reminders · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT6, NT7; notifications.md NT7 3, 9 case 5 | A build with the reminder settings (1d). Android 13 or newer and an iPhone. Fresh install | AZ, JA, TalkBack, VoiceOver | No (system prompt and the phone's settings) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Skip "Your rhythm", so the phone never asked. Me → Notifications | "Reminders need your OK to show on this phone." and "Turn on", the only filled button. Everything under it can still be changed. Me's row says "Reminders are off", even with both switches on | |
| 2 | Tap "Turn on" and allow | The phone's own question. The card goes; with a screen reader the focus is on the title | |
| 3 | Fresh install again. "Turn on", then don't allow. On Android the phone may ask one more time | When the phone can't ask again: "Reminders are off in your phone's settings", the way there in words, and "Open settings". With a screen reader the focus is on that title, and the arrows in the way there are read as "then" (a pause in AZ and JA until Seima gives the word). Me's row still says "Reminders are off" | |
| 4 | Tap "Open settings", allow notifications, come back to the app | The card is gone without opening the screen again. Me's row shows the times again. The reminders come | |
| 5 | Turn notifications off in the phone's settings and come back | The card is back. The switches and times haven't changed | |

#### MT-NOT-13 · Me → Notifications with the score off or paused · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT7; notifications.md NT7 3, 9 cases 6 and 7; Dr. Fatima, 26 Dec 2026 | A build with the reminder settings (1d). Onboarding finished with consent, notifications allowed. The paused score needs a backend build (RF-156); otherwise Not run for step 4 | AZ, JA | No (unit tests) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Turn health information off in Me. Look at the row, then open it | Row: "Check-in at 20:00", nothing about the review. Under "Weekly review" only "The weekly review is off while your score is off.": no day, switch or time | |
| 2 | Wait for the check-in reminder, then for Sunday 18:00 | The check-in reminder comes. No review reminder | |
| 3 | Turn the check-in reminder off, look at Me's row, then turn health information on again | "Reminders are off", then "Review on Sunday". The review switch and time are as before | |
| 4 | Score paused | "The weekly review is paused while your score is paused.", and the same row and reminders as in steps 1 and 2 | |

#### MT-NOT-14 · Me → Notifications at 200% text and with a screen reader · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| notifications.md NT7 4, 5, 9 cases 8 and 10 | A build with the reminder settings (1d). 360 x 800 dp as in MT-HOME-07, text 200%. Android and iPhone | EN, AZ and JA are all required; TalkBack and VoiceOver; Dark | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Look at Me's row and the whole screen | Nothing cut off or overlapping. The times stand under their labels. Every switch stays on screen and can be tapped. Me's line may wrap | |
| 2 | Open both time windows | Title, minus, plus, value and Done can all be reached, by scrolling if needed | |
| 3 | With the screen reader, read the screen from the top | Title, permission card if there is one, check-in, weekly review, quiet hours, Show details with its helper. "Check-in reminder, on, switch". "Check-in time, 20:00, button". "Review time, 18:00, button" | |
| 4 | With the screen reader, change a time (swipe up or down on the value), then Done | The new time is read. After Done the focus is on the time row, which says the new time | |
| 5 | Set the region to one with a 12-hour clock, for example the United States, and open the app again | Times read "8:00 PM" in the row, on the screen and in the window (RF-108) | |

#### MT-NOT-15 · Changing the review day in Me · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| NT7; notifications.md NT7 2 and 3, 9 case 4; weekly review 2 (the 4-day rule); RF-201 | A build with RF-210 R3. Onboarding finished at least 2 weeks ago with consent, notifications allowed, review day Sunday, last Sunday's review done. Today is Friday. Steps 5 to 7 need clock moves: automatic time off, only on a test phone | AZ (the three days stacked at 100% text), JA, 200%, TalkBack, Dark, Offline | Partly: `reminder-settings.yaml` (Sunday to Monday and back, the line, Me's row, a restart) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → Notifications → tap Monday | Monday is ticked at once, no Save button. "Your next review is on {date}." names the Monday after this Sunday (`settings.notifications.review.nextOn`). The switch and the time haven't changed | |
| 2 | Tap Monday again, then go back to Me | Nothing changes. Me's row says "Review on Monday" | |
| 3 | Close the app fully and open it | Monday is still ticked, with the same line | |
| 4 | Tap Sunday, then Monday, then Sunday | One day is ticked each time. With Sunday the line is gone, and the review is this Sunday. Leave it on Monday for the next steps | |
| 5 | Sunday: open Home, and wait past the review time | No review card and no review reminder. Everything from the weeks before is still in Progress, with the same dates | |
| 6 | Monday: open Home, and wait past the review time | The review card and one reminder. The review is about the 7 days up to today. After it, the line in Notifications is gone | |
| 7 | The day has already passed: review day Monday, last review Monday 21 December. On Sunday 27 December choose Saturday | "Your next review is on Monday 28 December." Home, the reminder and Me's row follow: Monday on 27 and 28 December, then Saturday (2 January). No review is lost | |
| 8 | With the screen reader, go to the days | "Review day" is read, then each day with its full name and "selected" on the ticked one | |

---

## 15. Offline and interruptions (MT-OFF, MT-GEN)

Coverage: the whole app in airplane mode, coming back online, background and rotation, Android back, and accessibility basics. The phone-only build never needs the network, so nothing here may show an error.

#### MT-OFF-01 · Everything works in airplane mode · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD 11 (offline); test strategy 2; device checklist SM12 | Onboarding finished; airplane mode on before opening | — | Partly: `snap-offline.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open the app | Home with today's data | |
| 2 | Do a check-in, count a focus day, open an area, open Need help, export the file | All work; no error message | |
| 3 | Look under the greeting | No "Offline · will sync" line: nothing syncs in this build (`showOffline: isOffline && hasBackend`, fixed in #276) | |
| 4 | Turn airplane mode off and use the app for a minute | No error; the check-in is there once, not doubled | |

#### MT-GEN-01 · Background, return and Android back · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Test strategy 2 | Onboarding finished | App lock on | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | On each of Home, an area, focus detail, the quit plan, Need help: press Home, come back within 1 minute | The same screen, same scroll position, no reload flash | |
| 2 | Use Android's back gesture from each screen | One screen back each time; from Home the app goes to the background (no exit dialog); never back into onboarding | |
| 3 | Take a phone call (or an alarm) during a check-in | On return the check-in is still open with its answers | |

#### MT-GEN-02 · Accessibility basics across the app · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PRD 11; test strategy 1 (accessibility); RF-88 | TalkBack on | AZ, JA | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Swipe through Home, the check-in, an area, focus detail, Need help, Me, both deletes | Every control is read with a name ("unlabelled" is a Fail); tabs read "{label}, tab, N of 3" (`tabs.a11y.label`) | |
| 2 | Tap targets | Every button is at least about a fingertip (48 dp); none overlap at 200% | |
| 3 | Known, not new | Focus on the automatic self-harm sheet (RF-88) waits for #255 | |

#### MT-GEN-03 · Short messages with VoiceOver · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-186; design README 5 | A **real iPhone** with VoiceOver on, fresh install of a build with RF-186. Steps 5 and 6 need the in-room build and a backend build. A failed save can't be made by hand: automated tests cover it | AZ, JA. TalkBack: step 2 once, each message read once | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Go to the health agreement in setup. Don't tick the box | — | |
| 2 | Double-tap "Connect" without a tick. Wait until it is quiet, then double-tap again, three times in all | "Tick the box…" is read once at each tap. The focus stays on the button | |
| 3 | Double-tap "Continue without agreeing" | **Important:** listen to what is read when the next page opens. Write down whether its first words are cut off | |
| 4 | Me → Privacy and data → health information, and "Agree and continue" without a tick, twice | As step 2 | |
| 5 | Snap or say in airplane mode | The offline line is read once. Write it down if the page's title cuts it off | |
| 6 | Sign out in airplane mode, then "Try again" | The failed line is read once each time, not twice | |

#### MT-GEN-04 · The field being typed in stays in view · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-176; design README 5, "Typing" | A build with RF-176, on the smallest phones: iPhone SE simulator **with the on-screen keyboard shown**, and Android 360 x 800. Steps 3 and 10 to 12 need the in-room build, step 7 a backend build, steps 8 and 17 a real phone. Run steps 1 to 6 and 9 to 16 on both phones; step 13 is Android only. In every step, don't scroll by hand unless it says so | 100% and 200%; AZ at 200% | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Setup, first page: "Something else", then tap the field | The whole field stands above the keyboard and the bottom bar | |
| 2 | In that field, write ten lines or more | The line being typed stays in view, also when the field is taller than the space | |
| 3 | Snap or say → "Say it", then write ten lines. Also "Add an item" and the name when editing a food | As steps 1 and 2 | |
| 4 | Scroll away from the field by hand while the keyboard is open | The page stays where you left it | |
| 5 | Check-in, the question from the weekly review (as MT-WR-07): tap the number. Again for a number in the weekly review itself, and for weight | The whole number shows, not only its upper half | |
| 6 | Tap a field that is already fully in view, with room for the keyboard under it | Nothing moves | |
| 7 | Email sign-in, in setup and in "Delete my account": the email, then the code | The whole field shows | |
| 8 | Add a blood pressure reading. At 200%, type the top number and tap "Next field" | The second box comes into view and the number pad **stays open**. A scroll by finger still closes it | |
| 9 | Reduced motion on: repeat step 1 | The page jumps instead of gliding | |
| 10 | "Say it" with a text taller than the space (from step 3), keyboard closed. Scroll to its beginning, tap a word there, then type a letter | Nothing moves: the word was still visible once the keyboard was open. The letter lands there | |
| 11 | The same text, keyboard closed. Tap a word in the lower part of the screen, where the keyboard will come, then type a letter | The page scrolls just far enough: that line is in view with about one line below it. The letter lands there | |
| 12 | The same text, keyboard closed. Scroll to its end, tap the last line, then type a letter, then more lines | The end of the text is in view and stays in view | |
| 13 | Android: with a field open, also in the tall text of step 11, press Back once | The keyboard closes and nothing else moves | |
| 14 | Check-in, the question from the weekly review with its number open (step 5): tap an answer in another card | The answer is taken, the page goes on as usual and doesn't come back to the number | |
| 15 | While typing in a field near the bottom, switch to the emoji keyboard and back, then to a keyboard for another language. Then scroll by hand and switch once more | The line being typed stays in view. No jump to another place in the text | |
| 16 | Repeat step 1 and watch closely while the keyboard opens (screen recording) | One movement, not two, and none back and forth | |
| 17 | Real phones, VoiceOver and TalkBack: open the field of step 1 and the tall text by double tap | The field opens, the focus stays on it, and it is in view | |

#### MT-GEN-05 · What is saved on the phone doesn't open · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-253 (MOB-006); other-screens "When what is saved here doesn't open for another reason" | A **development build without a backend** (empty `.env`) with invented answers, **once on iOS and once on Android**, because the app reads the reason from the phone's own error text. This build writes that text to the log, in lines that start with `[storage]`; a build with accounts shows its start screen before anything writes them. Sulaman or Hirao prepares the phone for each step; never a phone with someone's real answers. **Step 3 deletes all app data** | 100% and 200%, AZ at 200%; VoiceOver and TalkBack for steps 1 and 5 | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Prepared so that what is saved can't be read. Open the app | "What is saved on this phone can't be opened" and "The app can't read it…". Not the general error view: that would mean the error text on this system is another one. Write the text down from the log (`[storage] onboarding could not load`) | |
| 2 | Tap "Try again" twice, then "Start again", then "Cancel" | "Try again": the same screen each time. "Start again": a second screen, "Delete what is saved here and start again?". "Cancel": back to the first screen. Nothing is deleted | |
| 3 | "Start again", wait a second, "Delete and start again" | The app starts on the welcome screen, empty | |
| 4 | Prepare step 1 again, open the app and tap "Start again". While the second screen shows, put the sound copy back, then tap "Delete and start again" | The app opens with the answers. Nothing is deleted | |
| 5 | Prepared with a database from a newer app. Open the app | "This version of Hale can't open what is saved here", with Try again and Need help?. No "Start again". The app opens again once the newer version is installed | |

---

## 16. Needs a backend build, not in the take-home APK (MT-BE)

**Do not run these on the take-home APK.** They need a build with `.env` pointing at a Supabase project (local stack or staging, decision 75). Snap here means **fake AI**: the debug build without a backend uses the fake client on the phone (`supabaseAiExtractClient.ts:94`); a backend build reaches the server's fake vendor only with `AI_VENDOR=fake` and `AI_ALLOW_FAKE_VENDOR=1` set on the server. Written now so they are ready. Detailed plans: [tombstone two-phone plan](tombstone-two-phone-test-plan.md), [delete-account receipt plan](delete-account-receipt-test-plan.md), F15 sections 4.6 and 9. **On the team's Mac, set up the local backend only as in [sign-out-local-backend.md](sign-out-local-backend.md)**, also where these plans say `supabase start` in `apps/backend`: that would start our old stopped containers.

#### MT-BE-01 · Sign in at "Save your score" · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F15; onboarding.md 9b; architecture 5.3 | Backend build; a test Google account | AZ, JA | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Finish onboarding and tap "Continue with Google" | Google's sheet; after sign-in, Home; Me shows "Sign out" | |
| 2 | Cancel Google's sheet instead | Back on "Save your score" with the buttons; nothing lost | |
| 3 | "Continue with email" → an email → "Send code" | "We sent a code to {email}. Enter it here."; a wrong code gives "That code didn't work. Check it, or send a new code." With the keyboard open, also at 200%, the whole field comes into view by itself when it is tapped (RF-176), and the button can be scrolled into view (RF-141), for the email and for the code | |
| 4 | Read the screen before signing in | "Save your score" with only the ways to sign in that this build has, "Not now" (`onboarding.save.notNow`) and the storage line. No Skip. The text says that some answers stay only on this phone (`onboarding.save.body`). With the health agreement declined: "Create your account" (`onboarding.save.healthOff.title`), "Health information is off, so your answers stay only on this phone, even after you sign in." (`healthOff.body`) and no storage line | |
| 5 | Airplane mode on, tap a Google or Apple sign-in | The screen stays and says "Signing in isn't ready yet. Your information stays on this phone." (`account.signIn.unavailable`), read out once. Home doesn't open by itself. Open question: offline, "isn't ready yet" is not the real reason | |
| 6 | Tap "Not now", also with the email form open | Home opens. Me doesn't show "Sign out" | |

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **only part of step 3** (form simulated, nothing sent). AZ at 200%: both fields and their buttons can be scrolled into view. The wrong-code message and steps 1 and 2 were not run.

#### MT-BE-02 · A second phone or a reinstall gets the profile back · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-21, RF-89 (#272, #273); architecture 6.3 | Account with Persona A on phone 1; health consent on | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | On phone 2, "I already have an account" → sign in, give the consent, Skip the details | After the first complete sync, birth year, sex, height and typical day are the account's | |
| 2 | Reinstall on phone 1, onboard with different details, sign in | Home and the areas show the account's birth year, sex, height and typical day, not the new details. (Which edits made before the first pull still go up is covered by `packages/platform-storage/src/profileRepository.test.ts:180` and `:201`, not by hand) | |

#### MT-BE-03 · Two phones stay the same · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Architecture 5.3; tombstone plan | Two phones on one account | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Check in on phone 1; open phone 2 | The check-in shows on phone 2 | |
| 2 | Edit it offline on both, then go online | Last write wins; no duplicate; nothing deleted comes back | |
| 3 | From the build with RF-263. Phone 1 in airplane mode with the app open: change an answer. Turn airplane mode off and stay in the app, without another tap. After a minute open phone 2 | The change shows on phone 2 | |
| 4 | From the build with RF-263. Phone 1 online: change an answer and go to the phone's home screen at once. After a minute, with phone 1 left alone, open phone 2 | The change usually shows on phone 2. The phone may stop the sending: then it shows after phone 1's app is opened again. No change is lost | |

#### MT-BE-04 · Sign out: warnings and the wipe · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Architecture 5.3.3; RF-89 held line (#273); NT5 | Signed in | AZ, JA, TalkBack | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Me → "Sign out" | "Sign out on this phone?" with the body, the settings line and "Nothing in Health Connect changes." | |
| 2 | With unsent changes (airplane mode) | "Some changes aren't in your account yet" with the count, "Try again" (primary) and "Sign out anyway" | |
| 3 | With the health consent off and onboarding copies held | "Some changes can't reach your account" with "Some of your details are saved only on this phone, because “Health information for your score” is off in Me. If you sign out now, they are deleted from this phone. This can't be undone." (`account.unsynced.heldLine`); no Try again; "Sign out anyway" is the primary | |
| 4 | Sign out | "Signing out and removing your information from this phone…", then onboarding screen 1 with "You're signed out."; no reminders left | |
| 5 | Before signing out: leave a weekly review half finished, confirm a sleep time, log a drink, and answer the "What do you want to stay healthy for?" question in setup. Then Me → "Sign out" | "Saved only on this phone" lists the four things that will be deleted, above the settings line. With none of them, no card (RF-210) | |
| 6 | Tap "export your data" in the card | Me opens at the Export my data row. Nothing is exported and you are still signed in | |
| 7 | Step 5 at normal and at the largest text size, light and dark, on a small phone | The buttons come after the list. The last line and "Cancel" can be reached; nothing is cut | |

#### MT-BE-05 · Account mismatch · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| Architecture 5.3.3; other-screens 3 (mismatch) | Phone used by account X; sign in as account Y | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Sign in as Y | "This phone has information from another account" with "Sign in with the earlier account" and "Delete the information on this phone" | |
| 2 | Delete and continue | Y's own information comes to the phone; X's stays on the server | |

#### MT-BE-06 · Delete my health information, signed in · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-08, RF-90; F15 E2, E4 | Signed in on two phones | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Delete on phone 1 online | Step 1: `introSignedIn`, then directly under it the note "On your other phones, your health information is deleted the next time you open the app there, signed in and with an internet connection. If you're giving a phone away, delete the app from it first." (`otherPhonesSignedIn`). Step 2: "It's deleted from this phone and our servers straight away. Backup copies are removed within 30 days. This can't be undone." (`confirmBodySignedIn`). Phone 2 keeps its copy until the app is opened there, signed in and online. Then it goes. Repeat with health off on phone 2 (needs RF-161). | |
| 2 | Delete offline | "Your health information is deleted from this phone. It will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too." (`doneServerPending`) | |

#### MT-BE-07 · Delete my account, signed in · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| PD3; [receipt plan](delete-account-receipt-test-plan.md) DA27 to DA66 | Signed in | — | Partly: `privacy-delete-account-*` flows with the fake link |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Delete online | "Your information has been deleted from this phone and our servers. Backup copies are deleted within 30 days." (`doneBodySignedIn`) | |
| 2 | Delete offline | "No internet connection" / "To delete your account, connect to the internet and try again. Nothing was changed." | |
| 3 | No answer from the server | "We couldn't check if your account was deleted" with Try again | |

#### MT-BE-08 · Snap with fake AI · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| F4; snap-confirm.md; device checklist SM7 (in-room) | In-room debug build (fake client on the phone, `supabaseAiExtractClient.ts:94`), or a backend build whose server has `AI_VENDOR=fake` and `AI_ALLOW_FAKE_VENDOR=1` | AZ, JA, 200% | Yes: `snap-fake-scenarios.yaml`, `snap-voice-confirm-edits.yaml`, `snap-discard.yaml` |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Take a photo of a meal or an object (never a person or a document) | "Reading your meal…", then "Your meal" with "AI read this. Check it looks right."; nothing saved until "Looks right" | |
| 2 | Tap "Looks right" | "Saved to today." | |
| 3 | The self-harm path on "Type it" | As the self-harm plan SH-M1 to SH-M8 (Malik only) | |

#### MT-BE-09 · Your country on a second phone, and sent later · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-130; other-screens "Your country" 5 and 6; RF-130 tests; architecture 13.4 "Health off"; RF-152 | From the build with RF-130 part 2. Local stack with its seed (the test agreements count there). Phones 1 and 2 on one account, "United Kingdom" saved, health on, both synced | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | On phone 1, change to "Japan" and close with ✕. Open phone 2 with internet and wait for its sync | Phone 2: "Your country" says "Japan" and health "Paused". The agreement doesn't open by itself. When opened, it says "You changed your country…" | |
| 2 | On phone 1, agree. Bring phone 2 to the front and wait for its sync | Phone 2 is "On" with a score and without a question. The design (part 6) says a paused phone may have to answer itself; architecture 13.4 says it fetches the answer. Write down what happens | |
| 3 | Change to "Azerbaijan" on phone 1 and tap "Continue without agreeing". Sync both | Both phones "Off", "Azerbaijan" | |
| 4 | With both phones "Off" and nothing waiting to be sent on phone 2, change to "Japan" on phone 1 (saved without a dialog). Open both | Phone 1 says "Japan", and `user_settings.consent_market` on the server is `jp`. Phone 2 can still say "Azerbaijan": known, RF-152 | |
| 5 | Start again with both phones "On" and the same country. Put phone 1 in airplane mode, change its country and close with ✕. Then go online | While offline, only phone 1 changes. After the sync the server and phone 2 have the new country, and both are "Paused" | |
| 6 | Check in on phone 1 while it is paused, then sync | The check-in stays on phone 1 and isn't on the server until the agreement is answered with a "yes". Then it goes up | |

#### MT-BE-10 · "Update the app": this app is too old for the agreement · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-130; other-screens "Your country" 5 and 6; family.md 12.3; Halimat's device list, 23 Dec | From the build with RF-130 part 2. Local stack only. Signed in, "United Kingdom" saved, health on. The server's lowest accepted version for Japan is higher than this build's (`private.set_consent_floor`; the database reset puts it back). A team build has no store link | AZ, JA, 200%, TalkBack, VoiceOver | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Reopen the app, wait for its sync, then change to "Japan" and confirm | "Update the app to keep using your score" (`healthConsent.updateApp.title`) with its text (`updateApp.body`). No tick box and no "Continue without agreeing". ✕, and no other button without a store link | |
| 2 | Tap ✕ | Me: "Your country" says "Japan", health "Paused", with "Your score is paused. Update the app first, then answer the health agreement." (`me.privacy.healthPausedUpdate`). No link without a store link | |
| 3 | Tap the health row and turn it off | The normal "Turn off" dialog, and it works: "Off" | |
| 4 | Start again from the beginning. After step 2, change back to "United Kingdom" | No question. Health "On" and the score is back | |
| 5 | **Important:** at 200% on 360 x 800, in **EN, AZ and JA**, open the "Update the app" screen and scroll to the end and back | **✕ is visible the whole time.** Title and text aren't cut | |
| 6 | At 200% in the same three languages, look at the health row on Me | The line wraps, and there is no empty gap where the link would be | |
| 7 | With TalkBack, and VoiceOver when there is an iPhone build: open the screen, then close it with ✕ | Focus goes to the screen's title, and ✕ can be reached. After a country change, closing it puts focus on the "Your country" row | |

[Run, 24 Dec 2026](manual-run-2026-12-24.md#test-cases-covered), iPhone SE simulator: **only part of step 5** (state forced, opened from "Say it"). AZ and JA at 200%: ✕ stays and nothing is cut. Not run: EN, 360 x 800, the other steps.

#### MT-BE-11 · A meal photo that can't be deleted from the phone · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-158 (Dr. Fatima, 23 Dec); other-screens 2 and 3, sign-out, mismatch; onboarding.md screen 1; snap-confirm 3 | A build with Snap (MT-BE-08) in which deleting the photo file is **forced to fail**: open `tothe100://debug/photo-fake?photoDelete=fail` (needs a development build bundled with `EXPO_PUBLIC_E2E_SEED=1`; off by default, and a store build can't turn it on). It stays on after a restart and after a wipe. For the mismatch delete in step 4, open it before the other account signs in: debug links are closed on that screen. Steps 2 to 4 also need a signed-in backend build. 360 x 800 screen | AZ, JA, 200%, TalkBack | No (unit tests: `deleteScreens.test.tsx`, `onboarding.test.tsx`, `photoFiles.test.tsx`, `photoFake.test.tsx`) |

The **photo line** is "A photo used for AI reading couldn't be deleted from this phone yet. The app tries again the next time it starts. Deleting the app also removes the photo." (`deleteHealth.donePhotoLeft`). While a deletion still has to be sent, it has no last sentence (`donePhotoLeftServerPending`), as in step 2.

The **export file line** (RF-183, `deleteHealth.doneExportLeft`: "The app's copy of an export file with personal information couldn't be deleted from this phone yet. The app tries again the next time it starts. Deleting the app also removes this copy.") stands before the photo line, on the same screens. No debug link forces it yet, so only unit tests show it (`deleteScreens.test.tsx`, `onboarding.test.tsx`, `accountGateServices.test.ts`).

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Take a photo of a meal and wait for "Your meal" | The thumbnail without "Photo deleted after reading." (`snap.photoDeleted`); it looks normal, with no odd gap | |
| 2 | Delete my health information in airplane mode | "Your health information is deleted", then the photo line **without** "Deleting the app also removes the photo.", then the shorter server line, which starts with "Your health information will be deleted from our servers" (`doneServerPendingFileLeft`), then `doneBody`. Repeat online: the photo line with its last sentence, and no server line. At 200% everything can be read and "Done" can be reached. TalkBack reads the photo line right after the title | |
| 3 | Sign out; when it says "Signing out didn't finish…" (`account.signOut.wipeFailed`), tap "Try again", then close the app and open it again | "Try again" ends in the same text, and TalkBack reads it again. After the restart, onboarding screen 1 has the photo line above the title, after "You're signed out." if that shows. TalkBack reads the notice as one element. At 200% "Continue" can be reached | |
| 4 | Repeat step 3 with "Delete my account", and with the account mismatch delete | Their own "still on this phone" texts (`deleteAccount.wipeFailedBody`, `account.mismatch.wipeFailed`). After the restart: the photo line, after "Your account is deleted." if that shows; **never** "The earlier account's information is deleted from this phone." | |
| 5 | Delete my health information in airplane mode, then sign out anyway while still offline | The "still on this phone" text ends with "it tries again the next time you open it.", also after "Try again". It doesn't say "Deleting the app also removes this information.", and nothing says why. After the restart, the photo line on onboarding screen 1 has no last sentence either (RF-183) | |
| 6 | Open `tothe100://debug/photo-fake?photoDelete=work`, then close the app and open it again | No photo line on onboarding screen 1 | |

#### MT-BE-12 · A photo whose hidden data can't be removed isn't sent · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-158 (Dr. Fatima, 23 Dec); architecture 7.1 | A build with Snap (MT-BE-08) in which removing the photo's hidden data (such as the place it was taken) is **forced to fail**: open `tothe100://debug/photo-fake?photoClean=fail` (needs a development build bundled with `EXPO_PUBLIC_E2E_SEED=1`; off by default, and a store build can't turn it on). At the end open `tothe100://debug/photo-fake?photoClean=work` | AZ, JA | No (unit tests: `jpegMetadata.test.ts`, `photoFiles.test.tsx`, `photoFake.test.tsx`) |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Take a photo of a meal | "Couldn't read this photo. Try again in better light, or choose the foods instead." (`ai.read.couldNotRead`). The photo isn't sent: no request in the network log or on the server | |
| 2 | Tap "Choose foods" (`snap.chooseFoods`) | The check-in opens at the Food card; foods can be chosen and saved by hand | |
| 3 | Take a photo again. On the same message tap "Try again" (`common.tryAgain`) | The camera opens for a new photo. The first one isn't sent | |

#### MT-BE-13 · Real phones: no photo file stays, and no place is sent · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-158 (Dr. Fatima, 23 Dec: **must pass before the first build outside the team**); architecture 7.1 | A real Android phone and a real iPhone, each with a **debug build** (its files can't be read in a release build). For steps 6 and 7 the build uses a test server on a computer with `AI_VENDOR=fake`, over plain `http` on the same Wi-Fi. On the computer: `adb`, Xcode, `mitmproxy` and `exiftool`. Location is on for the phone's camera app. Photograph food or an object, never a person or a document | Android, iPhone; camera, photo picker | No (unit tests: `photoFiles.test.tsx`, `jpegMetadata.test.ts`) |

**How to list the app's cache.** Android: `adb shell run-as com.tothe100.app find cache -type f`. iPhone: Xcode → Window → Devices and Simulators → the phone → Hale → Download Container; in Finder, Show Package Contents → `AppData/Library/Caches`.

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Android only, to prove that the check works: `adb shell "run-as com.tothe100.app sh -c 'mkdir -p cache/ImagePicker cache/ImageManipulator; echo x > cache/ImagePicker/a.jpg; echo x > cache/ImageManipulator/b.jpg'"`. List the cache, then force-stop the app, open it and list again | The first list has both files, the second has neither | |
| 2 | Take a photo with the camera. Leave "Your meal" open and list the cache | `ImagePicker` and `ImageManipulator` are empty or missing, and there is no new `.jpg`, `.jpeg`, `.png` or `.heic` file anywhere else in the cache | |
| 3 | Do the same with a photo from the picker. The picker is offered when camera access is off for the app | As step 2. The original is still in the phone's gallery | |
| 4 | Open the camera from the app, take the picture but don't confirm it, and force-stop the app. Open it again and list the cache | As step 2 | |
| 5 | Android only: turn on Developer options → "Don't keep activities". Open the camera from the app, take the picture and confirm it. When the app is back, list the cache without restarting it. Then tap "Take a photo" again. At the end turn the option off | The app may be back on its first screen, without the photo; that is fine. The cache is as step 2. If "Take a photo" then does nothing until the app restarts: Fail, known RF-163 | |
| 6 | In the phone's camera app take a photo and check that the gallery shows its place on a map. Set the phone's Wi-Fi proxy to `mitmproxy` on the computer. In the app choose that photo with the picker. In `mitmproxy` open the `ai-extract` request, copy `image.data` to `sent.txt`, run `base64 -d < sent.txt > sent.jpg` and `exiftool sent.jpg` | `sent.jpg` opens as the same meal. `exiftool` shows **no** line with GPS, Make, Model, Software or Date/Time Original. The lines about the file itself (name, size, file dates) don't count | |
| 7 | Do step 6 with a photo taken inside the app, once with the phone upright and once sideways (Hirao: turning is done by the phone's own image code, so it needs a real Android phone) | The same, and both pictures are the right way up in `sent.jpg` and in "Your meal" | |
| 8 | Turn the Wi-Fi proxy off and delete `sent.txt` and `sent.jpg` | Done | |

#### MT-BE-14 · Real phones: no small picture in an image cache, no copy in the gallery · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-158; Gunduz's list, 23 Dec | A real Android phone with a debug build; for step 3 at least two Android brands (such as Samsung and Pixel), because each has its own camera app. Step 3 also on an iPhone | Android brands, iPhone | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Open "Snap or say a meal" and save the list: `adb shell run-as com.tothe100.app find cache files -type f > before.txt`. Take a photo, wait for "Your meal" with the small picture, and save the list again as `after.txt`. Compare them with `diff before.txt after.txt` | No new file in an image cache folder (a name such as `image_cache` or `image_manager_disk_cache`) | |
| 2 | For any other new file you can't explain: `adb exec-out run-as com.tothe100.app cat <file> > check.bin`, then `file check.bin` | Not a picture (JPEG, PNG or WebP). Delete `check.bin` | |
| 3 | Note the newest picture in the phone's gallery, all albums. Take a photo in the app, save the meal and look again after a minute | No new picture. If there is one, write down the phone and its camera app: the phone saved it, but our text says that no copy is kept, so it goes to Dr. Fatima | |

#### MT-BE-15 · Answers and review day come back after signing out · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-210 (`docs/architecture/rf210-answers-sync.md` 1, 3 and 7); Dr. Fatima, ruling 4 | A backend build with RF-210 R3. Setup finished with consent: main focus Sleep, alcohol "Yes" with the three alcohol questions answered (from the build with their sync, 2f), a weight, "3 to 5" close people, review day Saturday; a reason ticked. Signed in, online. A few check-ins | AZ, JA | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Wait for sync. Note the score, the measured areas and the weight on the Body page. In Me → Notifications change the day to Monday and note the line. Set the check-in time to 19:00 | Saved | |
| 2 | Me → "Sign out". Read the screen, then sign out | No warning about changes. "Saved only on this phone" names "Some setup answers: …". Then the welcome screen with "You're signed out." and no reminders | |
| 3 | Sign in on the welcome screen, agree to the health information, and go through setup again without changing anything | The main focus and the alcohol answers are filled in with yours, and "Your rhythm" has Monday, not Sunday. If the download is still running, they can appear later; then check them in step 4 | |
| 4 | Look at Home, the Body page, Family and friends, and Me → Notifications | The same measured areas and the same score as in step 1 (same day). The weight has its old date. Monday is ticked, with the same line. Only the answers from the list in step 2 are gone | |
| 5 | Look at the check-in time, app lock, language and the Need help country | As on a new phone: these are saved only on the phone, as the sign-out screen says | |
| 6 | Sign out and in again. In setup tap Skip on every screen that has it | Still your answers and Monday. Skip never puts Sunday or an empty answer over them | |

#### MT-BE-16 · Setup answers and the review day on two phones · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-210 3 (two phones); RF-201 | A backend build with RF-210 R3. Phones 1 and 2 on one account, health information on, review day Sunday, both online and showing the same. Not on a Sunday | — | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Phone 1: change the review day to Monday. Open the app on phone 2 | Phone 2 shows Monday ticked, the same "Your next review is on {date}.", and "Review on Monday" in Me, without a restart. Its reminder follows | |
| 2 | Airplane mode on both. Phone 1: Saturday. A minute later phone 2: Sunday. Then both online, and open each app twice | Both show the same day: the last choice, Sunday. Earlier weeks in Progress keep their dates on both | |
| 3 | Phone 1: Me → Notifications: turn the review reminder off and change its time | Nothing changes on phone 2: reminder switches and times are per phone | |
| 4 | Phone 2: set the date one month ahead and change the review day. Then the right date again, online, and open the app several times | Phone 1 never shows a day from that change. In the end phone 2 shows the account's day too | |

#### MT-BE-17 · Review day and setup answers with the health agreement off and on · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-210 2 and 3; notifications.md NT7 3; F15 (health delete) | A backend build with RF-210 R3. Phones 1 and 2 on one account, health information on, review day Sunday | AZ, JA | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Phone 1 in airplane mode: change the review day to Monday, then turn health information off in Me. Online again | In Notifications only "The weekly review is off while your score is off."; no day to tap. Phone 2 still has Sunday: nothing is sent while it is off | |
| 2 | Phone 1: turn health information on again and wait for sync | Monday is ticked on phone 1, and phone 2 gets Monday too. The weekly review is back with its switch and time | |
| 3 | Phone 1: "Delete my health information". Then turn health information on again | The alcohol answers, main focus, weight and close people are gone on both phones and don't come back. The review day is still Monday: it is a setting | |
| 4 | A new account: in setup choose a main focus and "Continue without agreeing". Finish and sign in | Nothing of the focus or the review day reaches the account: on a second phone, signed in to the same account, neither is there | |
| 5 | On the first phone turn health information on and wait for sync | Now both are in the account and on the second phone | |

#### MT-BE-18 · Sign-out warning with a changed review day · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-210 3 (sign-out check); Dr. Fatima, ruling 4.2; architecture 5.3.3 | A backend build with RF-210 R3. Signed in, health information on, everything sent. Start each step from this state. Tap "Cancel" at the end of each step except the last | AZ, JA, 200%, TalkBack | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Airplane mode. Change the review day. Me → "Sign out" → "Sign out" | "Some changes aren't in your account yet" with a count of at least 1, "Try again" as the main button, "Sign out anyway" and "Cancel" | |
| 2 | Airplane mode off, "Try again" | The change is sent and the sign-out goes on without a warning. After signing in, the new day is there | |
| 3 | Airplane mode. Change the review day, turn health information off, then online. "Sign out" | "Some changes can't reach your account" with the line that some details are saved only on this phone because health information is off (`account.unsynced.heldLine`). No count for the day and no "Try again"; "Sign out anyway" is the main button | |
| 4 | With everything sent, turn health information off. "Sign out" | No warning: the day is in the account | |
| 5 | A new account: in setup continue without agreeing, skip the main focus, and choose Saturday as the review day. Sign in, then "Sign out" | The same warning as in step 3. With Sunday instead of Saturday, and nothing else answered: no warning | |
| 6 | Step 3 again, with "Sign out anyway". Sign in and agree | The day from before the change is ticked: what the warning said is true | |

#### MT-BE-19 · Two phones with different answers on health information: the notice · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-226; architecture 5.3.13 section 7; other-screens.md | A backend build with RF-226. Two spare phones on one account, setup finished, health information on, everything sent. Phone 2's clock is set five hours ahead by hand (section 0.6). Which answer counts with other clocks is tested in `twoDevices.integration.test.ts`, not by hand | AZ, JA, 200%, TalkBack, Dark | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Both phones in airplane mode. Phone 2: turn health information off in Me, then on again. Phone 1: turn it off | Phone 2 shows it on, phone 1 off. No notice on either | |
| 2 | Phone 1: airplane mode off, Home open for 15 seconds. Then phone 2: airplane mode off, on the Me tab, for 30 seconds | No notice over Me. On phone 2 health information goes off | |
| 3 | Phone 2: open Home | One dialog without a title: "We have different answers from you about using your health information. To be safe, we've turned this off. What you've already saved stays, but isn't used for your score or suggestions. You can delete it, or turn this back on, in Me." (`me.privacy.healthOff.answersDiffer`), with "OK" only. Home shows no score. It doesn't say which phone, when, or that a clock is wrong. | |
| 4 | "OK". Go to Me and back to Home, then force-stop the app and open it | The dialog doesn't come back. In Me health information is still off, and yesterday's check-in is still there | |
| 5 | Phone 1: open Home and wait 30 seconds | The same dialog, once: "OK" on phone 2 didn't close it here. Close it with Back (Android) or "OK"; it doesn't come back | |
| 6 | Phone 2: turn health information on in Me. Open Home on phone 1 and wait 30 seconds | On on both phones, with the score back and no dialog. AI reading and sharing stay off until each is turned on again | |
| 7 | Steps 1 and 2 again. Before Home is opened on phone 2, turn health information on in Me, then open Home | No dialog: the newer answer counts | |

#### MT-BE-20 · Blood pressure from the health app on two phones · **P1**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| health-numbers 7.1 and 13 cases 28c, 28d, 28g, 28h; rulings of 27 Dec, 6.1; architecture 5.3.7 | **Switched off:** nothing reads blood pressure from the phone yet, and only the seed link shows these readings. A backend build that is also a debug build bundled with `EXPO_PUBLIC_E2E_SEED=1`, with 2b D2, on both phones. Start both phones fresh before each scenario: a link opened on one phone doesn't remove the other phone's readings. Phones A and B on one test account, same time zone, health information on, everything sent. After 08:40 in the morning. Open the seed links only where a step says so | AZ, JA | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | A: open `bloodPressureAfterTyped` and wait for the sync. B: open the list | B has the typed 128/82 with its numbers. Today's reading is there without them: "Blood pressure", "Not answered yet…" and "The numbers aren't on this phone…". B can't answer it | |
| 2 | A: answer it with "No". Wait for the sync | B shows "No" for it, still without the numbers. Blood pressure doesn't count on either phone | |
| 3 | A: open that reading and leave the page open. B: delete it. Wait for the sync | A's page closes with "This reading was deleted." The reading is gone on both, and 128/82 counts again. It doesn't come back after closing and opening both apps | |
| 4 | Both in airplane mode. Open `bloodPressureFirst` on both. A: open the reading, choose "Yes", don't save. B online, wait for the sync, then A online | Both saved the same reading, so one stays. Either A's page stays open with "Yes" chosen, or it closes without any message and "Yes" is saved nowhere. In the end one reading from today on both phones, not answered | |
| 5 | A: open the reading from today again. B: turn health information off in Me. Wait for the sync | A goes to Home without a message about the reading. The score is off on both | |
| 6 | Turn health information on again and wait. A: open the reading. B: Me → "Delete my health information". Wait for the sync | A goes to Home without a message about the reading. No reading is left on either phone, also after closing and opening both apps | |

By unit test, not by hand: a newer reading from the other phone that replaces the open one (28f), and Save or Delete tapped just as it goes (28i). The seed has only one time for today. A real import, a refused permission and 28e get their own cases when the import is built.

#### MT-BE-21 · The health agreement stops counting on another phone while a page is open · **P0**

| Source | Preconditions and test data | Variants | Maestro |
|---|---|---|---|
| RF-250; rulings of 31 Dec, last section; design README 7.1 | A backend build with RF-250, part 1 (step 5: parts 3 and 4; step 6: part 5, and the fake AI of MT-BE-08). Phones A and B on one test account, persona A with a quit date of 2 days ago, health information on, both online and showing the same. Step 9 needs the local stack and the setup of MT-BE-10 | AZ, JA, TalkBack | No |

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | A: open the plan, "Change quit date", and leave it open. B: turn health information off in Me. Wait for the sync | A's page stays open, without a message | |
| 2 | A: "Tomorrow", "Save new date" | The line in place: "That wasn't saved, because health information is off." (`common.notSaved.healthOff`). The old quit date stays | |
| 3 | A: Back, "Stop the quit plan", "No, not right now". Then turn health information on again on B and wait for the sync | "Quit plan stopped." on A. After the "on" neither phone has a plan | |
| 4 | Both with health information on. A: Me → Profile → Tobacco or nicotine, change an answer, don't save. B: turn health information off. Wait for the sync | A goes back to Profile without a message, because nothing was saved. The tobacco row is gone. After turning it on again the old answer is there on both | |
| 5 | Both with health information on. A: open a page and don't save; B: turn health information off; wait for the sync; then on again. Do this for: a new blood pressure up to the question about the target range; Areas to add → a typed weight (or waist, if the weight is there); Home → your focus → "Change focus" with another idea ticked; and on the review day, the weekly review on its second question | A goes to Home without a message each time, because nothing was saved. Nothing half typed stays: after the "on" the new reading and the new weight (or waist) are on neither phone, a weight that was saved before and the old focus are still there, and "Try again" never shows | |
| 6 | Both with health information on. A: open the check-in and leave it open. B: turn health information off. Wait for the sync. A: tap an alcohol answer, then a mood, then Done. The same for a meal with a beer can't be tried by hand yet: the test server's AI never finds food. The automated tests cover it (`agreementCheckIn.test.tsx`, "a meal log") | The alcohol card stays. Its tap goes back, with one line above Done: "That wasn't saved, because health information is off." The mood is saved and takes the line away, and Done works. "Try again" never shows | |
| 7 | Both with health information on. A: start a new plan with "Today" and wait for the sync, then open "Change quit date". B: Me → "Your country", choose another country, and close the agreement with ✕. Wait for the sync. A: "Tomorrow", "Save new date" | "That wasn't saved. Answer the health agreement first." (`common.notSaved.agreementNeeded`). Nothing changes | |
| 8 | Agree on B, wait for the sync. A: "Tomorrow" again, "Save new date" | "Quit date changed." The same date on both. It was never saved by itself before this tap | |
| 9 | On one phone with the preconditions of MT-BE-10 and a new plan with "Today": do steps 1 and 2 of MT-BE-10. Open the plan with `tothe100://quit-plan`, "Change quit date", "Tomorrow", "Save new date". Then Back, "Stop the quit plan", "Stop the plan" (on the quit date itself the window doesn't ask "Are you smoke-free now?") | The date: "That wasn't saved. Update the app first, then answer the health agreement." (`common.notSaved.updateFirst`). Then "Quit plan stopped." | |

By unit test, not by hand: a "no" that arrives between the tap and the save. A page that closes by itself then shows the reason in a toast for 10 seconds; the moment is too short to hit by hand.

---

## 17. Findings from writing these cases

Code and spec disagree, or the build says something that is not true for it. Cases expect what the product should do and record "Fail, known MF-xx" until the fix (section 0.4). Rulings from the 10 Dec review (Kataoka, Hirao, Dr. Fatima) are recorded in the last column.

| # | Finding | Where | Owner and ruling |
|---|---|---|---|
| MF-01 | **"Offline · will sync" in a build that never syncs.** Home shows `home.offline` whenever the phone is offline (`homeState.ts` `showOffline: input.isOffline`), also in the phone-only APK | `HomeHeader.tsx:28`; MT-OFF-01 step 3 | Hirao, Sulaman. **Fixed in #276** (`homeState.ts`: `showOffline: isOffline && hasBackend`; `homeState.test.ts`). Checked on the #276 release APK, airplane mode, 11 Dec |
| MF-02 | **Me is missing rows the spec lists:** other-screens "Me tab" items 3 (Profile: birth year, sex, height, wheelchair, typical day), 5 (hide weight numbers, phone permissions), 6 (Notifications), 7 (Connected data) and 9 (Language and units) are not in `me.tsx` | `src/app/(tabs)/me.tsx`; MT-AREA-03 step 3, MT-NOT-11 | Sulaman. **Ruled (G-01):** all five before 18 Jan, in this order: Notifications and NT6, Language, Profile with hide weight, Connected data. **Notifications built** with 1d, 26 Dec (MT-NOT-11 to 14), the review day with RF-210 R3 (MT-NOT-15). **Language built** with 1c, 26 Dec (MT-ME-22). **Profile's first card and the units built** with 1e-1, 26 Dec (MT-ME-23, 24). **Tobacco, weight, waist, hide weight and alcohol built** with 1e-2, 27 Dec (MT-ME-26 to 29). **Connected data built** with 2e, 27 Dec (MT-ME-30). Open: phone permissions |
| MF-03 | **Lines that send people to Me for something Me doesn't have yet:** "Your birth year, sex, height and typical day. You can change them in Me." (`me.privacy.deleteHealth.kept.profile`); "No problem. You can add things yourself and connect later in Me." (`onboarding.consent.permissionDenied`) | en.ts; MT-PRIV-03 step 2, MT-ONB-05 | Halimat, Seima. **`kept.profile` fixed 12 Dec:** "You can change them in Me." dropped until the Profile row exists (Dr. Fatima), no full stop (Halimat), AZ/JA confirmed (Seima). The height line is gone: the Body page asks for the height itself (Areas to add, 26 Dec). The `permissionDenied` line: true since RF-154; since 2e the way is Me → Connected data (MT-ME-19 step 1) |
| MF-04 | **Reminder copy: stories vs code.** NT1 says "Your 20-second check-in is ready"; `en.ts` has "Your check-in is ready when you are." (`notifications.checkIn.body`). NT6's rhythm line differs from `onboarding.rhythm.notificationsPrimer`, and today's "At most 1 gentle reminder a day" is untrue on review day | stories/notifications.md NT1, NT6; en.ts; MT-ONB-17, MT-NOT-03 | **Ruled (G-05):** `en.ts` reminder text is right; NT1 and NT6 are stale, Kataoka fixes the stories. The rhythm line becomes "Only the reminders you choose. The text stays neutral, with nothing personal on your lock screen." (T-RS7); until it lands, Fail, known RF-10 |
| MF-05 | **NT6's "Turn on reminders?" card and NT7 (Me → Notifications) are not built**; no keys for them in `en.ts`. Someone who says no to the prompt has no way back in the app | NT6, NT7; MT-NOT-10 (Blocked), MT-NOT-11 to 15 | Sulaman, Halimat. In scope first under G-01. **NT7 built** with 1d, 26 Dec: "Turn on" and "Open settings" are the way back. The review day: RF-210 R3. **Open:** NT6's card on Home |
| MF-06 | **F15 test plan DA1 quotes an old title** ("Delete everything?"); the screen says "Delete your account?" (`me.privacy.deleteAccount.title`) | f15-test-plan.md DA1 | Malik, own plan |
| MF-07 | **Snap asks for consent in a build with no AI.** In the take-home APK, "Take a photo" shows the health consent (if off) and the AI consent with raw `{AI_VENDOR_NAME}` and records a consent (version 0.x) before saying AI isn't ready (`useSnapFlow.ts`: consent is checked before the backend). Me also offers AI reading | `useSnapFlow.ts:300-330`; MT-SNAP-01, 02, MT-ME-01, 04 | Hirao, Sulaman. **Fixed in #276** (`snap.test.tsx:203`, `aiConsentScreens.test.tsx:40`). Checked on the #276 release APK, 11 Dec. Follow-on: the offline buttons (G-13) |
| MF-08 | **The Save screen's sign-in buttons silently finish onboarding** under "So it's safe if you change or lose your phone." and "Your data is stored in the EU and encrypted." (RF-09). Nothing is saved anywhere but the phone | `SaveStep.tsx`; `onboardingServices.ts:155`; MT-ONB-18 | Sulaman, Halimat. **Ruled (G-03):** fixed in code before the next phone-only handout; for Monday, a line in the test script only. **Fixed by RF-192**, not yet seen on a device |
| MF-09 | Self-harm SF3: whether the onboarding "why" text is stored and exported when it matched | self-harm plan SF3; MT-SAFE-04 | **Closed. Ruled: SF3, 4 Dec** (the text is kept as typed, `reasonOther`; nothing records the sheet) |
| MF-10 | **An unanswered wheelchair answer is scored as "No".** `wheelchair === true` turns `null` into `false` in `AreaDetailScreen.tsx:120` (also `:215`, `:231`), `firstScore.ts:73`, `useFirstScore.ts:49` and `useFocusOffer.ts:17`. After "Delete my health information" a wheelchair user is scored on steps. There is no Activity key for the wheelchair question yet. A wheelchair answer skipped at onboarding may hit the same default | MT-PRIV-06 step 2 | Hirao, Gunduz; Halimat for the wording. **Beta blocker** (Dr. Fatima). **Fixed (code) 31 Dec: RF-249**; check with MT-PRIV-06 step 2 and MT-AREA-16 |
| MF-11 | **The T7 language button on screen 1 is not in `WelcomeStep.tsx`.** It matters most for Azerbaijani users on iPhone (no Azerbaijani system language) | `components/OnboardingSteps/WelcomeStep.tsx`; MT-ONB-19 | Sulaman; second under G-01. **Built** with 1c, 26 Dec (Gunduz); Azerbaijani, large text and screen readers still to check (MT-ONB-19, 21, 22) |
| MF-12 | **WR6 story vs `en.ts`:** the story asks "How many people could you call in a crisis?"; `en.ts` has "How many people could you count on if you had a problem?" (`weeklyReview.quarterly.closePeople`). MT-WR-09 quotes `en.ts` | stories/weekly-review.md WR6 | Kataoka (story), Halimat. **Ruled:** `en.ts` is right ("How many people could you count on if you had a problem?", Dr. Fatima's F4 wording, RF-12); Kataoka updates WR6 and PRD F1. Still open: scoring spec 6.7 says this question is asked every 6 months, WR6 asks it quarterly; Hirao and Halimat to agree |
| MF-13 | **"Choose foods instead" opens the check-in at the top, not at the Food card** (snap-confirm 2, lines 40 and 430; daily-check-in line 230). Seen on the #276 release APK: it opens on "Last night" | MT-SNAP-01 step 4, MT-CHK-10 steps 2-4 | Sulaman (Halimat). **Fixed in #277** (`checkInFoodFocus.test.tsx`). Morning limit open: G-15 |
| MF-14 | **`HealthConsentView` borrows the AI consent's keys** `aiConsent.tickBoxError` and `aiConsent.agree`. Split them into `healthConsent.tickBoxError` and `healthConsent.agree` with the same English. P2 | `HealthConsentView.tsx:48`, `:59`; MT-ME-03 step 2 | Sulaman (Halimat). **Fixed in #277** |
| MF-15 | **✕ scrolls away on "Update the app" from 150% text.** `HealthConsentUpdateView` doesn't set `keepsCloseVisible`, so ✕ scrolls with the title. Without a store link it is the only button on that screen. Found by Halimat, 23 Dec, by reading; not seen on a device | `HealthConsentUpdateView.tsx`; MT-BE-10 step 5 | Sulaman. **Fixed in RF-130 part 2**, 23 Dec (`snapFrameLargeText.test.tsx`, 150% and 200%). Still to check on a device: MT-BE-10 step 5 |

## 18. Traceability

### 18.1 Cases per area and priority

| Area | P0 | P1 | P2 | Total |
|---|---|---|---|---|
| MT-INS | 4 | 0 | 0 | 4 |
| MT-ONB | 5 | 17 | 1 | 23 |
| MT-HOME | 3 | 3 | 2 | 8 |
| MT-CHK | 3 | 8 | 0 | 11 |
| MT-AREA | 3 | 18 | 0 | 21 |
| MT-SCORE | 1 | 2 | 0 | 3 |
| MT-WR | 1 | 13 | 1 | 15 |
| MT-FOC | 1 | 5 | 0 | 6 |
| MT-QP | 4 | 4 | 0 | 8 |
| MT-HELP | 8 | 2 | 0 | 10 |
| MT-SAFE | 4 | 0 | 0 | 4 |
| MT-SNAP | 2 | 1 | 0 | 3 |
| MT-ME | 13 | 19 | 1 | 33 |
| MT-PRIV | 8 | 3 | 1 | 12 |
| MT-NOT | 2 | 12 | 1 | 15 |
| MT-OFF | 1 | 0 | 0 | 1 |
| MT-GEN | 0 | 5 | 0 | 5 |
| MT-BE | 13 | 8 | 0 | 21 |
| **All** | **76** | **120** | **7** | **203** |

### 18.2 Stories and areas to cases

Story or area → cases. **Bold "none"** = no case runs in the take-home build; the reason is given.

| Story or area | Cases |
|---|---|
| PRD F1 Onboarding | MT-ONB-01 to 23, MT-SAFE-01 to 04 |
| PRD F2 Home | MT-HOME-01 to 08 |
| PRD F3 Daily check-in | MT-CHK-01 to 11 |
| PRD F4 Photo and voice logging | MT-SNAP-01 to 03 (not ready), MT-CHK-10, MT-ME-04; MT-BE-08 (fake AI), MT-BE-11 to 14 |
| PRD F5 Weekly review and focus | MT-WR-01 to 15, MT-FOC-01 to 06, MT-AREA-04 |
| PRD F6 Health data import | MT-ONB-01, 05, 06, 20; MT-HOME-04, 06; MT-CHK-01 step 2; MT-ME-18 to 20, 30, 33; MT-ME-32, MT-WR-13 (weight); MT-AREA-17 to 19, MT-BE-20 (blood pressure, switched off) |
| PRD F7 Health numbers | MT-AREA-13, 14; MT-AREA-17 to 19, MT-BE-20 (blood pressure from the health app, switched off); MT-AREA-06 step 4 (the area page), MT-AREA-08 step 4. The lab photo isn't built |
| PRD F8 Area detail, How your score works | MT-AREA-01 to 21, MT-SCORE-01 to 03 |
| PRD F9 Quit-smoking mode | MT-QP-01 to 08, MT-AREA-06, MT-CHK-06, MT-WR-05 |
| PRD F10 Buddy | **none**: not built (Family tab is a placeholder, MT-HOME-06) |
| PRD F11 Extras badges | MT-CHK-01 step 6 (the extras card only); **badges: none**, not built |
| PRD F12 Progress tab | MT-HOME-06 (placeholder only) |
| PRD F13 Need help and safety | MT-HELP-01 to 10, MT-SAFE-01 to 04, MT-CHK-08 |
| PRD F14 Subscriptions | **none**: no paywall in internal builds (decision 42) |
| PRD F15 Privacy and account | MT-ME-01 to 07, MT-ME-10 to 17, 21, 33, MT-PRIV-01 to 12, MT-BE-04 to 07, 09 to 19, 21 |
| "Your country" (RF-130) | MT-ME-10 to 17, MT-BE-09, 10 |
| Connecting Apple Health or Health Connect after setup (RF-154, RF-155) | MT-ME-18 to 20 |
| Connected data in Me (2e) | MT-ME-30, MT-HOME-06 step 1 |
| AI reading agreement (RF-169) | MT-ME-21 |
| Two different answers on health information (RF-226) | MT-BE-19 |
| A save refused because of the health agreement (RF-250) | MT-QP-07, 08, MT-BE-21, MT-ME-02 step 5, MT-ME-03 step 4 |
| What is saved on the phone doesn't open (RF-253) | MT-GEN-05 |
| PRD F16 Notifications | MT-NOT-01 to 15 (10 Blocked) |
| T7 In-app language | MT-ONB-19, 21, 22, MT-ME-08, MT-ME-22 |
| Profile in Me, units (feature plan 1e) | MT-ONB-08, MT-ME-23, 24, 26, 27, MT-WR-12; weights from the health app (2i): MT-ME-32 |
| Help and contact in Me (feature plan 1f) | MT-ME-25 |
| Our three alcohol questions (feature plan 2f) | MT-ONB-23, MT-ME-31, MT-CHK-07 step 3 |
| PD1 Delete my health information | MT-PRIV-03 to 06 |
| PD2 Deleted days stay deleted | MT-PRIV-03 step 8, MT-SCORE-02 |
| PD3 Delete my account | MT-PRIV-07, 08, 10, 11; MT-BE-07 |
| PD4 Export my data | MT-PRIV-01, 02, 09, 12 |
| PD5 App lock | MT-ME-05 to 07, MT-PRIV-02, 08, MT-NOT-07, MT-HELP-01 step 3, MT-INS-04 |
| PD6 Quit day 1 | MT-QP-02 |
| NT1 Daily reminder | MT-NOT-03, 04, 09 |
| NT2 Weekly review reminder | MT-NOT-05, MT-WR-03 |
| NT3 Quiet hours | MT-NOT-06 (minute edges by unit test) |
| NT4 Neutral text, in the app's language | MT-NOT-03 steps 1, 4, 5 |
| NT5 Cancel on sign-out and wipe | MT-NOT-08, MT-PRIV-07 step 6, MT-BE-04 |
| NT6 Permission at the right moment | MT-NOT-01, 02, 10 (10 Blocked) |
| NT7 Me → Notifications | MT-NOT-11 to 15 |
| WR1 Know when my review is ready | MT-WR-01, MT-NOT-05 |
| WR2 See my week | MT-WR-01 |
| WR3 One personal insight (Plus) | **none**: needs the paywall; MT-WR-01 step 2 checks that its line is hidden |
| WR4 Answer this week's questions | MT-WR-01, 04, 05, 10, 14 |
| WR5 Monthly questions (WHO-5 and weight) | MT-WR-08 (weight, in-room debug build with the `monthlyReviewDue` seeds, built in #277), MT-WR-13 (not asked with a recent weight from the health app); **WHO-5: none**, off until the licence |
| WR6 Quarterly questions | MT-WR-09 (P1, due before the 15 Feb store submission) |
| WR7 Choose next week's focus | MT-WR-01, 06, 15, MT-AREA-04 |
| WR8 Stop and come back, or skip it | MT-WR-02, 07 |
| WR9 First review | MT-WR-03 |
| WR10 Easy at any age and text size | MT-WR-01 step 7 (under 1 minute) and its variants |
| WR11 Count my focus days | MT-FOC-01 to 06 |
| WR12 Focus ideas that fit the week | MT-WR-01 step 5 (shown; the rules are unit-tested) |
| HN1 to HN8 Health numbers | MT-AREA-13 (all readings, change, delete), MT-AREA-14 (leaving blood sugar out), MT-AREA-17 to 19 and MT-BE-20 (from the health app, switched off); the lab photo isn't built |
| Decision 80 (take-home release APK) | MT-INS-01, MT-HELP-02 to 05, MT-SNAP-01, MT-ONB-18 |
| Reinstall | MT-INS-03; MT-BE-02 (with an account) |
| Offline | MT-OFF-01, MT-HELP-08, MT-SNAP-03, variants |

## 19. Gaps and questions

| # | Question or gap | For | Status |
|---|---|---|---|
| G-01 | Me's missing rows (MF-02) | Kataoka | **Ruled:** all five in scope before 18 Jan, in this order: Notifications and NT6, then Language, then Profile with hide weight, then Connected data. All built by 27 Dec (MF-02 has what is left) |
| G-02 | Snap and consent in a build without AI (MF-07) | Dr. Fatima, Hirao | **Ruled and fixed in #276:** Snap checks "AI available" before consent. Dr. Fatima preferred, but did not require, a fix before Monday |
| G-03 | Save screen sign-in buttons in the phone-only build (MF-08) | Kataoka, Dr. Fatima | **Ruled:** fixed in code before the next phone-only handout; for Monday, a script line only. **Fixed by RF-192** |
| G-04 | "Offline · will sync" without sync (MF-01) | Hirao, Halimat | **Ruled:** hide the line when there is no backend |
| G-05 | Reminder copy, NT1 vs `en.ts` (MF-04) | Kataoka, Dr. Fatima | **Ruled:** `en.ts` is right; NT1 and NT6 are stale (Kataoka fixes the stories) |
| G-06 | SF3: is the onboarding "why" text stored and exported when it matched? | Dr. Fatima | **Closed. Ruled: SF3, 4 Dec** (MT-SAFE-04) |
| G-07 | Monthly, quarterly and skipped reviews need weeks of clock moves | Hirao, Kataoka | **Ruled:** WR8 skip on the release APK on the emulator with the clock moved one week (MT-WR-07). WR5 weight: once on the in-room debug build bundled with `EXPO_PUBLIC_E2E_SEED=1`, with the `monthlyReviewDue` and `monthlyReviewDueHideWeight` seed scenarios (built in #277), before 18 Jan (MT-WR-08). WR6 before the 15 Feb store submission (MT-WR-09, P1 with its due date) |
| G-08 | The "Choose a time" picker past 23:30 (MT-ONB-17 step 3): wrap to 00:00 or stop? No spec line | Halimat | **Closed. Ruled (Halimat): stop.** At 23:30 "More" no longer changes the time; from 00:00 "Less" no longer changes it (MT-ONB-17 step 3) |
| G-09 | What Activity shows after a health delete while the wheelchair answer is unanswered (MT-PRIV-06) | Halimat, Dr. Fatima | **Ruled:** not scored on steps; shows the gap with the wheelchair question until answered (other-screens.md, "Wheelchair answer after deleting"). **Built 31 Dec** with RF-249; texts signed by Dr. Fatima ([pillar-detail 4.5](../design/pillar-detail.md#45-activity-and-the-wheelchair-question)) |
| G-10 | Android per-app language: does the APK declare its locales so Android 13+ lists Hale (MT-ME-08 step 4)? | Sulaman | Open |
| G-11 | Moving the phone clock on team phones | Hirao | **Ruled:** emulator or a spare test phone only, never a tester's daily phone |
| G-12 | iPhone: every case here is Android. iOS variants (VoiceOver, Apple Health, Face ID) are added when the iPhone build exists | Malik | Open |
| G-13 | Snap offline in a build without AI: should it show the "not ready" line or the "need internet" line (MT-SNAP-03)? Internet would not help in this build | Hirao, Halimat | **Closed. Ruled (Halimat, Hirao, Dr. Fatima):** a build without AI never says "need internet": the unavailable line, never `snap.offline.line`, no "Needs internet" on the buttons. **Fixed in #277** (`snap.test.tsx`, offline test): `SnapScreen` passes `isOffline && services.isAvailable` to `ChooseView` |
| G-14 | No priority means "before the store but not the beta". MT-WR-09 is P2 with a due date; should 0.3 get a store-only level? | Kataoka | **Closed. Ruled (Kataoka): no new level.** A P1 case no beta tester can reach carries its own due date, no later than 15 Feb (section 0.3); MT-WR-09 is P1 |
| G-15 | Before 12:00, with yesterday's food already answered, the morning plan has no Food card, so "Choose foods instead" leaves the check-in at the top (MT-CHK-10 step 4). Should it show today's Food card then? | Halimat, Kataoka | Open |
| G-16 | On onboarding day, a morning check-in asks "What did you eat yesterday?" about a day before the person had the app (seen on the #277 APK, 11 Dec, 10:50). Should the yesterday cards start only from the day after onboarding? | Halimat, Kataoka | Open |
