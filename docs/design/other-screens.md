# Family, quit mode, paywall, Me and Need help

| | |
|---|---|
| Related | [PRD F9, F10, F13, F14, F15](../product/prd.md); full specs for the [paywall](paywall.md), [Need help](need-help.md) and [permission screens](permissions.md) |

## Family tab

**Purpose:** encourage each other without pressure or exposure.

**Layout**
1. Title "Family".
2. Buddy list: name, avatar initial, one line of shared activity ("Reached her step goal today"), and "Cheer" button. Up to 5 buddies.
3. "Invite a buddy" button (link via WhatsApp, Telegram, LINE, SMS or copy link).
4. "What I share" settings: toggles per item, all **off** by default: Score · Steps · Check-in done · Focus progress. Never shareable: mood, alcohol, smoking, weight, health numbers.

**Cheers:** preset only: "Well done" · "Keep going" · "Thinking of you" · a heart. No free-text chat in Version 1.

**Invite flow:** sender chooses a name → share link → receiver installs or opens the app → sees "Leyla invited you to be health buddies" → accepts → chooses what to share (all off by default) → both see each other.

**Family plan link:** if the user pays for a family plan, invited buddies can join the plan from the invite screen ("Leyla's family plan covers you"). Plan membership never shares health data.

**States:** no buddies ("Health habits stick better with someone you know." + invite); pending invite ("Waiting for Murad"); buddy removed (silent, no notification to the other person).

**Safety:** block and remove a buddy from their row menu.

## Quit mode

**Entry:** Smoke-free pillar ("Start a quit plan"), onboarding offer, weekly review offer.

**Setup (3 steps):**
1. "When do you want to stop?" Today · Tomorrow · Pick a date (within 14 days).
2. "What usually makes you want to smoke?" chips: Coffee · After meals · Stress · With friends · Alcohol · Driving · Other.
3. "Price of a pack" (for money saved), optional.

