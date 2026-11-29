# Need help?

| | |
|---|---|
| Status | Draft 0.3, 29 Nov 2026. English wording approved by Dr. Fatima (section 7.1); H1, H2, H3 (EN), H4, H5 decided. **Still needs the mental-health advisor's sign-off, native review of AZ and JA, and a human check of every number before build.** Review notes: [crisis and paywall review](../compliance/crisis-and-paywall-review.md) |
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
4. **Talk to someone** (section heading; not "now", because some lines have set hours). Up to 3 crisis-line cards for the user's country (section 5). Each card:
   - Name of the service (as the service writes it, not translated).
   - One line on what it is, taken from the verified config entry, for example "Free, confidential support by phone" or "Call or text". The word "free" appears only if the config entry says the call is free; Japanese Navi Dial (0570) numbers charge, so their card says "Call charges apply" instead.
   - Hours ("Open 24 hours" or "10:00-22:00"), and the language if it is not the app language ("In Japanese").
   - Buttons: "Call" (secondary, 48 pt) and, where the service offers it, "Text" or "Chat online". The phone number is shown as text on the card too, so it can be read out or copied.
5. **Talk to someone you trust** (string 366):
   - Secondary button: "Message someone you trust". It opens the phone's share sheet with an editable message, "Can you call me when you have a moment?". The app sends nothing; the user picks the person and the app.
   - Wording note: this is not limited to buddies, because someone may have no buddies in the app (string 367 changes from "Message a buddy" to this).
6. **Small text** (15 pt, never smaller): "To-the-100 is not a medical or emergency service." (string 368)

What the screen does **not** have: a mood question, the score, tips, articles, breathing exercises, or a "How are you feeling?" follow-up.

**H5 decided (Dr. Fatima, 29 Nov): no breathing exercise on this screen in v1.** I agree with Halimat. The screen has one job, which is to connect the person with another human. A self-help exercise placed next to the crisis lines can come across as "try this instead of calling", and it delays reaching help. It also moves the screen towards something that looks like an intervention, which we want to keep out of the product (compliance 2.2 rule 6). The 2-minute breathing button stays where it is, in the quit plan (Craving help, G56). If the mental-health advisor later wants a grounding step, it belongs on a separate screen with its own review, never in place of or above the call buttons.

### 3.1 Which country's list

