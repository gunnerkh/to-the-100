# Wireframes: Home and onboarding (v0.1)

| | |
|---|---|
| Owner | Halimat (UX/UI) |
| Date | 28 Nov 2026 (week 1 task from the team review) |
| File | [index.html](index.html) (Home and onboarding, week 1), [check-in-and-review.html](check-in-and-review.html) (check-in, snap/say confirm sheet, weekly review, week 2) [paywall-help-permissions.html](paywall-help-permissions.html) (paywall, Need help, permission screens, week 3), [snap-confirm.html](snap-confirm.html) (snap or say confirm screen, 29 Nov) and [home-score.html](home-score.html) (Home with a score, build frames HS1-HS16 and a component board, 29 Nov; HS16 added 21 Dec). Each is one self-contained page with no external scripts or fonts |
| Specs | [Home](../home-and-pillars.md), [onboarding](../onboarding.md), [score display rules](../score-display-rules.md), [paywall](../paywall.md), [Need help](../need-help.md), [permissions](../permissions.md), [design foundations](../README.md) |

## How to open

Open `docs/design/wireframes/index.html` in any desktop browser (double-click it, or drag it into Chrome, Safari or Firefox). No server or install is needed. View it at 100% zoom: 1 CSS pixel = 1 pt, so the frames are real size.

Under each Home frame, a magenta line **measured in your browser** gives each card's top and bottom in pt and says whether it is above the fold, cut by it or below it. System fonts differ by a few points between machines; if the measured line and this README disagree, trust the measurement and tell me.

## What is shown

| Section | Frames |
|---|---|
| 1a. Home fit, default text | Normal, review day and day 1, each at iPhone 390 x 844 and Android 360 x 800 (H1-H6) |
| 1b. Home fit, 200% text | Normal and review day "as specified" (H7, H10) next to my recommended large-text layout (H8, H9, H11-H14), plus day 1 |
| 2. Language length tests | Azerbaijani, Android 360, full scroll with Seima's draft labels (L1). Japanese, iPhone 390 (L2) |
| 3. Other Home states | First week (day 4), all done, welcome back after missed days, no step data (also shows the "lower" trend), fewer than 6 areas, scoring updated, quit mode as a full scroll showing everything below the fold (S1-S7) |
| 4. Onboarding | All 9 screens, plus the Android "Health Connect not installed" state, both versions of the first-score reveal (6+ and fewer than 6 areas), and screen 9 split into two (O1-O9b) |

Frame conventions:
- The **fold** is a magenta dashed line at the top of the tab bar. iPhone: 844 − 47 status bar − 83 tab bar = **714 pt** of content. Android: 800 − 24 status bar − 80 navigation bar − 24 gesture bar = **672 dp** (3-button navigation leaves 648 dp, which is worse).
- **200% text** is modelled on iOS accessibility size AX2 (body 33 pt, secondary 30, titles 37-39) and Android font scale 2.0 (linear). Android 14+ scales large text less, so real devices do slightly better than these frames.
- Grey tints stand in for colour. Blue tint = "Good", green tint plus a tick = "Great", plain grey = "Getting started". Every tint has its word.
- Tags: "As specified" = today's spec; "Recommended" = my proposed change; magenta "Fails" = breaks an acceptance rule.

Not drawn yet: Offline note, onboarding at 200%, How your score works, pillar detail.

## Verdict: Home first-screen fit

Rules checked: [Home spec](../home-and-pillars.md) "items 1-5 fit the first screen at default text on 390 x 844"; [PRD F2](../../product/prd.md) and [design foundations 5](../README.md) "'Start check-in' stays on the first screen at 200%".

