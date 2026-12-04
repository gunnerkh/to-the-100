# Self-harm sheet rulings SF1 and SF3 (4 Dec 2026, round 26)

| | |
|---|---|
| Author | Dr. Fatima, 4 Dec 2026, round 26 |
| Answers | Malik's [self-harm sheet test plan](../qa/self-harm-sheet-test-plan.md) section 1: **SF1** (voice text sent to the AI vendor) and **SF3** (onboarding "Something else" text). SF2 stays with Halimat; SF4 follows from SF1 rule 2 below |
| Based on | [need-help.md 4.1-4.4](../design/need-help.md#4-automatic-opening-on-explicit-self-harm-language), [compliance 3.3, 3.4, 5, 6.1](compliance.md), the [English draft list](self-harm-phrases-draft-2026-12-04.md) section 2, [F15 plan](../architecture/f15-privacy-and-account-plan.md) (onboarding answers are phone only), architecture 7.2, and the code on `main` at #190 |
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

The rule in compliance 5 stands and matters more here: **zero retention, no training, EU (or Japan) region, signed DPA**. The consent sentence "Neither we nor {AI_VENDOR_NAME} keep it" is used only if this holds. Concretely, before any real-user build:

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

## 5. Reminder copy (round 26)

Halimat's reminder copy was not on a `halimat-round-26` branch when I checked (4 Dec), so there is no sign-off yet. What I will check when it lands: neutral text only (no health words, no score, no mood or WHO-5 content, nothing from the person's own text), no guilt or streak pressure, no lock-screen detail beyond "check-in" or "weekly review", quiet hours 21:30-08:00, and nothing sent or scheduled because the sheet opened (SH-S6).

## 6. Open items

| # | Item | Owner |
|---|---|---|
| 1 | Confirm in the signed DPA and Google's terms: zero retention including abuse-monitoring logs, caching off | Gunduz, founder **(counsel)** |
| 2 | Remove or block the phone's use of the `audio` voice path before release | Gunduz, Hirao |
| 3 | Privacy-policy line on keyboard dictation | Dr. Fatima **(counsel)** |
| 4 | Advisor confirms "Back to my log" returning to the voice text (not a confirm sheet) is right for the person | Mental-health advisor **(advisor)** |
| 5 | Need-help 4.3 item 3 and 4.4 updated for voice and onboarding | Halimat |
