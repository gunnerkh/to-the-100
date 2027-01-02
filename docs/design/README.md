# Hale: design foundations

| | |
|---|---|
| Status | Draft 0.1 |
| Related | [PRD](../product/prd.md), [scoring spec](../scoring/scoring-spec.md), [home-screen review](../research/expert-reviews/ux-home-screen-review.md) |

These rules apply to every screen. The screen specs in this folder describe layout, content, states and behaviour; visual style (colours, type, illustration) comes later in Figma and must follow these rules.

## Screen specs

| Spec | Screens |
|---|---|
| [Onboarding](onboarding.md) | 9 first-run screens, consent, sign-in |
| [Daily check-in and snap/say](daily-check-in.md) | Check-in, photo and voice logging entry |
| [Snap or say confirm screen](snap-confirm.md) | AI result as item chips, "Not sure" items, change, remove, add, drinks (10 g), free-plan counter, offline and error states |
| [Home, pillars and progress](home-and-pillars.md) | Home, Areas to add, Progress tab |
| [Area detail and How your score works](pillar-detail.md) | Build spec 1.0 for PRD F8: area (pillar) detail for all 11 areas in every state (not added, building, partial, full, score off, quit plan), health numbers rows, "Make it my focus", Why this matters, the How your score works method screen with research words, strings, test IDs and test cases |
| [Why my score moved](why-score-moved.md) | Draft 0.2 (19 Dec 2026, #424 and #425): the screen behind "See why" for a fall (score display rules row 7): this week vs the last weekly score, up to two area changes in words and points (the one place K1 allows), What changed lines, states, strings, test IDs |
| [Weekly review](weekly-review.md) | Weekly review, monthly and quarterly add-ons, focus picker |
| [Focus detail](focus-detail.md) | Build spec 1.0 for K6 / story WR11: the screen behind Home's focus card: "Done today", yesterday until 12:00, Undo, counted from steps, one-off ideas, "Change focus" (picker change mode), all states, strings, test IDs, tests |
| [Quit plan](quit-plan.md) | Build spec 1.0 for PRD F9's date flow: set a quit date (Today = the check-in day), the plan screen before the date, on day 1 and day N, slips, change and stop, smokers and vapers (decision 59), strings, test IDs, tests |
| [Family tab](family.md) | Build spec 1.0 for PRD F10 Part 1 (22 Dec 2026): buddies, invites, What I share per buddy, cheers, remove and block, all states, Home's Family card, strings, test IDs, open questions |
| [Family tab dot, quit mode and Me](other-screens.md) | Family tab dot (RF-110), quit mode, Me, app lock, privacy and delete screens, sign out |
| [Profile](profile.md) | Birth year, sex, height, wheelchair, weight and waist, hide weight numbers, tobacco and alcohol; "Is this right?"; deleting a weight |
| [Alcohol questions](alcohol-questions.md) | Draft (2f): our three questions in setup and Profile, the safety note, drink sizes in words |
| [Connected data](connected-data.md) | Draft (2e): what arrives from Apple Health or Health Connect |
| [Language and units](language-and-units.md) | Language on the first screen and in Me; kg or lb, cm or ft and in |
| [Paywall and plans](paywall.md) | Limit sheet, paywall, free month (the store's 1-month trial, decision 26), restore, family plan, subscription states in Me |
| [Need help?](need-help.md) | Safety screen, entry points, automatic sheet on explicit self-harm language, crisis lines per market |
| [Permission screens](permissions.md) | Apple Health, Health Connect and its rationale screen, camera, notifications (no microphone: voice uses the keyboard's dictation); denied states; Me → Phone permissions |
| [Notifications](notifications.md) | All notification types and copy |
| [Score display rules](score-display-rules.md) | Which score-card line wins (baseline, building, review day, scoring update), and which Home state wins when several are true (consent off, offline, done, quit mode, large text, buddy view) |
| [Wireframes](wireframes/README.md) | HTML wireframes of Home and onboarding, first-screen fit verdict; check-in, confirm sheet and weekly review ([check-in-and-review.html](wireframes/check-in-and-review.html)); paywall, Need help and permissions ([paywall-help-permissions.html](wireframes/paywall-help-permissions.html)); snap or say confirm screen ([snap-confirm.html](wireframes/snap-confirm.html)); Home with a score build frames ([home-score.html](wireframes/home-score.html)) |

## 1. Design principles

1. **One thing at a time.** Each screen has one main purpose and at most one primary button.
2. **One number.** "Your score" is the only score. Pillars show words (Getting started, Good, Great), not points, except inside pillar detail.
3. **Missing is not bad.** Anything not measured shows "—" or appears in "Areas to add". Never a zero, never a warning.
4. **Kind, never judging.** No red for scores, no guilt, no "bad habits" wording. Trends are neutral ("2 lower than last week · See why").
5. **Effort under 20 seconds a day.** Automatic first, then one tap, then snap or say.
6. **Wellness language.** "Habits linked to a longer, healthier life." Never "predicts", "diagnosis", "abnormal", or disease names next to the user's data.
7. **Private by default.** Nothing is shared with buddies, family or anyone else unless the user turns it on.

## 2. Navigation

Bottom tab bar, always visible on top-level screens:

| Tab | Contains |
|---|---|
| Home | Score, Today, focus, areas, family preview, Extras |
| Progress | Score history, why the score moved, past weekly reviews |
| Family | Buddies, invites, cheers, sharing settings |
| Me | Profile, plan, privacy, notifications, How your score works (renamed from "Method and sources", K3), language, Need help |

- **Family is hidden until its screen is built (RF-192, 25 Dec 2026).** The bar shows three tabs: Home, Progress, Me. Family returns as the third tab with F10.
- Check-in is a **button on Home**, not a tab. It opens as a full-screen sheet.
- Pillar detail, How your score works, Areas to add flows, and the weekly review open as pushed screens with a back button.
- Badges on tabs: a dot on Family when there is buddy news (a cheer received, or an invite you sent accepted), cleared by opening Family. No numbers on tabs. Specified, built with the Family tab (F10): [Family tab dot](other-screens.md#family-tab-dot-rf-110-18-dec-2026-halimat) (RF-110).
- Status bar: on every screen and sheet, the strip behind the status bar is solid, in the screen's background colour (light or dark), with status-bar icons in the matching contrast. Content never draws behind the clock or icons; scrolled content is cut off at the bottom edge of the status bar. No divider, no blur. (MF-22; built on 12 screens in #286, test `statusBarInset.test.tsx`.)

## 3. Components

| Component | Use | Rules |
|---|---|---|
| Score ring | Home and Progress | Number 0-100 inside a ring; ring fill equals the score; no colour coding by value |
| Card | Groups content on Home and in flows | One topic per card; 16 pt padding; 28 pt corner radius; its own fill, no border or shadow |
| Level label | Pillar rows | Word plus tint: Getting started (neutral), Good (honey), Great (green); always with the word |
| Checklist row | Today card | Tick circle + label + right-aligned value |
| Choice chip | Check-in answers | Single or multi-select; selected state uses tint and a tick icon, not colour alone. **Picking never changes a chip's size** (MF-16, built in #283): the mark sits in a slot of the same size in both states (empty box or circle when not picked; the row of faces keeps an empty slot under the word), and the thicker picked border is taken back from the padding. The chips after it never move |
| Answer button | Single choice with large targets (faces, yes/no) | Full-width or equal-width, at least 48 pt tall |
| Stepper | Numbers (days, hours, drinks) | Minus and plus buttons with the value in the middle; replaces sliders. At the lowest or highest value that button is switched off: quiet edge and sign, and a screen reader says so (26 Dec) |
| Primary button | The one main action per screen | Full width, 56 pt tall; while busy: quiet fill, edge and label, never faded |
| Secondary button | Other actions | Outline style, same height |
| Bottom sheet | Confirm AI results, short choices | Drag handle, close button, never more than one at a time |
| Progress bar | Focus progress | Thin bar with a text value ("3 of 5 days") |

Sliders are not used anywhere (hard to use for older adults and with large text).

## 4. Tone and copy

- Plain words, short sentences, second person ("your score"), sentence case.
- Verbs on buttons: "Start check-in", "Add a reading", "Not now".
- No exclamation marks in system copy, no "please", no "simply".
- Numbers written as numerals.
- Terms come from the [glossary](../process/glossary.md); copy the listed word exactly. Three that are easy to get wrong:
  - **Focus, not goal.** The one action for the week is always "focus" ("This week's focus", "Next week's focus"), on Home, in the weekly review and in notifications. "Goal" is kept only for number targets the user sets, such as a step goal or the Water goal Extra.
  - **Physical is the group, Body is the area.** The group card on Home and in How your score works is "Physical" (Activity, Fitness and strength, Sleep, Body). "Body" (BMI, waist) is only ever the area.
  - **Mood faces are not levels.** Faces say Very low · Low · Okay · Happy · Very happy; levels say Getting started · Good · Great.
- Praise is specific and quiet: "3 alcohol-free days this week", not "Amazing!".
- Health wording checklist (must pass before any copy ships): no diagnosis, no disease names attached to the user, no "high/low/abnormal", no lifespan predictions, "talk to your doctor" only as a gentle suggestion.
- Sensitive words never appear in notifications or on the lock screen (see [notifications](notifications.md)).

## 5. Accessibility

- Body text 17-18 pt; secondary text at least 15 pt; nothing below 13 pt.
- Tap targets at least 48 x 48 pt, with 8 pt between targets.
- Support system text size up to 200%: layouts reflow, nothing truncates important information, "Start check-in" stays on Home's first screen.
- **What the person is working on stays in view (24 Dec 2026, Halimat; every screen, every text size).** Reaching it by scrolling is not enough in these three cases:
  - **Typing (RF-176):** when a text or number field gets focus, and again when the keyboard has opened, the screen scrolls just far enough to show the whole field above the keyboard and any fixed footer, with its label if there is room. In a field taller than that space, the place the person tapped stays in view: if it is still visible once the keyboard is open, nothing moves; if not, the screen scrolls just far enough to show that line. If they tapped the last line, or the field opened without a tap, its end shows. If the field grows while the person types at its end, the screen follows. (Accepted limit: it doesn't follow when someone corrects the middle of a very long text.) If the field is already in view, nothing moves. After that the person can scroll freely.
  - **Tick boxes (RF-174):** the square stands beside the **middle** of its text; from 150% text beside the **last** line, so the square, "Tick the box" and the main button are close together (changed 25 Dec 2026). The whole box stays tappable and starts empty.
  - **A second question on the same screen (RF-175):** in the weekly review, Continue doesn't pass a second question that hasn't been in view ([weekly review 15](weekly-review.md#15-large-text-150-and-up)). Done in the daily check-in never waits for a second question.
  - With reduced motion on, these scrolls jump instead of gliding.
- Exception: bottom tab labels grow with system text size only up to 1.2x (about 17 pt) and stay on one line. If a label still doesn't fit, it shrinks slightly, never below 14 pt, and is never cut. The full label is always read by screen readers and shown in the iOS long-press large-content viewer.
- Exception: dialog titles grow to 160% at most, so long Azerbaijani words don't break. Text and buttons in the dialog still grow to 200% (RF-171).
- **A dialog taller than the screen shows that there is more (RF-171, every text size).** A fixed 32 pt strip stands under the part that scrolls, with a thin line on top and a 24 pt down arrow. At the end of the scroll the arrow goes and the strip stays, so nothing jumps. When everything fits, there is no strip. It isn't a button, and screen readers skip it. The buttons stay last in the scroll.
- Exception: in a calendar's seven columns, day numbers grow up to 1.5x (27 pt) and weekday names up to 1.2x (18 pt), so that neighbours don't run together. Days stay at least 48 x 48 pt, and the chosen day is written out below at full size ([health numbers 4.6](health-numbers.md#46-date-and-time)).
- Contrast at least 4.5:1 for text and 3:1 for icons and borders.
- Never use colour alone: every coloured state has a word or icon.
- Screen readers: every control labelled; the score reads "Your score: 68 out of 100, 3 higher than last week"; faces read "Very low", "Low", "Okay", "Happy", "Very happy" (glossary G28-G32; never "Good" or "Great", which are level words), followed by "1 of 5" to "5 of 5".
- Short state messages ("That wasn't saved", "Tick the box…") are read out when they appear, and again when the same thing happens again. The focus stays on the button that was tapped. Two messages about the same failure are read once (RF-186, 24 Dec 2026, Halimat).
- Respect reduced motion: no animated score counting or confetti when it is on.
- Voice input always has a tap alternative, and tap always has a voice alternative where logging is involved.

## 6. Localisation

- Launch languages: English, Azerbaijani, Japanese.
- Design every screen with the longest translation in mind: allow 40% extra length for Azerbaijani; check Japanese line breaks and vertical rhythm.
- Layout uses start and end, not left and right, so right-to-left languages can be added later.
- Dates, times, units (kg/lb, cm/in, mmol/L and mg/dL) follow the region setting until the person chooses another unit ([Language and units](language-and-units.md)).
- Food chips, drink pictures and example meals are localised per language (see [daily check-in](daily-check-in.md)).
- Weekly review default day follows the local weekend (Sunday by default).

## 7. Standard states

Every screen spec covers these where they apply:

| State | Rule |
|---|---|
| Loading | Skeleton of the final layout; no spinners longer than 1 second without text |
| Empty | An invitation with one action, never "Nothing here" |
| Offline | Everything except AI logging and sign-in works; a small "Offline · will sync" note |
| Error | Say what happened and what to do: "Couldn't read the photo. Try again or choose the foods instead." |
| Permission denied | Explain what the app can't do and offer the manual alternative; never block the screen (per-permission detail in [permissions.md](permissions.md)) |
| Large text | Content stacks vertically; cards keep one column |
| Save refused: the health agreement doesn't count | 7.1 |

### 7.1 A save refused because of the health agreement (RF-250, 1 Jan 2027, Halimat)

The person taps to save health information, and the agreement stops counting before it is stored, for example because of a "no" on another phone. Nothing is stored ([ruling](../compliance/rulings-2026-12-31-setup-profile.md#health-answers-after-setup-saving-needs-a-valid-agreement-rf-250-1-january-2027)). This rule is for every page. Where a spec says that a page closes "with no message" when the agreement goes off, that holds only when no save was tapped.

**The words** (English signed for team builds; Azerbaijani and Japanese: Seima):

| State | Text | Key |
|---|---|---|
| "No" | That wasn't saved, because health information is off. | `common.notSaved.healthOff` |
| Must be asked again, or never answered | That wasn't saved. Answer the health agreement first. | `common.notSaved.agreementNeeded` |
| Update the app first | That wasn't saved. Update the app first, then answer the health agreement. | `common.notSaved.updateFirst` |

**Where they show:** the page closes or changes as it already does for that state. Then:

| After the tap | Message | Examples |
|---|---|---|
| **The page closes, or the row or card that was tapped goes away** | The toast, on the page the person then sees | Reading, weight, waist, one answer from Profile or Areas to add, weekly review; "Leave blood sugar out of my score" and "Count it again" on the area page |
| **The page stays, with what was tapped still on it** | The line in place, where that page shows that a save failed ("Try again."). It takes that line's place; never both | Check-in: above "Done", only for what is refused there (alcohol, smoke-free, the weekly question); mood, food and sleep are saved on this phone only, without a message. Quit plan, if its page stays: a changed date, "Yes, keep my quit date" |

- **One message, one place.** A page that closes in this state shows only the toast, never the line first.
- **What was tapped goes back at once** to what is saved: a switch turns back, a choice is unticked, a link stays as it was. It never looks saved. No "Reading saved." or "Changes saved.". In an open check-in, the alcohol and smoke-free cards stay until it closes.
- **The toast** is the usual one with two differences: the information icon of the line in place, not the tick, and 10 seconds instead of 4, because the text is longer and it isn't good news. The time starts when the page has closed. No button: Home's score card already says that the score is off or paused, and opens the agreement.
- **Exception, a meal or drink log closed with ✕ while it was being saved:** no toast, but the message that already exists for a log that wasn't saved ([snap-confirm 7.3](snap-confirm.md)), with the text from the table above, on Home or the check-in until "Close", because a whole log is lost and not one tap.
- **The line in place** stays until the next tap on an answer, or until the page closes.
- **A typed number that is saved by leaving the page** counts as tapped: the toast shows on the next page.
- **No message** for what the app saves by itself. Deleting, clearing and stopping work, with their usual messages.
- **Screen readers:** the message is read once. For the toast: after the page has closed and the next page has the focus, so that the new page's title doesn't cut it off. For the line: the control is back in its old state first, and the focus stays on it. The same thing again is read again (section 5).

## 8. Privacy patterns

- Optional app lock (Face ID, fingerprint or PIN), offered in onboarding step 9 and in Me.
- Health data screens never show a preview in the app switcher when app lock is on.
- "Why we ask" link on tobacco, alcohol, weight, mood and health-number screens.
- Consent toggles are separate and can be changed in Me at any time.