| | iPhone 390 x 844 (714 pt) | Android 360 x 800 (672 dp) |
|---|---|---|
| **Default, normal day** | **Fits.** Focus card ends around 670 pt, about 45 pt spare (H1) | **Just fits, 0-10 dp spare.** The 192 dp text column beside the ring wraps "8 of 11 areas · How it works". Any extra line pushes "3 of 5 days" below the fold (H2) |
| **Default, day 1** | **Fits**, about 35 pt spare. The baseline line takes 2 lines (H5) | **Focus card cut.** Its last line falls about 20 dp below the fold. "Finish check-in" is fine (H6) |
| **Default, review day** | **Items 1-5 don't all fit.** The review card pushes the focus card down; about 80 of its 123 pt show (title and action), the bar and day count don't. "Start check-in" fine (H3) | **Items 1-5 don't all fit.** Only the focus card's first line shows. "Start check-in" fine (H4) |
| **200%, as specified** | **Fails.** Today's 3 rows wrap to about 100 pt each; "Start check-in" lands around 900-980 pt (H7) | **Fails**, worst on review day: the review card alone is about 160 dp (H10) |
| **200%, recommended layout** | **Passes.** "Start check-in" ends around 600 pt (about 110 pt spare) on normal, review and day 1 (H8, H11, H13) | **Passes.** "Start check-in" ends around 600 dp (about 70 dp spare). "Snap or say a meal" wraps to 2 lines and may sit on the fold, which is acceptable (H9, H12, H14) |
| **Azerbaijani, default** | Not drawn; expect it to fit (wider than Android) | **"Gündəlik qeydə başla" fits.** The focus card falls mostly below the fold (the trend and "Snap or say" each wrap to 2 lines) (L1) |
| **Japanese, default** | **Fits**, about 10-15 pt spare. Line-height 1.6 adds about 30 pt (L2) | Not drawn; expect it to behave like Android normal (borderline) |

**In short:** at default text, PRD F2's rule (score, Today and "Start check-in" visible) holds everywhere. The Home spec's stricter rule (items 1-5, including the whole focus card) holds only on iPhone on a normal day and day 1. At 200%, the spec as written fails PRD F2 on both sizes. The recommended large-text layout below fixes that.

## Spec changes I recommend

