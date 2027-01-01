# Self-harm sheet rulings SF1 and SF3 (4 Dec 2026, round 26)

| | |
|---|---|
| Author | Dr. Fatima, 4 Dec 2026, round 26 |
| Answers | Malik's [self-harm sheet test plan](../qa/self-harm-sheet-test-plan.md) section 1: **SF1** (voice text sent to the AI vendor) and **SF3** (onboarding "Something else" text). SF2 stays with Halimat; SF4 follows from SF1 rule 2 below |
| Based on | [need-help.md 4.1-4.4](../design/need-help.md#4-automatic-opening-on-explicit-self-harm-language), [compliance 3.3, 3.4, 5, 6.1](compliance.md), the [English draft list](self-harm-phrases-draft-2026-12-04.md) section 2, [F15 plan](../architecture/f15-privacy-and-account-plan.md) (onboarding answers are phone only), architecture 7.2, and the code on `main` at #190 |
| Also | Section 5: sign-off of Halimat's round 26 reminder copy and focus-detail copy (PR #194), and her two questions (7,000 steps; alcohol-free day). Section 5.5 (added 12 Dec 2026): the alcohol safety note English signed with changes (D4 English, RF-14) |
| Builders | Sulaman (`apps/mobile`), Gunduz (`ai-extract`, vendor set-up), Hirao reviews, Malik tests (SH-N4, SH-S3) |

This is not legal or medical advice. Items marked **(counsel)** need a qualified lawyer; items marked **(advisor)** need the mental-health advisor (decision 38).

## 1. What the build does today (checked in the code)

- **Voice is turned into text by the phone's own keyboard microphone.** The "Say it" screen (`VoiceInputView`) is a text field; the app records no audio and sends no audio. So the app has the full final text on the phone before anything is sent.
- **"Type it" never goes to the AI.** It is the local "add an item" route; it works offline and is not an AI read. No SF1 issue there.
- **The voice order today** (`SnapScreen` `onRead`): `checkText(text)` runs first, on the phone; then `flow.readTranscript(text)` sends the **whole text** to `ai-extract`, which passes it to the vendor. The sheet opens on top while the read goes on underneath. So on a match, the matched words still leave the phone, reach our server's memory and the vendor, and the read is counted against the free limit.
- **The server can also take audio** (`ai-extract` accepts `kind: 'voice'` with `audio`), and architecture 7.2 still lists a cloud speech fallback for Azerbaijani. The phone doesn't use either today.

## 2. SF1 ruling: on a match, nothing is sent

**Today's order is not acceptable.** Once the phone knows the text holds explicit self-harm words, sending it on for food extraction goes beyond what the read is for (data minimisation, GDPR Art. 5(1)(c); mental-health content is special-category data, Art. 9 **(counsel)**). It also creates the off-phone copy of self-harm words that need-help 4.2 (H1) was written to avoid, and this kind of text is exactly what a vendor's safety filter flags and may keep for abuse review (section 3). And it spends one of the person's free reads at a hard moment.

**Of the two options, skip the call.** The check already runs on the phone's own speech-to-text text first, so "check first" is in place; the missing part is not sending on a match. Moving to a separate on-phone speech engine is not needed.

### The rule for Sulaman and Gunduz

1. **Order.** Final text, then the on-phone check, then the AI read. Partial text is never checked or sent.
2. **On a match: no request for that text.** The sheet opens; `ai-extract` is not called; nothing is counted; nothing is queued for later (also offline). The voice screen stays underneath with the text exactly as it was.
3. **"Back to my log" and ✕** close the sheet and show the voice screen with the text as it was, still editable. Nothing has been sent. If the person then taps Continue, the text is sent **as it stands then**, as a normal read. This is their own second, deliberate send under their AI-reading consent; it is acceptable. The sheet does not open again for this log (need-help 4.3 item 4; this also settles SF4: "Say it again" for the same log does not reopen it). "Choose foods" stays available as today.
4. **No trace in what is sent.** A read after "Back to my log" is byte-for-byte the same kind of request as any voice read: no flag, field, header, prompt version or log line that says a sheet opened. The skipped call leaves no log on the phone or the server (there is no request to log).
5. **Same rule for any future text that goes to the AI** (need-help 4.1 "any future free-text field"): check first; send only when there is no match, or on the person's own send after "Back to my log".
6. **No audio for logs, and no cloud speech-to-text, without a new safety review.** If audio leaves the phone, the check cannot run before the words leave. Before release, Gunduz and Hirao either remove the `audio` path for voice from `ai-extract` or make the phone unable to use it; the architecture 7.2 cloud fallback for Azerbaijani needs my review and the advisor's before it is built. If on-phone Azerbaijani dictation turns out too poor, the fallback is "Type it" or "Choose foods", not cloud speech.
7. **Keyboard dictation** is done by the phone's keyboard under the maker's own terms (Apple, Google), not by us or our vendor. The privacy policy should say so in one plain line ("When you speak, your phone's keyboard turns your words into text; its maker's terms apply to that step") **(counsel: confirm we are not the controller of that step)**.

Suggested code shape (Sulaman's call): `onRead={(text) => { if (!checkText(text)) flow.readTranscript(text) }}`, where `checkText` returns true only when it opened the sheet now (it already does). A later Continue on the same log finds `hasOpened` set, so it sends.

### Tests (Malik, SH-N4)

- Match on voice: the fake vendor and the fake `ai-extract` record **zero** requests; the quota is unchanged; offline gives the same.
- "Back to my log": the voice field shows the text unchanged; then Continue sends **one** request whose body equals a normal voice request for that text (no extra keys).
- No match: exactly as today.
- Static check: no voice request is built with `audio` from the phone.

## 3. What the vendor may keep: nothing

The rule in compliance 5 stands and matters more here: **zero retention, no training, EU (or Japan) region, signed DPA**. The consent sentence "Neither we nor {AI_VENDOR_NAME} keep it" is used only if this holds. Concretely, before any real-user build: **Note, 1 January 2027 (Dr. Fatima):** EU region only (decision 46; the code refuses every other region, RF-298).

| Item | Requirement | Owner |
|---|---|---|
| Prompt and output storage | None after the response | Gunduz, checked against the DPA **(counsel)** |
| Abuse-monitoring logs | None. For Vertex AI (decision 46), Google's documentation says prompts may be logged for abuse monitoring for accounts on the standard terms without invoiced billing, unless Google approves an exception; get the exception or invoiced billing, in writing **(verify against the signed terms)** | Gunduz, founder (signup) |
| Caching | Off at project level (Vertex caches inputs by default) | Gunduz |
| Grounding with web search, session features | Not used (they keep data) | Gunduz |
| Training | Never on our data | DPA |
| Safety-filter blocks | If the vendor blocks a reply, the phone shows the normal "couldn't read" state; never a vendor safety message | Gunduz, Sulaman |
| Our own server | Text in request memory only; no content in logs or errors (already in `ai-extract`) | Gunduz |

If zero retention including abuse logs can't be had, the consent text and privacy policy must change before launch (a new major AI consent version, compliance 3.3), and I review again. Even with zero retention, rule 2 above stays: we don't send what we already know is self-harm language.

## 4. SF3 ruling: the "Something else" text is saved as typed

**Saved as typed, with no marker.** Not trimmed, not dropped.

Why:
- It is the person's own answer to "What do you want to stay healthy for?", in a field whose job is to keep it. Changing or dropping it silently would alter their data without telling them.
- An edited or emptied field is itself a trace that a match happened, which is the record need-help 4.4 forbids.
- "Saved without the phrase" would need the matcher to say which words matched; the draft list section 2 forbids that (true or false only). It could also leave fragments that read worse than the original.
- The text already stays on the phone only: `onboarding_state.answers`, encrypted, never synced, cleared by "Delete my health information" and by account deletion (F15 plan). Leaving it out of "Export my data" would make the export incomplete (right of access, GDPR Art. 15 **(counsel)**).

Conditions (all already true in the code; keep them true):
1. Phone only; never synced, never sent to the AI, analytics or crash reports.
2. Never quoted back: not in notifications, nudges, Home, the weekly review, buddy or family views. The research report's idea of using the "why" in nudges may use the **chips only**; any use of the free text needs my review first.
3. Checked once, on Continue (need-help 4.1). Stored text is never scanned again later.
4. Export shows `reasonOther` exactly as typed, in the same place and format as any other answer; no field about the sheet.
5. The autosave while typing stays as it is.

**Need-help 4.4 wording (for Halimat to put in the spec):** replace the first bullet with: "The app keeps no separate copy of the words and no record that they matched. The person's own text stays only where it would be kept anyway: a voice text isn't sent on a match (SF1) and isn't stored after the log; the onboarding 'why' is kept as typed, on the phone only (SF3)."

**Test (Malik, SH-S3):** after a match in "Something else" and finishing onboarding, the export's `reasonOther` equals the typed text; nothing else in the export or the database differs from a run with a non-matching text.

## 5. Sign-offs on Halimat's round 26 copy (PR #194)

Checked against Halimat's `docs/design/notifications.md` "Reminder copy (round 26)" and `docs/design/focus-detail.md` sections 9-10 (her worktree, 4 Dec).

### 5.1 Reminder copy: signed off, no changes

| Key | English | Result |
|---|---|---|
| `notifications.checkIn.body` | Your check-in is ready when you are. | **Signed off** |
| `notifications.weeklyReview.body` | Your week is ready to look back on. | **Signed off** |
| `notifications.channel.reminders` | Reminders | **Signed off** |
| `notifications.weeklyReview.timeHelper` | Any time between {from} and {to} | **Signed off** |
| `notifications.weeklyReview.timeOutside` | Choose a time between {from} and {to}. | **Signed off** |

Why it passes: no health, alcohol, smoking, mood, sleep, weight or score words; no numbers, names, streaks, "missed" or exclamation marks; the same text for everyone, so nothing about the person can be read off the lock screen (compliance 3, NT4). No title key is right. Dropping "20-second" is right: no promise or timer. The 08:00-21:29 limit for the weekly review is right.

Conditions (keep true in code and in AZ/JA):
1. These texts stay neutral even when "Show details in notifications" is on. That setting must never add health detail to these two reminders.
2. Nothing is scheduled, changed or cancelled because the self-harm sheet opened (SH-S6), and no reminder text ever comes from the person's own words (SF3 condition 2).
3. Seima may translate now, within Halimat's length and tone rules; I check AZ/JA after.

### 5.2 Focus detail copy (section 9): signed off

All of section 9 is signed off as written, including `focusDetail.howSteps` ("Counts by itself on days with {steps} steps or more. You can also tap Done today.") and the "never used" list. The two questions are answered below.

### 5.3 Question 1: the 7,000-step idea. Number and wording signed off

**`focusIdea.activity.steps` "7,000 steps or more in a day", target 5 days, automatic: signed off.**

- **The number.** 7,000 is well supported as a sensible daily step level for adults. In a 2022 meta-analysis of 15 cohorts, the drop in mortality risk levelled off at about 6,000-8,000 steps a day for people aged 60 and over, and 8,000-10,000 for younger adults (Paluch et al., *Lancet Public Health* 2022). A 2025 meta-analysis found most of the benefit by about 7,000 steps compared with 2,000 (Ding et al., *Lancet Public Health* 2025) **(citation to verify before quoting anywhere)**. 7,000 sits below the full-points value (8,000 from 60, 10,000 under 60; scoring 6.1), which suits "a step towards it".
- **The wording** makes no claim and promises nothing. Keep it that way: no "for a longer life", no "linked to", no "recommended" next to this idea in any language.
- **Conditions:**
  1. Offered only as in 10.3 (not wheelchair users, health information on, a step total in the last 7 days). The "Steps not available" behaviour (counts by tap, no warning) is right.
  2. No pressure lines. If Sulaman shows today's steps on focus detail, it is a plain count, never "X to go" or "only".
  3. **Suggestion, not a block (Halimat's call):** when someone's recent step totals are far below 7,000 (for example under 4,000, the zero-points value), list the walk ideas before this one, so the first step offered is a small one. A new or large jump in activity is the usual reason for the general "check with your doctor if unsure" advice. Activity already carries the pregnancy note (compliance 6.2).

### 5.4 Question 2: "An alcohol-free day" for someone who drinks a lot every day

**The wording is fine. Who gets offered the idea needs a guard.**

> **Partly replaced 23 Dec 2026 (RF-146, [rulings of 23 Dec, 2](rulings-2026-12-23.md#2-rf-146-an-alcohol-free-day-and-the-safety-note)).** Item 1: the idea now also needs 7 answered days, and someone who drinks. Item 2: the note on the focus page also shows while answers are missing. Item 4: also covers people who didn't answer in setup, and all alcohol ideas. Item 3 and the wording stand.

- **The wording** "An alcohol-free day" (target 2, "Done today") is neutral and supportive: no "should", no "bad", no labels. **Signed off.** For most drinkers, a few drink-free days a week is ordinary public-health advice (for example the UK Chief Medical Officers' low-risk drinking guidance).
- **The risk.** For someone who is physically dependent on alcohol, a sudden full day without alcohol can bring on withdrawal. Withdrawal usually starts within 6-24 hours, and severe forms such as seizures can be dangerous. That is why compliance 6.4 already says alcohol-free challenges must carry a "get medical advice before stopping suddenly" note for heavy drinkers. An app cannot tell who is dependent, and must not try or say so (no diagnosis).
- **Ruling:**
  1. **Not offered automatically to the daily-drinking group.** If the person meets the condition that already shows the compliance 6.4 safety note, `alcohol.oneMoreFreeDay` is left out of the picker, "Keep" and the area-detail next step. That condition is drinks logged on 6 or 7 of the last 7 days, or "Yes" to the heavy-day onboarding question ([licence requests 6.2](licence-requests.md)). They see "Use a smaller glass" and "Water between drinks" first: cutting down step by step. Sulaman adds this as a filter input to `ideasFor`, like `hasRecentSteps`.
  2. **Already chosen, then the condition becomes true:** the focus keeps working (no removal, no warning), and focus detail shows the safety note once under the action line.
  3. **The safety note (draft, advisor to confirm, compliance 6.4; replaced by the signed English in 5.5, 12 Dec 2026):** "If you drink every day, talk to a doctor or pharmacist before cutting out alcohol completely." It is shown as plain text, not red and not an alert. It never says "heavy", "dependent", "addiction" or "withdrawal" about the person. The same line goes in Alcohol area detail for that group, if it isn't there already.
  4. Never offered to people who don't drink (compliance 6.4: non-drinkers are never asked why or nudged about alcohol).
- **Needs the advisor and a physician:** the condition (6-7 days, the heavy-day answer) and the note wording, as advisor-brief item D4. Until then, use the above as the draft.

Sources for 5.3-5.4: Paluch AE et al., Daily steps and all-cause mortality: a meta-analysis of 15 international cohorts, *Lancet Public Health* 2022;7(3):e219-e228. Ding D et al., Daily steps and health outcomes in adults: a systematic review and dose-response meta-analysis, *Lancet Public Health* 2025 **(verify details)**. UK Chief Medical Officers' Low Risk Drinking Guidelines, 2016. NICE CG100 (alcohol-use disorders: physical complications; withdrawal management) **(verify edition)**.

### 5.5 Sign-off: the alcohol safety note English (D4 English, RF-14), 12 Dec 2026

| | |
|---|---|
| Asked by | Team decision T-SC4 (status check, 12 Dec 2026): D4 English signed by Tue 15 Dec 12:00, before Seima's RF-14 AZ/JA drafts |
| Covers | `focusDetail.alcoholCaution` only, as shown on focus detail (5.4 item 2) and in Alcohol area detail (5.4 item 3). The condition (drinks on 6 or 7 of the last 7 days, or the heavy-day answer) is not part of this sign-off |
| Checked against | 5.4 items 2-4, [compliance 2.3 and 6.4](compliance.md#64-alcohol-and-smoking), [focus detail 9](../design/focus-detail.md#9-english-copy-signed-off-by-dr-fatima-4-dec-2026), current NHS advice on stopping drinking (below) |
| Result | **Signed with changes, 12 Dec 2026** |

This is guidance, not legal or medical advice.

> **23 Dec 2026 (RF-146):** the signed wording stands. When the note shows has changed: see [rulings of 23 Dec, 2](rulings-2026-12-23.md#2-rf-146-an-alcohol-free-day-and-the-safety-note). It replaces the condition named under "Covers" for the focus page, and adds points for the physician to confirm (condition 1 below).

| Key | Old (draft, 4 Dec) | Signed English (12 Dec) |
|---|---|---|
| `focusDetail.alcoholCaution` | If you drink every day, talk to a doctor or pharmacist before cutting out alcohol completely. | If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day. |

Why the changes:
1. **"cutting out alcohol completely" → "stopping or cutting down suddenly, even for a day".** The note appears next to "An alcohol-free day". A person who reads "completely" as "giving up for good" can think a single day off is not covered, yet that day off is exactly the moment the risk applies: withdrawal can start within 6-24 hours (5.4). NHS advice also warns about a sudden reduction, not only a full stop. "Suddenly" keeps the gradual steps we offer this group ("Choose a smaller glass", "A glass of water between drinks") outside the warning. "Even for a day" makes it plain that one day counts, without naming the risk.
2. **"a doctor or pharmacist" → "a doctor".** For smoking, a pharmacist is the right first contact (nicotine replacement, compliance 6.4). For alcohol, judging whether someone can stop safely and treating withdrawal is a doctor's job, and a pharmacist cannot prescribe that treatment. In Japan and Azerbaijan people do not usually take alcohol questions to a pharmacy. One contact is also simpler to translate and to act on.

Kept, and why it passes (HW, NR):
- "If you drink every day" is conditional and is about drinking, not about the person. It never says "heavy", "dependent", "addiction" or "withdrawal". It names no condition and makes no diagnosis (compliance 2.3).
- No "should" or "must", no "danger", no exclamation mark. Plain secondary text, not red and not an alert (5.4 item 3). It tells the person what to do, not what might happen to them.
- It is true whichever way the person qualifies. Someone who qualifies through the heavy-day answer but doesn't drink daily reads it as "not about me", and that is harmless.

Conditions:
1. **The physician advisor still confirms this wording and the condition (advisor-brief D4) before beta.** I signed the team's English so the build and the translations can move. It does not stand in for the physician. If the physician changes the English, it comes back to me, and Seima redoes AZ/JA.
2. **Seima may now translate this line** (batch 9 row 1). Glossary G16 applies ("spirtli içki" / 「お酒」). The AZ/JA must keep both "stopping or cutting down" and "suddenly". In JA, avoid 断酒 or any treatment word. I check AZ/JA with back-translations before they go to the native reviewers. **Done 14 Dec 2026 (#325; [rulings 14 Dec, 3](rulings-2026-12-14.md#3-rf-14-azja-of-the-d4-alcohol-safety-note)):** they may go to the native reviewers (batch 12). JA keeps 「医師に相談してください」, the one exception to G61 (glossary G61 note).
3. **Follow-ups for others:** Sulaman puts the English into `en.ts` and updates the two tests that compare the full text (`focusDetail.test.tsx`, `areaDetailScreen.test.tsx`). Malik updates MT-FOC-03 step 2 in `docs/qa/manual-test-cases.md` (it quotes the old text). Seima updates the English column of batch 9 row 1. The AZ/JA strings in the app stay marked `HW-UNCHECKED` until my AZ/JA check.

Sources: NHS, "Alcohol support" (it can be dangerous to stop drinking suddenly if you are physically dependent), https://www.nhs.uk/live-well/alcohol-advice/alcohol-support/; NHS, "Alcohol misuse" (get medical help before you stop or cut down if you have withdrawal symptoms), https://www.nhs.uk/conditions/alcohol-misuse/; NICE CG100 and CG115 **(verify edition)**. **(physician)** confirms.

## 6. Open items

| # | Item | Owner |
|---|---|---|
| 1 | Confirm in the signed DPA and Google's terms: zero retention including abuse-monitoring logs, caching off | Gunduz, founder **(counsel)** |
| 2 | Remove or block the phone's use of the `audio` voice path before release | Gunduz, Hirao |
| 3 | Privacy-policy line on keyboard dictation | Dr. Fatima **(counsel)** |
| 4 | Advisor confirms "Back to my log" returning to the voice text (not a confirm sheet) is right for the person | Mental-health advisor **(advisor)** |
| 5 | Need-help 4.3 item 3 and 4.4 updated for voice and onboarding | Halimat |
| 6 | Alcohol: filter `alcohol.oneMoreFreeDay` for the daily-drinking group; the note on focus detail and in area detail (5.4) | Sulaman, Halimat (spec line) |
| 7 | Alcohol note wording and the 6-7-day condition confirmed. Team English signed with changes on 12 Dec 2026 (5.5); AZ/JA checked by Dr. Fatima 14 Dec 2026 (#325), native review next; physician confirmation still open (D4) | Mental-health advisor and physician **(advisor)** |
| 8 | Optional: walk ideas before the 7,000-step idea for low step totals (5.3) | Halimat |
