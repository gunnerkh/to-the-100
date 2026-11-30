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
    onboarding-happy-path.yaml                    Answers on every screen, consent and Health allowed, Back keeps answers
    onboarding-skip-all.yaml                      Consent given, everything else skipped: "Building your score"
    onboarding-consent-declined.yaml              PENDING: "Not now" (also ticked) gives no consent, no screens 5-7, no score
    onboarding-consent-given-health-skipped.yaml  Consent given, Health denied or not installed: score from answers only
    onboarding-resume.yaml                        Restarts on screens 3, 4, 8b and 9b open where the user left
    onboarding-large-text.yaml                    200% text in Azerbaijani: every screen reachable, screenshots
    home-building.yaml           Fewer than 6 areas: "X of 11", no number anywhere; default-text Today layout; loading never 0
    home-check-in-done.yaml      Today after Done: done message, "Check-in, done" row, kept after a restart
    home-consent-off.yaml        Score consent off: track only, no focus card, no Your areas; Today still works
    home-large-text.yaml         200% text in Azerbaijani: no date, Today buttons stacked above the rows
    home-score-number.yaml       The number after enough check-ins, seeded with the development-only seed link (section 2)
    needhelp-entry-points.yaml   Opened from the check-in Mood card and from Me; "Very low" never opens it
    needhelp-azerbaijan.yaml     Region AZ: 112, then "Talk to someone you trust", then the directory; no other number
    needhelp-not-covered.yaml    Region not covered (en_DE): local emergency fallback, Call 112, directory
    needhelp-change-country.yaml "Change country": Azerbaijan, Japan (119 and 110), another country
    needhelp-large-text.yaml     200% text, Azerbaijani: Me row and Call 112 visible without scrolling
    subflows/
      launch-app.yaml            Launch in a set language; opens Metro for development builds
      check-tabs.yaml            Checks the four tabs in one language
      consent-give.yaml          Screen 3: tick the box, Connect, answer the system Health screen
      health-permission.yaml     Allows or denies the system Health screen (iOS sheet, Health Connect)
      finish-onboarding.yaml     Screen 9b to Home (sign-in is a stub today)
      complete-onboarding.yaml   Setup only: Welcome to Home quickly, for the language flows
      home-keep-state.yaml       Launch keeping data; finish onboarding only on a fresh install (Home and Need help flows)
      open-need-help-from-me.yaml  Me, then the "Need help?" row (checked visible without scrolling)
  src/
    cli.ts                       Runner behind `pnpm e2e` and `pnpm e2e:check`
    testIds.ts                   The test ID convention, as code
    appTestIds.ts                Reads the test IDs the app really sets, from apps/mobile/src
    *.test.ts                    Vitest checks on the flows (run in `pnpm test`, no Maestro needed)
