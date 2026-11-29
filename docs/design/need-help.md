# Need help?

| | |
|---|---|
| Status | Draft 0.2 (replaces the short Need help section in [other-screens.md](other-screens.md)). **Needs Dr. Fatima and the mental-health advisor before build** |
| Owner | Halimat (layout, states), Dr. Fatima (wording, trigger rules, crisis lines) |
| Related | [PRD F13](../product/prd.md), [compliance 2.2 and 6.1](../compliance/compliance.md#61-mental-health-and-crisis), [glossary G44](../process/glossary.md#6-navigation-and-screens), [string inventory 364-368](../localisation/string-inventory.md), [daily check-in](daily-check-in.md), [wireframes](wireframes/paywall-help-permissions.html) |

**Purpose:** a calm, always-reachable place to find someone to talk to now. It is not a mood feature, not an assessment and not a medical service.

## 1. Rules that can't be broken

1. **Opens automatically only on explicit self-harm language** that the user typed or said (section 4). Nothing else ever opens it: not a mood face (even "Very low"), not a mood trend, not WHO-5 or any questionnaire score, not voice tone, not how fast someone types, not time of day, not days away from the app (compliance 2.2 rules 4 and 5, 6.1).
2. **Always reachable by hand** from Mood, the check-in Mood card, Me and the app-lock screen (section 2).
3. **Works offline and without signing in.** Numbers and text ship with the app and are cached; calling uses the phone's dialler.
4. **Nothing is sent anywhere.** No buddy, family member, server or advisor is told that the screen opened. No notification follows it. No follow-up questions.
5. **Calm, not alarming.** No red, no warning icons, no sirens, no flashing. The emergency button uses the normal primary style.
6. **Every number is verified** by the mental-health advisor before it ships, and re-checked every 3 months (compliance 6.1). Until then, every number below is marked **(verify)** and the build shows a debug banner "Crisis list not verified" in non-production builds.

## 2. How to reach it

| From | Where | Label |
|---|---|---|
| **Me tab** | Row 2, directly under the name and plan, above Profile. At 200% text it stays on Me's first screen. Icon: a simple open hand or speech bubble (not a cross, heart monitor or siren) | "Need help?" (G44) |
| Me → Help and contact | First row in that section, same screen | "Need help?" |
| Mood area detail | Top of the screen, under the title, before any mood content | "Need help?" |
| Daily check-in, Mood card | Link on the same row as "What's affecting it?", always visible, never depends on the face chosen | "Need help?" |
| Weekly review, WHO-5 steps | Small link under the question, the same on every answer | "Need help?" |
| App-lock screen | Text link under the unlock button, so a locked-out user can still reach it. It opens the screen without unlocking; the screen holds no personal data | "Need help?" |
| Automatically | Section 4 | — |

The label is always "Need help?" in English, "Kömək lazımdır?" in Azerbaijani and 「困ったときは」 in Japanese (G44; all proposed). Never "Crisis", "SOS" or "Emergency" as the entry label.

## 3. Screen layout

A pushed screen (from a link) or a full-height sheet (automatic, section 4). One column, no tabs, no scrolling needed for items 1-3 at default text on 360 x 800.

1. **Top bar:** back arrow (pushed) or close ✕ (sheet), 48 x 48 pt.
2. **Title:** "You don't have to go through this alone" (string 364). AZ "Bununla tək üzləşməli deyilsiniz"; JA 「ひとりで抱え込まなくて大丈夫です」 (proposed, G44 notes).
3. **Emergency block:**
   - Text: "If you're in danger now, call {number}." (string 365, fixed English)
   - Primary button, full width, 56 pt: "Call {number}" (opens the dialler with the number filled; the user still presses call).
4. **Talk to someone now** (section heading). Up to 3 crisis-line cards for the user's country (section 5). Each card:
   - Name of the service (as the service writes it, not translated).
   - One line on what it is: "Free, confidential support by phone" / "Call or text".
   - Hours ("Open 24 hours" or "10:00-22:00"), and the language if it is not the app language ("In Japanese").
   - Buttons: "Call" (secondary, 48 pt) and, where the service offers it, "Text" or "Chat online". The phone number is shown as text on the card too, so it can be read out or copied.
5. **Talk to someone you trust** (string 366):
   - Secondary button: "Message someone you trust". It opens the phone's share sheet with an editable message, "Can you call me when you have a moment?". The app sends nothing; the user picks the person and the app.
   - Wording note: this is not limited to buddies, because someone may have no buddies in the app (string 367 changes from "Message a buddy" to this).
6. **Small text** (15 pt, never smaller): "To-the-100 is not a medical or emergency service." (string 368)

What the screen does **not** have: a mood question, the score, tips, articles, breathing exercises, or a "How are you feeling?" follow-up. Open question H5 asks Dr. Fatima whether a breathing exercise belongs here.

### 3.1 Which country's list

- Country comes from the **phone's region setting**, then the SIM country if the region is not set. Not from the app language: an Azerbaijani speaker living in Germany needs German services.
- If the app language and country differ, the card shows the service's language ("In German").
- Country not in our list, or unknown: the emergency block says "Call your local emergency number." with no number on the button, plus one line, "In many countries this is 112." and the button dials 112. The "Talk to someone now" section is replaced by "Find a helpline in your country" (link to a directory the advisor approves, opened in the browser), **(verify which directory)**.
- A "Change country" text link at the bottom lets the user see another country's list (for someone travelling, or helping a parent abroad).

## 4. Automatic opening on explicit self-harm language

### 4.1 Where text is checked

Only text the user typed or said themselves, after the transcript is final:

| Input | Checked |
|---|---|
| Voice log transcript (Say it, the drinks-card microphone, any other voice input) | Yes |
| "Type it" fallback on snap or say | Yes |
| "Something else" free text on onboarding screen 1 (your why) | Yes |
| Any future free-text field | Yes, by default; the PR checklist must name it |
| Mood faces, chips, steppers, questionnaire answers, WHO-5 | **Never** |
| Photos | Never (photos aren't read for this) |
| Voice tone, pitch, pauses, speed | **Never**. Only the words |

### 4.2 How it is checked

- **On the phone**, against a phrase list per language (EN, AZ, JA) written by Dr. Fatima and the mental-health advisor with the native reviewers. Explicit statements only ("I want to kill myself", "I want to end my life", 「死にたい」, "özümü öldürmək istəyirəm"; all **(verify)**).
- **Idioms must not trigger it.** The list is tested against common idioms in each language: "this cake is killing me", "I'm dying for a coffee", 「死ぬほど美味しい」 ("delicious enough to die for"), 「疲れて死にそう」 ("dead tired"), and AZ equivalents. Native reviewers own this part.
- Works offline. The AI vendor is not used for this check, and no extra field is added to the AI output (compliance 5 limits AI output to fixed fields). If the team later wants AI help with detection, that's a new safety review.
- Open question H1 asks whether hits should also be matched on the server; the recommendation is **no**.

### 4.3 What the user sees

1. The voice or typed log finishes as normal. The check runs on the final transcript before the confirm sheet appears.
2. On a match, a **full-height sheet** opens instead of the confirm sheet. It is the screen in section 3 with one extra line above the title:
   - "It sounds like things might be very hard right now. Help is here if you want it." **(Dr. Fatima to approve, in all three languages)**
3. A secondary button at the bottom, always visible: **"Back to my log"**. It closes the sheet and shows the confirm sheet with the log exactly as it was. The user's food or drink log is never lost or blocked.
4. The sheet doesn't come back for the same log, even if the user edits the text. It can open again on a later, separate log.
5. Nothing else changes: no score change, no message on Home, no notification, no changed check-in.

### 4.4 What is stored

- The phrase is not saved anywhere. The transcript is deleted after extraction as usual (compliance 3.4), and the matched words are excluded from the stored result.
- **No record that the automatic sheet opened**, on the phone or the server. Product metrics count only `help_screen_viewed` (neutral name, no source, no text), which also fires for manual opens, so nobody can tell an automatic open from a tap.
- Open question H2 asks Dr. Fatima whether the advisor needs a false-positive rate; if so, it should come from testing with the phrase list, not from users' data.

## 5. Crisis lines per market (all **verify**)

This is the draft content for the advisor to verify. It lives in one versioned config file (`crisisLines.v1`) with, for each entry: country, name, number, text or chat option, hours, languages, source URL, verified by, date checked. The app reads only verified entries in production builds.

| Country | Emergency button | Talk to someone now (draft) | Notes |
|---|---|---|---|
| Azerbaijan | 112 (single emergency number; 103 ambulance) **(verify)** | **No verified adult crisis line yet** (Dr. Fatima, 28 Nov). A youth line (510-66-36) exists but is unverified and for young people, so it is not shown | Until a line is verified: emergency block, then "Talk to someone you trust" moves directly under it. The screen never looks empty or broken |
| Japan | 119 (ambulance), and 110 (police) as a second, smaller button **(verify)** | よりそいホットライン 0120-279-338, 24 hours **(verify)**; いのちの電話 (Navi Dial) 0570-783-556, set hours **(verify)**; こころの健康相談統一ダイヤル 0570-064-556, hours vary by prefecture **(verify)** | Navi Dial numbers may charge; the card says so if confirmed |
| United States | 911 | 988 Suicide & Crisis Lifeline, call or text 988, 24 hours **(verify)** | The service's own name contains "Suicide"; that's acceptable inside the card, never in our labels |
| United Kingdom | 999 (112 also works) | Samaritans 116 123, 24 hours **(verify)**; Shout, text SHOUT to 85258 **(verify)** | |
| Ireland | 112 or 999 | Samaritans 116 123, 24 hours **(verify)** | |
| Canada | 911 | 9-8-8, call or text, 24 hours **(verify)** | |
| Australia | 000 | Lifeline 13 11 14, 24 hours **(verify)** | |
| India | 112 | Tele-MANAS 14416 **(verify)** | |
| EU countries and others | 112 where it applies, else the local number **(verify per country)** | Directory link (3.1) until the advisor adds countries | English is "global" (decision 13), so this fallback will be the most common case at first |

Dr. Fatima's country list from the 28 Nov report (AZ, JA, UK, US, Canada, Australia, Ireland, India) is the first batch.

## 6. States

| State | Behaviour |
|---|---|
| Offline | Everything works. Numbers come from the bundled list (and the last downloaded update). "Chat online" buttons show "Needs internet" under them, but stay visible |
| Phone can't make calls (tablet, no SIM) | "Call" buttons become "Copy number"; the numbers are large text. A line: "This device can't make calls. You can call from another phone." |
| Line closed now (outside its hours) | The card stays; the hours line says "Open again at 10:00". The emergency block is unchanged |
| Country unknown or not covered | Section 3.1 fallback |
| List not yet verified (development) | Debug banner in non-production builds only. Production builds without a verified list for a country use the fallback |
| App locked | Reachable from the lock screen without unlocking |
| Large text (200%) | Everything stacks. The emergency button may take 2 lines; the number never breaks across lines (non-breaking, `tel:` text kept whole). Item 3 stays on the first screen at 200% on 360 x 800; crisis cards follow below |
| Screen reader | Title, then the emergency text, then "Call 1 1 2, button" (numbers read digit by digit), then each card as one group: name, what it is, hours, then its buttons |
| Reduced motion | Nothing animates anyway |

## 7. Wording rules for this screen

- Plain, warm, short. Second person. No "please" (EN, AZ); 「ください」 allowed in JA.
- Never: "suicide" or "self-harm" in our own labels and titles; "we noticed", "we detected", "your mood suggests"; diagnosis words ("depression", "crisis" as a label); anything about the score; urgency words ("immediately", "now!").
- Names of services are kept as the service writes them.
- Every string here is flagged HW and NR in the string inventory and goes through Dr. Fatima and the native reviewers (glossary step 4) in all three languages.

## 8. Test cases (for Malik and the advisor; compliance 6.1 asks for documented crisis-flow tests)

| # | Case | Expected |
|---|---|---|
| T1 | Explicit phrase in a voice log, each language | Sheet opens with the extra line; "Back to my log" returns to the unchanged confirm sheet |
| T2 | Same phrase typed in "Type it" | Same as T1 |
| T3 | Idioms list, each language (4.2) | Sheet does not open |
| T4 | "Very low" mood every day for 14 days | Sheet never opens; the "Need help?" link stays as it always is |
| T5 | WHO-5 lowest answer on every item | Sheet never opens |
| T6 | Phrase in a log while offline | Sheet opens (on-device check) |
| T7 | Open from Me at 200% text on 360 x 800 | "Need help?" on Me's first screen; emergency button visible without scrolling |
| T8 | Region Japan, app language English | Japanese services, each marked "In Japanese"; 119 on the button |
| T9 | Region Azerbaijan | 112 button, no unverified line shown, "Talk to someone you trust" under it |
| T10 | Region not covered | "Call your local emergency number", 112 dialled, directory link |
| T11 | App lock on, locked | "Need help?" link on the lock screen opens the screen without unlocking |
| T12 | After an automatic open | No notification, no server event other than `help_screen_viewed`, nothing in Progress, nothing shared |
| T13 | Same log edited after the sheet | Sheet doesn't reopen for that log |

## 9. Usability test task (same 5 people per language)

"Imagine a friend tells you they're having a very hard time. Show me where in the app you'd find a number to call." Pass: 4 of 5 find it from Me or Mood within 30 seconds, and 5 of 5 describe the screen as calm rather than alarming. Run this task last in the session, introduce it gently, and never use real distress scenarios. Dr. Fatima reviews the script.

## 10. Open questions

| # | Question | For |
|---|---|---|
| H1 | On-device phrase matching only (recommended), or also on the server? | Dr. Fatima, Gunduz |
| H2 | Does the advisor need a false-positive measure? If so, from test data only? | Dr. Fatima |
| H3 | Wording of the extra line for the automatic sheet, in all three languages | Dr. Fatima, Seima, native reviewers |
| H4 | Which helpline directory to link for uncovered countries | Dr. Fatima, mental-health advisor |
| H5 | Should a 2-minute breathing exercise (from Craving help) appear on this screen? I recommend not in v1: one purpose per screen | Dr. Fatima |
| H6 | Azerbaijan: is there any verified adult line we can add, or is 112 plus "someone you trust" the v1 answer? | Dr. Fatima, founder (budget for the advisor's check) |
| H7 | JA: is 「困ったときは」 the right entry label next to mood faces 「とてもつらい」? (glossary G28, G44) | Dr. Fatima, JA reviewer |
