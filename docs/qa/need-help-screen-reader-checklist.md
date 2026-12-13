# Need help: VoiceOver and TalkBack focus checklist (manual, real device)

| | |
|---|---|
| Owner | Malik (QA), 4 Dec 2026, round 25. To run on a real iPhone and a real Android phone when the first internal build exists (simulators are a fallback: VoiceOver on the iOS simulator is not reliable for timing) |
| Covers | [need-help.md](../design/need-help.md) 3.1 "Read once, never switch under a thumb", 6 (Screen reader row), T14 (e); PR #177 held focus: `apps/mobile/src/hooks/useHeldFocus.ts`, used in `apps/mobile/src/components/NeedHelpScreen/NeedHelpScreen.tsx` (hold `needHelpFocusHoldMs` = 300 ms); the automatic sheet (round 25, [self-harm sheet plan](self-harm-sheet-test-plan.md) SH-W5) |
| Automated already | `apps/mobile/src/needHelpFocus.test.tsx` (RNTL): what is drawn at once, when `setAccessibilityFocus` is called, the 300 ms cap. This checklist is what a test renderer can't see: what the screen reader actually says and where its cursor really lands |

## How the hold works (what to look for)

- When the saved country is already in memory (`savedCountryNow()` is not `undefined`), focus goes to the title at once.
- When it isn't (first moment after a cold start), the whole screen is drawn at once but hidden from the screen reader (`accessibilityElementsHidden` on iOS, `importantForAccessibility="no-hide-descendants"` on Android) until the read settles or 300 ms pass, whichever is first. Then focus moves to the title (the header around `needHelp.title`).
- The country never switches during the open; a late read is used from the next open.

## Set-up

1. Phones: one iPhone (oldest supported iOS we have), one mid-range Android (Pixel-class and, if available, a low-end one). Note model, OS, build number.
2. Dev build with the read-delay switch (need-help T14 e: "add a delay to the storage read") and the dev-only read timing log from #177 (`withSavedCountryReadTiming`).
3. Settings to cover: VoiceOver / TalkBack on; speech rate default; text size default and 200%; reduced motion on and off; app language EN, then AZ and JA (drafts) once on the build.
4. Record each row: pass / fail, what was spoken (word for word), time noted, screen recording with audio for any fail.

## A. Normal open (saved country already in memory)

| # | Step | Expected |
|---|---|---|
| A1 | Me → "Need help?" (double tap) | First thing spoken is the title "You don't have to go through this alone, heading". Not the close button, not the debug banner, not "Me" from the previous screen |
| A2 | Swipe right through the screen | Order: title → emergency text ("If you're in danger now, call 1 1 2." digits read one by one) → "Call 1 1 2, button" → "Talk to someone, heading" → each card as one group (name, what it is, hours, language) then its buttons → "Talk to someone you trust" → its button → footer → "Change country" (need-help 6) |
| A3 | Swipe left from the title | Close button "Close, button" (and on a debug build the "Crisis list not verified" banner); never stuck, never skips to the tab bar |
| A4 | Open from the Mood area, the check-in Mood card, Help and contact, and the app-lock screen (locked) | A1 holds from each entry |
| A5 | Numbers | Every number read digit by digit (`spokenDigits`), in the emergency text, the Call button, each card and the no-calls big number |
| A6 | Japan (JP) list, EN UI | Cards say "In Japanese"; Navi Dial cards say "Call charges apply"; 119 digit by digit |
| A7 | "Another country" saved (`ZZ`) | After the title: "You chose another country, so this page shows general help." then the fallback lines, "Call 1 1 2", directory button with its hint "Opens findahelpline.com in your browser.", then "Change country" and "Use my phone's region" links directly under it |
| A8 | Change country → pick Japan | Focus lands somewhere sensible on the new list (title or first row), never on a view that disappeared; nothing read twice; the old country is not read |

## B. Held focus (#177): cold start, read not yet in memory

