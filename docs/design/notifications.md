# Notifications

| | |
|---|---|
| Related | [PRD F16](../product/prd.md), [design foundations](README.md), [stories NT1-NT7](../product/stories/notifications.md) |
| Status | **12 Dec 2026 (Halimat), F7Q1 ruled by Hirao (PR #299):** the in-app Me → Notifications strings move from `notifications.settings.*` to `settings.notifications.*` (next to `settings.notifications.showDetails`), and the two weekly review time lines from `notifications.weeklyReview.timeHelper` / `.timeOutside` to `settings.notifications.review.timeHelper` / `.timeOutside`. Key names only; every English text, signed or not, is unchanged. Rule: **everything under `notifications.*` is lock-screen text**, only `notifications.<type>.body` and `notifications.channel.*`. **12 Dec 2026 (Dr. Fatima):** "Show details in notifications" label and helper signed, the helper changed; lock-screen rules for the setting ([sign-off](#show-details-in-notifications-dr-fatimas-sign-off-12-dec-2026); my part of stories Open 3). 6 Dec 2026 (Halimat): **decision 71** applied (the app's own "one nudge a day" moves to Coming soon, so the focus, move and area-to-add nudges and the nudge limit and back-off are removed); **RF-10** (T-RS7) changes the permission line; **RF-36** adds the [Me → Notifications build spec (NT7)](#me--notifications-nt7-build-spec). The two reminder texts, the channel name and the two weekly review time lines were signed off by Dr. Fatima on 4 Dec 2026 ([self-harm sheet rulings 5.1](../compliance/self-harm-sheet-rulings-2026-12-04.md)), confirmed in her review report (F-08, 5 Dec 2026); the NT7 strings marked **new** go to her before Seima. **17 Dec 2026 (Seima, RF-63):** sign-off records brought up to date; nothing in the English changed |

## Rules
- **Version 1 sends only reminders the user chose** (decision 71): the daily check-in and the weekly review, each at a time the user set and can turn off. The app never picks a nudge by itself.
- **Neutral lock-screen text.** No words about alcohol, smoking, weight, mood or health numbers in any notification. The "Show details in notifications" setting in Me stays in Version 1 (decision 65) but doesn't change this: Version 1 notifications have no details to show ([NT7](#me--notifications-nt7-build-spec)).
- Quiet hours: nothing between 21:30 and 08:00 local time, except a check-in reminder the user set in that window.
- All scheduling happens on the phone; the server never sends health-based pushes.
- No streak-loss or guilt messages ("You missed…", "Don't break your streak").

## Types

**Version 1, built now (stories NT1, NT2):**

| Type | When | Text (neutral) |
|---|---|---|
| Daily check-in | User's chosen time, if not done | "Your check-in is ready when you are." (changed 4 Dec 2026, see [Reminder copy](#reminder-copy-round-26)) |
| Weekly review | Review day, 18:00 or user's time (08:00-21:30 only). Not sent when the review day is onboarding day 1 or 2 (see [weekly review](weekly-review.md#first-review-and-baseline-days)) | "Your week is ready to look back on." |

**Later in Version 1, each with its own story first** (stories, "Later in Version 1"). Not built now; listed so the texts stay neutral:

| Type | When | Text (neutral) |
|---|---|---|
| Quit plan check-in | User-set time in quit mode | "Your daily check-in for your plan" |
| Sleep wind-down | User-set, optional, off by default | "Time to start winding down" |
| Buddy cheer | When a buddy cheers, **only if the user turned on "Buddy cheers" in Me → Notifications**. Off until the user turns it on. **F10 Part 2** (FB13): the first Family release has no cheer notification and no switch, because the phone can't schedule one for a cheer it doesn't know about yet. At most 2 per check-in day; later cheers that day send none, and there is no bundle and no count. None between 21:30 and 08:00, and none sent later for those. Tapping it opens Family, which clears the [Family tab dot](other-screens.md#family-tab-dot-rf-110-18-dec-2026-halimat) | "You have a new cheer." (no name) |
| Free-month notice | 3 days before the free month ends, **only if the user chose it**: a visible option, ticked, at trial start ("Remind me before my free month ends"), plus a switch in Me → Notifications | "Your free month ends soon." (no date on the lock screen) |

Both are choices the user makes, so the onboarding line "Only the reminders you choose" holds (Dr. Fatima, PR #245 review, 6 Dec 2026). Their switches are added to [NT7](#me--notifications-nt7-build-spec) when each is built; they are not in the NT7 build now.

**Coming soon (decision 71, 6 Dec 2026):** the app's own nudge (focus, move, area to add), chosen by expected impact, with back-off after ignored nudges. Not in Version 1, and no strings are written for it.

## Reminder copy (round 26)

| | |
|---|---|
| Status | **English final**, 4 Dec 2026 (Halimat). **Signed off by Dr. Fatima** (neutral-text check, NT4) on 4 Dec 2026 ([self-harm sheet rulings 5.1](../compliance/self-harm-sheet-rulings-2026-12-04.md)), confirmed in her review report, F-08, 5 Dec 2026. **AZ and JA drafted:** Seima's [batch 8](../localisation/native-review-batch-8.md) rows 1-3, in `az.ts` and `ja.ts` since 6 Dec 2026 (RF-46, #247). They need Dr. Fatima's AZ/JA check (rulings 5.1, condition 3) and native review before release |
| Stories | [NT1-NT7](../product/stories/notifications.md) |
| Code | `packages/platform-notifications` `reminderBodyKeys` already uses the two body keys below |

### Strings

| Key | English | Notes |
|---|---|---|
| `notifications.checkIn.body` | Your check-in is ready when you are. | Daily check-in reminder (NT1) |
| `notifications.weeklyReview.body` | Your week is ready to look back on. | Weekly review reminder (NT2, WR1) |
| `notifications.channel.reminders` | Reminders | Android only: the channel name people see in the phone's notification settings for this app. Without it Android shows "Miscellaneous". Both reminders use this one channel |

**No title key.** iOS and Android already show the app name ("Hale") in bold above the text. A title would repeat it or add words to the lock screen. The adapter sends the body only. If a later reminder type needs a title, it gets its own key then.

**Why "when you are" and not "Your 20-second check-in is ready".** No numbers in reminders. "20 seconds" is a promise that doesn't hold for everyone (large text, voice, a slow day) and reads like a timer. "When you are" leaves the choice with the person, with no pressure. NT1 and the type table above follow this text; Kataoka updates the story text.

### Rules for these strings (and Seima's AZ and JA)
- **Neutral (NT4):** nothing about health, alcohol, drinks, smoking, vaping, weight, mood, sleep or the score; no numbers, no names, no streaks, no "missed", no exclamation marks, no emoji.
- **Short for the lock screen:** English at most 45 characters, Azerbaijani at most 65, Japanese at most 30 characters. One full sentence with a full stop (JA 「。」), so it reads as complete if the phone cuts it.
- **Azerbaijani:** formal "Siz" (e.g. "Sizin" / verb ending "-sınız"), no "please". **Japanese:** polite form (です / ます). Both languages use the app's own words for "check-in" and "week" from the glossary, the same as in `checkIn.*` and `weeklyReview.*`.
- **No variant per user or time of day.** The same two texts every time, so nothing about a person can be guessed from them.
- **Language:** the app's language, not the phone's (NT4); rescheduled when the app language changes.

### Weekly review time: limited to 08:00-21:30 (answers NT3 / Open 1)

**Yes, limit it.** The quiet-hours exception is for the check-in only: a check-in reminder at 22:00 can make sense for a night owl who checks in before bed, but a weekly review takes a few minutes of thought, and a reminder late at night is the kind that wakes a partner or gets turned off for good.

For the Me → Notifications spec (time row of the weekly review reminder):
- Allowed: **08:00 up to 21:29**. 21:30 is quiet hours (NT3 boundary: 21:29 fires, 21:30 does not).
- **Step 1 (26 Dec 2026):** the time is picked with the 30-minute stepper in the [time window](#the-time-window-step-1-26-dec-2026), which goes from **08:00 to 21:00** and stops there. A time outside can't be picked on either phone.
- A helper line always shows under the time, on the row and in the window: **"Any time between {from} and {to}"** (`settings.notifications.review.timeHelper`). `{from}` is 08:00 and **`{to}` is the last time the picker offers: 21:00 with the stepper**, in the locale's time format. A plus button that stops at 21:00 under a line that says 21:30 would look broken.
- **Later, only if the phone's own time picker replaces the stepper:** iPhone's wheel gets a minimum of 08:00 and a maximum of 21:29. Android's clock can't be limited, so after a pick outside, the old time stays and the helper is replaced by **"Choose a time between {from} and {to}."** (`settings.notifications.review.timeOutside`), announced by the screen reader, until a valid pick. No red. `{to}` is then 21:30 in both lines. `timeOutside` isn't used, and isn't in the app, until then.
- The default 18:00 is inside the window. Onboarding doesn't ask for the review time.
- `outsideQuietHours` in the package (moves a review time in quiet hours to 08:00 the same day) stays as a safety net for a stored value that didn't come from this picker.
- The two keys above (`timeHelper`, `timeOutside`) were signed off by Dr. Fatima on 4 Dec 2026 under their old names `notifications.weeklyReview.timeHelper` / `.timeOutside` ([self-harm sheet rulings 5.1](../compliance/self-harm-sheet-rulings-2026-12-04.md)); the F7Q1 rename (12 Dec) changed only the keys.

## Permission
Asked at the end of onboarding, after the user has seen their first score, with the line: "Only the reminders you choose. The text stays neutral, with nothing personal on your lock screen." (`onboarding.rhythm.notificationsPrimer`; Dr. Fatima's approved line, team decision T-RS7, RF-10, 6 Dec 2026). It replaces "One gentle reminder a day at most…", which wasn't true: on review day both the check-in and the weekly review reminders can come. The scheduling is unchanged. If declined, Home shows a small "Turn on reminders" option once, after the first week ([permissions 6.2](permissions.md#62-if-the-user-says-no)).

## Me → Notifications (NT7): build spec

| | |
|---|---|
| Status | **1.0 for build**, 6 Dec 2026 (Halimat), RF-36. Sulaman builds it after the F7 screens (review fix plan, step 3) |
| Story | [NT7](../product/stories/notifications.md#nt7-me--notifications), with NT1-NT3 and NT6 |
| Goal | One calm place to see and change the two reminders, and to see if the phone lets them show |
| Sign-off | Dr. Fatima (strings marked **new**), Seima (AZ, JA), Hirao (build notes), Malik (test cases) |

### 1. Entry and route

- **Me row 6 "Notifications"** (`settings.notifications.title`, **new**; test ID `tabs.me.notifications`). Under the label, secondary text, a summary: "Check-in at 20:00 · Review on Sunday", made of two keys (section 6), or "Reminders are off" (`settings.notifications.summaryOff`, **new**) when both are off, or when the phone doesn't show them: blocked, or not allowed yet (`canAsk`). "Check-in at 20:00" must never stand there for a reminder that can't come. If the app can't read the permission, the row shows the summary. **"Review on {day}" is the weekday of the next review**, also after a change (26 Dec 2026). While that day is loading or can't be read, and the review would be named, the row shows no summary at all: "Check-in at 20:00" alone would say the review reminder is off.
- Route `/notifications` (`app/notifications.tsx`), deep link `tothe100://notifications`. Pushed screen without the tab bar, with Back (same as area detail 2.2). Back returns to Me.
- Onboarding not finished: onboarding first. App lock: unlock first.

### 2. Layout, top to bottom

One column. Every row is at least 48 pt tall. No Save button: **every change saves at once** and reschedules at once (NT7).

1. **Title** "Notifications" (`settings.notifications.title`).
2. **Phone permission card** (only when reminders can't show; section 3). This is the only place a primary button can be.
3. **Section "Daily check-in"** (`settings.notifications.checkIn.heading`, **new**)
   - Switch row: "Check-in reminder" (`settings.notifications.checkIn.switch`, **new**). On by default after onboarding.
   - Time row: "Time" (`settings.notifications.time`, **new**) with the value at the end ("20:00", in the locale's time format). Tapping it opens the [time window](#the-time-window-step-1-26-dec-2026). Any time of day is allowed: a check-in time inside quiet hours still fires (rule 3).
4. **Section "Weekly review"** (`settings.notifications.review.heading`, **new**)
   - Day row: "Review day" (`settings.notifications.review.day`, **new**), then three answer buttons with full day names: Saturday · Sunday · Monday (the selected one has a tick and `selected` state). Not short names, so screen readers and older readers get the whole word.
   - Switch row: "Weekly review reminder" (`settings.notifications.review.switch`, **new**). On by default.
   - Time row: "Time", value "18:00" by default. 08:00 to 21:00 in step 1, with the helper line "Any time between 08:00 and 21:00" (`settings.notifications.review.timeHelper`); see [Weekly review time](#weekly-review-time-limited-to-0800-2130-answers-nt3--open-1) above.
   - **The review day can be changed since R3 (26 Dec 2026):** a tap on a day saves at once, like everything on this screen, and the tick moves. When the new day starts, and the line that may show, are in [States](#3-states). A tap on the ticked day does nothing. If it can't be saved, the old day stays ticked, with "That wasn't saved. Try again." (`common.saveError`) under the buttons.
5. **Quiet hours note**, secondary text: "No reminders between 21:30 and 08:00, unless you chose a check-in time then." (`settings.notifications.quietHours`, **new**; times formatted for the locale).
6. **Switch row "Show details in notifications"** (`settings.notifications.showDetails`, **new key, Sulaman adds to en.ts**. Decision 65 and inventory string 357 treat it as an existing translated string, but it isn't in `en.ts`, so it needed Dr. Fatima's check and needs Seima's AZ and JA like the other new strings; **signed by Dr. Fatima, 12 Dec 2026**, see [Show details sign-off](#show-details-in-notifications-dr-fatimas-sign-off-12-dec-2026)), off by default, with the helper "Your notifications stay neutral either way. Nothing about your health shows on your lock screen." (`settings.notifications.detailsHelper`, **new**; changed and signed by Dr. Fatima, 12 Dec 2026, see [Show details sign-off](#show-details-in-notifications-dr-fatimas-sign-off-12-dec-2026)). It stays in Version 1 (decision 65; the founder declined moving it to Coming soon on 5 Dec). The Version 1 reminders have no details, so it changes nothing a user can see, and the helper says so honestly.

**Off keeps the time.** Turning a switch off keeps its time (and the review day) on screen and in storage. The time row stays visible and can still be changed while off; changing it doesn't turn the switch on. Turning the switch on again uses the kept time (NT1, NT2).

**Review day is not only a reminder.** It decides when the weekly review runs. The day row is shown and works whether the reminder switch is on or off.

#### The time window (step 1, 26 Dec 2026)

The phone's own time picker needs a native build, so step 1 uses our stepper in the normal small dialog. The phone's picker may replace it later; nothing else on the screen changes then.

Top to bottom:
1. Title: the section's name, "Daily check-in" or "Weekly review".
2. **Check-in only:** the two answer buttons from setup, "Morning (08:00)" and "Evening (20:00)" (`onboarding.rhythm.morning`, `onboarding.rhythm.evening`, existing texts). A tap saves that time and the window stays open. The one that equals the saved time is ticked; with another time, neither is. Without them, 20:00 to 08:00 is 24 taps.
3. The stepper, label "Time", 30-minute steps. Check-in: 00:00 to 23:30. Review: 08:00 to 21:00. It stops at the ends: **at the last time plus is switched off, at the first time minus** (26 Dec 2026). A switched-off button keeps its size and place, in the quiet colours of a switched-off primary button (`surface` background, `border` edge, `secondaryText` sign), never faded. It takes no taps, and a screen reader says it is dimmed or disabled. The same in every stepper ([components](README.md#3-components)).
4. **Review only:** the helper line.
5. "Done" (`common.done`), a **secondary** button: every step has already saved, so it only closes. Android's Back does the same. There is no "Cancel".

If a step can't be saved, "That wasn't saved. Try again." shows in the window above "Done". When the window closes, the focus goes back to the time row, which reads its new time. At 200% the window scrolls, with "Done" last.

### 3. States

| State | What shows |
|---|---|
| **Allowed** (permission granted; Android 12 and lower by default) | No card. Sections as above |
| **Off in the phone's settings** (denied, or turned off later) | Card at the top: title "Reminders are off in your phone's settings" (`settings.notifications.blockedTitle`, **new key, Sulaman adds to en.ts**; the same line is used in permissions 6.2), body with the path in words (iOS "Settings → Apps → Hale → Notifications"; Android "Settings → Apps → Hale → Notifications"), primary "Open settings". Sections stay visible and editable, so times are ready when reminders come back (permissions 6.2) |
| **Phone can still ask** (Android 13 and later, refused once; or never asked) | Card: "Reminders need your OK to show on this phone." (`settings.notifications.askBody`, **new**) and primary "Turn on" (`settings.notifications.turnOn`, **new**), which opens the system prompt. **After a refusal, what the phone says decides (26 Dec 2026):** if it can still ask (Android, refused once, or the prompt closed without an answer), this card stays as it is, with no message. If it can't ask any more (iPhone after one refusal, Android after two), the card changes to the row above, and the screen reader's focus goes to the new card's title. Never shown right after another system prompt (permissions rule 2) |
| **The app can't read the permission** | No card and no message |
| **Score off** (health information off, H1) | The weekly review doesn't run (weekly review 14), so the Weekly review section shows only one line: "The weekly review is off while your score is off." (`settings.notifications.review.scoreOff`, **new**). No day, switch or time. The check-in section works as normal: reminders don't need health consent (NT7). Me's summary leaves out "Review on {day}" (Dr. Fatima, 26 Dec 2026) |
| **Score paused** (RF-156) | As score off, with "The weekly review is paused while your score is paused." (`settings.notifications.review.scorePaused`, **new**, signed 26 Dec 2026) |
| **Both switches off** | Nothing extra. Me's summary says "Reminders are off" |
| **Review day changed** | If the change moves the next review to more than 7 days after the last one, or the coming review stays on the old day because the first new day has already passed ([weekly review 2](weekly-review.md#2-weeks-days-and-when-the-review-runs)), a line under the day buttons: "Your next review is on {date}." (`settings.notifications.review.nextOn`, **new**; local long date, "Sunday 14 December"). Shown until that date. Not shown when that date is onboarding day 1 or 2: there is no review then. The reminder follows the same date (`reviewDayInEffect` in `apps/mobile/src/reminders.ts`) |
| **Review day loading** | The label "Review day" stays, and under it "Loading…" (`common.loading`) in place of the days. The switch and the time work as normal |
| **Review day can't be read** (26 Dec 2026) | The label "Review day" stays, so it is clear which setting is meant. Under it "This setting couldn't be loaded." (`me.privacy.loadError`) and the text button "Try again" (`common.tryAgain`). Never the day from setup: it may be the wrong one. The switch and the time work as normal |
| **Offline** | Works the same: everything is on the phone |

- The permission state is read when the screen opens and again when the app comes back to the front (the user may come back from the phone's settings). A change updates the card in place, with no message.
- No red, no warning icon, no "missed". The card uses the normal card style; the words carry the message.
- **Space in the card (26 Dec 2026):** 16 between the text and the button, in both cards; 8 between the title and the path.
- **The path stays in the card, also with the button.** In the iOS 26 simulator "Open settings" opened the first page of Settings, not Hale's page, and there the path is what helps. Don't replace it with a shorter sentence before the button is checked on a real iPhone (section 10). iPhones older than iOS 18 may show another path; not checked.

### 4. Large text, Azerbaijani and Japanese

- **150% and up:** the time value moves under its label, start-aligned. The day buttons stack, full width. Nothing truncates; labels wrap.
- **Switch rows, every text size (26 Dec 2026):** the switch stays at the end of the row, beside the middle of the label's **first** line, also when the label takes more lines. 10 above and below, so the text never touches the card's edge or the line between rows; one line at 100% makes 48. The row is shared (`ToggleRow`), so "hide weight" and "lock app" in setup follow it too.
- **Day buttons, every language (26 Dec 2026):** side by side only when all three names fit on one line, each with room for its tick. If one doesn't fit, **all three stack**, full width, in the same order. From 150% they always stack. The room for the tick is counted on all three, so choosing a day never changes the layout. Names are never shortened, broken or made smaller. In the iPhone pictures of 26 Dec 2026 (about 400 wide, 100%) all three languages stand side by side. On narrower phones they may stack, and that is fine. Don't make the text or the padding smaller to force a row. Check on 360 x 800 at 100% and 200%.
- **Japanese:** lines break between any two characters; bad splits are fixed by hand per [architecture 4.1](../architecture/architecture.md#41-japanese-line-breaks-no-budoux-in-version-1-20-dec-2026-hirao); the quiet hours note needs 4 lines at 200%. お知らせ stays whole in the two switch labels (26 Dec 2026): only the drawn text has the word joiners, the screen reader gets the plain label. Still to fix: お / 知らせ and ただ / し in the quiet hours note, お / 好きな in the review time helper.
- Times and dates use the app language's format (`Intl.DateTimeFormat`), not the phone's.

### 5. Screen reader

- Reading order: title, permission card (if shown), check-in section, weekly review section, quiet hours note, Show details.
- Switch: "Check-in reminder, on, switch" (native switch role and state). Time row: "Check-in time, 20:00, button" (`settings.notifications.checkIn.timeA11y`, **new**: "Check-in time, {time}"), and the same for the review ("Review time, {time}", `settings.notifications.review.timeA11y`, **new**). Day buttons: "Sunday, selected" with the native selected state.
- After a time is picked, the new value is announced by the row itself (it re-reads its label). No toast.

### 6. Strings

| Key | English | Notes |
|---|---|---|
| `settings.notifications.title` | Notifications | Me row and screen title |
| `settings.notifications.summaryCheckIn` | Check-in at {time} | Me row, secondary, when the check-in reminder is on. Signed 26 Dec as part of `summary` |
| `settings.notifications.summaryReview` | Review on {day} | The same, when the review reminder is on and the score isn't off or paused. `{day}` full name. Both on: check-in first, then " · " (「・」 in Japanese), then this. The line may wrap after the dot. **These two replace `settings.notifications.summary`**, because each half can stand alone |
| `settings.notifications.summaryOff` | Reminders are off | Me row, both off or the phone blocks them |
| `settings.notifications.checkIn.heading` | Daily check-in | Section heading |
| `settings.notifications.checkIn.switch` | Check-in reminder | Switch label |
| `settings.notifications.time` | Time | Row label, both sections |
| `settings.notifications.checkIn.timeA11y` | Check-in time, {time} | Screen reader |
| `settings.notifications.review.heading` | Weekly review | Section heading |
| `settings.notifications.review.day` | Review day | Row label above the day buttons |
| `settings.notifications.review.switch` | Weekly review reminder | Switch label |
| `settings.notifications.review.timeA11y` | Review time, {time} | Screen reader |
| `settings.notifications.review.nextOn` | Your next review is on {date}. | After a day change that waits for the 4-day rule |
| `settings.notifications.review.scoreOff` | The weekly review is off while your score is off. | Score off (H1) |
| `settings.notifications.review.scorePaused` | The weekly review is paused while your score is paused. | Score paused (RF-156). Signed 26 Dec 2026 |
| `settings.notifications.quietHours` | No reminders between {from} and {to}, unless you chose a check-in time then. | Secondary note |
| `settings.notifications.showDetails` | Show details in notifications | **New key, Sulaman adds to en.ts.** Decision 65 and inventory string 357 call it existing, but it isn't in `en.ts` (checked 10 Dec 2026). Key name kept as decision 65 gave it. **Signed by Dr. Fatima, 12 Dec 2026**, only together with the helper below |
| `settings.notifications.detailsHelper` | Your notifications stay neutral either way. Nothing about your health shows on your lock screen. | Helper under the switch, always shown with it. **Changed and signed by Dr. Fatima, 12 Dec 2026** (was "Your reminders stay neutral either way. Nothing personal shows on your lock screen."). See the sign-off below |
| `settings.notifications.askBody` | Reminders need your OK to show on this phone. | Card body when the phone can still ask |
| `settings.notifications.turnOn` | Turn on | Primary in that card |
| `settings.notifications.blockedTitle` | Reminders are off in your phone's settings | **New key, Sulaman adds to en.ts.** Card title when the phone blocks reminders; permissions 6.2 uses the same line |
| `settings.notifications.iosPath` | Settings → Apps → {appIcon} → Notifications | Card body on iPhone when the phone blocks reminders |
| `settings.notifications.androidPath` | Settings → Apps → {appIcon} → Notifications | The same on Android |
| `settings.notifications.summarySeparator` | " · " | Between the two halves of the Me summary; 「・」 in Japanese |
| `settings.notifications.review.timeHelper` | Any time between {from} and {to} | Helper under the review time. `{to}` is the last time the picker offers, 21:00 in step 1 |
| `settings.notifications.review.timeOutside` | Choose a time between {from} and {to}. | **Not used in step 1, not in the app.** Only for Android's own clock, if it comes later |
| Reused | "Open settings" (`snap.cameraOff.openSettings`), "Morning ({time})" and "Evening ({time})" (`onboarding.rhythm.*`), "Done" (`common.done`), "That wasn't saved. Try again." (`common.saveError`), day names | Exist in `en.ts` |

All **new** strings go to Dr. Fatima (neutral wording) before Seima writes AZ and JA. AZ uses formal "Siz"; JA polite form.

**Key prefix (F7Q1, Hirao, 12 Dec 2026):** every string on this screen and on the Me row uses `settings.notifications.*`. `notifications.*` holds only what can reach the lock screen or the phone's notification settings: `notifications.<type>.body` and `notifications.channel.*` (Strings under Reminder copy). The lock-screen check in `strings.test.ts` runs on all of `notifications.*`, so an in-app string must never be added there.

### 7. Test IDs

Root `me.notifications` (first segment `me`, already in e2e 3). Elements: `me.notifications.back`; `me.notifications.state.allowed`, `.state.blocked`, `.state.canAsk` (one, on the card or an empty marker view); `me.notifications.openSettings`, `me.notifications.turnOn`; `me.notifications.checkIn.switch`, `me.notifications.checkIn.time`; `me.notifications.review.day.saturday`, `.review.day.sunday`, `.review.day.monday`, `.review.day.saveError`; while the day loads `me.notifications.review.day.loading`; when it can't be read `me.notifications.review.day.error` (the whole block), `me.notifications.review.day.errorText` ("Review day" and the line, read together as one) and `me.notifications.review.day.tryAgain`; `me.notifications.review.switch`, `me.notifications.review.time`, `me.notifications.review.timeHelper`, `me.notifications.review.nextOn`, `me.notifications.review.scoreOff`, `me.notifications.review.scorePaused`; `me.notifications.details`. `me.notifications.blockedTitle`. Time window: `.window`, `.done` and `.saveError` after `me.notifications.checkIn.time` or `me.notifications.review.time`; the stepper is `me.notifications.checkIn.picker` or `me.notifications.review.picker`, with `.decrease`, `.increase` and `.value`; and `me.notifications.checkIn.time.morning`, `.evening`. Me row: `tabs.me.notifications`. The strings use the prefix `settings.notifications.*` (F7Q1) and the IDs `me.notifications.*`, so no test ID equals a translation key (e2e 3).

### 8. Build notes (Sulaman, reviewed by Hirao)

1. **Storage:** local settings only, not synced, in the export under `phone.settings` (NT7): `checkInReminderOn` (default true), `checkInTime` (exists), `weeklyReviewReminderOn` (default true), `weeklyReviewTime` (default "18:00"), `notificationDetails` (default false). The review day stays where onboarding screen 9 stores it today. Hirao confirms the names.
2. **Off is not a missing time.** `planReminders` reads `null` as off. `reminderSettingsFor` passes `checkIn: null` when the switch is off and keeps `checkInTime` in storage, and the same for the review. Never clear a time to turn a reminder off.
3. Every change runs the existing reminder sync once (`reminderSyncKey` already includes the settings), so the old reminder is cancelled and there are never two (NT1, NT2).
4. **Review day change:** store the new day and the date it takes over; `reviewDayInEffect` uses it (its comment already expects this). Home's review card, the review and the reminder all read the same value.
5. **Permission state:** read with `expo-notifications` on screen focus and on app foreground. "Can ask" = the API says the system can still prompt.
6. **Show details:** store the switch only. Nothing reads it in Version 1; the reminder text keys don't change (NT4).
7. Sign-out and wipe cancel everything as in NT5; this screen adds nothing there.

### 9. Test cases (for Malik)

1. Turn the check-in reminder off: the pending list has no check-in reminder; the time still shows. Turn it on: one reminder at the kept time, never two.
2. Change the check-in time to 22:00: the next reminder is at 22:00 (quiet hours exception); the old one is cancelled. "Morning (08:00)" in the window saves 08:00 in one tap and gets the tick; one step on, neither button is ticked.
3. Weekly review time, both phones: the stepper stops at 08:00 (minus switched off) and at 21:00 (plus switched off), and the helper says "Any time between 08:00 and 21:00". For the planner, not the screen: a stored 21:29 fires, 21:30 doesn't.
4. Change the review day 2 days before the next review: "Your next review is on {date}." shows; Home's review card and the reminder follow the same date. Last review Monday 21 December, changed to Saturday on Sunday 27: "Your next review is on Monday 28 December.", with the review and its reminder that day, then Saturday 2 January. The same change on Saturday 26: the review is that day, and no line.
5. Permission refused in onboarding: the card shows with the right button for the platform; returning from the phone's settings with reminders allowed removes the card without reopening the screen. Android 13 or later, refused once: "Turn on" stays, and a tap asks again; refused twice: "Open settings". iPhone, refused once: "Open settings", with the focus on the card's title.
6. Score off: the Weekly review section shows the one line; the check-in reminder still works.
7. Me row summary in each state: both on, one on, both off, blocked, and not allowed yet ("Reminders are off" in the last three).
8. At 200% on 390 x 844 and 360 x 800, in EN, AZ and JA: nothing truncated, day buttons stacked, every switch and row reachable.
9. Offline: every change saves and reschedules.
10. No banned words or numbers about health on the screen; no red; no badge.

### 10. Open checks on real phones (Halimat, 26 Dec 2026)

Not done yet. None of them held up the merge.

1. **iPhone, "Open settings":** does it open Hale's own page? Check it here and for the camera ([permissions 4.2](permissions.md#42-if-the-camera-is-off)). Check too that the path in words matches the phone.
2. **iPhone, VoiceOver:** in the review window, step up to 21:00 with the plus button. The focus stays on plus, and it is read as dimmed. The same with minus at 08:00.
3. **Android, switch rows:** at 100% and 200% the switch stands beside the middle of the label's first line. Its position is worked out from the iPhone's switch, 28 high; Android's may differ.

### Answered (PR #245 review, 6 Dec 2026)

- **"Show details in notifications"** stays in Version 1 (decision 65; the founder declined moving it to Coming soon on 5 Dec). It uses `settings.notifications.showDetails` and keeps its honest helper. Correction (10 Dec 2026): that key is not in `en.ts`, so it is a new key that Sulaman adds, not a reuse.

- **Open again, for the founder (26 Dec 2026, Halimat).** The switch changes nothing today, and next to working switches it looks broken. My advice: leave it out until there is a notification with details to show. That would change decision 65 ("No, keep it"), so only the founder can decide it. **Until then it stays as specified and drawn.** Leaving it out needs no other change: the reminders are the same either way.

### "Show details in notifications": Dr. Fatima's sign-off (12 Dec 2026)

Answers my part of [notifications stories Open 3](../product/stories/notifications.md#open) (decision 65: what may appear on the lock screen when the setting is on). Kataoka closes Open 3 in her stories PR. This is guidance, not legal advice.

| Key | Signed English | Status |
|---|---|---|
| `settings.notifications.showDetails` | Show details in notifications | Signed 12 Dec, only with the helper below |
| `settings.notifications.detailsHelper` | Your notifications stay neutral either way. Nothing about your health shows on your lock screen. | **Changed**, signed 12 Dec |

**Why the change.** "Reminders" becomes "notifications" to match the switch label. The later Version 1 types (buddy cheer, free-month notice) are also neutral, so the promise stays true when they arrive. "Nothing personal" becomes "Nothing about your health" because that is the exact rule we keep (rule 2 above, NT4, compliance 3.6), and the person can check it. "Personal" is wider than what we can promise: a free-month notice, for example, tells someone looking at the screen that the person has a subscription.

**What may appear on the lock screen when the setting is on, in Version 1:** exactly what appears when it is off. The switch is stored only (build note 6) and nothing reads it. The two reminder texts are signed and the same for everyone ([self-harm sheet rulings 5.1](../compliance/self-harm-sheet-rulings-2026-12-04.md), condition 1).

**Rules for any later use of the setting** (each one needs a new ruling from me before it is built):
- Never on the lock screen, whatever the setting: health numbers or any value; the words alcohol, drinks, smoking, vaping, quit plan, weight, food, mood, sleep or the score; a score or a change in it; a buddy's name; any date of a past entry; anything about Need help or the self-harm sheet.
- The setting never changes the Need help path, the self-harm sheet, or what it schedules (nothing).
- The setting stays off by default. Turning it on is the user's choice and is never suggested.
- The helper is always shown with the switch, so the label never promises more than the app does.

Seima may translate both strings now (string 357's existing AZ/JA draft in native review batch 1 is rechecked against this English).

- **Buddy cheers and the free-month notice** are chosen by the user (their own switches; the free-month option is ticked and visible at trial start), so "Only the reminders you choose" holds. Rules and texts are in the [Types](#types) table.

## Localisation
All texts translated per language; Japanese uses polite form; Azerbaijani uses the formal "Siz".
