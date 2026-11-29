# End-to-end tests (Maestro)

Owner: Malik (QA). The end-to-end level of the [test strategy](test-strategy.md#1-test-levels-and-tools). Flows live in `apps/e2e` (the place named in the [architecture doc](../architecture/architecture.md#3-repository-layout)).

## 1. What is there

```
apps/e2e/
  flows/
    smoke-launch.yaml            App launches on a fresh install
    language-en.yaml             Tab labels and screen titles in English
    language-az.yaml             ... in Azerbaijani
    language-ja.yaml             ... in Japanese
    onboarding-happy-path.yaml   PENDING: onboarding with answers, "Not now" on Health, Back keeps answers
    onboarding-skip-all.yaml     PENDING: skip every question, "Building your score"
    subflows/
      launch-app.yaml            Launch in a set language; opens Metro for development builds
      check-tabs.yaml            Checks the four tabs in one language
  src/
    cli.ts                       Runner behind `pnpm e2e` and `pnpm e2e:check`
    testIds.ts                   The test ID convention, as code
    *.test.ts                    Vitest checks on the flows (run in `pnpm test`, no Maestro needed)
```

| Flow | Tags | Runs by default | Status |
|---|---|---|---|
| smoke-launch | smoke | Yes | Ready. Accepts Home or the onboarding welcome screen as the first screen. |
| language-en, -az, -ja | language | Yes | Ready. Expected text is checked against `core-i18n` in `pnpm test`. |
| onboarding-happy-path, onboarding-skip-all | onboarding, pending | No (`--include-pending`) | Written against the test IDs in [section 4](#4-onboarding-test-ids) before the screens exist. Remove `pending` when onboarding lands and the flows pass. |

**What `pnpm test` checks without a device** (`apps/e2e/src/flows.test.ts`): every flow targets `com.tothe100.app`, has a name and known tags, uses only test IDs that follow [section 3](#3-test-id-convention), refers only to subflows that exist, and the language flows expect exactly the tab titles in `packages/core-i18n`. A copy change in `core-i18n` without the flow change fails here, not on a simulator.

## 2. Run the flows locally

### Install once

1. **Maestro CLI** (macOS): `curl -fsSL "https://get.maestro.mobile.dev" | bash`, then open a new terminal. Check with `maestro --version` (tested with 2.6.0).
2. **Java 17 or newer**, needed by Maestro. Either `brew install openjdk@17`, or use the one inside Android Studio:
   `export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"`.
3. **iOS:** Xcode with an iOS 17 or newer simulator. **Android:** Android Studio with an emulator on **Android 13 (API 33) or newer** (the language flows set the app's own language, which Android supports from 13).
4. `pnpm install` at the repo root.

If Maestro is not installed, `pnpm e2e` prints "SKIPPED (not passed)" and exits 0, so it never breaks other scripts. Set `E2E_REQUIRE_MAESTRO=1` to make a missing Maestro an error (for a release run). `pnpm test` and `pnpm lint` never call Maestro.

### Build the app

Expo Go cannot run the app (SQLCipher needs a development build; see `apps/mobile/README.md`). Two ways:

| Build | Command (in `apps/mobile`) | Use for |
|---|---|---|
| **Release build on the simulator (recommended)** | iOS: `pnpm ios --configuration Release` <br> Android: `pnpm android --variant release` | Flow runs before a release and on main-flow PRs. JavaScript is bundled; no Metro, no dev menu, so results are stable. |
| Development build | `pnpm ios` or `pnpm android` (starts Metro) | Writing and debugging a flow. Pass `--dev-server` to the runner (below) so the flow opens Metro from the Expo dev launcher. |

Both install the app on the booted simulator or emulator. The Android release variant is signed with the debug key that `expo prebuild` generates; it is only for local testing.

### Run

From the repo root, with one simulator or emulator running:

```sh
pnpm e2e --platform ios                         # every flow not tagged pending
pnpm e2e --platform android
pnpm e2e --platform ios --flow language-az      # one flow (part of the file name)
pnpm e2e --platform ios --include-pending       # also the onboarding flows
pnpm e2e --platform ios --dev-server http://localhost:8081   # development build with Metro
pnpm e2e --platform android --device emulator-5554           # pick a device when several are running
pnpm e2e:check                                  # syntax check of every flow file, no device needed
```

Screenshots and logs go to `apps/e2e/output/<flow>/` (git-ignored). For Android development builds, `pnpm android` already runs `adb reverse` for port 8081, so `http://localhost:8081` works there too.

Plain Maestro also works for one flow: `maestro test apps/e2e/flows/smoke-launch.yaml`. To find elements and their IDs on the screen, use `maestro studio` or `maestro hierarchy`.

### How the language is set

The app follows the device language (`apps/mobile/src/i18n.ts`); there is no in-app language setting yet (planned under Me, "Language and units").

- **iOS:** `subflows/launch-app.yaml` launches the app with `-AppleLanguages (az) -AppleLocale az_AZ`. This changes the language for the app only; the simulator stays as it is.
- **Android:** launch arguments do not change the language, so the runner calls `adb shell cmd locale set-app-locales com.tothe100.app --locales az-AZ` before each language flow and resets it afterwards. Needs Android 13 or newer. On an older emulator, start one in that locale instead: `maestro start-device --platform android --device-locale az_AZ`.

When the in-app language setting exists, add a flow that switches language there and checks the change without a restart.

### Later: large text and pseudo-locale runs

Planned for the release screenshot run in the [test strategy](test-strategy.md#1-test-levels-and-tools), not automated yet:
- 200% text: iOS `xcrun simctl ui booted content_size accessibility-extra-extra-extra-large`; Android `adb shell settings put system font_scale 2.0`. Then run the language flows and compare the screenshots.
- Pseudo-locale: a development build started with `EXPO_PUBLIC_PSEUDO_LOCALE=1`.

## 3. Test ID convention

Maestro finds elements by `testID` (iOS accessibility identifier, Android resource ID). Text changes with language and copy edits; test IDs do not. **Flows select by test ID. Text is only asserted, never used to find an element** (the one exception is the Expo dev menu's own English text in `launch-app.yaml`).

**Format:** `<feature>.<screen>.<element>`, with more segments when needed.

| Part | Rule | Examples |
|---|---|---|
| `<feature>.<screen>` | The screen's root view (two segments) | `onboarding.welcome`, `tabs.home` |
| `<feature>.<screen>.<element>` | Anything on that screen | `onboarding.welcome.continue`, `tabs.home.title` |
| More segments | Options, groups, states | `onboarding.focus.option.sleep`, `onboarding.firstScore.mood.4`, `onboarding.consent.state.denied` |
| `<feature>.<element>` | Elements shared by every screen of a feature | `onboarding.progress`, `onboarding.back` |

Rules:
- Segments are camelCase ASCII: start with a lowercase letter or a digit, then letters and digits. No hyphens, underscores, spaces or non-ASCII. 2 to 5 segments.
- **Never translated and never built from translated text.** IDs name the meaning (`sex.preferNotToSay`), not the label.
- **Literal in flows.** No variables inside an ID in a flow file, so a search for the ID finds every flow that uses it.
- The first segment is one of: `tabs`, `onboarding`, `home`, `checkIn`, `snap`, `progress`, `weeklyReview`, `family`, `me`, `paywall`, `quit`, `needHelp`, `permission`, `debug`, `common`. Add a new one here and in `apps/e2e/src/testIds.ts` together.
- Common element names, used the same way everywhere: `continue` (primary button), `skip`, `back`, `close`, `title`, `option.<value>` (one of several answers), `state.<name>` (an empty, error or permission state view), `answer.<value>` (one answer of a single question).
- Option values in IDs are camelCase meanings, with number ranges written like `0to2`, `6to7`, `6plus`.
- Selection state is checked with `selected: true`, so selectable chips and options must set `accessibilityState={{ selected }}`.
- Renaming a test ID is a breaking change for the flows: change the flows in the same PR.

Already in the app (`apps/mobile`):

| Test ID | Where |
|---|---|
| `tabs.bar.home`, `tabs.bar.progress`, `tabs.bar.family`, `tabs.bar.me` | Tab bar buttons (`src/consts/tabs.ts`, `buttonTestID`) |
| `tabs.home`, `tabs.progress`, `tabs.family`, `tabs.me` | Tab screen roots (`PlaceholderScreen` `testID`) |
| `tabs.home.title` ... `tabs.me.title` | Tab screen titles |

## 4. Onboarding test IDs

For Sulaman's onboarding screens ([design](../design/onboarding.md)). The pending flows use exactly these. If a screen needs a different ID, change it here and in the flows in the same PR; the Vitest checks keep the format honest.

| Screen | Root | Elements |
|---|---|---|
| All screens | | `onboarding.progress` (progress bar), `onboarding.back`; on each screen `onboarding.<screen>.continue` and, where skippable, `onboarding.<screen>.skip` |
| 1 Welcome | `onboarding.welcome` | `.why.grandchildren`, `.why.independent`, `.why.travel`, `.why.energy`, `.why.family`, `.why.other`, `.haveAccount` |
| 2 Main focus | `onboarding.focus` | `.option.energy`, `.option.sleep`, `.option.stress`, `.option.fitness`, `.option.eatingWell`, `.option.quitSmoking`, `.option.drinkLess`, `.option.notSure` |
| 3 Your data | `onboarding.consent` | `.healthDataCheckbox`, `.readMore`, `.connectHealth`, `.notNow`; states `.state.notInstalled`, `.state.denied`, `.state.noConsent`. **No `.skip`** (consent is never skipped; "Not now" moves on) |
| 4 Profile | `onboarding.profile` | `.birthYear`, `.height`, `.weight`, `.sex.female`, `.sex.male`, `.sex.preferNotToSay`, `.wheelchair`, `.hideWeight` |
| 5 Tobacco | `onboarding.tobacco` | `.answer.never`, `.answer.usedTo`, `.answer.yes`; `.stopped.under1y`, `.stopped.1to5y`, `.stopped.5to15y`, `.stopped.over15y`; `.type.cigarettes`, `.type.vape`, `.type.hookah`, `.type.heatedTobacco`, `.type.cigarsOrPipe`; `.perDay`; `.quitPlan.yesLater`, `.quitPlan.no`; `.smokeAtHome.yes`, `.smokeAtHome.no` |
| 6 Alcohol | `onboarding.alcohol` | `.answer.noOrRarely`, `.answer.yes`; `.auditC` (the follow-up block), `.auditC.q1`, `.auditC.q2`, `.auditC.q3` |
| 7 Baseline | `onboarding.baseline` | `.vegetables.0to2`, `.vegetables.3to5`, `.vegetables.6to7`; `.crisisContacts.0`, `.crisisContacts.1to2`, `.crisisContacts.3to5`, `.crisisContacts.6plus`; `.strength.0`, `.strength.1`, `.strength.2plus`; `.bloodPressure.yes`, `.bloodPressure.roughly`, `.bloodPressure.no`; each question also `.notSure` |
| 8 First score | `onboarding.firstScore` | `.mood.1` to `.mood.5`, `.drinks`; `.score` (score ring with a number) or `.building` ("Building your score"), `.firstStep`, `.makeFocus` |
| 9 Rhythm | `onboarding.rhythm` | `.checkInTime.morning`, `.checkInTime.evening`, `.checkInTime.custom`; `.reviewDay.sat`, `.reviewDay.sun`, `.reviewDay.mon`; `.appLock`; `.signIn.apple`, `.signIn.google`, `.signIn.email` |

Elements in the table are written relative to the root: `.why.travel` on Welcome is `onboarding.welcome.why.travel`.

The flows stop at the sign-in buttons. Apple and Google sign-in cannot be automated on a simulator; an email sign-in flow needs a test account on the local Supabase and comes with the sync work.

## 5. Writing a flow

- One user goal per top-level flow; shared steps go in `flows/subflows/`.
- Start with `subflows/launch-app.yaml` and set `LANGUAGE`, `LOCALE` and `CLEAR_STATE`.
- Wait with `extendedWaitUntil` on the next screen's root ID; do not use fixed sleeps.
- Use `optional: true` only for system or dev-tool pop-ups, never for our own screens (it would hide a missing element).
- Take a screenshot at the end of each screen that is part of the localisation check.
- Tag new flows (`smoke`, `language`, `onboarding`, or a new tag added to `knownTags` in `apps/e2e/src/flows.ts`). Use `pending` for a flow written before its screen, and remove it when the screen lands.
- Check-in, snap/say (with the mocked AI), Home, weekly review, paywall, quit mode, buddy invite and "Need help?" flows are added with those features, as listed in the [test strategy](test-strategy.md#1-test-levels-and-tools).
- Run `pnpm e2e:check` and `pnpm test` before pushing. In the PR, note which flows you ran, on which simulator or emulator, and the result (PR checklist, "Main flow").

## 6. Known limits

- The flows have been **syntax-checked** with Maestro 2.6.0 but have **not yet run on a simulator or emulator** (first run is the next step; see the PR description). Expect small fixes on the first run, especially the Android tab-label check (`childOf` the tab button) and the per-app language reset.
- On iOS, React Navigation reads each tab as "Home, tab, 1 of 4", with "tab, 1 of 4" always in English, also in Azerbaijani and Japanese. The flow accepts any suffix so it keeps passing when this is fixed (Sulaman and Seima; tracked in the PR).
- Health permission dialogs and real health data are not covered here; they stay on the [device test sheet](device-test-sheet.md).

## 7. CI proposal (for the founder)

Not set up yet, on purpose: iOS needs macOS runners and every run needs a full native build. The flows run locally until there are real screens worth guarding. Options, cheapest first. Prices are GitHub's list prices for hosted runners at the time of writing (macOS about $0.06 per minute, Linux about $0.006 to $0.008 per minute) and must be checked before deciding; timings are estimates for this app.

| Option | What runs | Time per run | Rough cost |
|---|---|---|---|
| **A. Manual (today)** | Developer runs `pnpm e2e` locally on main-flow PRs and before each release; result noted in the PR | 10-15 min of a developer's time | $0 |
| **B. Android in CI** | Linux runner with an Android emulator: release build plus all flows, on PRs that touch a main flow (path filter or an `e2e` label) and nightly on `main` | 20-25 min (build about 12, emulator boot 3, flows 5) | About $0.15-0.20 per run; about $10 a month at 2 runs a day |
| **C. B plus iOS nightly** | B, plus a macOS runner each night: iOS simulator release build plus all flows | iOS 25-35 min (pods and build 15-25 with caching, flows 5) | iOS about $1.50-2 per run; about $50-60 a month nightly. On the free plan macOS minutes count 10 times against the included minutes |
| **D. Hosted device service** | EAS Workflows (Expo's CI, has a Maestro job type) or Maestro Cloud, using builds from EAS | Similar, without runner upkeep | Monthly plan; needs the EAS organisation first. Ask for current prices |

**Recommendation:** stay on A until onboarding lands, then add B (cheap, catches most breakages, no macOS cost), and add the iOS nightly (C) before the first TestFlight build. Decision needed: a CI budget of about $10 a month for B now, and about $60 a month for C later.