```

| Flow | Tags | Runs by default | Status |
|---|---|---|---|
| smoke-launch | smoke | Yes | Ready. Accepts Home or the onboarding welcome screen as the first screen. |
| language-en, -az, -ja | language | Yes | Ready. Expected text is checked against `core-i18n` in `pnpm test`. A fresh install opens on onboarding, so these finish it first with `complete-onboarding.yaml`. |
| onboarding-happy-path, -skip-all, -consent-given-health-skipped, -resume | onboarding | Yes | Use the real test IDs from the onboarding screens ([section 4](#4-onboarding-test-ids)). Syntax-checked; first device run still to do. |
| onboarding-large-text | onboarding, largeText | Yes | The runner sets 200% text around it (section 2, "Large text"). |
| home-building, -check-in-done, -consent-off | home | Yes | Real IDs from Sulaman's Home (PR #51). Syntax-checked; first device run still to do. |
| home-large-text | home, largeText | Yes | Keeps state, so the score card may be in any state; checks the Today layout and saves screenshots. |
| home-score-number | home, seed | Only with `--dev-server` | A fresh install reaches at most 4 areas on day 1, so it opens the seed link (section 2, "Seed link"). Without `--dev-server` the runner prints SKIP for it. |
| needhelp-entry-points, -azerbaijan, -not-covered, -change-country | needHelp | Yes | The runner sets the app locale on Android (region decides the list). Calls are never placed (below). |
| needhelp-large-text | needHelp, largeText | Yes | Test T7 of [need-help.md](../design/need-help.md#8-test-cases-for-malik-and-the-advisor-compliance-61-asks-for-documented-crisis-flow-tests). |
| onboarding-consent-declined | onboarding, pending | No (`--include-pending`) | Waits for Sulaman's change: a declined consent leaves out screens 5-7 and "Not now" never gives consent. Remove `pending` when it lands and the flow passes. |

**What `pnpm test` checks without a device** (`apps/e2e/src/flows.test.ts`): every flow targets `com.tothe100.app`, has a name and known tags, uses only test IDs that follow [section 3](#3-test-id-convention), refers only to subflows that exist, every onboarding flow ends with `finish-onboarding.yaml` (so flows that keep state find Home), there is a 200% text flow in a language other than English, and the language flows expect exactly the tab titles in `packages/core-i18n`. A copy change in `core-i18n` without the flow change fails here, not on a simulator.

`apps/e2e/src/homeAndHelpFlows.test.ts` adds, for the Home and Need help flows: every ID they select (subflows included) exists in `apps/mobile/src` (literal, `testID` template such as `needHelp.line.${index}`, or `testIDPrefix`), so a renamed ID fails in `pnpm test`; every `text:` they assert matches the real English or Azerbaijani string from `core-i18n`; the Need help flows get the app locale on Android; and **no flow ever taps** `needHelp.emergency.call`, `.emergency.second`, `.line.N.call`, `.text`, `.chat`, `needHelp.trust.message` or `needHelp.directory` (no real call, text, share sheet or browser).

**Order and state.** The runner runs flows in file-name order. The onboarding flows clear the app's data first; the language flows keep it (Android needs that for the app language) and finish onboarding if they find the welcome screen. A device left in the middle of onboarding by a failed run makes the language flows fail; reinstall the app or run an onboarding flow first.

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
pnpm e2e --platform ios --include-pending       # also the pending flows (consent declined)
pnpm e2e --platform ios --dev-server http://localhost:8081   # development build with Metro
pnpm e2e --platform android --device emulator-5554           # pick a device when several are running
pnpm e2e:check                                  # syntax check of every flow file, no device needed
```

Screenshots and logs go to `apps/e2e/output/<flow>/` (git-ignored). For Android development builds, `pnpm android` already runs `adb reverse` for port 8081, so `http://localhost:8081` works there too.

Plain Maestro also works for one flow: `maestro test apps/e2e/flows/smoke-launch.yaml`. To find elements and their IDs on the screen, use `maestro studio` or `maestro hierarchy`.

### Seed link (development builds only)

Some Home states need several days of check-ins, which a fresh install cannot have. A development build can write
them with a deep link:

```
tothe100://debug/seed-home?scenario=sixAreas
```

| Scenario | What it writes (on top of the stored onboarding) | Home shows |
|---|---|---|
| `sixAreas` | Onboarding with 4 areas, score consent given, sleep confirmed on the last 4 mornings, food on the last 3 days | The number, "6 of 11 areas measured" |
| `fiveAreas` | The same without food | "Building your score · add 1 more area" |
| `checkInDone` | Onboarding with 4 areas, score consent given, today's mood answered and Done | The done state |

The code is `apps/mobile/src/debugSeed.ts` and `src/app/debug/seed-home.tsx`. Onboarding must be finished first
(`subflows/home-keep-state.yaml` does that); the screen (`debug.seed`) writes the records, reloads the check-in and
goes to Home, or shows `debug.seed.state.error`.

**It does nothing in a release build.** It runs only when both are true: `__DEV__` (false in every release build)
and the build-time flag `EXPO_PUBLIC_E2E_SEED=1`, which Metro inlines when it bundles the JavaScript. Otherwise the
link only opens Home. `apps/mobile/src/debugSeed.test.tsx` proves this (the store is never opened).

To run the `seed` flows, start Metro with the flag and pass `--dev-server`:

```sh
cd apps/mobile && EXPO_PUBLIC_E2E_SEED=1 pnpm start      # Metro for the development build
pnpm e2e --platform ios --dev-server http://localhost:8081   # from the repo root, in a second terminal
```

Flows that open the link carry the tag `seed`; without `--dev-server` the runner skips them and prints SKIP.

### How the language is set

The app follows the device language (`apps/mobile/src/i18n.ts`); there is no in-app language setting yet (planned under Me, "Language and units").

- **iOS:** `subflows/launch-app.yaml` launches the app with `-AppleLanguages (az) -AppleLocale az_AZ`. This changes the language for the app only; the simulator stays as it is.
- **Android:** launch arguments do not change the language, so the runner calls `adb shell cmd locale set-app-locales com.tothe100.app --locales az-AZ` before each flow tagged `language`, `largeText` or `needHelp` and resets it afterwards. Needs Android 13 or newer. On an older emulator, start one in that locale instead: `maestro start-device --platform android --device-locale az_AZ`.

