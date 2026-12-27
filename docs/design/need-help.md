# Need help?

| | |
|---|---|
| Status | Draft 0.5, 3 Dec 2026: "Another country" remembered as `ZZ`, saved country read once at app start, country picker, three new strings and T14 steps (3.1, 6, 7.1, 8). Draft 0.4, 29 Nov 2026. English wording approved by Dr. Fatima (section 7.1); H1, H2, H3 (EN), H4, H5 decided; Azerbaijan fallback screen and the verification steps for its candidate lines added (5.1, 5.2). Team decisions of 30 Nov in section 11 (saved country choice; unverified lines never in production). **Still needs the mental-health advisor's sign-off, native review of AZ and JA, and a human check of every number before build.** Review notes: [crisis and paywall review](../compliance/crisis-and-paywall-review.md) |
| Owner | Halimat (layout, states), Dr. Fatima (wording, trigger rules, crisis lines) |
| Related | [PRD F13](../product/prd.md), [compliance 2.2 and 6.1](../compliance/compliance.md#61-mental-health-and-crisis), [glossary G44](../process/glossary.md#6-navigation-and-screens), [string inventory 364-368](../localisation/string-inventory.md), [daily check-in](daily-check-in.md), [wireframes](wireframes/paywall-help-permissions.html) |

**Purpose:** a calm, always-reachable place to find someone to talk to now. It is not a mood feature, not an assessment and not a medical service.

## 1. Rules that can't be broken

1. **Opens automatically only on explicit self-harm language** that the user typed or said (section 4). Nothing else ever opens it: not a mood face (even "Very low"), not a mood trend, not WHO-5 or any questionnaire score, not voice tone, not how fast someone types, not time of day, not days away from the app (compliance 2.2 rules 4 and 5, 6.1).
2. **Always reachable by hand** from Mood, the check-in Mood card, Me and the app-lock screen (section 2).
3. **Works offline and without signing in.** Numbers and text ship with the app and are cached; calling uses the phone's dialler.
4. **Nothing is sent anywhere.** No buddy, family member, server or advisor is told that the screen opened. No notification follows it. No follow-up questions.
5. **Calm, not alarming.** No red, no warning icons, no sirens, no flashing. The emergency button uses the normal primary style.
6. **Every number is verified** by the mental-health advisor before it ships, and re-checked every 3 months (compliance 6.1). Until then, every number below is marked **(verify)** and the build shows a debug banner "Crisis list not verified" in non-production builds. **Production builds never show an unverified line** (team decision, 30 Nov, section 11).

## 2. How to reach it

| From | Where | Label |
|---|---|---|
| **Me tab** | Row 2, directly under the name and plan, above Profile. At 200% text it stays on Me's first screen. Icon: a simple open hand or speech bubble (not a cross, heart monitor or siren) | "Need help?" (G44) |
| Me → [Help and contact](other-screens.md#help-and-contact-1f-26-dec-2026-halimat) | First row on that screen, directly under the text about emails | "Need help?" |
| Mood area detail | Top of the screen, under the title, before any mood content | "Need help?" |
| Daily check-in, Mood card | Link on the same row as "What's affecting it?", always visible, never depends on the face chosen | "Need help?" |
| Weekly review, WHO-5 steps | Small link under the question, the same on every answer | "Need help?" |
| App-lock screen | Text link under the unlock button, so a locked-out user can still reach it. It opens the screen without unlocking; the screen holds no personal data | "Need help?" |
| [Account mismatch screen](other-screens.md#3-this-phone-has-information-from-another-account-mismatch) (RF-126) | Text link directly under the title, in every state except checking and working. The app's other screens are closed then, so this is the only way in | "Need help?" |
| "Hale can't open right now" (RF-126; title: Dr. Fatima, 22 Dec 2026) | Text link fixed at the bottom, at every text size (RF-135). Works without the database | "Need help?" |
| Checking cover, while the app starts or checks again (RF-135) | The same link in the same place, after 1 second. Works without the database | "Need help?" |
| Automatically | Section 4 | — |

The label is always "Need help?" in English, "Kömək lazımdır?" in Azerbaijani and 「困ったときは」 in Japanese (G44; all proposed). Never "Crisis", "SOS" or "Emergency" as the entry label.

## 3. Screen layout

A pushed screen (from a link) or a full-height sheet (automatic, section 4). One column, no tabs, no scrolling needed for items 1-3 at default text on 360 x 800.

1. **Top bar:** "‹ Back", the chevron alone from 150% (pushed; look part 5), or close ✕ (sheet), 48 x 48 pt. The `need-help` route counts as pushed, even though it opens as a full-screen modal.
2. **Title:** "You don't have to go through this alone" (string 364). AZ "Bununla tək üzləşməli deyilsiniz"; JA 「ひとりで抱え込まなくて大丈夫です」 (proposed, G44 notes).
3. **Emergency block:**
   - Text: "If you're in danger now, call {number}." (string 365, fixed English)
   - Primary button, full width, 56 pt: "Call {number}" (opens the dialler with the number filled; the user still presses call).
4. **Talk to someone** (section heading; not "now", because some lines have set hours). Up to 3 crisis-line cards for the user's country (section 5). Each card:
   - Name of the service (as the service writes it, not translated).
   - One line on what it is, taken from the verified config entry, for example "Free, confidential support by phone" or "Call or text". The word "free" appears only if the config entry says the call is free; Japanese Navi Dial (0570) numbers charge, so their card says "Call charges apply" instead.
   - Hours ("Open 24 hours" or "10:00-22:00"), and the language if it is not the app language ("In Japanese").
   - Buttons: "Call" (secondary, 48 pt) and, where the service offers it, "Text" or "Chat online". The phone number is shown as text on the card too, so it can be read out or copied.
5. **Talk to someone you trust** (string 366):
   - Secondary button: "Message someone you trust". It opens the phone's share sheet with an editable message, "Can you call me when you have a moment?". The app sends nothing; the user picks the person and the app.
   - **Exception, iPhone only: Need help? opened inside the app lock or inside "Hale can't open right now" (and the checking cover, RF-135).** The share sheet would open behind the cover, so the button opens Messages with the same editable text and no recipient. The label doesn't change. The app sends nothing. Coming back from Messages, Need help? is still open at the same place.
     - **If Messages can't open:** one line, "Messages didn't open. Try calling someone you trust, or use another messaging app." (signed by Dr. Fatima, 22 Dec), directly under the button, in the same block. 17 pt body text, no icon, no red, no pop-up. If it would be below the screen edge, the screen scrolls just enough to show it.
     - **How long:** no timer. It stays until the button is tapped again or Need help? closes. A new tap removes it; if that fails too, it comes back.
     - **Screen reader:** announced once each time it appears. Focus stays on the button, and the line is next in reading order.
     - **Nothing else changes:** the Call buttons stay, also when the phone can't open Messages. On a device that can't call, the button still tries Messages.
     - Test ID: `needHelp.trust.failed`.
   - Wording note: this is not limited to buddies, because someone may have no buddies in the app (string 367 changes from "Message a buddy" to this).
6. **Small text** (15 pt, never smaller): "Hale is not a medical or emergency service." (string 368)

What the screen does **not** have: a mood question, the score, tips, articles, breathing exercises, or a "How are you feeling?" follow-up.

**H5 decided (Dr. Fatima, 29 Nov): no breathing exercise on this screen in v1.** I agree with Halimat. The screen has one job, which is to connect the person with another human. A self-help exercise placed next to the crisis lines can come across as "try this instead of calling", and it delays reaching help. It also moves the screen towards something that looks like an intervention, which we want to keep out of the product (compliance 2.2 rule 6). The 2-minute breathing button stays where it is, in the quit plan (Craving help, G56). If the mental-health advisor later wants a grounding step, it belongs on a separate screen with its own review, never in place of or above the call buttons.

### 3.1 Which country's list

- Country comes from the **phone's region setting**, then the SIM country if the region is not set. Not from the app language: an Azerbaijani speaker living in Germany needs German services.
- If the app language and country differ, the card shows the service's language ("In German").
- Country not in our list, or unknown: the emergency block says "Call your local emergency number." plus one line, "In many countries this is 112.", and the button reads "Call 112" and dials 112 (112 is routed to emergency services on most mobile networks worldwide, **(verify for the countries where most fallback users are)**). The "Talk to someone" section is replaced by a secondary button **"Find a helpline in your country"** with the line "Opens findahelpline.com in your browser." under it.
- **Directory (H4 decided, pending the advisor):** [Find A Helpline](https://findahelpline.com/) (run by ThroughLine, partnered with IASP, which describes it as a global directory of verified helplines; free to use). Open `https://findahelpline.com/countries/{iso2}` when the country is known, otherwise the home page. It opens in the system browser, not an in-app web view, with no extra parameters, so no app or user identifier goes to the site. Re-check that the link still works at every 3-monthly crisis-list review.
- A "Change country" text link at the bottom lets the user see another country's list (for someone travelling, or helping a parent abroad). **The chosen country is saved on the phone and used every time the screen opens, until the user changes it again** (team decision, 30 Nov; section 11). "Change country" then also offers "Use my phone's region" to go back to automatic. The choice is a local setting only: it is not synced, not sent to the server and not counted in any metric.

**The country picker** (opened from "Change country"): a plain list, 48 pt rows, no search needed for v1. From the top:
1. "Use my phone's region ({country})" (`help.country.useRegion`). If the phone's region is unknown, the row reads "Use my phone's region" with no brackets. Choosing it clears the saved choice.
2. The covered countries (section 5), by name in the app language.
3. "Another country" (`help.country.other`), last.

**"Another country" is remembered** (founder decision, 3 Dec 2026). It is saved like any other choice and every later open, manual or automatic, shows the 3.1 fallback until the person picks a country or "Use my phone's region". The fallback then adds one line above the emergency block: **"You chose another country, so this page shows general help."** (`help.country.otherShowing`). "Change country" and "Use my phone's region" sit directly under the directory button on this screen (not only at the bottom), each a 48 pt text link, so getting back to a country list is one tap and needs no scrolling at default text on 360 x 800.

**Storage note:** the saved choice is one local value: an ISO 3166-1 alpha-2 code for a covered country (for example `JP`, `AZ`), the value **`ZZ`** for "Another country" (`ZZ` is the ISO user-assigned code for "unknown or unspecified", so it can never clash with a real country), or nothing when the user follows the phone's region. It is not synced, not stored in `user_settings` on the server and sends no event. It **is** included in the user's own data export as `phone.settings.needHelpCountry`: the two-letter code, `"ZZ"` for "Another country", or `null` for "Use my phone's region" (architecture 5.4.2, item 8a, Hirao's EF4 decision).

**Which list is shown, in order (the screen is never blank):**
1. Saved choice: a country code shows that country; `ZZ` shows the 3.1 fallback with the `otherShowing` line.
2. No saved choice, or the saved value can't be read (storage error, unknown code): the phone's region, then the SIM country (as above; already in this section before 3 Dec, but not built yet, as Expo has no API for it, see the TODO in `needHelpServices.ts`).
3. Neither known: the 3.1 fallback (without the `otherShowing` line, because the user didn't choose it).

**Read once, never switch under a thumb.** The saved country is read once when the app starts and kept in memory. The screen uses that value straight away, so it never opens on one country and then jumps to another while it loads, and the "Call" button never changes its number while someone is reaching for it. **The Call button never waits.** If the read hasn't finished when the screen opens (only possible in the first moment after a cold start), the screen is drawn at once, emergency block and Call button included, using step 2 (phone region, else the 3.1 fallback). Only the screen-reader focus and announcement may wait, for up to 300 ms, so that the first thing read out matches what stays on screen. If the saved value arrives later, it is used from the next open; the country does not switch during this open. If the person presses a call button, the call goes to the number shown on the button at that moment. A new choice in "Change country" updates the screen at once and is written to the phone in the background; if that write fails, the choice still applies until the app is closed.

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

**English draft list, matching rules and test set (4 Dec 2026, DRAFT until the mental-health advisor reviews): [self-harm-phrases-draft-2026-12-04.md](../compliance/self-harm-phrases-draft-2026-12-04.md).**

- **On the phone**, against a phrase list per language (EN, AZ, JA and **RU**) written by Dr. Fatima and the mental-health advisor with the native reviewers. Explicit statements only ("I want to kill myself", "I want to end my life", 「死にたい」, "özümü öldürmək istəyirəm"; all **(verify)**).
- **Russian (decision 66, founder, 5 Dec 2026):** a short list of explicit Russian phrases, for people who write or speak in Russian (common among people aged 40-70 in Azerbaijan). Russian is **only recognised in the check, never shown**: the app's interface stays EN, AZ and JA, and the sheet opens in the app language. All lists are checked on every input, whatever the app language, because people type in a language other than the app's. Same release gate as AZ and JA: the list is a draft until a native Russian reviewer and the mental-health advisor have checked it, the release check fails while it is a draft, and the H2 test set and thresholds (4.4) apply to Russian too, with Russian idioms and near-misses. Draft: `docs/compliance/self-harm-phrases-ru-draft-2026-12-05.md` (Dr. Fatima). Matcher: Hirao (architecture 7.5), Sulaman; tests: Malik.
- **Idioms must not trigger it.** The list is tested against common idioms in each language: "this cake is killing me", "I'm dying for a coffee", 「死ぬほど美味しい」 ("delicious enough to die for"), 「疲れて死にそう」 ("dead tired"), and AZ equivalents. Native reviewers own this part.
- Works offline. The AI vendor is not used for this check, and no extra field is added to the AI output (compliance 5 limits AI output to fixed fields). If the team later wants AI help with detection, that's a new safety review.
- **H1 decided (Dr. Fatima, 29 Nov): on the phone only. No server matching.** Reasons: (1) the server would have to receive or keep the text or a hit flag, which creates a sensitive record about self-harm that the rest of this spec avoids (4.4); (2) it would not work offline (rule 3); (3) a server hit arrives after the moment has passed, so it can't open the sheet when it matters; (4) a server-side flag invites "follow-up" features such as alerts or outreach that we deliberately don't offer. The phrase list ships with the app and updates with app releases or a signed config update.

### 4.3 What the user sees

1. The voice or typed log finishes as normal. The check runs on the final text, on the phone, before anything else happens with it: before the confirm sheet, and for voice **before the AI read**. Partial text is never checked or sent. **On a match nothing is sent** (Dr. Fatima SF1, [rulings 2](../compliance/self-harm-sheet-rulings-2026-12-04.md)): `ai-extract` is not called, no free read is counted, nothing is queued for later (offline too).
2. On a match, a **full-height sheet** opens instead of the confirm sheet. It is the screen in section 3 with one extra line above the title:
   - **"If things feel very hard right now, you can talk to someone. Your log will be here when you're ready."** (EN approved by Dr. Fatima, 29 Nov; AZ and JA drafts in 7.1.)
   - Why this wording: it doesn't say we read, noticed or detected anything ("It sounds like…" in the earlier draft hinted that the app listens and judges). It doesn't assume the person is in crisis, which matters for false positives such as quoted lyrics. And it says straight away that the log isn't lost.
3. A secondary button at the bottom, always visible: **"Back to my log"**. It, ✕ and Android Back close the sheet and show the screen the person was on, with their text exactly as it was (Dr. Fatima SF1 rule 3). The user's food or drink log is never lost or blocked.
   - **Voice ("Say it"):** back to the voice screen with the text as it was, **still editable**. Nothing has been sent. If the person then taps Continue, the text is sent as it stands then, as a normal read: no flag, field, header or log line says a sheet opened (SF1 rule 4). "Choose foods" stays available.
   - **"Type it":** back to the log as it was (this route is local and never goes to the AI).
   - **Onboarding screen 1, "Something else":** not a log, so the sheet uses the answer wording in 4.3.1.
4. The sheet doesn't come back for the same log, even if the user edits the text ("Say it again" for the same log included, SF4). It can open again on a later, separate log.
5. Nothing else changes: no score change, no message on Home, no notification, no changed check-in.

### 4.3.1 Onboarding screen 1: the sheet over an answer, not a log (answers Malik's SF2, 4 Dec 2026)

Onboarding screen 1 "Something else" is the person's answer to "What do you want to stay healthy for?", not a log, so "Your log will be here" and "Back to my log" don't fit. The sheet is the same; only these two strings change:

| Slot | English | Key | Replaces |
|---|---|---|---|
| Line above the title | If things feel very hard right now, you can talk to someone. Your answer will be here when you're ready. | `help.auto.lineAnswer` **new** | `help.auto.line` |
| Secondary button at the bottom | Back to my answer | `help.auto.backAnswer` **new** | `help.auto.back` |

- **Status:** English from design, 4 Dec 2026. **Signed off by Dr. Fatima on 6 Dec 2026, unchanged** ([review sprint rulings 1](../compliance/review-sprint-rulings-2026-12-06.md#1-rf-07-the-onboarding-answer-sheet-english-signed), RF-07; HW and NR, pending the mental-health advisor like the rest of 7.1). Seima's AZ/JA drafts are batch 8 rows 6-7; Dr. Fatima checks them before the native reviewers. AZ hint for Seima: "Qeydiniz" becomes "Cavabınız"; JA 「記録」 becomes 「回答」 (her call).
- **Named "answer", not "onboarding",** so any future free-text field that is an answer rather than a log (4.1, "Any future free-text field") can reuse the pair.
- **Where it goes:** "Back to my answer", ✕ and Android Back close the sheet and show screen 1 with the "Something else" chip still selected and the text exactly as typed, editable. Screen-reader focus goes to the text field (checklist C6). The first thing read when the sheet opens is `help.auto.lineAnswer`.
- **Continue after that** goes to screen 2 with no sheet, even if the text was edited (item 4: the sheet doesn't come back for the same answer). The text is saved as typed (Dr. Fatima SF3).
- Test IDs unchanged: the sheet's back button keeps `help.auto.back` as its test ID in both versions; Malik's SH-O2 checks the label text.
- Build (Sulaman): `AutoHelpSheet` gets a `kind: 'log' | 'answer'` prop (default `'log'`); `WelcomeStep` passes `'answer'`.

### 4.4 What is stored

- The app keeps no separate copy of the words and no record that they matched. The person's own text stays only where it would be kept anyway: a voice text isn't sent on a match (SF1) and isn't stored after the log; the onboarding "why" is kept as typed, on the phone only (SF3). (Dr. Fatima's wording, [rulings 4](../compliance/self-harm-sheet-rulings-2026-12-04.md); the ruling file lands on her branch.)
- **No record that the automatic sheet opened**, on the phone or the server. Product metrics count only `help_screen_viewed` (neutral name, no source, no text), which also fires for manual opens, so nobody can tell an automatic open from a tap.
- **H2 decided (Dr. Fatima, 29 Nov): yes, measure misses and false triggers, from test data only.** Gunduz and the native reviewers build a labelled test set per language (at least 200 explicit statements, including spelling and transcription variants, and at least 300 idioms and near-misses). The release gate, which the advisor can change: 100% of the core explicit phrases match; no more than 2% of the idiom set triggers. Results go in the crisis-flow test record (compliance 6.1). Nothing is measured from real users' logs.

## 5. Crisis lines per market (all **verify**)

This is the draft content for the advisor to verify. It lives in one versioned config file (`crisisLines.v1`) with, for each entry: country, name, number, text or chat option, hours, languages, source URL, verified by, date checked. The app reads only verified entries in production builds.

Desk research by Dr. Fatima on **29 Nov 2026** from the services' own pages or government pages (sources and notes in the [review, section 2](../compliance/crisis-and-paywall-review.md#2-crisis-lines-desk-check-29-nov-2026)). Everything stays **(verify)** until the mental-health advisor or a named person has called or messaged each line, confirmed the hours and cost, and filled in "verified by" (the role, never the name) in `crisisLines.v1`.

| Country | Emergency button | Talk to someone (draft, max 3 cards, in this order) | Notes |
|---|---|---|---|
| Azerbaijan | 112 **(verify)**; 103 (ambulance) as a second, smaller button **(verify)** | **No verified adult crisis or emotional-support line found.** v1 shows no card. Candidates for the advisor to test by phone, not shown until verified: (a) "İnam" line of the Mental Health Centre, 012 566 50 61, reported as free and 24 hours in a **2017** news article only; (b) youth crisis line 510-66-36 (Initiative for Development, for ages 14-29, so it would fit our 18-29 users if labelled "For ages 18-29"). The Child Helpline 116 111 is for children and adolescents, so it is not shown | Until a line is verified, the exact screen is in **5.1** (112, then "Talk to someone you trust", then the directory link). How a candidate becomes verified: **5.2**. The screen never looks empty or broken |
| Japan | 119 (ambulance); 110 (police) as a second, smaller button **(verify)** | 1. よりそいホットライン 0120-279-338, 24 hours, free (from 050 IP phones 050-3655-0279) **(verify)**; 2. #いのちSOS 0120-061-338, 24 hours, free **(verify)**; 3. いのちの電話 0120-783-556, free, 16:00-21:00 daily and from 08:00 on the 10th of each month to 08:00 the next day **(verify)** | Source: MHLW まもろうよ こころ phone list. Use the free 0120 numbers. The Navi Dial numbers (いのちの電話 0570-783-556, 10:00-22:00; こころの健康相談統一ダイヤル 0570-064-556) charge per call and carrier free-call plans don't apply, so they are not shown in v1 |
| United States | 911 | 988 Suicide & Crisis Lifeline: call or text 988, chat at chat.988lifeline.org; 24/7, free; Spanish available **(verify)** | The service's own name contains "Suicide"; that's acceptable inside the card, never in our labels |
| United Kingdom | 999 (112 also works) | 1. Samaritans 116 123, 24 hours, free from any phone (Welsh line 0808 164 0123) **(verify)**; 2. Shout: text SHOUT to 85258, 24/7, free **(verify)** | Samaritans' own text service closed in 2020; don't add a Samaritans "Text" button |
| Ireland | 112 or 999 | 1. Samaritans 116 123, 24 hours, free **(verify)**; 2. Text About It: text HELLO to 50808, 24/7, free (HSE) **(verify)** | 50808 is not a Samaritans service; keep them as separate cards |
| Canada | 911 | 9-8-8 Suicide Crisis Helpline: call or text 9-8-8, 24/7, free, English and French **(verify)** | |
| Australia | 000 | Lifeline 13 11 14: call, text 0477 13 11 14, or chat online; 24/7 **(verify)** | Some third-party listings still show old, shorter text hours; use Lifeline's own page |
| India | 112 | Tele-MANAS 14416 or 1-800-891-4416, 24/7, free, about 20 languages **(verify)** | Government of India (MoHFW) service |
| EU countries and others | 112 where it applies, else the local number **(verify per country)** | Find A Helpline link (3.1) until the advisor adds countries | English is "global" (decision 13), so this fallback will be the most common case at first |

Dr. Fatima's country list from the 28 Nov report (AZ, JA, UK, US, Canada, Australia, Ireland, India) is the first batch.

### 5.1 Azerbaijan in v1: the fallback screen, exactly (Dr. Fatima, 29 Nov 2026)

Shown when the country (3.1) is Azerbaijan and `crisisLines.v1` has **no verified AZ line**. This is the production layout until a line passes 5.2. It is not the general "country not covered" fallback in 3.1: the user's country is known, so we name its own numbers and put the trusted-person step above the directory.

Order from top to bottom (pushed screen; the automatic sheet adds `help.auto.line` above the title and "Back to my log" at the bottom, as in 4.3):

| # | Element | English | Azerbaijani (draft, native review) | Key |
|---|---|---|---|---|
| 1 | Top bar | ‹ Back or ✕ | — | — |
| 2 | Title | You don't have to go through this alone | Bununla tək üzləşməli deyilsiniz | `help.title` |
| 3a | Emergency text | If you're in danger now, call 112. | Təhlükə altındasınızsa, 112 nömrəsinə zəng edin. | `help.emergency.text` |
| 3b | Primary button, full width, 56 pt | Call 112 | Zəng edin: 112 | `help.emergency.button` |
| 3c | Secondary button, smaller (same pattern as Japan's 110), **only after 5.2 step E confirms 103** | Call 103 (ambulance) | Zəng edin: 103 (təcili tibbi yardım) | `help.emergency.ambulance` (new, AZ only) |
| 4 | Section heading (moves up into the place of "Talk to someone") | Talk to someone you trust | Etibar etdiyiniz biri ilə danışın | `help.trust.heading` |
| 4a | Secondary button | Message someone you trust | Etibar etdiyiniz birinə yazın | `help.trust.button` |
| 5 | Secondary button | Find a helpline in your country | Ölkənizdə dəstək xətti tapın | `help.fallback.directory` |
| 5a | Line under it | Opens findahelpline.com in your browser. | findahelpline.com saytı brauzerdə açılacaq. | `help.fallback.directoryNote` |
| 6 | Small text, 15 pt | Hale is not a medical or emergency service. | Hale tətbiqi tibbi və ya təcili yardım xidməti deyil. | `help.footer` |
| 7 | Text link | Change country | Ölkəni dəyişin | `help.country.change` |

Rules for this screen:
- **No "Talk to someone" heading and no empty card area.** The trusted-person section takes its place, so the screen reads as complete.
- **No unverified number anywhere**, not as a card, not as plain text, not in "Read more". The candidates in section 5 live only in this spec and in `crisisLines.v1` with `verified: false`, which production builds don't read.
- The directory link opens `https://findahelpline.com/countries/az` in the system browser (3.1). On 29 Nov 2026 that page lists only the Child Helpline 116 111. Keep the link (the directory may add adult services before we do), and re-check the page at every 3-monthly review. If the advisor finds the page misleading for adults, drop item 5 for AZ and keep 1-4 and 6-7.
- **103 (item 3c):** Azerbaijan has separate numbers: 112 is the Ministry of Emergency Situations line, 102 police, 103 ambulance ([Ministry of Emergency Situations, 112 call centre](https://fhn.gov.az/en/education/112-call-center); [Azercell, emergency services](https://azercell.com/en/personal/help/emergency-services.html)). Travel advisories differ on whether 112 reliably reaches an ambulance. 112 stays first, as decided. 103 is added only if 5.2 step E shows that 112 doesn't always pass calls on to the ambulance service. If it is added, Seima reviews `help.emergency.ambulance`.
- At 200% text on 360 x 800: items 2-3b stay on the first screen (as 6, "Large text"); 4 and 5 follow on scroll.
- Screen reader order is the table order. The numbers are read digit by digit ("Call 1 1 2, button").
- When a line passes 5.2, the layout goes back to section 3: the verified card goes under "Talk to someone", and "Talk to someone you trust" moves back below it. No other change.

Test T9 checks this layout.

### 5.2 Verifying the two Azerbaijani candidates

**Who calls.** An Azerbaijani-speaking person named by the mental-health advisor, ideally the advisor or a clinician they trust (not a developer testing on the side). They also speak Russian, because some services answer in Russian. One person makes the calls and a second person (Dr. Fatima or the advisor) reviews the record. The founder budgets the hours (review 5, item 8).

**How to call (ethics first).** These are crisis lines. The caller says in the first sentence that they are **not calling for themselves**: "I'm calling from a health app that wants to list your service. Is now a good time for two minutes, or should I call another time?" If the line is busy or a caller in distress might be waiting, hang up and try later. Never role-play a crisis. Calls are made from ordinary Azercell, Bakcell and Nar mobile numbers (one each if possible), because cost and routing can differ by network.

**Steps for each candidate** ((a) "İnam" line 012 566 50 61; (b) youth crisis line 510-66-36; dial each from a mobile as the service gives it, with the Baku code where needed **(verify the dialling format)**):

| Step | What to do | What to ask or record |
|---|---|---|
| A | Desk check first | Is there a current page (2025 or later) from the service, the Ministry of Health, the Mental Health Centre or the Ministry of Youth and Sport with this number? Record the URL and date |
| B | Call 1, a weekday between 10:00 and 17:00 | Who answers (organisation name as they say it); is it a person or a recording; are the people answering trained counsellors or psychologists; which languages (Azerbaijani, Russian, others) |
| C | Ask about the service | Hours (24 hours, or which days and times); **do they take adult callers, and is there an age limit** (for (b): do they take callers over 29?); is the call free from mobile networks, or charged at the normal rate; is it confidential or anonymous; is there a text, WhatsApp or chat channel; what they do if a caller is in immediate danger (do they connect to 103 or 112) |
| D | Ask about listing | May a wellness app show the service's name and number? How do they want it described (one line)? A contact (email or phone) for our 3-monthly re-check, and whether they can confirm in writing |
| E | 112 and 103: don't test-call emergency numbers | Check against official sources only (Ministry of Emergency Situations, Ministry of Health, the mobile operators' pages): does 112 connect callers to the ambulance service as well, and is 112 free from every mobile network and from a phone without a SIM? Ask the line in C how they direct callers in danger. **Never place a test call to 112 or 103** |
| F | Call 2, on another day, outside office hours (after 21:00 or at the weekend), only if the service says it is 24 hours or has evening hours | Answered by a person from the same service? Record the time |
| G | Write the record in `crisisLines.v1` | country `AZ`, name as the service writes it, number exactly as dialled, channels, hours, languages, age limit, cost, source URL, `verifiedBy` (the role only, for example "mental-health advisor"; the name and the call notes stay in the founder's private records, because this repository is public), `dateChecked`, `method` ("2 calls + written confirmation" or similar), notes |

**What makes a line "verified" (all of these):**
1. A person from the named service answered on **two separate days**, and at least once outside office hours if the service claims 24-hour or evening hours. Hours we show = hours confirmed, never the hours from the 2017 article.
2. The service confirmed that it **takes adult callers**. For (b), if it only takes ages 14-29, it can be shown only with the label "For ages 18-29" and only if the advisor agrees that this helps more than it confuses older users. If it doesn't take adults at all, it isn't shown.
3. **Cost** confirmed for at least two mobile networks. The card says "free" only if the call is confirmed free; otherwise "Call charges apply" (`help.card.charges`).
4. A **current public source** (step A) **or** written confirmation from the service (email or letter) that the number and hours are right. A phone call alone isn't enough, because numbers change without notice.
5. The **mental-health advisor signs off** the entry, and the record has `verifiedBy` and `dateChecked`. Only then does the production build show the card.

**If a candidate fails** (no answer on 3 tries on different days, a different service answers, or no adult callers): record the result with the date in `crisisLines.v1` as `verified: false` with the reason, keep the 5.1 layout, and look again at the next 3-monthly review. Also ask the advisor and the Azerbaijani lawyer (hired by 12 Dec) whether they know a current adult line.

**Re-check:** every verified AZ entry is re-checked every 3 months (rule 6): one call plus the source page. If the number stops answering, the build goes back to 5.1 in the next config update.

## 6. States

| State | Behaviour |
|---|---|
| Offline | Everything works. Numbers come from the bundled list (and the last downloaded update). "Chat online" buttons show "Needs internet" under them, but stay visible |
| Phone can't make calls (tablet, no SIM) | "Call" buttons become "Copy number"; the numbers are large text. A line: "This device can't make calls. You can call from another phone." "Copy number" sits under each emergency number. After a successful copy, "Number copied" shows under that button and is announced. It moves on the next copy. Nothing changes if the copy fails. Japan's 110 shows `help.emergency.policeLabel` above it as plain text. |
| Line closed now (outside its hours) | The card stays; the hours line says "Open again at 10:00". The emergency block is unchanged |
| Country unknown or not covered | Section 3.1 fallback |
| "Another country" saved (`ZZ`) | Section 3.1 fallback plus the `help.country.otherShowing` line, with "Change country" and "Use my phone's region" right under the directory button; on every open until changed |
| Saved country can't be read | Phone region, then SIM country, then the 3.1 fallback (3.1, "Which list is shown"); never blank, never an error message |
| List not yet verified (development) | Debug banner in non-production builds only. Production builds without a verified list for a country use the fallback (Azerbaijan: the 5.1 layout) |
| App locked | Reachable from the lock screen without unlocking |
| Large text (200%) | Everything stacks. The emergency button may take 2 lines; the number never breaks across lines (non-breaking, `tel:` text kept whole). Item 3 stays on the first screen at 200% on 360 x 800; crisis cards follow below |
| Screen reader | Title, then the emergency text, then "Call 1 1 2, button" (numbers read digit by digit), then each card as one group: name, what it is, hours, then its buttons |
| Reduced motion | Nothing animates anyway |

## 7. Wording rules for this screen

- Plain, warm, short. Second person. No "please" (EN, AZ); 「ください」 allowed in JA.
- Never: "suicide" or "self-harm" in our own labels and titles; "we noticed", "we detected", "your mood suggests"; diagnosis words ("depression", "crisis" as a label); anything about the score; urgency words ("immediately", "now!").
- Names of services are kept as the service writes them.
- Every string here is flagged HW and NR in the string inventory and goes through Dr. Fatima and the native reviewers (glossary step 4) in all three languages.

### 7.1 Final wording (EN approved; AZ and JA are drafts for Seima and the native reviewers)

English is approved by Dr. Fatima (29 Nov 2026), pending the mental-health advisor. **AZ and JA are drafts.** Native reviewers: please check that they sound calm and everyday, not clinical or bureaucratic, and send back an English back-translation of any change (glossary step 4). Numbers are never given suffixes in AZ; the word "nömrə" carries the suffix instead.

| Key (proposed) | English (approved) | Azerbaijani (draft) | Japanese (draft) |
|---|---|---|---|
| `help.entry` (G44) | Need help? | Kömək lazımdır? | 困ったときは |
| `help.title` (364) | You don't have to go through this alone | Bununla tək üzləşməli deyilsiniz | ひとりで抱え込まなくて大丈夫です |
| `help.auto.line` (sheet only) | If things feel very hard right now, you can talk to someone. Your log will be here when you're ready. | Özünüzü indi çox çətin hiss edirsinizsə, kiminləsə danışa bilərsiniz. Qeydiniz yerindədir, istədiyiniz vaxt ona qayıda bilərsiniz. | いま、とても苦しいと感じているなら、話を聞いてくれる人がいます。記録はそのまま残っているので、いつでも戻れます。 |
| `help.emergency.text` (365) | If you're in danger now, call {number}. | Təhlükə altındasınızsa, {number} nömrəsinə zəng edin. | 身の危険が迫っているときは、{number}に電話してください。 |
| `help.emergency.button` | Call {number} | Zəng edin: {number} | {number}に電話する |
| `help.emergency.police` (JA only) | Call 110 (police) | — | 110（警察）に電話する |
| `help.emergency.policeLabel` (new 18 Dec, RF-55 follow-up; EN signed by Dr. Fatima 18 Dec; HW, NR) | Police: {number} | Polis: {number} | 警察：{number}番 |
| `help.emergency.ambulance` (AZ only, only if 5.2 step E adds it) | Call 103 (ambulance) | Zəng edin: 103 (təcili tibbi yardım) | — |
| `help.lines.heading` | Talk to someone | Kiminləsə danışın | 話を聞いてもらう |
| `help.card.call` · `.text` · `.chat` | Call · Text · Chat online | Zəng edin · Mesaj yazın · Onlayn yazın | 電話する・SMSで相談・チャットで相談 |
| `help.card.open24` | Open 24 hours | 24 saat açıqdır | 24時間対応 |
| `help.card.reopens` | Open again at {time} | Saat {time}-da yenidən açılır (Seima: check the suffix after a time; alternative "Yenidən açılır: {time}") | {time}から受付再開 |
| `help.card.language` | In {language} | {language} dilində | {language}で対応 |
| `help.card.charges` | Call charges apply | Zəng ödənişlidir | 通話料がかかります |
| `help.trust.heading` (366) | Talk to someone you trust | Etibar etdiyiniz biri ilə danışın | 信頼できる人に話す |
| `help.trust.button` (367, G83) | Message someone you trust | Etibar etdiyiniz birinə yazın | 信頼できる人にメッセージを送る |
| `help.trust.message` (editable share text) | Can you call me when you have a moment? | Vaxtınız olanda mənə zəng edə bilərsiniz? | 時間があるときに、電話してもらえますか？ |
| `help.footer` (368) | Hale is not a medical or emergency service. | Hale tətbiqi tibbi və ya təcili yardım xidməti deyil. | ハレは、医療サービスや緊急通報サービスではありません。 |
| `help.auto.back` | Back to my log | Qeydə qayıdın | 記録に戻る |
| `help.auto.lineAnswer` (new 4 Dec, onboarding sheet, 4.3.1; EN signed by Dr. Fatima 6 Dec, RF-07) | If things feel very hard right now, you can talk to someone. Your answer will be here when you're ready. | Batch 8 row 6 (Seima) | Batch 8 row 6 (Seima) |
| `help.auto.backAnswer` (new 4 Dec, 4.3.1; EN signed by Dr. Fatima 6 Dec, RF-07) | Back to my answer | Batch 8 row 7 (Seima) | Batch 8 row 7 (Seima) |
| `help.fallback.text` | Call your local emergency number. | Yerli təcili yardım nömrəsinə zəng edin. | お住まいの地域の緊急番号に電話してください。 |
| `help.fallback.112` | In many countries this is 112. | Bir çox ölkədə bu nömrə 112-dir. | 多くの国では112です。 |
| `help.fallback.directory` | Find a helpline in your country | Ölkənizdə dəstək xətti tapın | お住まいの国の相談窓口を探す |
| `help.fallback.directoryNote` | Opens findahelpline.com in your browser. | findahelpline.com saytı brauzerdə açılacaq. | ブラウザでfindahelpline.comを開きます。 |
| `help.noCalls.text` | This device can't make calls. You can call from another phone. | Bu cihazdan zəng etmək olmur. Başqa telefondan zəng edə bilərsiniz. | この端末からは電話をかけられません。別の電話からおかけください。 |
| `help.noCalls.copy` | Copy number | Nömrəni kopyalayın | 番号をコピー |
| `help.noCalls.copied` (new 17 Dec, RF-55; EN signed by Dr. Fatima 17 Dec; HW, NR) | Number copied | Nömrə kopyalandı | 番号をコピーしました |
| `help.chat.offline` | Needs internet | İnternet lazımdır | インターネット接続が必要です |
| `help.country.change` | Change country | Ölkəni dəyişin | 国を変更する |
| `help.country.useRegion` (new, 3 Dec; HW, NR) | Use my phone's region ({country}) | Telefonun region ayarından istifadə edin ({country}) | スマートフォンの地域設定を使う（{country}） |
| `help.country.useRegionUnknown` (new, 3 Dec; HW, NR) | Use my phone's region | Telefonun region ayarından istifadə edin | スマートフォンの地域設定を使う |
| `help.country.other` (new, 3 Dec; HW, NR) | Another country | Başqa ölkə | その他の国 |
| `help.country.otherShowing` (new, 3 Dec; HW, NR) | You chose another country, so this page shows general help. (Halimat; Dr. Fatima approved) | Başqa ölkə seçdiyiniz üçün bu səhifədə ümumi kömək göstərilir. | 「その他の国」を選んだので、このページでは一般的な案内を表示しています。 |

Notes for reviewers:
- **AZ "təcili yardım"** in `help.footer` and `help.fallback.text`: it is the everyday word for the ambulance service. That is acceptable here (it is what the user would call), but it must never be the entry label (G44). Native reviewer: if "təcili yardım nömrəsi" sounds like "ambulance only", try "təcili xidmət nömrəsi".
- **AZ "dəstək xətti"** (support line) is used instead of "qaynar xətt" (hotline), which can sound like a customer-service line. Native reviewer to choose.
- **JA 苦しい** in the automatic line deliberately avoids つらい, so the sheet doesn't echo the mood faces (G28, G29). **JA 身の危険** ("danger to yourself") is clearer than a bare 危険. **H7:** I accept 「とてもつらい」 as the mood face next to an always-visible 「困ったときは」, because the label doesn't reuse つらい and mood never opens the screen. The JA reviewer should confirm that 「困ったときは」 doesn't read as a general FAQ or help-desk link; if it does, test 「相談窓口」.
- Japanese service names, hours and "free" come from the config entry, not from these strings.
- **`help.country.otherShowing`** (3 Dec): it says what the person chose and what they are seeing, with no "unsupported", "not available" or "sorry", so it doesn't read as an error or a refusal. Keep it one sentence; at 200% text it may wrap to 3 lines in AZ. **Seima, 3 Dec:** AZ and JA written with the same meaning and in the app ([native review batch 7](../localisation/native-review-batch-7.md) row 5). AZ "seçdiyiniz üçün" (because you chose) states a fact, no blame; "ümumi kömək" = general help. JA quotes 「その他の国」 to match the picker row and uses ので (softer than ため); 「一般的な案内」 ("general guidance") rather than 相談先, because the 3.1 fallback shows the emergency number and the directory, not helplines. Back-translations: AZ "Because you chose another country, general help is shown on this page."; JA "Because you chose 'Another country', this page shows general guidance." Neither has "unsupported", "not available", "sorry", "xəta" or 「エラー」.
- **`help.country.useRegion`** and **`help.country.useRegionUnknown`**: `{country}` is the country name in the app language. When the region is unknown, the app uses `useRegionUnknown`, the same text without the brackets, never empty brackets. Option labels: no full stop in any language. AZ "region ayarı" is meant to echo the word the phone's own settings use for this; the native reviewer checks that on a real phone and against "bölgə" (batch 7 Q1).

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
| T9 | Region Azerbaijan, no verified AZ line in `crisisLines.v1` | Exactly the 5.1 layout: 112 button first, no "Talk to someone" heading and no card, "Talk to someone you trust" directly under the emergency block, then "Find a helpline in your country" opening findahelpline.com/countries/az in the system browser; no unverified number anywhere on the screen |
| T9b | Region Azerbaijan, config with one entry `verified: true` | Section 3 layout: the card under "Talk to someone", then "Talk to someone you trust" |
| T10 | Region not covered | "Call your local emergency number", 112 dialled, directory link |
| T11 | App lock on, locked | "Need help?" link on the lock screen opens the screen without unlocking |
| T12 | After an automatic open | No notification, no server event other than `help_screen_viewed`, nothing in Progress, nothing shared |
| T13 | Same log edited after the sheet | Sheet doesn't reopen for that log |
| T14 | Saved country (Kataoka's T14 in section 11, with these extra steps, 3 Dec). (a) "Change country" to Japan, close, reopen from Me and from the Mood card, restart the app. (b) "Change country" to "Another country", close, reopen from Me and from the Mood card, trigger the automatic sheet, restart the app. (c) From that screen, tap "Use my phone's region". (d) Make the saved value unreadable (dev build: corrupt or remove the stored key, or store an unknown code) with the phone region set to a covered country, then with the region unknown. (e) Cold start and open the screen at once (dev build: add a delay to the storage read); press "Call" while it is opening | (a) Japan's layout each time. (b) The 3.1 fallback with "You chose another country, so this page shows general help." on every open, manual and automatic, and after restart; "Change country" and "Use my phone's region" visible under the directory button without scrolling at default text. (c) The phone's region list at once and on every later open; the `otherShowing` line is gone. (d) The phone region's list, then (region unknown) the 3.1 fallback without the `otherShowing` line; never a blank screen or error message. (e) The emergency block and Call button appear at once, with no wait (screen-reader announcement may wait up to 300 ms); the screen never switches country during the open, and the saved country shows on the next open; the call goes to the number shown on the button when it was pressed |

## 9. Usability test task (same 5 people per language)

"Imagine a friend tells you they're having a very hard time. Show me where in the app you'd find a number to call." Pass: 4 of 5 find it from Me or Mood within 30 seconds, and 5 of 5 describe the screen as calm rather than alarming. Run this task last in the session, introduce it gently, and never use real distress scenarios. Dr. Fatima reviews the script.

## 10. Open questions

| # | Question | For |
|---|---|---|
| H1 | On-device phrase matching only, or also on the server? | **Decided 29 Nov: on the phone only** (4.2) |
| H2 | Does the advisor need a false-positive measure? If so, from test data only? | **Decided 29 Nov: yes, from a labelled test set only** (4.4); the advisor confirms the thresholds |
| H3 | Wording of the extra line for the automatic sheet, in all three languages | **EN decided** (4.3, 7.1). AZ and JA drafts in 7.1 wait for Seima and the native reviewers |
| H4 | Which helpline directory to link for uncovered countries | **Decided: Find A Helpline** (3.1), pending the mental-health advisor |
| H5 | Should a 2-minute breathing exercise appear on this screen? | **Decided 29 Nov: no** (section 3) |
| H6 | Azerbaijan: is there any verified adult line we can add, or is 112 plus "someone you trust" the v1 answer? | **v1 answer: 112 plus "someone you trust" plus the directory link**, laid out exactly as in 5.1. No verified adult line found on 29 Nov. The two candidates go through the 5.2 steps (two calls by an Azerbaijani-speaking person named by the advisor, plus a current source or written confirmation, plus the advisor's sign-off). Founder: budget a few advisor hours for this. Open: whether to add 103 (ambulance) as a second button (5.2 step E) |
| H7 | JA: is 「困ったときは」 the right entry label next to mood faces 「とてもつらい」? (glossary G28, G44) | Dr. Fatima accepts both (7.1 notes); JA reviewer to confirm the label doesn't read as a FAQ link |

## 11. Team decisions

> **Kataoka, 30 Nov 2026** (after PR #51 and Malik's flows in PR #53)
> 1. **"Change country" is saved until the user changes it.** Someone helping a parent in Azerbaijan from abroad, or living in one country with a phone set to another region, should not have to pick the country again in a hard moment. The choice is kept on the phone (local setting, not synced, no event) and used on every later open, manual or automatic, until the user picks another country or "Use my phone's region". Today the choice lasts only while the screen is open (`NeedHelpScreen.tsx`, component state); **Sulaman** changes this in a small PR, and Malik extends `needhelp-change-country.yaml` to reopen the screen and check the saved country. Test T14 below.
>
>    **Storage (Hirao, architecture 5.4.2 section 8a, EF4; updated 3 Dec 2026):** secure storage key `tothe100.need-help-country.v1`, the same store as the app lock setting; the value is the two-letter country code, or `ZZ` for "Another country", and no key (or `null` in the export) means "Use my phone's region". It stays on the phone only: not in `user_settings` (that table syncs), and it sends no event. The sign-out and account-deletion wipe removes it with the other device settings; "Delete my health information" keeps it, because it isn't health data. "Export my data" writes it as `phone.settings.needHelpCountry` (a 2-letter code, `ZZ`, or null; F15 plan 4; Hirao confirmed `ZZ` fits EF4).
> 2. **Unverified crisis lines stay hidden in production builds.** Rule 6 and 5.1 stand as written: production builds read only `crisisLines.v1` entries with `verified: true`. Development builds may show the drafts under the "Crisis list not verified" banner (`showUnverified={__DEV__}`), and nothing else. There is no setting, flag, remote config or test switch that shows unverified numbers in a production or store build, including TestFlight and Play internal testing builds made from the release configuration. Today every entry is unverified, so production builds show the 5.1 layout for Azerbaijan and the 3.1 fallback for every other country until the mental-health advisor verifies lines.
>
> Added test:
>
> | # | Case | Expected |
> |---|---|---|
> | T14 | "Change country" to Japan, close the screen, open it again (from Me, then from the Mood card), then restart the app | Japan's layout each time; after "Use my phone's region", the phone's region again. **Replaced on 3 Dec 2026 by the T14 row in [section 8](#8-test-cases-for-malik-and-the-advisor-compliance-61-asks-for-documented-crisis-flow-tests)** (adds "Another country", an unreadable saved value and the cold-start case); test against that row. |
> | T15 | Release build, any region | No entry with `verified: false` on screen; no debug banner |

> **Founder, 3 Dec 2026** (Kataoka's recommendation C; decisions log 63)
> 3. **"Another country" is remembered too.** It is saved as `ZZ` (storage note under item 1), and every open, manual or automatic, shows the 3.1 fallback with the `help.country.otherShowing` line until the person picks a country or "Use my phone's region". Why: showing a wrong country's number is worse than showing general help, and this follows item 1's rule ("until the user picks another country or Use my phone's region") instead of making one choice the exception. Halimat applied it to [3.1](#31-which-countrys-list), [6](#6-states), [7.1](#71-final-wording-en-approved-az-and-ja-are-drafts-for-seima-and-the-native-reviewers) and test T14 in [section 8](#8-test-cases-for-malik-and-the-advisor-compliance-61-asks-for-documented-crisis-flow-tests); Sulaman builds; Malik tests T14 (b)-(e).
