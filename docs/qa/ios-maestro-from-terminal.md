# Running the iOS test suite from Terminal (for the founder)

Malik, 30 November 2026. One page: why the iOS run has to be started by you, and how to do it step by step.

## Why you, and not an agent

When an agent starts the iOS tests, Maestro's helper on the simulator never starts. After 4 minutes every flow
fails with "iOS driver not ready in time", and Xcode's log says:

```
DTServiceHubClient failed to bless service hub for simulator iPhone 17
```

macOS only lets Xcode's test tools attach to the simulator when they are started by a person in a normal Terminal
window. An agent's processes don't get that permission, and nothing in the project can change it. Developer mode is
already on, so started from your Terminal it should work (finding E1 in [e2e-run-2026-11-30.md](e2e-run-2026-11-30.md)).

Android is not part of this note: it waits for Sulaman's fix of bug A1 (the database does not open on a fresh install).

## Before the first run (once)

1. Open **Xcode** once and let it finish installing anything it asks for. Then close it.
2. Check that Maestro and Java are there. In Terminal:
   ```sh
   maestro --version        # should print 2.6.0 or newer
   ```
   If it says "command not found", follow "Install once" in [e2e.md, section 2](e2e.md#2-run-the-flows-locally).
3. Make sure developer mode is still on (it asks for your Mac password):
   ```sh
   DevToolsSecurity -status          # should say "enabled"
   sudo DevToolsSecurity -enable     # only if it says "disabled"
   ```

## Each run

You need **two Terminal windows** (Terminal, then Shell > New Window). Allow about 1 to 2 hours for the full run;
the Mac should not be doing other heavy work at the same time.

**1. Get the latest code** (window 1). Go to the project folder (the one with `pnpm-workspace.yaml`), then:
```sh
git checkout main && git pull
pnpm install
```

**2. Open the simulator** (window 1):
```sh
open -a Simulator
```
Wait until the iPhone 17 shows its home screen.

**3. Build and install the app** (window 1; only needed after a change to native code, about 10 minutes the first time):
```sh
cd apps/mobile
export LANG=en_US.UTF-8
pnpm ios
```
When the app opens on the simulator, stop it with **Control-C**. The app stays installed.

**4. Start Metro with the test seed switched on** (window 1, still in `apps/mobile`; leave it running):
```sh
EXPO_PUBLIC_E2E_SEED=1 pnpm start
```
The seed switch is what lets the weekly review and Snap or say flows set up their test data. It only works in this
development build; release builds ignore it.

**5. Run the flows** (window 2, from the project folder):
```sh
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
MAESTRO_DRIVER_STARTUP_TIMEOUT=240000 pnpm e2e --platform ios --dev-server http://localhost:8081
```
To try a single flow first (a good idea, about 2 minutes): add `--flow smoke-launch` at the end.

**6. When it finishes**, stop Metro in window 1 with **Control-C**, then send Malik:
- the summary the runner prints at the end (PASS, FAIL or SKIP per flow), and
- the folder `apps/e2e/output/` (zip it). It has a screenshot and log for every flow.

Before committing anything afterwards, run `git status`: starting Metro can rewrite `apps/mobile/tsconfig.json` and
delete `apps/mobile/expo-env.d.ts`. Undo those with `git checkout -- apps/mobile`.

## If it goes wrong

| What you see | What to do |
|---|---|
| "iOS driver not ready in time" or `DTServiceHubClient failed to bless` again | `sudo DevToolsSecurity -enable`, then quit Simulator, run `xcrun simctl shutdown all`, and start again from step 2. If it still fails, restart the Mac and try once more, then tell Malik. |
| "No devices found" or the wrong phone | `xcrun simctl list devices booted` shows the running simulator and its ID; add `--device <ID>` to the step 5 command. |
| `pod install` fails during `pnpm ios` | Check that `export LANG=en_US.UTF-8` was run in that window, then run `pnpm ios` again. |
| A flow is stuck on the Expo screen that lists servers | Metro is not running: check window 1 (step 4). |
| The Expo developer menu stays open, or a gear button sits over the top-right corner and onboarding's Skip opens the menu | `connect-dev-server.yaml` should hide the gear with the link's `__expo_disable_fab=1` and close the menu with "Close" (RF-118); the menu can open on every launch. Send Malik the screenshot from `apps/e2e/output/`. To carry on: open the menu, turn off "Tools button" (the switch at the right of the row) and close it with the "×"; the switch stays off for later runs. |
| "Assertion is false: id: onboarding.consent.healthDataCheckbox is visible" although the screenshot shows the box ticked | Fixed by RF-122: on iOS the flows check the box through its accessibility value (`subflows/assert-consent-checkbox.yaml`), because Maestro cannot read `checked:` there. If it shows again, send Malik the screenshot and the flow's log from `apps/e2e/output/`; the log line says which state ("checkbox, checked" or "checkbox, unchecked") it looked for. |
| A flow fails right after Connect on the consent screen, and the screenshot still shows Apple's "Health Access" sheet or an alert with an "OK" button | On iOS 26 Maestro's text taps on this system sheet miss, so `subflows/health-permission.yaml` retries with screen-point taps measured on an iPhone 17 at the default text size (RF-122). Check that the simulator is an iPhone 17 and that Settings > Accessibility > Display & Text Size > Larger Text is at the default. If it still happens, send Malik the screenshot and the flow's log from `apps/e2e/output/`. |
| "What is saved on this phone can't be opened right now" (before 31 Dec 2026: "Your answers can't be opened right now") | That is bug A1. Note which flow showed it and send the screenshot. |
| "Maestro is not installed, so the end-to-end flows were SKIPPED" | Maestro was not found: see "Before the first run", step 2, and open a new Terminal window after installing it. |

Nothing in this run changes your own data or anything online: it uses the simulator, a test build and, because no
backend is configured (`apps/mobile/.env` does not exist), a fake AI client that never leaves the Mac.