When the in-app language setting exists, add a flow that switches language there and checks the change without a restart.

**Region (Need help).** The crisis list follows the phone's region, not the app language (`apps/mobile/src/app/need-help.tsx`, `getLocales()[0].regionCode`). The flows pick it with `LOCALE`: `az_AZ` for Azerbaijan, `en_DE` for a country with no list (English text, region Germany). On iOS `-AppleLocale` sets it; on Android the per-app locale does. Clearing the app data also clears the Android per-app locale, so the region flows keep state (`subflows/home-keep-state.yaml`) and `needhelp-entry-points.yaml`, which starts from a fresh install, accepts any covered or uncovered layout.

### Large text (200%)

Maestro 2.6 has no command for the system text size. For flows tagged `largeText`, `pnpm e2e` sets it before the flow and puts the device's own size back afterwards (also when the flow fails):

| Platform | Set | Why this value |
|---|---|---|
| iOS simulator | `xcrun simctl ui <device or booted> content_size accessibility-large` | Body text 33 pt of 17, about 194%: the closest step to 200% without going over (the next step is about 235%) |
| Android emulator | `adb shell settings put system font_scale 2.0` | Exactly 200% |

On Android the runner also sets the flow's app language (as for language flows).

**Manual step** when running `onboarding-large-text.yaml` with plain `maestro test`: run the "Set" command above first, then put the size back with `xcrun simctl ui booted content_size large` or `adb shell settings put system font_scale 1.0`.

The flow checks that every screen opens and that its buttons can be reached by scrolling (from 150% text the footer scrolls with the content). **It cannot see a cut-off word.** After the run, a person checks the screenshots in `apps/e2e/output/onboarding-large-text/` for truncated or overlapping text and records the result in the PR (PR checklist, "Large text"). On Android, if the screenshots come out in English, clearing the app data also cleared the app language on that emulator; start the emulator in Azerbaijani instead (`maestro start-device --platform android --device-locale az_AZ`).

### Later: pseudo-locale runs

