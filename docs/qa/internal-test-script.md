# Internal test script: the first week (14-24 Dec 2026)

| | |
|---|---|
| Owner | Halimat (UX/UI), with Malik (QA) |
| For | Team and founder phones only, on two builds: the **home-test build** (a local release-variant Android APK; decision 80; install note #268) and the **in-room build** (a debug build with Metro, one short session, section 8). See also [sprint minutes section 4](../meetings/2026-12-10-sprint-planning.md#4-the-14-dec-internal-test) |
| Register | RF-85 (the first internal test). The plan and go/no-go are Kataoka's; this file is the path testers follow |
| Notes | Write every problem in the [notes form](internal-test-notes-form.md), not in chat |
| Checked against | The screens on `main` on 11 Dec 2026 (`apps/mobile/src`) |

Read Dr. Fatima's tester notice first and reply "read" to Kataoka. **In a crisis, call your local emergency number. Do not rely on this build.**

## 1. What the home-test build is

- The home-test build: a local release-variant APK, installed by Sulaman. It runs **on the phone only**: there is no server, so there is no sign-in and nothing is backed up. Me shows no "Sign in" or "Sign out" row. That is expected.
- It looks like the store app: no "not verified" banner on Need help, no developer links in Me, no test data.
- Meal photo reading is unavailable in the home-test build, so "Snap or say a meal" does not show on Home or in the check-in. That is expected. Snap is tried in the room, on the in-room build (section 8).
- All Azerbaijani and Japanese text is an AI draft. No native speaker has checked it yet. **Please report anything wrong, unclear or unnatural.** That is one of the main reasons for this test.
- Use made-up answers, not your real health data.

## 2. Who runs what

Every tester follows the same path (section 4). Each tester does one of these runs:

| Run | Language | Text size | Who |
|---|---|---|---|
| A | English | Default | Any tester. This run gives the check-in times |
| B | English | **200%** | One tester at least |
| C | Azerbaijani | Default, then the 200% checks in section 5 | A tester who reads Azerbaijani |
| D | Japanese | Default, then the 200% checks in section 5 | A tester who reads Japanese |

If there are enough people, also run C and D fully at 200%.

## 3. Before you start

1. **Language.** Set the phone's language **before** you open the app for the first time. The app reads the language when it starts, so after any change, close the app fully (swipe it away) and open it again.
   - Android: Settings → System → Languages → put Azərbaycan or 日本語 first.
   - iPhone: Settings → General → Language & Region → add the language and put it first.
2. **Text size for 200% (run B, and section 5).**
   - Android 14 or later: Settings → Display → Display size and text → Font size → largest (200%). On older Android the largest size is smaller: write the largest you could reach in the notes form.
   - iPhone: Settings → Accessibility → Display & Text Size → Larger Text → turn on Larger Accessibility Sizes → the second accessibility size is about 200%. Going larger is fine: the app stops growing text at 200%.
3. **Health.** On Android, allow Health Connect when the app asks, if you have it. If you don't, the app still works; you type sleep yourself. Write which one you had in the form (the check-in time depends on it).
4. **Starting again.** To run onboarding a second time on the same phone: Me → Privacy and data → Delete my account. The app deletes everything on the phone and goes back to the welcome screen (Malik also checks this in the smoke run). (Or uninstall and ask Sulaman to install again.)
5. **A stopwatch.** Use another phone's stopwatch, or ask someone to time you.

## 4. The path

Day 1 is the day you install. On day 1 do steps 1, 2, 5, 4a and 6, in that order (step 5 before your first daily check-in, so some areas are still not added). Do step 3 every day from the first day the check-in is open on Home, and step 4b on the first morning after day 1.

Things to watch on **every** screen (write a note whenever one fails):
- **One main button** per screen, and it is clear what to tap next.
- **Nothing is cut off**, nothing overlaps, and buttons never cover text. Every tap target is easy to hit (about a fingertip, 48 pt).
- **Kind words.** No blame, no guilt, no "missed", "failed", "streak", "error". No exclamation marks in praise.
- **No red** for scores or areas, and colour never carries meaning alone: there are always words too.
- **Missing is not bad.** Something you didn't answer shows "—" or "Not added yet", **never 0**, and never a warning.
- **No sliders.** Numbers use + and − steppers, buttons or the number keys.
- **Language** (runs C and D): the meaning is right; the words are the ones a 40-70 year old would use; Azerbaijani long words wrap without breaking the layout; Japanese lines don't break in the middle of a word and no line starts with 。 or 、.

### Step 1. Onboarding

**Do:** open the app and go through the steps. Answer most screens. To reach the building state in step 2, **tap Skip on "4 quick questions" and on the first check-in**.

The screens, in order: welcome (with "What do you want to stay healthy for?") → "What would you most like to improve?" → health data consent ("Your health data belongs to you") → "Check your details" → tobacco → alcohol → "4 quick questions" → first check-in → your first score → "Your rhythm" → "Your information is on this phone".

**Look for:**
- "Step 1 of 9" and "Step 2 of 9" are written out on the first two screens only. The bar shows progress on the rest.
- Every question screen has Skip. The consent screen has "Continue without agreeing" instead.
- "Why we ask" opens a short, calm reason on the tobacco and alcohol screens.
- "Check your details": birth year, height and weight are typed with the number keys, in kg or lb and cm or feet and inches. Nothing you typed gets lost or changes by itself.
- "Your rhythm": the check-in time, the review day, app lock and the reminder question are clear.
- "Your information is on this phone": the screen says that signing in isn't ready, that we don't have a copy, and that we can't get your information back if you delete the app or lose the phone. Tap "Continue". Home should open. Write a note if it gets stuck or if anything on it frightens you.
- Write roughly how many minutes onboarding took.

**Variation (one tester only):** on the consent screen tap "Continue without agreeing". You should see 6 steps, not 9, and at the end "Turn on health information to see your score", with no score, no ring and no number.

### Step 2. The building state

**Where:** the first score screen at the end of onboarding, then Home.

**Look for:**
- First score screen: a ring of small segments, "X of 11", "Building your score", and "Add N more areas to see your number. Areas you haven't added don't lower your score." **No number out of 100** while fewer than 6 areas are measured.
- If you see a number instead, that is not a bug by itself: write which screens you answered and skipped.
- "Your first step this week" with "Make it my focus" (main button) and "Choose later". **Tap "Make it my focus"** (step 4 needs a focus). If there is no first step, pick one later on Home: "This week's focus" → "Choose a focus".
- Home: the score card shows the segmented ring with "X" and "of 11" inside, and "Building your score · your check-ins and weekly review can add areas". No trend, no "higher" or "lower".
- With the screen reader on (TalkBack or VoiceOver), the score card says the score is not shown yet, how many areas are measured and how many to add.

### Step 3. The daily check-in, timed (under 20 seconds)

**When:** every day, from the first day Home shows "Start check-in". If you answered the check-in during onboarding, day 1's check-in is already done, so start on day 2.

**Do:** start the stopwatch as you tap **Start check-in** on Home. Answer every card. Stop it when "All done for today. See you tomorrow." appears. Write the seconds, the number of cards (the footer shows "X of Y answered") and whether Health was connected.

**Look for:**
- **Under 20 seconds** on most days, once you know the cards. Write a note for any day over 20 seconds, with the card that took longest.
- One card at a time comes to the top after you answer. Nothing jumps under your finger.
- "Need help?" is on the mood card's first row, whatever face you pick.
- The drinks card shows only if you said you drink. The smoke-free card shows only once a quit plan has started (from its quit date).
- Tapping Done with nothing answered shows "Answer any question to save it, or close to come back later." Done is never greyed out.
- Close with "Close" halfway: your answers are kept when you open it again.
- After Done, Home's check-in row says "Done". Opening it again shows "You can change these until tomorrow morning." (or a time, in the morning).

### Step 4. Focus: Done today and Undo

**Rule being tested (team decision T-SP1):** Undo works only on the check-in day the tap was made. A check-in day runs from 04:00 to 03:59 the next morning. There is no next-morning Undo for last night's tap. "Done yesterday" shows only in the morning, from 04:00 to 11:59.

**Where:** Home → the "This week's focus" card → focus detail.

**4a. Day 1 (any time):**
1. Focus detail shows the area, the action, a bar, and "0 of N days · starts today".
2. Tap **Done today**. Expect "Counted for today" with a tick, an **Undo** link, and the progress line goes up by one. With a screen reader on you hear "Counted." and the new progress.
3. Tap **Undo**. Expect "Done today" back and the progress line down by one. With a screen reader on you hear "Not counted." and the progress.
4. Tap **Done today** again and leave it counted.
5. Go back to Home: the focus card shows the same number of days as focus detail.

**4b. The next morning, before 12:00:**
1. Open focus detail. Yesterday's tap stays counted, and there is **no Undo for yesterday**. That is correct (T-SP1).
2. If yesterday is **not** counted (at least one tester should skip 4a step 4 on purpose, so day 1 ends not counted): a **Done yesterday** button shows under today's. Tap it. Expect "Counted for yesterday" and an Undo for it. Undo works now, because you tapped it today.
3. **After 12:00**, close focus detail and open it again (the screen works out the time when it opens). The screen hides yesterday's row after 12:00 once reopened. If you still see an Undo for yesterday after 12:00, note it as "annoying"; Hirao's 12:00 cap (due 15 Dec) moves this rule into storage.

**Look for:** no "missed", "streak", "goal" or praise; the tick has words next to it; Undo is easy to hit at 200%; nothing changes under your finger. The screen hides yesterday's row after 12:00 once reopened. If you still see an Undo for yesterday after 12:00, note it as "annoying"; Hirao's 12:00 cap (due 15 Dec) moves this rule into storage.

### Step 5. Areas to add

In builds from 26 December 2026 you can add an area you skipped, with one short answer. This step checks the way in, one answer, and that missing areas are shown kindly. In an older build the list doesn't open; write the build in your note and do only points 1 and 6.

**Do and look for:**
1. Home → "Your areas": areas you haven't added show **"—"**, never 0. With a screen reader on, each says "{area}, not added yet".
2. Tap the score card while it is in the building state. "Areas to add" opens, with "X of 11 areas measured." The first area has the only filled button; the others are rows. Under "Filling in over time" are the areas that come from your check-ins. "How it works" under the score card opens "How your score works".
3. Tap **Family and friends** and choose an answer. It saves on the tap and you are back on the list, without that area.
4. Go back to Home and scroll to the end. If the "Areas to add" card is there, it shows one area with a button and "Not now". Tap **Not now**: the next area shows, or the card goes away. The number left stays the same.
5. Open an area that still has "—" from "Your areas". It says "Not added yet" and "Areas you haven't added don't lower your score.", with one line on how to add it. Purpose, Body, Smoke-free, Alcohol and Fitness and strength have **Add now**: tap it on one of them, then Back. You are on the area again, and nothing changed. Food has "Answer the food question in today's check-in." and a button that opens the check-in. On other days before 12:00 the button can be missing, with a line that says when the question comes back; that is right.
6. Nothing on these screens says "missing", "incomplete" or "low", and nothing is red. Nothing opens "This part isn't built yet".

### Step 6. Need help

**Do not** type words about self-harm anywhere to test the automatic sheet. Malik tests that separately, by hand. **Do not** call the emergency number or a crisis line. "Call" opens the phone's dialer with the number filled in: check the number is shown, then close the dialer without calling.

**Do:** open Need help from three places: Me → **Need help?** (the first row); the check-in's mood card → **Need help?**; and, if you turned on app lock, the lock screen → **Need help?**.

**What this build shows.** Home-test build: no banner and no crisis lines. That is expected, because none is verified yet. In-room build only: a banner, "Helpline list not verified. Development build only.", above draft lines (section 8).

AZ, JP and the other listed countries show "If you're in danger now, call {number}." with Call (Japan also shows 110), then "Talk to someone you trust", then "Find a helpline in your country". "Call your local emergency number." and "In many countries this is 112." appear only for an unlisted country or "Another country". What you see depends on the country (your phone's region, or the one you pick with "Change country"):

| Country | What you should see, top to bottom |
|---|---|
| Azerbaijan | "If you're in danger now, call 112." and a Call 112 button; "Talk to someone you trust"; "Find a helpline in your country" |
| Japan | "If you're in danger now, call 119." with Call 119, and a second button, Call 110 (police); "Talk to someone you trust"; "Find a helpline in your country" |
| The other countries in the list (United States, United Kingdom, Ireland, Canada, Australia, India) | That country's emergency number with a Call button; "Talk to someone you trust"; "Find a helpline in your country" |
| Any other country, or "Another country" | "Call your local emergency number." and "In many countries this is 112."; a Call 112 button; "Find a helpline in your country"; "Talk to someone you trust". With "Another country" chosen, a line on top: "You chose another country, so this page shows general help." |

**Look for:**
- The title "You don't have to go through this alone", then the blocks in the table above for your country. **No** "Talk to someone" heading with empty space under it, and no banner. A banner or a crisis-line card in the home-test build is "blocks".
- The emergency number is right for the country. Write "blocks" for any wrong number.
- "Find a helpline in your country" opens findahelpline.com in your browser (the line under it says so).
- "Talk to someone you trust" with "Message someone you trust". It opens the phone's share sheet with "Can you call me when you have a moment?", which you can edit. The app sends nothing itself. Don't send it.
- "Change country": pick Azerbaijan, Japan and "Another country" in turn and check each against the table; then choose "Use my phone's region" to go back. The page changes, with no error tone.
- The footer: "Hale is not a medical or emergency service."
- It opens quickly, also in airplane mode. No mood question, no score, no ads, nothing asked of you.
- At 200%: numbers stay on one line, and every button can be reached by scrolling.
- Closing it brings you back to where you were, with nothing lost (for example your check-in answers).

**Any problem in this step is "blocks".** Tell Malik the same day.

## 5. The 200% checks (runs C and D, after the default-size run)

Set 200% (section 3) and look again at these screens. They have the longest text:
1. The health data consent screen, with "Read more" open.
2. The first score screen in the building state (Delete my account and go through onboarding again if you need it).
3. Home: the score card, the check-in row, the focus card.
4. The check-in: the sleep card, the mood card with "Need help?", the footer with Done.
5. Focus detail with "Counted for today" and Undo.
6. Need help, with "Change country".

On each: nothing cut off, nothing overlapping, the main button visible or reachable by scrolling, and the footer never covers the last line of text.

## 6. Known gaps: no need to report

- The Family tab and the paywall are not built, and nothing leads to them. If you see "This part isn't built yet" anywhere, write a note.
- Me → "Connected data" and "Check settings" (on Home and in Activity) are only in builds with Connected data (27 December 2026 or later), and the list "Areas to add" only in builds from 26 December 2026. In an older build they are missing; that is expected.
- The day of the weekly review can be changed in Me → Notifications only in builds with RF-210 R3. Builds from before 26 December 2026 have no reminder settings in Me at all.
- The crisis lines are not checked yet. The home-test build hides them; the in-room build shows them under a banner.
- "Snap or say a meal" does not show in the home-test build. It is tried in the room (section 8).
- No developer links in Me (such as the health data check). That is expected in this build.
- Two lines say something not yet true; fixes are planned this sprint: "At most 1 gentle reminder a day" on "Your rhythm" (RF-10) and "voice recordings" in the AI reading consent (RF-05).
- No sign-in and no backup (the home-test build runs on the phone only).

Anything else, including AZ and JA wording you are unsure about, goes in the notes form.

## 7. After the run

- Fill in one notes form entry per problem, the same day (section 4 step numbers, for example "4b.3").
- Also send one line per day from step 3: date, seconds, number of cards, Health on or off.
- Malik collects the notes with Halimat at the end of each day. Kataoka turns beta blockers into register rows (T-SP8) by 18 Dec.

## 8. In-room session (in-room build, about 30 minutes, with Malik's Snap and banner checks)

**Where and who:** in the room on 14 Dec, on one or two team phones running the **in-room build** (a debug build connected to Metro on Sulaman's laptop). Sulaman or Malik drives the setup; testers take turns. Use the same [notes form](internal-test-notes-form.md), and write "in-room" next to the step number. This build has things the home-test build doesn't: the fake AI service, the unverified crisis lines with their banner, and the developer links.

**Snap or say (fake AI):**
1. Home → **Snap or say a meal**. If the app asks to turn on AI reading first, read the consent screen and turn it on (the fake service never leaves the phone). Take a photo of a meal or an object, never a person, a face or a document (the fake service doesn't look at it). Do not pick a personal photo from the gallery. Expect a confirm sheet with made-up foods. Change one food, then save. Expect "Saved to today." and the food card in today's check-in reflects it.
2. Start Snap from the food card inside the check-in. After saving, the toast shows on the check-in sheet, above the Done footer, not hidden under it.
3. Turn on airplane mode and open Snap. Expect "Needs internet" and "Photo and voice logging need internet. You can still choose the foods." No error words, and choosing foods still works.
4. **Do not** type or say words about self-harm in "Type it" or by voice. Malik tests the automatic sheet separately.

**Look for:** one main button at a time; the made-up foods are easy to change or remove; nothing is saved until you confirm; at 200% the confirm sheet scrolls and its buttons stay reachable.

**Need help with the unverified banner:**
1. Me → **Need help?**. Expect a banner at the top: "Helpline list not verified. Development build only."
2. For countries that have draft crisis lines (Japan, United States, United Kingdom, Ireland, Canada, Australia and India; Azerbaijan has none yet), pick one with "Change country". The "Talk to someone" heading shows cards with the service name, hours, cost and Call, Text or Chat buttons. **Do not call, text or chat.** Check only that the cards read clearly, that the hours make sense, and that at 200% the numbers stay on one line.
3. Compare with the home-test build: the banner and the cards must appear **only** in the in-room build. If the home-test build ever shows them, that is "blocks".