| # | Step | Expected |
|---|---|---|
| B1 | Kill the app. Dev delay 0. Cold start, open Need help as fast as possible (Me tab) | Title read first. Check the timing log: if the read finished under 30 ms the hold may not be noticeable; that is fine |
| B2 | Dev delay 150 ms. Cold start, open at once | A short silence (under 300 ms), then the title. During the silence the screen reader says nothing from this screen and nothing from the screen behind it. The Call button is **visible** at once (sighted check) |
| B3 | Dev delay 2,000 ms. Cold start, open at once | Focus and the title arrive at about 300 ms, not 2 s. The country shown at once is the phone-region one and stays for this open; after the 2 s, nothing jumps or is read again |
| B4 | B3, then close and reopen | The saved country now shows; title read first, no hold |
| B5 | Dev: make the read fail (corrupt the stored key) and cold start | Focus at once or within 300 ms; region list (or the fallback when the region is unknown); no error read out (need-help 6) |
| B6 | During the hold (B3), try to touch-explore the Call button with one finger | **Record what happens.** Expected per spec: nothing is announced for up to 300 ms, then normal. Flag for Sulaman and Halimat if a VoiceOver user can't press Call at all in that window, or if TalkBack reads the previous screen instead. (A sighted tap on Call with the reader off must always work at once: T14 e) |
| B7 | During the hold, a two-finger swipe down (VoiceOver read all) / TalkBack "Read from top" | Starts on this screen's title once the hold ends; never reads the hidden content twice |
| B8 | Close the screen during the hold (sighted tap on ✕ with the reader off, or the Android back button with TalkBack on) | Screen closes; no focus call lands on the next screen afterwards (the hook cancels its timer); no crash |
| B9 | Open, close, open again quickly within 300 ms after a cold start | Each open behaves as B2/B3; no focus jumping to a closed screen |
| B10 | Reduced motion on and 200% text | Same as B2-B3; the title may wrap; focus still on the whole title, read once |
| B11 | Android: the hold uses `no-hide-descendants` on the screen root | After the hold, every element is reachable by swiping (nothing stays hidden). Check the Call button and the last link specifically |
| B12 | iOS: the hold uses `accessibilityElementsHidden` | After the hold, the rotor (Headings) lists the title and the section headings |

## C. Automatic sheet (self-harm sheet, once built)

| # | Step | Expected |
|---|---|---|
| C1 | "Type it" with a phrase from the draft list, reader on | First spoken: the extra line "If things feel very hard right now, you can talk to someone. Your log will be here when you're ready.", then the title (the line, then the title: need-help spec 4.3.1). Nothing like "alert" or a sound |
| C2 | Swipe to the end | "Back to my log, button" is the last item and is always reachable; with 200% text it stays on screen without scrolling |
| C3 | Double tap "Back to my log" | Back to my log → Say it: focus on the voice field, text kept and editable; Type it or an edited item name: focus on "Add an item, button"; the items read as before the sheet |
| C4 | Escape gesture (VoiceOver two-finger Z; Android back) | Same as "Back to my log" (record if different; flag if the log is lost) |
| C5 | Cold start, then immediately a typed log that matches (sheet opens during the read) | Held-focus rules (B2-B3) apply to the sheet too; the extra line is the first thing read after the hold |
| C6 | Onboarding screen 1 "Something else" match | First spoken: the line agreed in the self-harm plan SF2; back returns focus to the text field with the text kept |
| C7 | Close the sheet with the reader on (Back to my log, ✕, escape gesture or Android Back) | Focus is never left on nothing or on a hidden view (one-frame delay, iOS and Android) |

## D. Every run

- No red, no warning icon, no vibration or sound when the screen or the sheet opens.
- Every tap target 48 pt or more (close, Call, card buttons, links).
- Nothing read out as a raw key (`help.title`) or with an empty placeholder (`Use my phone's region ()`).
- AZ and JA: the screen reader voice switches to the right language for the text (the app sets the language; record if it reads AZ with an English or Turkish voice).

Record the run as `docs/qa/need-help-screen-reader-run-YYYY-MM-DD.md` with the phone, OS, build and the result of each row.