Planned for the release screenshot run in the [test strategy](test-strategy.md#1-test-levels-and-tools): a development build started with `EXPO_PUBLIC_PSEUDO_LOCALE=1`.

## 3. Test ID convention

Maestro finds elements by `testID` (iOS accessibility identifier, Android resource ID). Text changes with language and copy edits; test IDs do not. **Flows select by test ID. Text is only asserted, never used to find an element.** Two exceptions, both screens that are not ours and have no test IDs: the Expo dev menu's English text in `launch-app.yaml`, and the system Health permission screens in `subflows/health-permission.yaml` (English and Japanese on iOS; Android denies with the system Back button, so it works in every language). Both only tap with `optional: true`.

**Format:** `<feature>.<screen>.<element>`, with more segments when needed.

| Part | Rule | Examples |
|---|---|---|
| `<feature>.<screen>` | The screen's root view (two segments) | `onboarding.welcome`, `tabs.home` |
| `<feature>.<screen>.<element>` | Anything on that screen | `onboarding.welcome.continue`, `tabs.home.title` |
| More segments | Options, groups, states | `onboarding.focus.option.sleep`, `onboarding.checkIn.mood.4`, `onboarding.consent.state.denied` |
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
| `tabs.home`, `tabs.progress`, `tabs.family`, `tabs.me` | Tab screen roots (`PlaceholderScreen` `testID`; Home's own `ScrollView`) |
| `tabs.progress.title` ... `tabs.me.title` | Tab screen titles. Home has no title: its header is the greeting, `home.header.greeting` |
| `tabs.me.needHelp` | "Need help?" row on Me (opens `needHelp.screen`) |

### Home and Need help test IDs (Sulaman, 30 Nov 2026)

| Screen | Root | Elements |
|---|---|---|
| Home header | `home.header` | `.greeting`, `.date` (default text only), `.offline` (offline note) |
| Score card | `home.score` | One of `.state.loading`, `.state.off`, `.state.building`, `.state.number` (the card's button, with the screen reader label), `.state.error`; `.ring`, `.number` (number states only; hidden from screen readers, so Maestro may need `includeHiddenElements`-style matching), `.status` (the one status line), `.areas` (third line); links `.seeWhy`, `.seeWhatChanged`, `.howItWorks` (building and consent off) |
| Review card | `home.review` | Review day only |
| Today | `home.today` | `.checkInRow` (the row button), wrapped by `.checkInCount` (not done) or `.checkInDone` (done): a plain view around the button, so iOS finds it, `.sleepRow`, `.stepsRow`, `.checkSettings` (no step data), `.startCheckIn` / `.finishCheckIn` / `.doneMessage`, `.snapOrSay`, `.snapPlaceholder` (Snap or say stub), `.state.loading`, `.state.error`, `.tryAgain` |
| Focus card | `home.focus` | `.title`, `.progress` (focus chosen); `.choose` (no focus) |
| Your areas | `home.areas` | Group cards `home.areas.physical`, `.dailyHabits`, `.mindPeople`, `.healthNumbers`; rows `home.area.<pillarId>` (`activity`, `fitness`, `sleep`, `body`, `food`, `smokeFree`, `alcohol`, `mood`, `familyFriends`, `purpose`, `healthNumbers`) |
| Toasts | | `home.toast.checkInDone`, `home.toast.changesSaved`, `home.toast.snapSaved` ("Saved to today.") |
| Not built stub | `home.notBuilt` | `.title`, `.back`, and `home.notBuilt.target.<link>` (an empty view, not an accessibility element): `.target.areasToAdd`, `.howScoreWorks`, `.scoreConsent`, `.whatChanged`, `.whyScoreMoved`, `.weeklyReview`, `.connectedData`, `.focusDetail`, `.focusPicker`, `.target.area.<pillarId>`. Every Home link except the check-in opens it |
| Seed link | `debug.seed` | `.state.seeding`, `.state.error` (development builds with the seed flag only, section 2) |
| Need help | `needHelp.screen` | `needHelp.close`, `.title`, `.debugBanner` (development builds), `.footer`; layouts `needHelp.state.lines`, `.state.noVerifiedLine` (Azerbaijan, 5.1), `.state.notCovered` (3.1); `needHelp.emergency.text`, `needHelp.emergency.call`, `.emergency.second` (Japan 110), `.emergency.number` and `.emergency.secondNumber` with `needHelp.noCalls` (device can't call, or a tel:/sms: link failed); `needHelp.lines`, cards `needHelp.line.0` ... `.line.2` with `.number`, `.call`, `.text`, `.chat`; `needHelp.trust`, `.trust.message`; `needHelp.directory`; `needHelp.country.change`, `.country.list`, `.country.option.az` (`jp`, `us`, `gb`, `ie`, `ca`, `au`, `in`, `other`) |

### Snap or say test IDs (Sulaman, 30 Nov 2026)

Opened by `home.today.snapOrSay`, `checkIn.food.snapOrSay` and `checkIn.drinks.voice` (straight to `snap.voice`). Every view has `.title`; views with a close button have `.close`. The development build uses the fake `ai-extract` client (no network, Free plan, 3 reads a day; see `apps/mobile/src/fakeAiExtractClient.ts`), so flows can reach every state without a server.

| View | Root | Elements |
|---|---|---|
| Snap or say screen | `snap.screen` | `.takePhoto`, `.sayIt` (each with `.offline`, the "Needs internet" words, when offline), `.chooseFoods`, `.offlineLine`; while loading the check-in: `.state.error`, `.tryAgain` |
| Checking the limit | `snap.checking` | |
| Free limit sheet | `snap.limit` | `.body`, `.chooseFoods`, `.seePlus` |
| Plus fair-use sheet | `snap.fairUse` | `.body`, `.chooseFoods` (no See Plus) |
| Camera off | `snap.cameraOff` | `.chooseFoods`, `.gallery`, `.openSettings` |
| Say it | `snap.voice` | `.field` (type or dictate), `.continue`, `.empty`, `.back` |
| Reading | `snap.reading` | `.line`, then `.slow` after 5 s; `.cancel` |
| Couldn't read | `snap.failed` | `.aiLabel`; one of `.state.couldNotRead`, `.state.voiceNotUnderstood`, `.state.notFound`, `.state.dropped`; `.notCounted` (Free only), `.tryAgain`, `.chooseFoods` or `.typeIt` |
| Confirm | `snap.confirm` | `.aiLabel`, `.checkLine`, `.transcript`, `.thumbnail`, `.section.food` (`.drink`, `.activity`, `.people`), chips `snap.confirm.item.N` (N counts across sections, top to bottom) with `.text` (opens the editor; its label is the screen-reader line), `.notSure`, `.change`, `.remove`, and after a remove `.removed` with `.undo`; `.empty`, `.add`, `.looksRight`, `.retake` (photo) or `.sayAgain` (voice), `.saveError` |
| Discard dialog | `snap.discard` | `.title`, `.keep`, `.discard` |
| Item editor | `snap.edit` | `.back`, `.name`, `.group.<chip id>` (`vegetables` … `healthyOils`, `noGroup`, `processedMeat` … `verySalty`), `.activity.<kind>`, `.minutes` (stepper), `.people.<kind>`, `.done`, `.remove` |
| Drink editor | `snap.editDrink` | `.back`, `.kind.<drink kind>` (`beer`, `wine`, `spirits`, `sake`, `shochu`, `chuhaiOrHighball`, `otherAlcohol`, `notAlcohol`, `water`, `tea`, `coffee`, `fruitJuice`, `sugaryDrink`), `.size.<ml>`, `.size.other`, `.otherSize`, `.strength.5` (`.7`, `.9`, `.notSure`), `.count` (stepper), `.total`, `.done`, `.remove` |
| Add an item | `snap.add` | `.back`, `.section.food` (`.drink`, `.activity`, `.people`), `.field`, `.needsName`, `.suggestions`, `.suggestion.N`, `.group.<chip id>`, `.add`, `.cancel` |
| Check-in cards | | `checkIn.food.fromLogs` ("From the meals you logged"), `checkIn.drinks.fromLogs` ("From your logs: about … drinks") |

`checkIn.mood.needHelp` (check-in Mood card) and `tabs.me.needHelp` open `needHelp.screen`. The old stub's `needHelp.screen.back` is gone (the screen is a modal with `needHelp.close`).

**How the Home and Need help flows use these IDs** (Malik, 30 Nov 2026):
- **Children of a button are not visible to Maestro on iOS.** A `Pressable` with an `accessibilityLabel` is one element there. Two fixes (Malik, 30 Nov 2026):
  - `home.today.checkInCount` / `.checkInDone` now sit on a plain view **around** `home.today.checkInRow`, so both platforms find them. The view is not an accessibility element, so a screen reader still stops once, on the row button, and hears its label.
  - `home.score.number`, `.status` and `.areas` stay inside the score card button (moving them would split the card for screen readers). The flows assert the button's label instead (`home.score.state.number` with "To-the-100 score N out of 100. ... 6 of 11 areas measured."), which carries the same information and is what a screen reader hears. `pnpm test` fails if a flow waits for or asserts these three IDs; `assertNotVisible` on them is allowed as a second check on Android.
- **Side by side or stacked** is checked with Maestro's relative selectors: at default text `home.today.snapOrSay` is `rightOf` `home.today.startCheckIn` and the button sits `below` `home.today.stepsRow`; at 200% `snapOrSay` is `below` the first button, not `rightOf` it, and `home.today.checkInRow` is `below` both.
- **Order on Need help** (Azerbaijan: 112, then someone you trust, then the directory) is checked pairwise with `below`, after scrolling the lower element into view; each pair fits on one screen at default text.
- **Call buttons are never tapped.** The flows check that `needHelp.emergency.call` exists and that its label is the number read digit by digit ("Call 1 1 2", "Zəng edin: 1 1 2"); the `tel:` address itself is covered by the mobile unit tests (`apps/mobile/src/needHelp.ts`, `telUrl`).

**Team decision (Kataoka, 30 Nov 2026): Malik's three test asks below are accepted.** Malik builds the seed link this week (with Sulaman reviewing), and Sulaman takes the other two with his next Home PR:
1. **Seed link:** `tothe100://debug/seed-home?scenario=sixAreas`, development builds only. **It must never exist in a production build**: the handler is registered only when `__DEV__` is true (not just hidden or ignored), a release build that opens the link does nothing and shows nothing, and a unit test proves the release path has no handler. `home-score-number.yaml` stays tagged `pending` for release-build runs.
2. **`home.notBuilt` shows its target** (a hidden `home.notBuilt.target` text or the target in the title's label), so the flows can check every Home link.
3. **iOS test-ID fix:** `subflows/check-in-done.yaml` asserts the `home.today.checkInRow` label instead of `home.today.checkInDone`, as the Home flows already do.

Need help: "Change country" is now saved until the user changes it, and unverified lines never show in production ([need-help.md 11](../design/need-help.md#11-team-decisions), tests T14 and T15); `needhelp-change-country.yaml` gets a reopen-and-restart step.

**Open for Sulaman** (Home and Need help):
- Done (Malik, 30 Nov 2026): the seed link (section 2), `home.notBuilt.target.*`, and `home.today.checkInDone` outside the row button; `subflows/check-in-done.yaml` asserts both the ID and the row label.

## 4. Onboarding test IDs

The IDs as they are in the onboarding screens (`apps/mobile/src/components/OnboardingSteps`, `OnboardingParts`), checked on 29 November 2026. The flows use exactly these. If a screen needs a different ID, change it here and in the flows in the same PR; the Vitest checks keep the format honest.

| Screen | Root | Elements |
|---|---|---|
| All screens | | `onboarding.progress` (progress bar), `onboarding.back` (not on Welcome); `onboarding.<screen>.skip` on focus, profile, tobacco, alcohol, baseline, checkIn and rhythm only |
| Steppers (any screen) | | `<stepper>.increase`, `<stepper>.decrease`, `<stepper>.value`, for example `onboarding.profile.birthYear.increase`. An empty stepper's first tap sets its start value |
| 1 Welcome | `onboarding.welcome` | `.continue`, `.haveAccount`; `.why.grandchildren`, `.why.independent`, `.why.travel`, `.why.energy`, `.why.family`, `.why.other`, `.why.otherText` (text field after "Other"). **No `.skip`** (Continue works with nothing chosen) |
| 2 Main focus | `onboarding.focus` | `.continue`, `.skip`; `.option.energy`, `.option.sleep`, `.option.stress`, `.option.fitness`, `.option.eatingWell`, `.option.quitSmoking`, `.option.drinkLess`, `.option.notSure` |
| 3 Your data | `onboarding.consent` | `.healthDataCheckbox` (checked state, not selected), `.tickBoxError`, `.readMore`, `.connectHealth`, `.notNow`; states `.state.noConsent`, `.state.denied`, `.state.unsupported` (each with `.continue`), `.state.notInstalled` (with `.openPlayStore`, `.skipInstall`). **No `.skip`** (consent is never skipped) |
| 4 Profile | `onboarding.profile` | `.continue` ("Looks right"), `.skip`; steppers `.birthYear`, `.height`, `.weight`; `.sex.female`, `.sex.male`, `.sex.preferNotToSay`; `.hideWeight`; `.wheelchair.yes`, `.wheelchair.no` |
| 5 Tobacco | `onboarding.tobacco` | `.continue`, `.skip`, `.whyWeAsk`; `.answer.never`, `.answer.usedTo`, `.answer.yes`; after "I used to": `.stopped.under1y`, `.stopped.1to5y`, `.stopped.5to15y`, `.stopped.over15y`; after "Yes": `.type.cigarettes`, `.type.vape`, `.type.hookah`, `.type.heatedTobacco`, `.type.cigarsOrPipe`, stepper `.perDay`, `.quitPlan.yesLater`, `.quitPlan.no`; for everyone `.smokeAtHome.yes`, `.smokeAtHome.no` |
| 6 Alcohol | `onboarding.alcohol` | `.continue`, `.skip`, `.whyWeAsk`; `.answer.noOrRarely`, `.answer.yes`. `.auditC` is reserved for the AUDIT-C block (not built: waits for the WHO licence) |
| 7 Baseline | `onboarding.baseline` | `.continue`, `.skip`; `.vegetables.0to2`, `.vegetables.3to5`, `.vegetables.6to7`; `.crisisContacts.0`, `.crisisContacts.1to2`, `.crisisContacts.3to5`, `.crisisContacts.6plus`; `.strength.0`, `.strength.1`, `.strength.2plus`; `.bloodPressure.yes`, `.bloodPressure.roughly`, `.bloodPressure.no`; each question also `.notSure` |
| 8a First check-in | `onboarding.checkIn` | `.continue`, `.skip`. The answers on this screen still carry the `firstScore` prefix: `onboarding.checkIn.mood.1` to `.mood.5`; for drinkers only `onboarding.checkIn.drinks` (block), `.drinks.none`, `.drinks.1`, `.drinks.2`, `.drinks.3plus`, stepper `.drinks.count` |
| 8b First score | `onboarding.firstScore` | `.score` (ring with a number) or `.building` ("Building your score"), `.state.noConsent` (no consent: no score at all), `.firstStep`; buttons `.makeFocus` and `.chooseLater` when there is a first step, otherwise `.continue`. **No `.skip`** |
| 9a Rhythm | `onboarding.rhythm` | `.continue`, `.skip`; `.checkInTime.morning`, `.checkInTime.evening`, `.checkInTime.custom`, stepper `.checkInTime.picker`; `.reviewDay.sat`, `.reviewDay.sun`, `.reviewDay.mon`; `.appLock` |
| 9b Save your score | `onboarding.save` | The sign-in buttons still carry the `rhythm` prefix: `onboarding.save.signIn.apple`, `onboarding.save.signIn.google`, `onboarding.save.signIn.email`. With a backend in the build, email opens `.email` with `.email.address`, `.email.sendCode`, `.email.code`, `.email.verify`, `.email.resend`, `.email.error`; when already signed in only `.continue` shows. **No `.skip`** |
| Sign-in ("I already have an account") | `onboarding.signIn` | `.apple`, `.google`, `.email`, `.state.unavailable`; with a backend, email opens `.emailForm` (same children as the save screen's `.email`) and a sign-in continues to `onboarding.focus` |

Elements in the table are written relative to the root: `.why.travel` on Welcome is `onboarding.welcome.why.travel`.

**Open for Sulaman** (not blocking; rename in one PR together with the flows): the answers on 8a should be `onboarding.checkIn.mood.*` and `onboarding.checkIn.drinks.*`, and the buttons on 9b `onboarding.save.signIn.*`, so every element starts with its screen's root. The loading and "couldn't open your answers" views have no test ID yet; proposed `onboarding.loading` and `onboarding.storageError` (with `.tryAgain`).

**Sign-in.** Every sign-in button returns "unavailable" today and onboarding finishes on the phone, so `finish-onboarding.yaml` taps the email button to reach Home. When sign-in is built (Gunduz), Apple and Google cannot be automated on a simulator, and email sign-in needs a test account on the local Supabase.

**Health permission.** `consent-give.yaml` answers the system screen through `health-permission.yaml`. iOS remembers a Health answer for the app even after its data is cleared, so after the first run the sheet no longer appears; the flows still pass (iOS never tells the app whether read access was allowed). To see the sheet again, erase the simulator (`xcrun simctl erase <device>`).

## 5. Writing a flow

- One user goal per top-level flow; shared steps go in `flows/subflows/`.
- Start with `subflows/launch-app.yaml` and set `LANGUAGE`, `LOCALE` and `CLEAR_STATE`.
- Wait with `extendedWaitUntil` on the next screen's root ID; do not use fixed sleeps.
- Use `optional: true` only for system or dev-tool pop-ups, never for our own screens (it would hide a missing element).
- Take a screenshot at the end of each screen that is part of the localisation check.
- Tag new flows (`smoke`, `language`, `onboarding`, `checkIn`, `home`, `needHelp`, or a new tag added to `knownTags` in `apps/e2e/src/flows.ts`). Use `pending` for a flow written before its screen, and remove it when the screen lands.
- Check-in, snap/say (with the mocked AI), weekly review, paywall, quit mode and buddy invite flows are added with those features, as listed in the [test strategy](test-strategy.md#1-test-levels-and-tools). Home and "Need help?" have theirs (tags `home`, `needHelp`).
- Run `pnpm e2e:check` and `pnpm test` before pushing. In the PR, note which flows you ran, on which simulator or emulator, and the result (PR checklist, "Main flow").

## 6. Known limits

- The flows have been **syntax-checked** with Maestro 2.6.0 but have **not yet run on a simulator or emulator**: the first attempt (section 7) stopped at the device setup. Expect small fixes on the first run, especially the Android tab-label check (`childOf` the tab button) and the per-app language reset.
- On iOS, React Navigation reads each tab as "Home, tab, 1 of 4", with "tab, 1 of 4" always in English, also in Azerbaijani and Japanese. The flow accepts any suffix so it keeps passing when this is fixed (Sulaman and Seima; tracked in the PR).
- The onboarding flows answer the system Health screen, but only on simulators without health data. Real health data, the profile pre-fill from Health, and turning access off afterwards stay on the [device test sheet](device-test-sheet.md).
- No default age (an empty birth year until the first tap) is not asserted by the flows: the stepper's empty value is a dash that Maestro reads differently on iOS and Android. It belongs in the mobile unit tests (Sulaman) and is on the device test sheet.
- 200% text: the flow proves every button is reachable; truncation is judged by a person from the screenshots (section 2, "Large text").

## 7. Device run results

### 30 November 2026 (Malik): first device attempt, no flow completed

Setup on the founder's Mac: Xcode 26.4.1, iPhone 17 simulator (iOS 26.4.1), Android emulator `Pixel_7` (API 37,
Google Play image, arm64), Maestro 2.6, Java from Android Studio. Both apps were **development builds** of branch
`e2e-helpers-device-run` with Metro started with `EXPO_PUBLIC_E2E_SEED=1`, so that `home-score-number` could run too.

| Step | iOS | Android |
|---|---|---|
| Native build | Passed (`expo run:ios`, Debug; `pod install` needs `LANG=en_US.UTF-8`) | Passed (`./gradlew app:assembleDebug`, 13 min) |
| Install on simulator or emulator | Passed | Passed (`adb install`) |
| Maestro driver starts | **Failed**: "The test runner hung before establishing connection", `DTServiceHubClient failed to bless service hub`. `DevToolsSecurity -status` says developer mode is disabled | Started on attempt 1; **timed out** on attempt 2 (after a cold restart of the emulator) |

| Flow | iOS | Android |
|---|---|---|
| smoke-launch | Not run (driver did not start) | **FAIL, environment**: the emulator showed "Process system isn't responding" (Android's own system process, after the Mac was overloaded by two native builds at once); the app never reached the screen. Screenshot: `apps/e2e/output/smoke-launch/2026-11-30_020539/` (git-ignored, on that Mac only) |
| All other flows (language, onboarding, home including home-score-number, needhelp) | Not run | Not run |

No flow result says anything about the app yet: every failure above is in the device setup, before our first
command. Unit and flow checks (`pnpm test`, `pnpm e2e:check`: 36 of 36 files valid) passed.

**What the founder can run** (one time, then the run itself), in a normal Terminal window:

```sh
# iOS: let Xcode's test tools run without asking for a password (asks for yours once)
sudo DevToolsSecurity -enable
open -a Simulator                                   # the Simulator window must be open
# Android: start the emulator fresh, and nothing else heavy at the same time
~/Library/Android/sdk/emulator/emulator -avd Pixel_7 -no-snapshot &

# Builds (once per native change), from apps/mobile
export LANG=en_US.UTF-8 JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
pnpm ios            # or: pnpm ios --configuration Release (then skip Metro and --dev-server; home-score-number is skipped)
pnpm android

# Metro with the seed flag (keep it open), from apps/mobile
EXPO_PUBLIC_E2E_SEED=1 pnpm start

# The flows, from the repo root, one platform at a time
MAESTRO_DRIVER_STARTUP_TIMEOUT=240000 pnpm e2e --platform ios --dev-server http://localhost:8081
MAESTRO_DRIVER_STARTUP_TIMEOUT=240000 pnpm e2e --platform android --device emulator-5554 --dev-server http://localhost:8081
```

The runner prints PASS or FAIL per flow and keeps screenshots in `apps/e2e/output/<flow>/`. Add a dated table
here with the result.

## 8. CI proposal (for the founder)

Not set up yet, on purpose: iOS needs macOS runners and every run needs a full native build. The flows run locally until there are real screens worth guarding. Options, cheapest first. Prices are GitHub's list prices for hosted runners at the time of writing (macOS about $0.06 per minute, Linux about $0.006 to $0.008 per minute) and must be checked before deciding; timings are estimates for this app.

| Option | What runs | Time per run | Rough cost |
|---|---|---|---|
| **A. Manual (today)** | Developer runs `pnpm e2e` locally on main-flow PRs and before each release; result noted in the PR | 10-15 min of a developer's time | $0 |
| **B. Android in CI** | Linux runner with an Android emulator: release build plus all flows, on PRs that touch a main flow (path filter or an `e2e` label) and nightly on `main` | 20-25 min (build about 12, emulator boot 3, flows 5) | About $0.15-0.20 per run; about $10 a month at 2 runs a day |
| **C. B plus iOS nightly** | B, plus a macOS runner each night: iOS simulator release build plus all flows | iOS 25-35 min (pods and build 15-25 with caching, flows 5) | iOS about $1.50-2 per run; about $50-60 a month nightly. On the free plan macOS minutes count 10 times against the included minutes |
| **D. Hosted device service** | EAS Workflows (Expo's CI, has a Maestro job type) or Maestro Cloud, using builds from EAS | Similar, without runner upkeep | Monthly plan; needs the EAS organisation first. Ask for current prices |

**Recommendation:** stay on A until onboarding lands, then add B (cheap, catches most breakages, no macOS cost), and add the iOS nightly (C) before the first TestFlight build. Decision needed: a CI budget of about $10 a month for B now, and about $60 a month for C later.