To [home-and-pillars.md](../home-and-pillars.md). **Status (Kataoka, 29 Nov 2026):** recommendation 3 is accepted with small changes and written into the Home spec ("Large-text layout" and "Team decisions"). Recommendations 1 and 2: **settled by Kataoka, 29 Nov 2026**: at default text the focus card must start on the first screen with its title visible (390 x 844 and 360 x 800); the rest may continue below. See [score display rules, rule 6 for ties](../score-display-rules.md#rules-for-ties). Recommendations 4-6 are still open.

1. **Review day: the focus card may fall below the fold.** Change the acceptance rule to "header, score, review card and Today including 'Start check-in' fit; the focus card may start above the fold and continue below". The peeking card signals there is more to scroll, and the review shows the focus result anyway.
2. **Add a 360 x 800 rule.** At default text: header, score card, review card (if any) and Today with "Start check-in" fit; the focus card's title is visible. The current acceptance rule names only 390 x 844, but 360 dp is the usual width of mid-range Android phones, so we should plan for it.
3. **Large-text layout (150% and up: iOS AX1+, Android font scale 1.5+).** Replace the current state row "200% text: Today's primary button stays on the first screen; focus card may move below" with:
   - Header: greeting only; the date is hidden.
   - Score card: ring above the text, number at least 44 pt, "out of 100" beside the ring; the third line is "How it works" only ("X of 11 areas measured" stays on How your score works and in Areas to add).
   - Today card: "Start check-in" and "Snap or say a meal" sit directly under the "Today" title; the rows follow.
   - Review day: the review card goes directly after the Today card.
   - Focus card and everything else below the fold.
   - Rows wrap; nothing truncates. Level labels wrap to their own line, end-aligned, never with an ellipsis (see L1, "Fiziki forma və güc").
4. **Day 1 Today card (spec gap).** Onboarding screen 8 already asks mood and drinks, so day 1 Home should count those: the Check-in row reads "1 question left" and the primary button reads "Finish check-in". Copy needs Seima.
5. **One "Building your score" string.** Home says "add 2 more areas", onboarding says "X of 11 areas measured", the scoring spec says both. Use "X of 11" inside a segmented ring and "Building your score · add N more areas" as the line on Home, and "5 of 11 areas measured" on the onboarding reveal. Details in [score-display-rules.md](../score-display-rules.md).
6. **Score card text on 360-wide phones.** Keep "8 of 11 areas · How it works" as one string so it wraps as a unit. Don't shrink the ring below 88 pt to make room: the number must stay 34 pt or larger at default.

To [onboarding.md](../onboarding.md):

7. **Split screen 9** into 9a "Your rhythm" (check-in time, review day, app lock, notification permission) and 9b "Save your score" (sign-in). One task per screen; the progress bar counts them as one step.
8. **Screen 8 reveal:** label "Your starting score" plus one line, "Over the next 7 days we'll build your baseline.", and a "Choose later" text link next to "Make it my focus" so a focus isn't forced.
9. **Screen 3 consent:** the "Connect" button is never disabled; tapping it without the box ticked shows "Tick the box to connect Health."
10. **Screen 7:** auto-scroll to the next question after each answer (it is 3 screens long at 200%).

## Week 2: check-in, confirm sheet and weekly review

[check-in-and-review.html](check-in-and-review.html). These screens have no tab bar, so the fold is the top of the sticky footer. The magenta meter under each frame gives the visible area, the content length in screens and where key items sit.

| Section | Frames |
|---|---|
| 1. Daily check-in | iPhone and Android at default (C1, C2) and 200% (C3, C4); Azerbaijani on Android (C5); Japanese on iPhone (C6) |
| 2. Snap/say confirm sheet | Photo at default (P1, P2) and 200% (P4, P5); voice (P3); Azerbaijani (P6) and Japanese (P7) AI label |
| 3. Weekly review | Normal: Your week (R1-R4), a question step (R5, R6), Next week's focus (R7, R8). Monthly: WHO-5 (M1-M4), weight (M5). Quarterly: Purpose (Q1-Q4), close people (Q5) |

Verdict, in short:
- **Check-in.** At default, Mood and Drinks fit the first screen on both sizes and Food's title peeks. At 200% it is about 3-4 screens; the 1.5-screen target from the expert review can't be met with three cards. Done is sticky, and the list scrolls to the next card after each one.
- **Confirm sheet.** Fits without scrolling at default. At 200% it opens full height; the AI label and "Looks right" are always visible, the chips scroll.
- **Weekly review.** Normal-week steps fit at default; at 200% Continue is always reachable. WHO-5's six answers don't all fit at 200%, hence the new "More answers below" rule.

Changes I wrote into the specs ([daily check-in](../daily-check-in.md), [weekly review](../weekly-review.md)): faces as a vertical list at large text; "What's affecting it?" as a link instead of auto-shown chips; a helper line naming the foods for "Any of these today?"; "2 of 3 answered" under Done; full-height sheet at large text; WHO-5 intro inline and auto-advance; steppers start empty; "Ideas for [area]" on the focus step. Open questions for Dr. Fatima, Seima, Sulaman and Malik are in section 4 of the page.

### Usability test additions (same 5 people per language)

| Task | Pass |
|---|---|
| "Do today's check-in" from Home at the participant's own text size, timed | Median under 30 seconds at default; 5 of 5 find Done without help |
| Mood read-back: "Which face would you pick on an ordinary day?" | 4 of 5 pick Okay or Happy and nobody reads a face as a score level |
| Photo confirm: remove a wrong food and save | 4 of 5 without help; 4 of 5 can say what "AI read this. Check it looks right." asks them to do |
| Normal-week review, timed | Median under 60 seconds; 5 of 5 can say what next week's focus is afterwards |
| WHO-5 at 200% (large-text participants) | Every participant sees all six answers before choosing |

## Week 3: paywall, Need help and permissions

[paywall-help-permissions.html](paywall-help-permissions.html). Specs: [paywall](../paywall.md), [Need help](../need-help.md), [permissions](../permissions.md). No live measurement script on this page; the notes under each frame give my estimates.

| Section | Frames |
|---|---|
| 1. Paywall | Limit sheet (W1), free month offer at default (W2), not eligible at 200% (W3), Me → Plan in the grace period (W4) |
| 2. Need help | Japan region with the app in English (N1), automatic sheet after a voice log (N2), Azerbaijan with no verified line at 200% (N3) |
| 3. Permissions | Camera primer with one button (R1), camera off (R2), Health Connect rationale screen (R3), Health Connect cancelled twice (R4), Me → Phone permissions (R5) |

Things to check on a device: the paywall footer at 200% on 360 x 800 with an AZN price (W3), and the rationale screen's rows against the final Health Connect permission list (R3). Usability tasks for these screens are in each spec (paywall 8, Need help 9).

## 29 Nov: snap or say confirm screen

[snap-confirm.html](snap-confirm.html). Spec: [snap-confirm.md](../snap-confirm.md). It replaces the confirm sheet frames P1-P7 in check-in-and-review.html. No live measurement script; the notes give my estimates.

| Section | Frames |
|---|---|
| 1. Reading and confirm | Reading (K1), photo with one "Not sure" item (K2), photo with a drink on Android (K3), voice with drinks, activity and people (K4) |
| 2. Change, remove, add | Removed with Undo (K5), food editor (K6), drink editor with the 10 g count (K7), add an item from the on-phone dish list (K8) |
| 3. 200% text | Photo confirm on iPhone (K9) and Android 360 (K10), drink editor (K11) |
| 4. Offline, errors, discard | Offline Snap or say screen (K12), couldn't read (K13), no food found (K14), discard after edits (K15). Limit sheet: W1 |
| 5. Languages | Azerbaijani on Android 360 (K16), Japanese on iPhone (K17) |

Things to check on a device: K10 at 200% on 360 x 800 and with 3-button navigation (the first chip's controls sit on the fold). Usability tasks are in [snap-confirm 10](../snap-confirm.md#10-usability-test-tasks-same-5-people-per-language).

## 29 Nov: Home with a score (build frames)

[home-score.html](home-score.html). Spec: [Home with a score: build spec](../home-and-pillars.md#home-with-a-score-build-spec). It has the same live measurement script as index.html, plus a "Focus title" line, so the title-visible rule can be checked in the browser.

| Section | Frames |
|---|---|
| 1. Default text | Normal (HS1 iPhone, HS2 Android), review day (HS3), review day in the baseline week (HS4), check-in done on review day (HS5), day 1 with "Finish check-in" (HS6), building your score (HS7), welcome back + offline + review + baseline (HS8), consent off (HS9) |
| 2. 200% text | Normal (HS10), review day in the baseline week (HS11), done and offline (HS12), loading card and the card that replaces it in place (HS16a, HS16b; added 21 Dec, [build spec 3.4](../home-and-pillars.md#3-score-card-slot-b)) |
| 3. Languages | Azerbaijani on Android 360 with current glossary terms (HS13, replaces L1), Japanese on iPhone (HS14) |
| 4. Below the fold | Full scroll with pillar rows, Health numbers, Areas to add, Family (buddy score as a number only), Extras (HS15) |
| 5. Component board | Score ring variants, Today rows, Today button area, focus card, pillar rows, at default and 200% (P1, P2) |

**Change in this round:** at default text, "Start check-in" and "Snap or say a meal" sit side by side (half width each); the done message takes the primary button's half. This saves about 50 pt and keeps the focus title on the first screen in the cases that failed or were borderline before (H4 review day on Android, review day in the baseline week). Re-check of H3, H4, H6 and L1: [Home build spec 8](../home-and-pillars.md#8-fit-check-at-default-text-re-check-of-h3-h4-h6-and-l1-against-the-title-visible-rule). Still to check on a device: HS8 (about 2 dp spare, estimate), and Azerbaijani with offline or with 3-button navigation.

## 1 Jan 2027: Activity with workouts, and the strength line

[activity-strength.html](activity-strength.html), 8 frames in the Morning Garden look. Specs: [area detail 4.6](../pillar-detail.md#46-activity-with-recorded-workouts-every-state), [weekly review 15.1](../weekly-review.md#151-the-strength-question-with-recorded-workouts-every-state), [permissions 7.2](../permissions.md#72-people-who-are-already-connected-one-question). To check one frame at another width and text size, add for example `#f=4&w=360&k=2` to the address.

## 2 Jan 2027: details found in the health app

[profile-from-health.html](profile-from-health.html), 8 frames. Spec: [profile 10](../profile.md#10-details-found-in-the-health-app-2a). The same way to check one frame as above.

## 2 Jan 2027: Progress (step 3a, approved by decision 106) and Extras (step 3b, approved by decision 108)

[progress.html](progress.html), 10 frames: the score history and an opened past week. Spec: [Progress tab](../home-and-pillars.md#progress-tab). [extras-badges.html](extras-badges.html), 12 frames: badges, the seven Extras (decision 109) and the setting. Spec: [Extras](../home-and-pillars.md#extras-badges-and-the-setting). The same way to check one frame as above.

## 2 Jan 2027: activities and time with people (step 3c, approved, decision 111)

[activities-and-people.html](activities-and-people.html), 30 frames: checking, changing and adding by hand, the lists with "Delete", and the line in the weekly review. Specs: [snap-confirm 4.8](../snap-confirm.md#48-activities-and-time-with-people-step-3c), [area detail 7.1](../pillar-detail.md#71-what-you-logged-step-3c), [weekly review 5.2.1](../weekly-review.md#521-the-logged-line-step-3c). The same way to check one frame as above.

## Usability test plan (5 people per language: English, Azerbaijani, Japanese)

Participants are aged 40-70, at least 2 per language aged 60+, at least 2 on their own Android phone with their own font size, and at least 1 who uses large text.

| Task | Pass |
|---|---|
| 5-second Home test (H1 / L1 / L2): "What is your score? What does the line under it mean?" | 4 of 5 answer both correctly |
| "Do today's check-in": find and tap the button at the participant's own text size | 5 of 5 without scrolling |
| "What does the line mean?" for the baseline and "Building your score" frames (H5, S5) | 4 of 5 say "not ready yet" rather than "I scored badly" |
| Review day (H3): "Is there anything new for you today?" | 4 of 5 find the review card |
| Onboarding O1 to O9b, clickable prototype, timed | Median under 2 minutes; no one stuck on screen 3 |
| Label read-back: "What does Fiziki forma və güc / Sağlamlıq göstəriciləri cover?" (Azerbaijani only) | 4 of 5 match the meaning |
| **AZ at 200% on a narrow phone** (promised in #423; Azerbaijani only, on a 360 x 800 dp Android phone set to 200% text, ours if the participant's is wider). Seeded Home with "2 lower than last week · See why" (row 7), then a second seed with Health numbers just added (row 8). Ask: "What does the line under your score say? Find out why it changed." | Moderator and Malik check: the grey arrow sits at the start of the trend line's first line and is the text's size; the trend line wraps without cutting "Səbəbinə baxın" or an ellipsis; "See why" is tappable (48 pt). 4 of 5 open "See why" without help and can say in their own words why the score changed (row 7: an area name from [Why my score moved](../why-score-moved.md); row 8: "Sağlamlıq göstəriciləri" now counts). Nobody calls the arrow or the line a warning. If Android testing is still paused on 18 Jan, run this task on the smallest iPhone we have at the largest text size, and note the change |

Malik joins the large-text sessions to log truncation bugs. Dr. Fatima reviews the AUDIT-C and reveal wording before the sessions.

**Thank-you, recruiting and privacy for the 18 Jan round:** [usability-thank-you.md](../usability-thank-you.md), **for the founder to approve** by Fri 18 Dec (decision 77). Proposal: about EUR 15 per person in a local digital voucher, at most 18 people, at most EUR 300 in total.