- Country comes from the **phone's region setting**, then the SIM country if the region is not set. Not from the app language: an Azerbaijani speaker living in Germany needs German services.
- If the app language and country differ, the card shows the service's language ("In German").
- Country not in our list, or unknown: the emergency block says "Call your local emergency number." plus one line, "In many countries this is 112.", and the button reads "Call 112" and dials 112 (112 is routed to emergency services on most mobile networks worldwide, **(verify for the countries where most fallback users are)**). The "Talk to someone" section is replaced by a secondary button **"Find a helpline in your country"** with the line "Opens findahelpline.com in your browser." under it.
- **Directory (H4 decided, pending the advisor):** [Find A Helpline](https://findahelpline.com/) (run by ThroughLine, partnered with IASP, which describes it as a global directory of verified helplines; free to use). Open `https://findahelpline.com/countries/{iso2}` when the country is known, otherwise the home page. It opens in the system browser, not an in-app web view, with no extra parameters, so no app or user identifier goes to the site. Re-check that the link still works at every 3-monthly crisis-list review.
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
- **H1 decided (Dr. Fatima, 29 Nov): on the phone only. No server matching.** Reasons: (1) the server would have to receive or keep the text or a hit flag, which creates a sensitive record about self-harm that the rest of this spec avoids (4.4); (2) it would not work offline (rule 3); (3) a server hit arrives after the moment has passed, so it can't open the sheet when it matters; (4) a server-side flag invites "follow-up" features such as alerts or outreach that we deliberately don't offer. The phrase list ships with the app and updates with app releases or a signed config update.

### 4.3 What the user sees

1. The voice or typed log finishes as normal. The check runs on the final transcript before the confirm sheet appears.
2. On a match, a **full-height sheet** opens instead of the confirm sheet. It is the screen in section 3 with one extra line above the title:
   - **"If things feel very hard right now, you can talk to someone. Your log will be here when you're ready."** (EN approved by Dr. Fatima, 29 Nov; AZ and JA drafts in 7.1.)
   - Why this wording: it doesn't say we read, noticed or detected anything ("It sounds like…" in the earlier draft hinted that the app listens and judges). It doesn't assume the person is in crisis, which matters for false positives such as quoted lyrics. And it says straight away that the log isn't lost.
3. A secondary button at the bottom, always visible: **"Back to my log"**. It closes the sheet and shows the confirm sheet with the log exactly as it was. The user's food or drink log is never lost or blocked.
4. The sheet doesn't come back for the same log, even if the user edits the text. It can open again on a later, separate log.
5. Nothing else changes: no score change, no message on Home, no notification, no changed check-in.

### 4.4 What is stored

- The phrase is not saved anywhere. The transcript is deleted after extraction as usual (compliance 3.4), and the matched words are excluded from the stored result.
- **No record that the automatic sheet opened**, on the phone or the server. Product metrics count only `help_screen_viewed` (neutral name, no source, no text), which also fires for manual opens, so nobody can tell an automatic open from a tap.
- **H2 decided (Dr. Fatima, 29 Nov): yes, measure misses and false triggers, from test data only.** Gunduz and the native reviewers build a labelled test set per language (at least 200 explicit statements, including spelling and transcription variants, and at least 300 idioms and near-misses). The release gate, which the advisor can change: 100% of the core explicit phrases match; no more than 2% of the idiom set triggers. Results go in the crisis-flow test record (compliance 6.1). Nothing is measured from real users' logs.

## 5. Crisis lines per market (all **verify**)

This is the draft content for the advisor to verify. It lives in one versioned config file (`crisisLines.v1`) with, for each entry: country, name, number, text or chat option, hours, languages, source URL, verified by, date checked. The app reads only verified entries in production builds.

Desk research by Dr. Fatima on **29 Nov 2026** from the services' own pages or government pages (sources and notes in the [review, section 2](../compliance/crisis-and-paywall-review.md#2-crisis-lines-desk-check-29-nov-2026)). Everything stays **(verify)** until the mental-health advisor or a named person has called or messaged each line, confirmed the hours and cost, and filled in "verified by" in `crisisLines.v1`.

| Country | Emergency button | Talk to someone (draft, max 3 cards, in this order) | Notes |
|---|---|---|---|
| Azerbaijan | 112 **(verify)** | **No verified adult crisis or emotional-support line found.** v1 shows no card. Candidates for the advisor to test by phone, not shown until verified: (a) "İnam" line of the Mental Health Centre, 012 566 50 61, reported as free and 24 hours in a **2017** news article only; (b) youth crisis line 510-66-36 (Initiative for Development, for ages 14-29, so it would fit our 18-29 users if labelled "For ages 18-29"). The Child Helpline 116 111 is for children and adolescents, so it is not shown | Until a line is verified: emergency block, then "Talk to someone you trust" directly under it, then the "Find a helpline" link. The screen never looks empty or broken |
| Japan | 119 (ambulance); 110 (police) as a second, smaller button **(verify)** | 1. よりそいホットライン 0120-279-338, 24 hours, free (from 050 IP phones 050-3655-0279) **(verify)**; 2. #いのちSOS 0120-061-338, 24 hours, free **(verify)**; 3. いのちの電話 0120-783-556, free, 16:00-21:00 daily and from 08:00 on the 10th of each month to 08:00 the next day **(verify)** | Source: MHLW まもろうよ こころ phone list. Use the free 0120 numbers. The Navi Dial numbers (いのちの電話 0570-783-556, 10:00-22:00; こころの健康相談統一ダイヤル 0570-064-556) charge per call and carrier free-call plans don't apply, so they are not shown in v1 |
| United States | 911 | 988 Suicide & Crisis Lifeline: call or text 988, chat at chat.988lifeline.org; 24/7, free; Spanish available **(verify)** | The service's own name contains "Suicide"; that's acceptable inside the card, never in our labels |
| United Kingdom | 999 (112 also works) | 1. Samaritans 116 123, 24 hours, free from any phone (Welsh line 0808 164 0123) **(verify)**; 2. Shout: text SHOUT to 85258, 24/7, free **(verify)** | Samaritans' own text service closed in 2020; don't add a Samaritans "Text" button |
| Ireland | 112 or 999 | 1. Samaritans 116 123, 24 hours, free **(verify)**; 2. Text About It: text HELLO to 50808, 24/7, free (HSE) **(verify)** | 50808 is not a Samaritans service; keep them as separate cards |
| Canada | 911 | 9-8-8 Suicide Crisis Helpline: call or text 9-8-8, 24/7, free, English and French **(verify)** | |
| Australia | 000 | Lifeline 13 11 14: call, text 0477 13 11 14, or chat online; 24/7 **(verify)** | Some third-party listings still show old, shorter text hours; use Lifeline's own page |
| India | 112 | Tele-MANAS 14416 or 1-800-891-4416, 24/7, free, about 20 languages **(verify)** | Government of India (MoHFW) service |
| EU countries and others | 112 where it applies, else the local number **(verify per country)** | Find A Helpline link (3.1) until the advisor adds countries | English is "global" (decision 13), so this fallback will be the most common case at first |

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
| `help.lines.heading` | Talk to someone | Kiminləsə danışın | 話を聞いてもらう |
| `help.card.call` · `.text` · `.chat` | Call · Text · Chat online | Zəng edin · Mesaj yazın · Onlayn yazın | 電話する・SMSで相談・チャットで相談 |
| `help.card.open24` | Open 24 hours | 24 saat açıqdır | 24時間対応 |
| `help.card.reopens` | Open again at {time} | Saat {time}-da yenidən açılır (Seima: check the suffix after a time; alternative "Yenidən açılır: {time}") | {time}から受付再開 |
| `help.card.language` | In {language} | {language} dilində | {language}で対応 |
| `help.card.charges` | Call charges apply | Zəng ödənişlidir | 通話料がかかります |
| `help.trust.heading` (366) | Talk to someone you trust | Etibar etdiyiniz biri ilə danışın | 信頼できる人に話す |
| `help.trust.button` (367, G83) | Message someone you trust | Etibar etdiyiniz birinə yazın | 信頼できる人にメッセージを送る |
| `help.trust.message` (editable share text) | Can you call me when you have a moment? | Vaxtınız olanda mənə zəng edə bilərsiniz? | 時間があるときに、電話してもらえますか？ |
| `help.footer` (368) | To-the-100 is not a medical or emergency service. | To-the-100 tibbi və ya təcili yardım xidməti deyil. | To-the-100は、医療サービスや緊急通報サービスではありません。 |
| `help.auto.back` | Back to my log | Qeydə qayıdın | 記録に戻る |
| `help.fallback.text` | Call your local emergency number. | Yerli təcili yardım nömrəsinə zəng edin. | お住まいの地域の緊急番号に電話してください。 |
| `help.fallback.112` | In many countries this is 112. | Bir çox ölkədə bu nömrə 112-dir. | 多くの国では112です。 |
| `help.fallback.directory` | Find a helpline in your country | Ölkənizdə dəstək xətti tapın | お住まいの国の相談窓口を探す |
| `help.fallback.directoryNote` | Opens findahelpline.com in your browser. | findahelpline.com saytı brauzerdə açılacaq. | ブラウザでfindahelpline.comを開きます。 |
| `help.noCalls.text` | This device can't make calls. You can call from another phone. | Bu cihazdan zəng etmək olmur. Başqa telefondan zəng edə bilərsiniz. | この端末からは電話をかけられません。別の電話からおかけください。 |
| `help.noCalls.copy` | Copy number | Nömrəni kopyalayın | 番号をコピー |
| `help.chat.offline` | Needs internet | İnternet lazımdır | インターネット接続が必要です |
| `help.country.change` | Change country | Ölkəni dəyişin | 国を変更する |

Notes for reviewers:
- **AZ "təcili yardım"** in `help.footer` and `help.fallback.text`: it is the everyday word for the ambulance service. That is acceptable here (it is what the user would call), but it must never be the entry label (G44). Native reviewer: if "təcili yardım nömrəsi" sounds like "ambulance only", try "təcili xidmət nömrəsi".
- **AZ "dəstək xətti"** (support line) is used instead of "qaynar xətt" (hotline), which can sound like a customer-service line. Native reviewer to choose.
- **JA 苦しい** in the automatic line deliberately avoids つらい, so the sheet doesn't echo the mood faces (G28, G29). **JA 身の危険** ("danger to yourself") is clearer than a bare 危険. **H7:** I accept 「とてもつらい」 as the mood face next to an always-visible 「困ったときは」, because the label doesn't reuse つらい and mood never opens the screen. The JA reviewer should confirm that 「困ったときは」 doesn't read as a general FAQ or help-desk link; if it does, test 「相談窓口」.
- Japanese service names, hours and "free" come from the config entry, not from these strings.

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
| H1 | On-device phrase matching only, or also on the server? | **Decided 29 Nov: on the phone only** (4.2) |
| H2 | Does the advisor need a false-positive measure? If so, from test data only? | **Decided 29 Nov: yes, from a labelled test set only** (4.4); the advisor confirms the thresholds |
| H3 | Wording of the extra line for the automatic sheet, in all three languages | **EN decided** (4.3, 7.1). AZ and JA drafts in 7.1 wait for Seima and the native reviewers |
| H4 | Which helpline directory to link for uncovered countries | **Decided: Find A Helpline** (3.1), pending the mental-health advisor |
| H5 | Should a 2-minute breathing exercise appear on this screen? | **Decided 29 Nov: no** (section 3) |
| H6 | Azerbaijan: is there any verified adult line we can add, or is 112 plus "someone you trust" the v1 answer? | **v1 answer: 112 plus "someone you trust" plus the directory link.** No verified adult line found on 29 Nov. Two candidates (section 5) need a test call by an Azerbaijani-speaking person before they can be added. Founder: budget a few advisor hours for this |
| H7 | JA: is 「困ったときは」 the right entry label next to mood faces 「とてもつらい」? (glossary G28, G44) | Dr. Fatima accepts both (7.1 notes); JA reviewer to confirm the label doesn't read as a FAQ link |
