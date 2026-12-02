# App lock test plan (F15, decision 52, story PD5)

| | |
|---|---|
| Owner | Malik (QA), 2 Dec 2026. Written before the build: Sulaman builds app lock this round |
| Feature | PRD F15; [story PD5](../product/stories/privacy-and-account.md#pd5-app-lock); [other-screens, "App lock"](../design/other-screens.md#app-lock-decision-52-1-dec-2026) (Halimat, screen behaviour, copy, test IDs); [Hirao's F15 plan 3](../architecture/f15-privacy-and-account-plan.md#3-app-lock) (overlay, privacy cover, allowlist, storage) and 7 (E10-E12, E15, E18) |
| Decision | **52:** the app locks on every cold start and again after **60 seconds or more** in the background (`appLockGraceSeconds = 60`). Off by default |
| Compliance | Dr. Fatima's [F15 checklist](../compliance/f15-consent-checklist.md): **B3** (device authentication first for "Delete my health information"), **A12** (the same for "Delete my account"), **A5** (account deletion removes the app lock setting); score display rules **H17** (app-switcher cover) |
| Replaces | [F15 test plan 4.7](f15-test-plan.md#47-app-lock-decision-52) (AL1-AL15, kept there as a pointer); DH33 and DA9 are AL19-AL22 here |
| Automation | Pending Maestro flows `apps/e2e/flows/lock-*.yaml` (tags `lock`, `seed`, `pending`), IDs in `apps/e2e/src/appLockTestIds.ts`, checks in `apps/e2e/src/appLockFlows.test.ts` (in `pnpm test`) |

## 1. Findings and asks (please read first)

Blocking first.

| # | Finding or ask | Where | Owner | Status |
|---|---|---|---|---|
| L1 | **Ask: a development-only `app-lock-fake` link**, so Maestro can drive the lock without a face or a finger. Maestro can't answer Face ID or a fingerprint prompt: on the iOS simulator that needs the Features menu (or `notifyutil`), on Android `adb emu finger touch`, both outside the flow. `tothe100://debug/app-lock-fake?auth=succeed\|cancel\|cancelAutomatic&screenLock=set\|none`, then Home. `succeed`: every prompt succeeds; `cancel`: every prompt is cancelled; `cancelAutomatic`: the prompt the lock screen opens by itself is cancelled, every prompt the person starts with a tap succeeds (so "Still locked" can be seen, and Unlock still works); `screenLock=none`: `getEnrolledLevelAsync` reports `NONE`. **Rules:** gated like the seed link (`__DEV__` and `EXPO_PUBLIC_E2E_SEED=1`, otherwise a redirect to Home); it **must survive an app restart** (the cold-start cases need it; for example a small development-only file, as the dev clock does), and `clearState` removes it; **a release build never reads it** (a unit test on the release path, as for the seed link); it fakes only the answer from `expo-local-authentication`, never the time away. `appLockDebugLinksAwaitingApp` fails when `apps/mobile/src/app/debug/app-lock-fake.tsx` exists and the entry is still listed. | `apps/mobile/src/app/debug/`, `platform-app-lock` (an injectable authenticator) | Sulaman | **Ask.** Without it the eight lock flows can't run; the cases fall back to "H" |
| L2 | **When does "Delete my health information" ask for authentication?** The sources disagree. Other-screens 3 puts it **after step 2's button** for the account ("device authentication if app lock is on" after the confirm dialog; cancelling returns to step 1, no message). Hirao's F15 plan 2.1 says "device authentication **before step 2**" for both. My old DH33 said "open the row, then authentication, then step 1". The health section of other-screens says nothing. **My proposal:** the same as the account, for both: after step 2's button, before anything is deleted; a cancel goes back to step 1 with no message. `lock-deletes-ask-auth.yaml` is written that way; if Halimat decides otherwise only its part 1 changes. | other-screens 2 (health), F15 plan 2.1 | Halimat (spec line), Hirao (plan) | **Question** |
| L3 | **The lock screen's own overlay must hide what is under it from the screen reader** (`accessibilityViewIsModal` on iOS, `importantForAccessibility="no-hide-descendants"` on the content below on Android). The spec says "nothing from the screen under it" and puts screen-reader focus on the title. Maestro reads the same accessibility tree, so the flows assert that Home's number and the tab bar are **not visible** while locked. If they fail there, a screen reader user can read the health data through the lock: that is an app bug, not a flow problem. | lock overlay in root `_layout.tsx` | Sulaman | Ask (built into the flows) |
| L4 | **Onboarding 9a's app lock toggle doesn't ask for authentication** today (`RhythmStep.tsx`, TODO(Sulaman) at line 42: it only stores `appLock` in the answers). It must ask like the Me row (cancelled means unchanged; no screen lock shows `needsScreenLock`) and write the same setting (`tothe100.app-lock.v1`). | `RhythmStep.tsx` | Sulaman | Open, with the build (AL24) |
| L5 | **Does the system prompt open by itself again when the person comes back from Need help to the lock screen?** The spec says "once when the lock screen appears". Either answer is fine; the flow doesn't depend on it (`cancelAutomatic`). | other-screens "App lock" | Halimat | Question (not blocking) |
| L6 | **Export my data** also asks for authentication when the lock is on (PD5, F15 plan 4). #147 wires it for the export link on both deletes (`confirmIdentity` before anything is read); the Me row is still to come. AL23 is now [export test plan](export-test-plan.md) EX3-EX4 and `export-lock-auth.yaml` | — | Sulaman | Link wired in #147; row open (EF1) |

## 2. Scope and levels

**In scope:** the Me row and onboarding 9a toggle, when it locks (cold start, 60 s, short interruptions, clock moved), the lock screen and its one calm "Still locked" line, Need help while locked, keeping the person's place, the app-switcher cover and Android screenshot block, the turned-off notice, both deletes and Export asking first, the setting removed with the account, 200% AZ and JA.
**Out of scope:** the phone's own biometric dialogs (Apple's and Google's), repeated-failure lock-outs (the OS owns them; we must not add a counter).

| Level | Tool | What it proves | Who |
|---|---|---|---|
| U | Vitest, `packages/platform-app-lock` with a fake clock and a fake `LocalAuthentication` | 59 s no lock, 60 s lock, cold start locks, clock moved back or forward locks, no screen lock turns it off, turning on needs a successful authentication, allowlisted routes (F15 plan 8) | Sulaman |
| R | Jest + RNTL | Lock screen states and order, "Still locked" announced, Need help link works while locked, Me row and onboarding 9a toggle, the deletes wait for authentication | Sulaman |
| M | Maestro, `apps/e2e/flows/lock-*.yaml` through the `app-lock-fake` link (L1) | The same on a device build, end to end; 30 s and 90 s real time away | Malik |
| H | By hand on the iPhone 17 simulator (Face ID enrolled) and the Pixel 7 emulator (PIN and fingerprint) | Real Face ID, Touch ID, fingerprint and passcode prompts, Control Centre, call banner, app-switcher cover, screenshots blocked, TalkBack and VoiceOver | Malik |

## 3. Test data and setup

| Setup | How | Gives |
|---|---|---|
| D1 `sixAreas` | Seed link (development build, `EXPO_PUBLIC_E2E_SEED=1`) | A number on Home, so a leak of data through the lock would show |
| D4a iOS Face ID | Simulator: Features → Face ID → **Enrolled**. When the prompt shows: Features → Face ID → **Matching Face** (unlock) or **Non-matching Face** (fail) | Real prompt on iOS |
| D4b Android fingerprint | Pixel 7 emulator: Settings → Security → Screen lock → PIN (e.g. 1111), then Fingerprint unlock; touch with `adb -e emu finger touch 1` (enrolled) or `adb -e emu finger touch 2` (not enrolled) | Real prompt on Android |
| D4c No screen lock | Android: Settings → Security → Screen lock → None. iOS simulator: Face ID → un-enrol (passcode can't be removed on the simulator; record "Android only" if so) | AL2, AL13 by hand |
| Fake (L1) | `tothe100://debug/app-lock-fake?auth=…&screenLock=…`; by hand: `adb shell am start -W -a android.intent.action.VIEW -d "tothe100://debug/app-lock-fake?auth=cancelAutomatic&screenLock=set" com.tothe100.app` | Maestro and quick manual checks |

## 4. Test cases

Levels: **M** Maestro (file), **R** RNTL, **U** unit, **H** manual on a device.

### 4.1 Turning it on and off

| ID | Steps | Expected | Level |
|---|---|---|---|
| AL28 | Fresh install → Me → Privacy and data | Row "App lock" **Off** (off by default) | M `lock-turn-on-off` |
| AL16 | Read the row's helper | "Asks for your phone's screen lock when you open the app, or come back after 1 minute away." "1 minute" comes from `appLockGraceSeconds` | M (text), U (constant) |
| AL1 | Tap the row; cancel the prompt; tap again and authenticate | Cancelled: still Off, no message. Authenticated: **On** (`me.privacy.appLock.on`) | M, R, H (Face ID, fingerprint) |
| AL17 | Lock On → tap; cancel; tap and authenticate | Cancelled: still On. Authenticated: Off | M, R, H |
| AL2 | Phone without a screen lock → tap the row | Stays Off; "To use app lock, first set up a screen lock on your phone." under it (`.needsScreenLock`) | M (`screenLock=none`), H (D4c) |
| AL24 | Onboarding 9a: the app lock toggle; cancel, then authenticate (L4) | Same as AL1; the Me row agrees after onboarding | R, H |
| — | Lock On → restart | Still On (secure storage, not synced) | M `lock-turn-on-off` part 3 |

### 4.2 When it locks

| ID | Steps | Expected | Level |
|---|---|---|---|
| AL5 | Lock On → cold start | Lock screen; the system prompt opens by itself once | M `lock-cold-start`, U |
| AL3 | Background **59 s** → return | No lock, same screen and scroll | **U** (fake clock: the device can't hit 59 s exactly) |
| AL4 | Background **60 s** → return | Locked; prompt opens by itself | **U**, H (stopwatch, 65 s) |
| AL25 | Background about 30 s, then about 90 s (F15 plan E18) | 30 s: no lock, same place (cover only). 90 s: locked | M `lock-background` (`subflows/lock-away.yaml`; `appLockFlows.test.ts` keeps 30 s ≤ 40 s and 90 s ≥ 80 s) |
| AL6 | Control Centre or notification shade pulled down for 2 minutes; incoming-call banner (emulator: Extended controls → Phone → Call); the Face ID prompt itself | No lock (the app was inactive, not in the background) | H |
| AL12 | Clock moved forward or back while in the background | Locks (time away can't be measured) | U |
| AL14 | Background sync, notification planning and the health-off cascade while locked | Still run (the database key isn't bound to biometrics, F15 plan 3) | U |

### 4.3 The lock screen

| ID | Steps | Expected | Level |
|---|---|---|---|
| AL7 | Locked; cancel the automatic prompt | "Still locked. Tap Unlock to try again." under the title, announced; no red, no shake, no count of attempts; Unlock opens the prompt and works | M `lock-cold-start` (`cancelAutomatic`), R, H |
| AL18 | Locked; read the screen with TalkBack and VoiceOver | Focus on "To-the-100 is locked"; order title, (Still locked), Unlock, Need help?; nothing from the screen under it is reachable (L3); no score, name or health word on the screen | M (Home's number and tab bar not visible), H |
| AL30 | Look at the screenshots | App name, title, "Unlock" (one word), "Need help?"; nothing red; reduced motion: no animation | H |
| AL29 | Real prompts: iOS Matching Face / Non-matching Face; Android `finger touch 1` / `2`; passcode fallback | Match unlocks; no match leaves the system prompt to the OS, then "Still locked"; passcode always works; no app PIN, no "Forgot?" | H |
| AL15 | 200% text, AZ and JA, 360 x 800 and 390 x 844 | Title wraps, Unlock on the first screen without scrolling, nothing cut off; row helper wraps | M `lock-large-text-az`, `-ja` (screenshots), H (review) |

### 4.4 Keeping the person's place, Need help, links

| ID | Steps | Expected | Level |
|---|---|---|---|
| AL8 | Half-filled check-in (Good mood), 90 s away, unlock | Same sheet, same answer selected; nothing saved or lost | M `lock-background`, H |
| AL9 | Locked → "Need help?" → ✕ | Need help opens at once, without unlocking or a prompt; ✕ returns to the lock screen, still locked; no data visible on either | M `lock-need-help`, R |
| AL10 | Locked → open a link into the app (reminder notifications aren't built yet, F12: use `adb shell am start -W -a android.intent.action.VIEW -d "tothe100://…" com.tothe100.app` with a Home or area link) | Lock first; after unlock the link's screen opens (F15 plan E11) | H; M once reminders exist |
| AL11 | App switcher (iOS swipe up and hold; Android Overview) with lock On | Cover with the app name only, on both; Android: a screenshot (Power + Volume down, or `adb shell screencap`) is blocked or black while lock is On, allowed when Off | H |

### 4.5 The phone's screen lock removed

| ID | Steps | Expected | Level |
|---|---|---|---|
| AL13 | Lock On → remove the phone's screen lock → open the app | No lock screen; a one-time dialog "App lock is off because this phone has no screen lock now. You can turn it on again in Me after you set one up." with OK; the row is Off; the next start shows nothing | M `lock-turned-off-notice` (`screenLock=none`), H (D4c), R |

### 4.6 Deletes, export and account deletion (B3, A12, A5)

**The rule:** when app lock is on, **both deletes ask for the phone's own authentication before anything is deleted**, and a cancelled prompt deletes nothing and shows no message (a cancel is a choice, not a failure; never the failed state). `appLockFlows.test.ts` holds the flow to it: each delete's confirm is tapped first with the fake on `cancel`, then on `succeed`, and the cancelled attempt checks step 1 again with no done or failed state.

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| AL19 | Lock On, D1 → Delete my health information → Continue → Delete → **cancel** the prompt | Back on step 1 (L2); no done, failed or working state; no message; Home keeps its number | B3, B2 | M `lock-deletes-ask-auth` part 1, H (real prompt) |
| AL20 | Same → authenticate | Done state; Home building afterwards | B3 | M part 2 |
| AL21 | Lock On → Delete my account → Continue → Delete account → **cancel** | Back on step 1; no done, failed, offline or unknown state; no message; nothing changed | A12, W9 | M part 3, H |
| AL22 | Same → authenticate | Done → Done → Welcome; a restart opens Welcome with **no lock screen**: the setting `tothe100.app-lock.v1` went with the account (F12, #131) | A12, A5 | M part 4, U (#131 wipe) |
| AL23 | Lock On → Export my data | The prompt first; cancelled: nothing prepared | PD5 | M `export-lock-auth` (export test plan EX3, EX4), U (#147) |
| AL26 | Sign out (when sign-in exists) or the account-mismatch wipe | The setting is removed with the rest (E15) | A5 | U (#131) |
| AL27 | Release build: open `tothe100://debug/app-lock-fake?auth=succeed&screenLock=set` | Goes to Home only; the real authenticator is used | — | U (Sulaman), H on the first release build |

## 5. Automation map

| Flow (`apps/e2e/flows/`) | Tags | Cases |
|---|---|---|
| `lock-turn-on-off.yaml` | lock, seed, pending | AL1, AL2, AL16, AL17, AL28, restart keeps On |
| `lock-cold-start.yaml` | lock, seed, pending | AL5, AL7, AL18 (not visible) |
| `lock-background.yaml` | lock, seed, pending | AL25, AL8 (about 2.5 minutes of waiting) |
| `lock-need-help.yaml` | lock, seed, pending | AL9 |
| `lock-turned-off-notice.yaml` | lock, seed, pending | AL13 |
| `lock-deletes-ask-auth.yaml` | lock, seed, pending | AL19-AL22 |
| `lock-large-text-az.yaml`, `-ja.yaml` | lock, largeText, seed, pending | AL15 |
| subflows `lock-turn-on.yaml`, `lock-turn-off.yaml`, `lock-away.yaml`, `lock-large-text.yaml` | — | Shared steps |

**Every lock flow ends with app lock Off** (`subflows/lock-turn-off.yaml`, which also resets the fake), so the flows that keep the app's data and run after them in file-name order (`needhelp-*`, `onboarding-*`, `snap-*`, `weeklyreview-*`) never meet a lock screen. The exception is `lock-deletes-ask-auth.yaml`, which deletes the account and checks the restart has no lock. **If a lock flow fails half-way, reinstall the app (`adb uninstall com.tothe100.app` and install again) before running any other flow.**

`apps/e2e/src/appLockFlows.test.ts` (in `pnpm test`): the eight flows exist and are `pending` + `seed`; the ID list equals the design's App lock "Test IDs" line; every app lock ID is used; every ID the flows select is in the app or in `appLockIdsAwaitingApp`, and each awaiting one is still missing from the app (so its entry goes in Sulaman's PR); the only debug links are ones the app has or `app-lock-fake` while awaited, with known `auth` and `screenLock` values; each flow ends with the lock off; no flow taps a Need help call, text, chat or directory button; Need help → ✕ → Unlock in that order; the 30 s and 90 s waits are at least 20 s from the 60 s line; both deletes' confirms are tapped under `cancel` and then `succeed`, only right after Continue, never the store link; the asserted English equals core-i18n and the design.

## 6. From pending to running (after Sulaman's app lock PR)

1. In Sulaman's PR: each `lock.*` and `me.privacy.appLock*` ID he adds fails "the IDs named as waiting are still missing" until its entry leaves `appLockIdsAwaitingApp`; the route file fails the debug-link check until `app-lock-fake` leaves `appLockDebugLinksAwaitingApp`. Removing the entries is the fix; **don't** remove a flow step.
2. `pnpm --filter @tothe100/e2e test` green; `pnpm --filter @tothe100/mobile test` with the U and R cases above.
3. Device: `r --include-pending --flow lock-` (Android, `--dev-server`), then iOS. Record in the dated run file.
4. Manual: AL6, AL10, AL11, AL18 (screen readers), AL29, AL30, AL13 with a real PIN removed; screenshots EN, AZ, JA.
5. Remove `pending` from each lock flow that passed; replace the "is pending until app lock lands" case with an explicit list of the flows still pending.