**Day 1 (decision 54, 1 Dec 2026):** the quit date is always day 1. On that day Smoke-free shows no points and the "Day 1" message; points start the next day, after the first full smoke-free day ([pillar detail 11](pillar-detail.md#11-smoke-free)).

**Daily:** the check-in shows "Smoke-free today?" Yes · I slipped. Slips: "That's okay. Every smoke-free day still counts." Status rule follows the scoring spec (3 or more smoking days in 7 means current again).

**Quit plan screen:**
- Days smoke-free (big number), money saved, a simple recovery timeline from public health sources (no personal medical claims).
- **"Craving help"** button: 2-minute guided breathing with a calm animation (static under reduced motion), then "Log what triggered it" (optional chips).
- Buddy cheer prompt: "Tell a buddy you're quitting?" (optional; shares only "Quit plan day 12" if the user agrees).

**Cut-down counter (opt-in, for smokers not ready to quit):** a plus/minus counter on the Smoke-free detail; does not change the score.

**Wording:** never "addiction", "treatment" or "cure". Use "quit plan", "smoke-free days".

## Paywall

Moved to its own spec: **[paywall.md](paywall.md)** (when it appears, free vs Plus, trial wording for both free-month options, restore purchases, family plan, grace period and account hold, no dark patterns).

## Me tab

1. Name and plan ("Plus · renews 28 Dec"; all plan states in [paywall 5.3](paywall.md#53-me--plan-and-family)).
2. **Need help?** (row 2, directly under the name, and on Me's first screen at 200% text; see [need-help.md](need-help.md#2-how-to-reach-it)).
3. Profile and main focus (birth year, sex, height, wheelchair, typical day, main focus, your why).
4. Plan and family (see [paywall 5.3 and 5.4](paywall.md#53-me--plan-and-family)).
5. Privacy and data: consents (health data, AI features, buddy sharing) with toggles; app lock; hide weight numbers; **Phone permissions** ([permissions 7](permissions.md#7-turning-things-on-later-me)); export my data; **delete my health information** (F15, [below](#health-off-and-deleting-health-information-decision-51-1-dec-2026)); delete my account. The two delete rows are last, in that order.
6. Notifications: daily check-in time, weekly review day, nudge on or off, quit reminders. Shows "Reminders are off in your phone's settings" when the permission is off.
7. Connected data: Apple Health / Health Connect status per item and "Fix connection" ([permissions 2 and 3](permissions.md#2-apple-health-ios)).
8. How your score works (G46): opens the in-app method screen, which opens every area's detail ([pillar detail 2.1 and 14](pillar-detail.md#21-entry-points); renamed from "Method and sources", K3 decided by the founder on 30 Nov 2026). No link to a public method page in v1: that page is Coming soon (K4).
9. Language and units.
10. Help and contact; About; Terms.

### App lock (decision 52, 1 Dec 2026)

Halimat, 1 Dec 2026. Built in F15; the technical rules are in [Hirao's F15 plan 3](../architecture/f15-privacy-and-account-plan.md#3-app-lock) (overlay, privacy cover, allowlist). This section is the screen behaviour and copy. **Decision 52 (founder):** the app locks again after **60 seconds** away (answers the F15 plan's question 1).

**When it locks** (only while app lock is on; it is off by default):
- On a cold start, always.
- On return after **60 seconds or more** in the background, counted from the moment the app went to the background. Under 60 seconds: no lock, the user is exactly where they were.
- **Not** for short interruptions that leave the app visible or "inactive": the Control Centre or notification shade, an incoming-call banner, the system Face ID prompt itself. The privacy cover still shows in the app switcher (score display rules H17).
- If the time away can't be measured reliably (the phone's clock moved), lock.

**What the user keeps:** the lock is an overlay, not a new route. After unlocking they're back on the same screen with the same scroll, including a half-done check-in or a typed meal that wasn't saved yet. A notification or link tapped while locked opens after unlock (pillar detail 2.3). This keeps a daily check-in under 20 seconds even after the phone rang.

**Lock screen layout** (one column, centred, no personal data, nothing from the screen under it):
1. App name.
2. Title "To-the-100 is locked" (`appLock.title`, heading).
3. Primary button "Unlock" (`appLock.unlock`), full width, 48 pt. One word on every phone; the system prompt itself names Face ID, Touch ID, fingerprint or the passcode.
4. Text link "Need help?" (`help.link`, exists), 48 pt, under the button; opens Need help without unlocking ([need help 2](need-help.md#2-how-to-reach-it)).

- **The system prompt opens by itself** once when the lock screen appears, so most people unlock with no tap. If they cancel it or it fails, the prompt closes and the lock screen shows one calm line under the title: "Still locked. Tap Unlock to try again." (`appLock.stillLocked`), announced. No red, no shake, no count of attempts; the phone's own system handles repeated failures.
- No "Forgot?" link and no app PIN: the phone's passcode is always the fallback.
- Screen reader: focus on the title; order title, (still locked line), Unlock, Need help?. Text 17 pt and up, wraps at 200% with nothing cut off; the button stays on the first screen. Reduced motion: no animation.

**Turning it on and off** (Me → Privacy and data, and onboarding 9a):

| Key | English |
|---|---|
| `me.privacy.appLock` (row) | App lock |
| `me.privacy.appLock.helper` | Asks for your phone's screen lock when you open the app, or come back after 1 minute away. |
| `appLock.needsScreenLock` | To use app lock, first set up a screen lock on your phone. |
| `appLock.turnedOffNotice` | App lock is off because this phone has no screen lock now. You can turn it on again in Me after you set one up. |

- The toggle asks for the phone's own authentication once, both to turn it on and to turn it off; cancelled means unchanged. No screen lock on the phone: the toggle stays off and `needsScreenLock` shows under it.
- `turnedOffNotice`: a one-time dialog with "OK" (`common.ok`, **new**: no OK key exists yet), the next time the app opens after the screen lock was removed.
- The helper says "1 minute" from the same constant as the code (`appLockGraceSeconds`); if the constant changes, the copy changes.

**Test IDs** (new first segment `lock`, Malik to register in e2e 3; none equals a key): `lock.screen`, `lock.title`, `lock.unlock`, `lock.stillLocked`, `lock.needHelp`; `me.privacy.appLock` with `.on` / `.off`, `me.privacy.appLock.needsScreenLock`; dialog `lock.turnedOff` with `lock.turnedOff.ok`.

**Tests (Malik):** away 59 s, no lock; 60 s, lock; cold start, lock; Control Centre pulled down for 2 minutes, no lock; cancel the prompt, "Still locked" line, Unlock works; a half-filled check-in is still there after unlock; Need help opens while locked and Back returns to the lock screen; a notification tap while locked opens its screen after unlock; AZ and JA at 200% on 360 x 800 with nothing cut off.

**Delete account:** two steps ("Delete everything?" then confirm). Explains what is deleted and that it can't be undone; cancels subscription guidance link to the app store.

### Consent ruling copy (Halimat, 30 Nov 2026)

From Dr. Fatima's [consent ruling](../compliance/consent-ruling-2026-11-30.md) ("Required changes" 3 and 4), approved by the founder. Sulaman takes the English from here; Seima does AZ and JA (ruling change 5). All lines are LEGAL: final wording waits for counsel, like the rest of [snap-confirm 15](snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026). Kataoka: snap-confirm 15.2's `aiConsent.statement` row needs the same new text.

**1. AI consent agreement line (changed).** Key `aiConsent.statement` (exists in `en.ts`, replace the value). The quotes are the curly ones already in `en.ts`:

> By tapping “Agree and continue”, I agree that To-the-100 sends my meal photos, voice recordings, text I type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above.

- Placement (ruling 2): in the **sticky footer, directly above "Agree and continue"**, so it is visible whenever the button can be tapped, at every text size. At 200% the footer grows (line, then button, then the secondary button); the paragraphs above scroll. The line is body text (17 pt), not secondary size.
- Test ID unchanged: `snap.aiConsent.statement`.

**1a. Checkbox variant (markets that need it; on for Azerbaijan).** New keys, same pattern as onboarding T4. Ticking is the act here, so the label drops "By tapping …"; Dr. Fatima to confirm:

| Key | English |
|---|---|
| `aiConsent.statementCheckbox` (new) | I agree that To-the-100 sends my meal photos, voice recordings, text I type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above. |
| `aiConsent.tickBoxError` (new) | Tick the box to continue. |

- One unticked box in the sticky footer, the label as its text, whole row 48 pt tall and tappable. The button is never disabled; tapping it unticked shows `aiConsent.tickBoxError` under the box (announced). Ticked, then the secondary action: stored as declined (ruling 2).
- Suggested test IDs: `snap.aiConsent.checkbox`, `snap.aiConsent.tickBoxError`.

**2. Turning off the health-data consent (new dialog).** Me → Privacy and data gets a row for the onboarding screen 3 consent, next to the AI reading row. No dialog for it exists yet in `en.ts`, so all keys are new. The AI line is Dr. Fatima's exact wording; the other lines are mine, for Dr. Fatima (HW) and Seima.

| Key | English |
|---|---|
| `me.privacy.healthData` (new, row) | Health information for your score |
| `me.privacy.healthDataHelper` (new, row helper) | Used only to build your score and suggestions. (Same words as onboarding screen 3's `consent.pointUse`, so Seima can reuse the translation.) |
| `me.privacy.healthOff.title` (new) | Turn off use of your health information? |
| `me.privacy.healthOff.body` (new) | ~~Your score, area levels and weekly review will turn off. What you've already saved stays. You can turn this back on in Me.~~ **Replaced on 1 Dec 2026** by Dr. Fatima's fuller wording: see [Health-off and deleting health information](#health-off-and-deleting-health-information-decision-51-1-dec-2026) 1. |
| **`me.privacy.healthOff.aiLine` (new, ruling 3)** | **AI reading of photos and voice will turn off too.** |
| `me.privacy.healthOff.confirm` (new) | Turn off |
| `me.privacy.healthOff.cancel` (new) | Keep on |

- Row state words reuse `me.privacy.on` / `me.privacy.off`.
- ~~"What you've already saved stays" matches the AI dialog; Dr. Fatima to confirm it against score display rules open question 4.~~ Answered by Dr. Fatima on 1 Dec 2026 ([version scheme 4](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#4-the-health-off-dialog-meprivacyhealthoffbody)): answers stay on the phone only, not scored, not synced, not sent anywhere. New body below.
- `aiLine` is a **separate paragraph after the body**, shown **only when AI reading is On** (if it's already off the line would say nothing true). Same dialog style as "Turn off AI reading?": no red, primary "Turn off", secondary "Keep on".
- "Turn off" stores the health-data consent `granted = false` **and**, if AI reading was on, an `ai_logging` row `granted = false` at the current AI consent version, at once, on the phone, then syncs both (ruling 3). The AI reading row then shows "Off".
- **Turning health back on doesn't turn AI reading back on.** The toggle opens onboarding screen 3's consent (never flips silently); after it, AI reading stays Off, and the next AI tap shows both screens in order (decision 44).
- Suggested test IDs (Malik to add to e2e 3 with the build): row `me.privacy.healthData` with `.on` / `.off`; dialog root `me.healthOff` with `.title`, `.body`, `.aiLine`, `.confirm`, `.cancel`, `.saveError`.

### Health-off and deleting health information (decision 51, 1 Dec 2026)

Halimat, 1 Dec 2026. Source: Dr. Fatima's [version scheme 4](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#4-the-health-off-dialog-meprivacyhealthoffbody). **Decision 51:** turning health information off in Me does **not** erase anything. What the user saved stays on the phone, unused (not scored, not synced, not sent anywhere). Erasing is a separate, deliberate action: "Delete my health information" (built in F15).

**Status: English checked by Dr. Fatima on 1 Dec 2026 ([compliance 3.3](../compliance/compliance.md#33-consent-matrix), ruling of 1 Dec 2026). HW resolved; approved for the phone-only beta; LEGAL stays open for counsel per market. Seima: AZ and JA.** Inventory rows 582 (changed) and 586-597 (new). Her changes are marked "Dr. Fatima" below.

#### 1. The health-off dialog (build now)

Same dialog, same keys and test IDs as consent ruling copy 2 above; only the body changes. Title, `aiLine`, buttons and the "Turn off" behaviour are unchanged.

| Key | English | When |
|---|---|---|
| `me.privacy.healthOff.body` (**changed**) | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can turn this back on in Me. | **Now, internal builds only**, until "Delete my health information" ships (F15) |
| `me.privacy.healthOff.bodyWithDelete` (new) | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me. | From F15, when section 2 is built. Then `body` is retired |

- The first three sentences are Dr. Fatima's words exactly. **Ruled (Dr. Fatima, 1 Dec 2026):** the interim "To delete everything, use Delete my account." is **removed**. "Delete my account" is the right name, but the row doesn't exist until F15, and a dialog that points to a missing row is a broken promise. Nor may it say "delete the app" (backups, the sign-in kept by the phone, and it isn't "in Me"). So until F15 the body ends at "You can turn this back on in Me."
- **Gate (Dr. Fatima):** compliance 3.3 says withdrawal "offers deletion", and onboarding screen 3 promises "You can delete everything at any time". Neither is true without F15. The interim body is acceptable **only while builds are internal** (decision 42: team and founder, no real users). **No build goes to anyone outside the team until F15 ships "Delete my health information" and "Delete my account" together and `bodyWithDelete` replaces `body`.** This answers Kataoka's open point below: build both delete rows together in F15.
- `{healthApp}`: "Apple Health" on iOS, "Health Connect" on Android, the existing platform names, never translated. Shown on both platforms even if the user never connected one (it's still true). AZ: brand names never take a suffix (same rule as `pillar.source.*`).
- Two whole-sentence keys, not a shared body plus a swapped last line: "delete it" points back to "what you've already saved", and splitting that across keys breaks AZ and JA grammar.
- Order in the dialog: title, body, `aiLine` as its own paragraph (only while AI reading is on), then "Turn off" (primary) and "Keep on". At 200% text the dialog scrolls; the buttons stay at the end of the scroll, never cut off.
- Test ID unchanged: `me.healthOff.body` for both keys. Sulaman: the Jest assertions in `aiConsentScreens.test.tsx` and `healthOffPromise.test.tsx` quote the old body.
- **Before any hosted backend:** the body must also cover server copies, after counsel answers EU Q28 / Japan Q23 / Azerbaijan Q17. Don't ship sync with this wording.
- ~~**Open (Kataoka):** "Delete my account" isn't in the app yet either (also F15). If the beta ships this body before F15, the last sentence points to a row that doesn't exist yet. Either build both delete rows together in F15 and go straight to `bodyWithDelete`, or ship `body` with F15's account deletion first.~~ **Answered by Dr. Fatima (1 Dec 2026):** the sentence is removed; both delete rows ship together in F15, then `bodyWithDelete`. External beta waits for F15 (gate above).

#### 2. "Delete my health information" (F15)

**Flow:** Me → Privacy and data → row → step 1 (pushed screen: what's deleted and what stays) → step 2 (confirm dialog) → working → done (or failed). Two steps, like account deletion. Available whether health information is on or off.

**Entry row** (Privacy and data, after "Export my data", before "Delete my account"):

| Key | English |
|---|---|
| `me.privacy.deleteHealth.row` (new) | Delete my health information |
| `me.privacy.deleteHealth.rowHelper` (new) | Your account and settings stay. |

- A plain row with a chevron, 48 pt or more, the same style as the other rows. No red, no bin icon.

**Step 1: pushed screen.** A screen, not a dialog, because the two lists are long in AZ at 200% text. Back arrow top left. Headings have the header role. Lists are plain bulleted text (not buttons). Primary and secondary buttons sit in a sticky footer, 48 pt, primary first.

| Part | Key | English | Shown |
|---|---|---|---|
| Title | `me.privacy.deleteHealth.title` (new) | Delete your health information? | Always |
| Intro | `me.privacy.deleteHealth.intro` (new) | This deletes your health information from this phone. Your account stays, so you can keep using the app. | Always |
| Heading | `me.privacy.deleteHealth.deletedTitle` (new) | What's deleted | Always |
| Item | `me.privacy.deleteHealth.deleted.answers` (new) | Your answers from check-ins, weekly reviews and other questions | Always |
| Item | `me.privacy.deleteHealth.deleted.logs` (new) | Meals, activities and extras you logged | Always |
| Item | `me.privacy.deleteHealth.deleted.numbers` (new; **changed by Dr. Fatima**: adds lab reports) | Health numbers, lab reports, waist and weight you added | Always |
| Item | `me.privacy.deleteHealth.deleted.fromHealthApp` (new) | Steps, sleep and other data copied from {healthApp} | Always |
| Item | `me.privacy.deleteHealth.deleted.tobacco` (new) | Your tobacco answers and your quit plan | Always |
| Item | `me.privacy.deleteHealth.deleted.wheelchair` (new, **Dr. Fatima**) | Your answer about using a wheelchair | Always |
| Item | `me.privacy.deleteHealth.deleted.focusAndWhy` (new, **Dr. Fatima**) | Your main focus and what you want to stay healthy for | Always |
| Item | `me.privacy.deleteHealth.deleted.history` (new) | Your score history and focus history | Always |
| Heading | `me.privacy.deleteHealth.keptTitle` (new) | What stays | Always |
| Item | `me.privacy.deleteHealth.kept.account` (new; **changed by Dr. Fatima**: "paid plan", so it isn't read as the quit plan above) | Your account, and your paid plan if you have one. Deleting doesn't cancel it. | Always |
| Item | `me.privacy.deleteHealth.kept.profile` (new; **changed by Dr. Fatima**: names exactly what stays) | Your birth year, sex, height and typical day. You can change them in Me. | Always |
| Item | `me.privacy.deleteHealth.kept.settings` (new) | Your settings, reminders and buddies | Always |
| Item | `me.privacy.deleteHealth.kept.choices` (new; **changed by Dr. Fatima**: no unconfirmed legal duty) | A record of what you agreed to and turned off. We keep it to show we followed your choices. | Always |
| Item | `me.privacy.deleteHealth.kept.healthApp` (new) | Everything in {healthApp}. We only delete our copy. | Always |
| Line | `me.privacy.deleteHealth.restartLine` (new; **changed by Dr. Fatima**: says plainly what comes back, and how to stop it) | Your score will start again from the beginning, and the app will copy steps and sleep from {healthApp} again, from now on. To stop that, turn off health information first. | Only while health information is **on**. **Changed 1 Dec 2026 (Dr. Fatima):** "from now on", not "from today on". The import restarts from the moment of deletion (Hirao's F15 plan 5.2, `healthImportSince`), not from midnight, which would copy back the steps the user just deleted. If Kataoka decides otherwise (his question 2), this line changes |
| Line | `me.privacy.deleteHealth.exportLine` (new) | To keep a copy, export your data first. ("export your data" is a link to Export my data) | Only once Export my data exists (F15) |
| Line | `me.privacy.deleteHealth.undoLine` (new) | This can't be undone. | Always, last line before the footer |
| Primary | `me.privacy.deleteHealth.continue` (new) | Continue | Always |
| Secondary | `me.privacy.deleteHealth.cancel` (new) | Cancel | Always. Goes back to Privacy and data; nothing changes |

**Step 2: confirm dialog** (the same `ConfirmDialog` as "Turn off use of your health information?"). Focus moves to the title.

| Key | English |
|---|---|
| `me.privacy.deleteHealth.confirmTitle` (new) | Delete your health information now? |
| `me.privacy.deleteHealth.confirmBody` (new) | It's deleted from this phone straight away. This can't be undone. |
| `me.privacy.deleteHealth.confirm` (new, primary) | Delete |
| `me.privacy.deleteHealth.keep` (new, secondary) | Keep it |

- "Keep it" and closing the dialog return to step 1 with nothing changed. Back from step 1 returns to Privacy and data.

**Working, done and failed** (on the step 1 screen; the content is replaced, the screen stays):

| State | Key | English | Buttons |
|---|---|---|---|
| Working | `me.privacy.deleteHealth.working` (new) | Deleting your health information… | None; Back disabled. Usually under a second; show the line only after 300 ms so it doesn't flash |
| Done: title | `me.privacy.deleteHealth.doneTitle` (new) | Your health information is deleted | — |
| Done: body | `me.privacy.deleteHealth.doneBody` (new) | Your account and settings are still here. You can start adding again whenever you like. | — |
| Done: extra line | `me.privacy.deleteHealth.doneOffLine` (new) | Your score stays off. You can turn it back on in Me. | Only while health information is **off** |
| Done: button | `me.privacy.deleteHealth.done` (new) | Done | Primary. Back to Privacy and data |
| Failed: title | `me.privacy.deleteHealth.failedTitle` (new) | Your health information wasn't deleted | — |
| Failed: body | `me.privacy.deleteHealth.failedBody` (new) | Something stopped it, and nothing was changed. You can try again. | — |
| Failed: buttons | `me.privacy.deleteHealth.retry` (new), `me.privacy.deleteHealth.notNow` (new) | Try again · Not now | "Try again" (primary) runs the delete straight away, without step 2 again. "Not now" goes back to Privacy and data |

- No toast: a toast goes too fast for many 40-70 readers. The done and failed titles are announced to the screen reader (live region) and get focus.
- No red, no warning icon, no "error" word in the failed state. Never "lost", "wiped" or "erased forever".

**What gets deleted and what stays (build list, Sulaman and Hirao; [architecture local tables](../architecture/architecture.md)):**

| Deleted (all rows, this user, this phone) | Kept |
|---|---|
| `checkins`, `food_days`, `activities`, `extras`, `weekly_answers`, `periodic_answers` (WHO-5, purpose, close people, groups, waist, typed weight), `health_numbers`, `health_daily`, `tobacco` (status, quit date, products, home answer, quit-mode events), `focus` (weeks, progress days, dismissed areas), `score_snapshots`; any stored `ScoreResult`; lab report files kept on the phone, if any; **added by Dr. Fatima:** the `profile` wheelchair answer (set to unanswered, not "No"), the onboarding main focus and "What do you want to stay healthy for?" answers, including any text or voice transcript (Hirao: wherever they are stored) | Account and sign-in, plan and family, `profile` birth year, sex, height, typical day, region, language and hide-weight flag, `user_settings` (consent market), all settings and reminders, buddies, **every `consents` row** (proof of consent and withdrawal, GDPR Art. 7(1); not health data), `events` (pseudonymous, neutral names, no health content: if any event name reveals a health fact, such as a quit plan started, it is deleted too or renamed), `ai_log_attempts` counts (no content; they age out after 35 days) |

- **One transaction.** All deletes run in one SQLite transaction. If anything fails, it rolls back, so "nothing was changed" in the failed state is true. An app close mid-delete leaves the data as it was.
- **Apple Health and Health Connect are never written to by the delete.** Only our copy (`health_daily`) goes. If the app ever writes to them (alcohol, State of Mind; Hirao's F15 plan section 16, decision 4), `kept.healthApp` must also say those entries stay there and where to delete them (Dr. Fatima to check).
- **After deleting, health information on:** the score is rebuilt from nothing. Home shows the fewer-than-6 state (H3) or the areas that have data again; areas with no data show "—" and sit in Areas to add (never 0). Health reads start again from the moment of deletion only (`healthImportSince`, Hirao's F15 plan 5.2); past days are not copied back, which `restartLine` says. The baseline (first 7 days) starts again. Smoke-free becomes "Not added yet" until the tobacco question is answered again.
- **Wheelchair answer after deleting (Dr. Fatima):** never treat the deleted answer as "No". Activity shows its gap with the one wheelchair question (Halimat to word) until it is answered again; an Apple Health value may pre-fill it, but the user confirms it. Scoring a wheelchair user on steps by default would be wrong and hurtful.
- **After deleting, health information off:** Home stays H1 (score off). Turning health back on later starts from nothing, as above.
- **Buddies:** see the score only if it's on and shared, as before; they're never told anything was deleted.
- ~~**The profile question (Dr. Fatima to rule):** height, sex and wheelchair use are in `profile`, are used for scoring, and could count as health information. I keep them, because they're shown and editable in Me → Profile and the screen says so (`kept.profile`). If she rules they must go, move them to the deleted list and the copy changes.~~ **Ruled (Dr. Fatima, 1 Dec 2026):** birth year, sex, height and typical day stay (ordinary personal data; height alone reveals no health status, and the waist and weight that would make it one are deleted). **Wheelchair use is deleted**: it reveals a disability, which is health data (GDPR Art. 4(15), 9; APPI special-care-required information, verify). The main focus and the "stay healthy for" answers are deleted too ("Quit smoking", "Drink less" and free text can reveal health facts). Copy: `deleted.wheelchair`, `deleted.focusAndWhy`, `kept.profile` above.
- **Before any hosted backend:** server copies are deleted at once, hard delete, on this action, whatever counsel says on Q28 (Dr. Fatima, compliance 3.3 ruling of 1 Dec 2026; Hirao's F15 plan 5.3). Then `intro` and `confirmBody` change from "from this phone" to the wording in that ruling. "From this phone" is deliberate until then.

**Accessibility and languages:**
- All text 17 pt body, headings 20 pt; 200% text scrolls the body, the footer grows; no text truncates.
- AZ runs about 40% longer than English; the lists wrap, which is fine. JA: each list item is a noun phrase with no full stop, like the English.
- Screen reader order: title, intro, "What's deleted" heading, 8 items, "What stays" heading, 5 items, conditional lines, "This can't be undone.", Continue, Cancel.

**Test IDs** ([e2e 3](../qa/e2e.md#3-test-id-convention), 2 to 5 segments; dialog roots follow `me.healthOff`; no ID equals a translation key):

| Element | Test ID |
|---|---|
| Row in Privacy and data | `me.privacy.deleteHealth` |
| Step 1 screen root | `me.deleteHealth` |
| Step 1 parts | `me.deleteHealth.back`, `.title`, `.intro`, `.deletedList`, `.keptList`, `.restartLine`, `.exportLine`, `.undoLine`, `.continue`, `.cancel` |
| Step 2 dialog root | `me.deleteHealthConfirm` |
| Step 2 parts | `me.deleteHealthConfirm.title`, `.body`, `.confirm`, `.keep` |
| States (one container each) | `me.deleteHealth.state.working`, `me.deleteHealth.state.done`, `me.deleteHealth.state.failed` |
| Done parts | `me.deleteHealth.done.title`, `me.deleteHealth.done.body`, `me.deleteHealth.done.offLine`, `me.deleteHealth.done.close` |
| Failed parts | `me.deleteHealth.failed.title`, `me.deleteHealth.failed.body`, `me.deleteHealth.failed.retry`, `me.deleteHealth.failed.notNow` |

**For Malik (device run, F15):** after Delete, with health on and with health off: every table in the deleted list is empty for the user; the kept list is unchanged (count the `consents` rows before and after); Apple Health / Health Connect still hold their data; Home shows the right state (H1 or H3 and "—"); force-quitting during "Deleting…" leaves all data in place; a forced failure shows the failed state and "Try again" works; AZ and JA at 200% on a 360 x 800 screen, no truncation.

## Need help?

Moved to its own spec: **[need-help.md](need-help.md)** (entry points including Me and the app-lock screen, layout, the automatic sheet on explicit self-harm language only, per-market crisis lines marked verify, offline and large-text states, test cases).

## Permission screens

See **[permissions.md](permissions.md)** (Apple Health, Health Connect and its rationale screen, camera, microphone, notifications; what happens on "no"; Me → Phone permissions).
