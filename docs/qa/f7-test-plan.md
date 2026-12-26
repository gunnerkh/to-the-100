# F7 test plan: the signed health-numbers strings, the lab photo line and the neutral notification helper

| | |
|---|---|
| Owner | Malik (QA), 12 Dec 2026 (Tuesday's plan, started early at the founder's request). Written before the build: Sulaman's F7 part 1 and the Me → Notifications screen (NT7) are not in the app yet, so every R, M and H case is **Blocked (not built)** today |
| Feature | PRD F7; [health-numbers.md](../design/health-numbers.md) 4.3, 8.5, 9, 11-13; [pillar-detail.md](../design/pillar-detail.md) F7; [notifications.md](../design/notifications.md) item 6 and "Show details in notifications: Dr. Fatima's sign-off (12 Dec 2026)" |
| Signed strings | Dr. Fatima, 12 Dec 2026, PR #288: [F7 ruling section 11](../compliance/health-numbers-ruling-2026-12-05.md#11-sign-off-design-h-strings-call-button-area-detail-lines-12-dec-2026) (11.1 the six `needField.*` sentences, 11.3 `lab.notKept` in place of `healthNumbers.scan.deleted`, 11.5 notes 1 and 5, 11.6 call button) and the notifications sign-off (`settings.notifications.showDetails`, `settings.notifications.detailsHelper`; the helper was signed under the name `notifications.settings.detailsHelper` and renamed by F7Q1, English unchanged) |
| Compliance | [compliance.md](../compliance/compliance.md) 2.2, 2.3, 3.6; [PR checklist](../process/pr-checklist.md). Any change to the signed English goes back to Dr. Fatima (ruling 11, "Any later change to the English comes back to me") |
| Devices | **iPhone 16e simulator** for now (founder, 12 Dec: "i do not have andoid yet" and "lets test only iphone simulator for now"; to be logged as decision 85 after the simulator results). TalkBack and any real-phone-only case are **Blocked (no device)** until a phone exists. VoiceOver does not run on the iOS simulator: see section 3 |
| Not in this plan | The bands, the safety lines and the urgent-line wording (still waiting for the physician, ruling open item 1); the full F7 flow cases 1-57 of design 13 (they go into the F7 build plan with Sulaman's PR). This plan covers the strings signed in #288 and the behaviour they promise |
| Priority | As [manual-test-cases 0.3](manual-test-cases.md#03-priority): **P0** blocks every build (safety, consent, deletion, a broken promise in health or privacy wording); **P1** before the 18 Jan beta; **P2** when the area is next touched |

## 1. Findings before the build (please read first)

Blocking first.

| # | Finding or ask | Where | Owner | Status |
|---|---|---|---|---|
| F7Q1 | **The signed helper will fail CI as soon as it is added.** `packages/core-i18n/src/checks/strings.test.ts` lines 125-134 run the lock-screen check (`findNotificationProblems`) on **every** key that starts with `notifications.`, not only on what reaches the lock screen. The signed helper `notifications.settings.detailsHelper` ("Your notifications stay neutral either way. Nothing about your health shows on your lock screen.") contains "health", which is on the EN topic list (`'health*'`, `notificationText.ts`), so the EN run reports `topicWord "health*"`. The same applies to the other NT7 strings under `notifications.settings.*` (for example a literal time in the summary would be a `number`). This is the in-app settings screen, not the lock screen, so the string is right and the check's scope is too wide. **Do not fix it with an allow list or by dropping the rule.** Two clean options: (a) the in-app strings move to `settings.notifications.*` (the switch already uses that prefix; key names only, the signed English is unchanged); or (b) the check selects lock-screen keys explicitly (`notifications.*.body` and `notifications.channel.*`) and a new test fails if any other `notifications.*` key appears. I prefer (a): it keeps one simple rule ("everything under `notifications.` is lock-screen text"). Case NH-02 checks whichever is chosen. **Decision (Hirao, PR #299, 12 Dec): option (a).** All in-app Me → Notifications strings are `settings.notifications.*` (notifications.md items 1, 3-6, states and section 6; permissions 6.2 `settings.notifications.blockedTitle`); the helper is `settings.notifications.detailsHelper`. The two review time lines move too: `notifications.weeklyReview.timeHelper` / `.timeOutside` → `settings.notifications.review.timeHelper` / `.timeOutside`. Under `notifications.*` only `notifications.<type>.body` and `notifications.channel.*` remain. Key names only; signed English byte-exact | `strings.test.ts` 125-134; notifications.md item 6 | Hirao (decided), Sulaman, Dr. Fatima (aware) | **Decided 12 Dec**, design docs updated (Halimat) |
| F7Q2 | **The F7 test IDs break the e2e convention.** e2e 3 allows only the first segments in `apps/e2e/src/testIds.ts` (`testIdFeatures`), and `healthNumbers` is not one of them, so every ID in design 12 fails `isValidTestId`. Several also equal a translation key (rule used in F8 T2 and notifications.md NT7): `healthNumbers.scan.aiLabel`, `.scan.take`, `.scan.choose`, `.scan.fakeBanner`, `healthNumbers.edit.delete`, `healthNumbers.discard.keep` / `.confirm`, `healthNumbers.delete.keep` / `.confirm`, `healthNumbers.check.unitButton`. Ask: either add `healthNumbers` to `testIdFeatures` and e2e 3 together (and rename the colliding IDs, for example `healthNumbers.scan.button.take`), or move the screens under `area.healthNumbers.*`. Decide before Sulaman writes the screens: renaming later means changing the flows in the same PR. **Decision (Hirao, PR #299, 12 Dec): `healthNumbers` becomes a test ID feature** (Sulaman adds it to `testIdFeatures` and e2e 3 together). Design 12 renamed (old → new list there): `scan.aiLabel` → `scan.label.ai`, `scan.take` / `.choose` → `scan.button.take` / `.button.choose`, `scan.fakeBanner` → `scan.banner.fake`, `edit.delete` → `edit.button.delete`, `discard.keep` / `.confirm` → `discard.button.keep` / `.button.confirm`, `delete.keep` / `.confirm` → `delete.button.keep` / `.button.confirm`, `check.unitButton` → `check.button.unit`; also clashing and now renamed: confirm sheet `check.confirmYes` / `.confirmChange` → `check.confirm.button.yes` / `.button.change`, `safety.urgent` / `.callButton` / `.remeasure` / `.doctor` → `check.confirm.line.urgent` / `.button.call` / `.line.remeasure` / `.line.doctor`, date sheet `when.*` → `when.option.today` / `.yesterday` / `.otherDay` / `.noTime` and `when.done`, `list.helper` → `list.label.helper`, `list.showOlder` → `list.button.showOlder`. Invalid segments fixed: numberType values camelCase (`fastingGlucose`, `ldlCholesterol`, `nonHdlCholesterol`), `list.reading.<id>` → `list.reading.<number>.<position>` (1 = newest). All prefixed `healthNumbers.` | design 12; `apps/e2e/src/testIds.ts` | Halimat, Sulaman, Malik | **Decided 12 Dec**, design 12 updated (Halimat); `testIds.ts` with Sulaman's F7 part 1 |
| F7Q3 | **The reason lines have no test ID.** Design 12 has none for the `needField.*` line under Next, the step 2 `needAnswer` line or the lab `scan.needAnswer` helper. Proposal (state views, not translation keys): `healthNumbers.add.state.needField`, `healthNumbers.add.target.state.needAnswer`, `healthNumbers.scan.state.needAnswer` (first segment as F7Q2 decides). **Accepted as written** (Hirao, 12 Dec); in design 4.3, 4.8, 8.5 and 12 | design 4.3, 4.8, 8.5 | Halimat, Sulaman | **Decided 12 Dec** |
| F7Q4 | **When are `needField.unit` and `needField.date` shown?** Unit has a market default and a remembered last choice (4.5) and the date defaults to now (4.6), so in typed entry both seem never empty. If they can't be reached on screen, NF-08 and NF-09 test them on the selector that picks the line (R level, a forced empty state) and I mark the on-screen step "not reachable by design". Please say in the PR whether a type change can clear the unit (for example HbA1c `%` → fasting sugar, where `%` is not allowed) | design 4.3-4.6 | Halimat, Sulaman | Ask |
| F7Q5 | **`lab.notKept` and "Choose a photo".** "The photo is deleted once the numbers are read." is true for a photo taken in the app (it is never saved to the camera roll). When the person picks a photo from their own library, the app deletes its copy only; the original stays in their Photos, which is right (it is theirs) but may not be what the line suggests. Is the line still accurate on that path, or does Dr. Fatima want a note? Not blocking; LN-05 records what the app actually does | ruling 11.5 note 5; design 8.3 | Dr. Fatima | Ask |
| F7Q6 | **None of the strings are in the code yet.** `en.ts` has no `healthNumbers.needField.*`, no `lab.*` and no Me → Notifications keys (now `settings.notifications.*`, F7Q1) (checked 12 Dec on `0801a22`). Seima's batch 1 AZ/JA draft of `settings.notifications.showDetails` (row 158) exists and has to be rechecked against the signed English. Cases list the key; the U cases fail until the keys land, which is expected | `packages/core-i18n/src/consts/en.ts` | Sulaman, Seima | Note |

## 2. Levels

| Level | Tool | What it proves | Who |
|---|---|---|---|
| U | Vitest in `packages/core-i18n` (`pnpm test`) | Signed English is byte-exact; retired keys never come back; AZ/JA have the same keys; health-word and lock-screen checks pass with no new allow-list entry | Malik writes, Sulaman runs in his PR |
| R | Jest + RNTL in `apps/mobile` | Which reason line shows for which empty field; the helper always renders with the switch; the lab line and no thumbnail; accessibility labels, hints and order | Sulaman (with the cases below), Malik reviews |
| P | Vitest in `packages/platform-notifications` | Reminder content and schedule are the same with the setting on and off | Malik |
| M | Maestro on the iPhone 16e simulator, flows `pending` until the screens exist | Taps, navigation and on-screen text in EN, AZ, JA | Malik (flows), founder runs the iOS Maestro pass |
| H | By hand on the simulator; real phone where marked | Large text, screen-reader order (Accessibility Inspector), storage checks | Malik, founder |

## 3. Set-up

- **Simulator:** iPhone 16e (390 x 844 pt). Note the iOS and build number in the run record.
- **Large text:** `xcrun simctl ui booted content_size accessibility-extra-extra-extra-large` for the largest size and `accessibility-large` for about 200% body text (as F8 4.9); reset with `content_size large`. Or Settings → Accessibility → Display & Text Size → Larger Text.
- **Languages:** EN, AZ, JA (app language switch in Me). AZ and JA use Seima's drafts until her native review is done. Record "draft" in the result.
- **Screen reader on iOS:** VoiceOver is **not available in the iOS simulator**. On the simulator, use Xcode → Open Developer Tool → Accessibility Inspector, target the simulator, and step through the elements with the Inspector's "next element" control (order, label, value, hint, traits). That checks what VoiceOver *would* read, not the speech or the timing. Cases marked **(phone)** need a real iPhone with VoiceOver on and stay **Blocked (no device)** until one is used. **TalkBack:** every SR case is also a TalkBack case; all are **Blocked (no Android phone)** for now and keep their row so nothing is forgotten.
- **Lock screen on the simulator:** Device → Lock (Cmd+L). A local reminder set two minutes ahead shows on the simulator lock screen.
- **Lab photo:** the fake vendor (design 8.1) with the dev seed's fixtures; "Choose a photo" uses the simulator's Photos (drag an image onto the simulator to add one).
- **Storage checks (LN-04):** `xcrun simctl get_app_container booted <bundle id> data` and list the container before and after a scan; the SQLite file is checked with `sqlite3`.

## 4. Test cases

Result column empty until the run (Pass, Fail, Blocked with the reason, Not run with the reason).

### 4.1 The six `needField.*` sentences (ruling 11.1, 11.5 note 1; design 4.3)

| ID | Pri | Steps | Expected | Level | Result |
|---|---|---|---|---|---|
| NF-01 | **P0** | Read `en.ts` | Exactly six keys under `healthNumbers.needField`, byte-exact: `top` "Fill in the top number to continue." · `bottom` "Fill in the bottom number to continue." · `value` "Fill in the number to continue." · `type` "Choose the test type to continue." · `unit` "Choose the unit to continue." · `date` "Choose the date to continue." Straight apostrophes, one full stop, no placeholder | U | |
| NF-02 | P1 | Read `en.ts`, `az.ts`, `ja.ts` | No `healthNumbers.needField` string leaf (the retired "Fill in {field} to continue."); no `{field}` placeholder anywhere under `healthNumbers.*`; no separate field-name keys. AZ and JA have the same six keys (key parity test) and no placeholders | U | |
| NF-03 | P1 | BP entry, open with both boxes empty | Next disabled; the line under it reads "Fill in the top number to continue." Secondary text, no red, no icon, not in slot G (the 4.7 blocked message) | R, M | Pass (16 Dec, [run](f7-sim-run-2026-12-16.md)) |
| NF-04 | P1 | BP, type 128 in the top box only | Line changes to "Fill in the bottom number to continue." | R, M | Pass (16 Dec) |
| NF-05 | P1 | BP, fill the bottom box only | "Fill in the top number to continue." (first missing field in screen order) | R | Pass (16 Dec) |
| NF-06 | P1 | Blood sugar entry, first time (nothing preselected) | "Choose the test type to continue."; the pad is not open | R, M | Pass (16 Dec) |
| NF-07 | P1 | Blood sugar: choose HbA1c, leave the value empty. Repeat for cholesterol (LDL) | "Fill in the number to continue." in both | R, M | Pass (16 Dec: HbA1c; LDL on the evening rerun) |
| NF-08 | P1 | Unit empty (on screen if reachable, otherwise a forced empty state on the selector, F7Q4) | "Choose the unit to continue." | R | |
| NF-09 | P1 | Date empty (as NF-08, F7Q4) | "Choose the date to continue." | R | |
| NF-10 | P1 | Fill every field; then clear one value | Line gone and Next enabled; clearing brings back the line for that field (no stale line) | R, M | Pass (16 Dec) |
| NF-11 | P1 | Step 2 with no answer; lab check screen with all cards done and one target answer missing | Step 2: Save reading disabled with "Choose an answer to save." (`healthNumbers.needAnswer`). Lab: "Answer the question for each number to save." (`healthNumbers.scan.needAnswer`). "Not sure" is always offered; no skip | R, M | Pass for step 2 (16 Dec); lab half not run |
| NF-12 | P2 | Change reading (design 7): clear the stored bottom number | Same line and behaviour as new entry | R || Not run (16 Dec): change reading (design 7) is not built yet |

### 4.2 `lab.notKept` (ruling 8 and 11.5 note 5; design 8.5 slot D; decision 67)

| ID | Pri | Steps | Expected | Level | Result |
|---|---|---|---|---|---|
| LN-01 | **P0** | Read `en.ts`, `az.ts`, `ja.ts` | `lab.notKept` is "The photo is deleted once the numbers are read." byte-exact. No `healthNumbers.scan.deleted` key in any language (the retired "Photo deleted after reading."). No `lab.keep` string is used by any screen | U | **Partial (16 Dec):** `f7Strings.test.ts` "the lab photo line (LN-01)". Pass: no `healthNumbers.scan.deleted` and no `lab.keep` key in EN, AZ or JA (typed keys, so no screen can use one); a wrong `lab.notKept` English, once added, fails the test (mutation-checked). Not yet: `lab.notKept` is not in en/az/ja (lab photo is build part 3); the todo "lab.notKept exists in en, az and ja" becomes a real test when part 3 adds the key |
| LN-02 | **P0** | Scan with the fixture of design case 37 → check screen | Slot D (`photoDeleted` ID) shows `lab.notKept`, secondary text, under the AI label box. It stays while cards are confirmed, edited or removed, and in the "Nothing to save from this photo." state | R, M | |
| LN-03 | **P0** | Same; look everywhere on the check screen and after Save | No thumbnail, no "view photo", no "keep a copy" option or link on the check screen, the readings list, area detail or Me (decision 67) | R, M | |
| LN-04 | **P0** | Take a photo with the in-app camera; finish once each way: Save, Discard, Close, Cancel while reading, "nothing found", "couldn't read", connection dropped then given up. After each, list the app container and query the database; open Photos; run an export | The promise is true: no image file in the app container, no image or path in SQLite, nothing in the simulator's Photos, no photo in the export, and the fake vendor log shows no stored copy (server check with Gunduz on the real vendor). Memory released when the values arrive (debug check, design 46) | H, R | |
| LN-05 | P1 | As LN-04, but "Choose a photo" from Photos | The app's copy is gone as in LN-04; the person's original stays in Photos (the app never deletes from the library). Record the wording question for F7Q5 | H | |
| LN-06 | P1 | Offline, then connection lost while reading, then Try again | Try again reuses the photo in memory; no photo is written to disk or queued; once values arrive the line shows as LN-02 | H, R | |
| LN-07 | P1 | AZ and JA drafts of `lab.notKept` | Each describes the rule ("is deleted once the numbers are read"), not a finished deletion ("has been deleted"), as note 5 requires. Seima confirms the tense; Dr. Fatima sees the back-translation | H (Seima) | |

### 4.3 The neutral notification helper (notifications.md item 6 and the 12 Dec sign-off)

| ID | Pri | Steps | Expected | Level | Result |
|---|---|---|---|---|---|
| NH-01 | **P0** | Read `en.ts` | `settings.notifications.showDetails` "Show details in notifications" and the helper "Your notifications stay neutral either way. Nothing about your health shows on your lock screen." (`settings.notifications.detailsHelper`, F7Q1) byte-exact. No `notifications.settings.*` key in any language file. The old helper ("Your reminders stay neutral either way. Nothing personal shows on your lock screen.") is in no language file | U | |
| NH-02 | **P0** | `pnpm test` in `packages/core-i18n` after the strings land | The lock-screen check still runs on every reminder body and the channel name in EN, AZ and JA and passes. The helper and other in-app settings strings are outside it **only** because they live under `settings.notifications.*` (F7Q1 option a). Every key under `notifications.*` is `notifications.<type>.body` or `notifications.channel.*`, with a test that fails if any other `notifications.*` key appears. No allow-list entry, no deleted rule, no lowered limit | U | |
| NH-03 | **P0** | Fresh install; then an update over an existing install; then sign out and in | "Show details in notifications" is **off** by default each time it is created; an existing choice is kept on update | R, H || Not run (16 Dec): the Me → Notifications screen is not built yet (signed text only). **Built 26 Dec (1d): to run now** |
| NH-04 | **P0** | Me → Notifications with notifications allowed, blocked and not yet asked; switch off and on; default text and 200%; EN, AZ, JA | The helper is always shown directly with the switch, in every state (the label is signed only together with it) | R, M || Not run (16 Dec): the Me → Notifications screen is not built yet (signed text only). **Built 26 Dec (1d): to run now** |
| NH-05 | **P0** | Plan reminders with the setting off, then on (same clock, same settings otherwise) | Same scheduled notifications: same count, times, body text, no title, same payload. The body is one of the two signed texts. Need help and the self-harm sheet schedule nothing either way | P | |
| NH-06 | P1 | Simulator: setting on, check-in reminder two minutes ahead, lock the device | The lock screen shows only "Your check-in is ready when you are." with no extra detail, exactly as with the setting off | H | |
| NH-07 | P1 | Search the app for any prompt to turn it on | Never suggested: no banner, primer, onboarding step, toast or paywall line mentions turning on details | R (string and screen review), H | |
| NH-08 | P1 | Static check | Nothing in `packages/platform-notifications` or the reminder code reads the setting (stored only, build note 6) | U (import scan) | |
| NH-09 | P1 | AZ and JA drafts of both strings | They say "notifications" (not "reminders") and "nothing about your health" (not "nothing personal"); batch 1 row 158's switch label rechecked. Same meaning in back-translation | H (Seima) | |

### 4.4 Azerbaijani and Japanese length (design 9)

Run at default text and about 200% (section 3) on the iPhone 16e simulator, in AZ and JA. "Nothing truncates" means no ellipsis, no clipped line, no text under the pad or behind a sticky footer.

| ID | Pri | Steps | Expected | Level | Result |
|---|---|---|---|---|---|
| LL-01 | **P0** | AZ, 200%: BP 185/95 today → Save reading → confirm sheet | Step 2: the question and all three answers on the first screen. Confirm sheet: the urgent line and the outline "Call {emergencyNumber}" button on its first screen; "Yes, save it" is the only primary (ruling 11.6 conditions). Urgent-line wording itself still waits for the physician | M (`healthnumbers-large-text-az`), H | |
| LL-02 | P1 | Pseudo-locale (1.4 x length, `pseudoLocalize.ts`) on step 1, step 2, the lab check screen and Me → Notifications | No `numberOfLines` cut on any of the strings in this plan; every line wraps | R | |
| LL-03 | P1 | AZ and JA, 200%: each `needField.*` line (NF-03 to NF-09) | The line wraps in full under Next; Next and the line are reached by scrolling with the pad open, and scrolling closes the pad (design 4.3) | M, H | |
| LL-04 | P1 | JA, 200%: `needField.value`, `needField.unit`, the lab screen | No break inside 「コレステロール」, 「血糖値」 or a unit; "HbA1c" and "LDL" stay in Latin letters | H, Seima | |
| LL-05 | P1 | AZ and JA, 200%: lab check screen | `lab.notKept` wraps in full; from 150% the footer sits at the end and does not cover the line | M, H | |
| LL-06 | P1 | AZ and JA, 200%: Me → Notifications | The switch label (inventory limit 36) wraps; the switch control stays on screen and tappable; the helper wraps in full under it | M, H | |
| LL-07 | P1 | Count characters for the 8 strings in EN, AZ, JA | A table in the run record; any AZ string over EN x 1.4 goes to Halimat with a screenshot (design 9 "allow 40% more") | U (script), H | |
| LL-08 | P1 | `pillar.healthNumbers.gapExpired` in AZ | `{monthYear}` takes no glued suffix (`azSuffixes` check passes with no new allow-list entry) | U | |

### 4.5 Screen readers (design 9 "Screen reader")

iOS on the simulator means Accessibility Inspector (section 3). Cases marked **(phone)** need VoiceOver on a real iPhone. Every case has a TalkBack twin, **Blocked (no Android phone)**.

| ID | Pri | Steps | Expected | Level | Result |
|---|---|---|---|---|---|
| SR-01 | P1 | BP step 1, empty | Order: Back · step "1 of 2" · title · fields (label, value, unit in words "millimetres of mercury") · date ("Date measured: today, 08:40. Change, button") · Next · Scan. Next is "dimmed" and its reason "Fill in the top number to continue." is read with it (hint or label), not as a separate stray element | R (labels), H (Inspector) | |
| SR-02 | P1 | Fill the top box, move to Next | Now reads the bottom-number sentence; no stale reason. The reason is not announced on every keystroke | R, H (phone) | |
| SR-03 | P1 | Sugar and cholesterol: test type and unit chips | Radio groups with selected state; units read as words ("millimoles per litre", "milligrams per decilitre", "percent", "millimoles per mole"); `needField.type` and `.unit` read with Next | R, H | |
| SR-04 | **P0** | Confirm sheet opens (LL-01 data) | The title is announced and focused; nothing else is focused or preselected; the call button comes right after the urgent line in reading order; tapping it opens the dialler with the number filled in and never dials (simulator: check the `tel:` URL is opened, not called; the dialler step is **(phone)**) | R, H (phone) | |
| SR-05 | P1 | Lab check screen | Order: Close · title · AI label · test date · each card (name, value, "please check this one carefully" if shown, then its three buttons) · each target question · other values line · **photo line (`lab.notKept`)** · helper · Save · Close last | R, H | |
| SR-06 | P1 | Me → Notifications, "Show details" row | One element or a label + hint: "Show details in notifications, switch, off" and the helper read with it, never skipped | R, H | |
| SR-07 | P1 | Save a reading; delete a reading | "Reading saved." and "Reading deleted." announced once; past readings read "128 over 82 millimetres of mercury" | R, H (phone) | |
| SR-08 | P2 | iOS number-pad toolbar | "Next field" and "Done" reachable and labelled; Next field moves top → bottom | H (phone) | |
| SR-09 | P1 | Repeat SR-01 to SR-08 with TalkBack | Same order and labels; Android pad's Next instead of the toolbar | H, **Blocked (no Android phone)** | |

### 4.6 Wording scans

| ID | Pri | Steps | Expected | Level | Result |
|---|---|---|---|---|---|
| W-01 | **P0** | `pnpm test` in `packages/core-i18n` with every F7 key added (EN, AZ, JA) | Health-word check passes for all `healthNumbers.*`, `lab.*`, `pillar.healthNumbers.*` and the notification settings strings (`settings.notifications.*`) with **no new allow-list entry** for an F7 key unless Dr. Fatima wrote its reason; no "!" in any of them; AZ no "norma" or "hədəf", JA no 「目標」 in the target lines | U | |
| W-02 | P1 | Compare `en.ts` with ruling 11 and the notifications sign-off | Every string signed in ruling 11 and the two notification strings match byte for byte (a fixture copied from the ruling; a later English change fails the test and goes back to Dr. Fatima). `healthNumbers.scan.fakeBanner` is excluded and absent from a production build | U | |
| W-03 | P1 | Style scan of the F7 screens and Me → Notifications | No red or amber on the reason lines, the lab line, the helper or any F7 state | R | |

## 5. Automation map

| File (proposed) | Level | Cases |
|---|---|---|
| `packages/core-i18n/src/checks/f7Strings.test.ts` (signed-string fixture, retired keys, key parity) | U | NF-01, NF-02, LN-01, NH-01, W-02 |
| `packages/core-i18n/src/checks/strings.test.ts` (unchanged rules; lock-screen check on all of `notifications.*`, plus the new test that only `.body` and `channel.*` keys live there, F7Q1) | U | NH-02, W-01, LL-08 |
| `packages/platform-notifications/src/showDetails.test.ts` | P | NH-05, NH-08 |
| Sulaman's RNTL tests for the entry, lab check and notifications screens | R | NF-03 to NF-12, LN-02, LN-03, NH-03, NH-04, LL-02, SR-01, SR-03, SR-05, SR-06, W-03 |
| `apps/e2e/flows/healthnumbers-need-field.yaml`, `healthnumbers-lab-photo-line.yaml`, `healthnumbers-large-text-az.yaml`, `-ja.yaml`, `me-notifications-details.yaml` (all `pending` until the screens exist; IDs as design 12 after F7Q2, first segment `healthNumbers`) | M | NF-03, NF-04, NF-06, NF-07, NF-10, NF-11, LN-02, LN-03, NH-04, LL-01, LL-03, LL-05, LL-06 |
| By hand, run record per [manual-test-cases](manual-test-cases.md) 0.4 | H | LN-04 to LN-07, NH-06, NH-07, NH-09, LL-04, LL-07, SR-02, SR-04, SR-07 to SR-09 |

## 6. What can run now

- **Now:** nothing on screen. The U cases are ready to write and will fail until Sulaman adds the keys (F7Q6). F7Q1 and F7Q2 are decided (12 Dec) and the design docs carry the new key names and test IDs, so Sulaman's F7 part 1 PR can use them from the start.
- **With Sulaman's F7 part 1 and the NT7 screen, on the iPhone 16e simulator:** all R, M and H cases except those marked **(phone)** and SR-09.
- **With a real iPhone:** the **(phone)** cases. **With an Android phone:** SR-09 and a TalkBack pass of the whole of 4.5.
