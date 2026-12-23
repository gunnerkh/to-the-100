# Consent ruling (Dr. Fatima, 30 Nov 2026)

Approved by the founder. **This is guidance, not legal advice.** Items marked **(lawyer)** need counsel in that market. Background: [snap-confirm 15](../design/snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026), [compliance 3.3](compliance.md#33-consent-matrix), decision 44.

## 1. Test consents as `0.1-en`, `0.1-az`, `0.1-ja`

**Acceptable. This replaces `0.x-test`.** Major 0 already means "not real", and the server guard plus the placeholder test protect more than a suffix would. Conditions:

- `AI_ALLOW_FAKE_VENDOR` is never set on production.
- `aiConsent.requiredMajor` is at least 1 wherever a real vendor runs.
- Before real users arrive, a project that ever accepted major 0 has its major-0 rows deleted, or isn't used for launch.
- The first real text is 1.0. Everyone outside the team, beta testers included, must agree to 1.0 or higher. A 0.x number is never used for a different draft. Corrections to the same draft may keep its number while only the team has agreed to it. Once anyone outside the team has agreed to it, any change needs a new number. (Changed by Dr. Fatima, 23 Dec 2026, RF-149)
- No test banner: the raw `{AI_VENDOR_NAME}` token shows the text isn't final, and builds are internal (decision 42).

## 2. Is "statement + Agree and continue" explicit consent?

**Only if the whole explanation can be read, the agreement line (or tick box) sits directly above "Agree and continue", and "no" is as easy to reach as "yes".** The agreement line no longer has to stay in a fixed footer, because at larger text sizes that left too little room for the explanation. (Changed by Dr. Fatima, 23 Dec 2026, RF-169)

Health agreement screen, from 150% text size: the title, tick box and buttons may scroll with the text, because the button works only once the box is ticked. X stays visible. After a change of country this applies at every text size. The box is never pre-ticked and stays directly above "Agree and continue"; only "Tick the box to continue." may come between them. (Dr. Fatima, 23 Dec 2026)

AI reading agreement screen, at every text size: the title, explanation, agreement line (or tick box) and buttons scroll together, and only X stays fixed. The screen opens at the top. "Agree and continue" is directly below the agreement line or tick box, and "no" is directly below "Agree and continue" at the same size. Only "Tick the box to continue." or the save error may come between the agreement line or tick box and "Agree and continue". (Dr. Fatima, 23 Dec 2026, RF-169)

| Market | Ruling |
|---|---|
| EU (GDPR Art. 9(2)(a)) | Yes. EDPB Guidelines 05/2020 accept an express statement given electronically. |
| UK | Yes, if the line names health information. The ICO requires a "clear statement", not only an affirmative act (change 4). **(lawyer)** |
| Japan (APPI Art. 20(2)) | Yes. The PPC guidelines list clicking a button as consent. Foreign-transfer consent (Art. 28) depends on vendor and region. **(lawyer)** |
| Azerbaijan | Unclear. The law may require written or e-signed consent ([AZ question 7](lawyer-questions-azerbaijan.md)). **Use the checkbox until counsel answers.** **(lawyer)** |
| US (Washington MHMDA, similar states) | Yes: a clear affirmative act, separate from the terms, no dark patterns. Sending data to a processor is probably not "sharing". Link the consumer health data policy. **(lawyer)** |

**Checkbox where required:** use the onboarding T4 pattern. One unticked box carries the agreement line as its label, and the button stays the same and is never disabled. Tapping it unticked shows "Tick the box to continue." A ticked box followed by the secondary action counts as declined.

## 3. Decision 44 order

**Works.** There are two screens, each with its own act and record. If the user declines the health-data consent, no AI screen or AI row follows, and the user returns to where they were.

**Withdrawing the health-data consent must stop AI reading too.** AI reading only produces health logs, so without that consent there is no basis to keep the result.

- Turning off the health-data consent also stores `ai_logging` `granted = false`. Its dialog adds: "AI reading of photos and voice will turn off too."
- Turning it back on doesn't restore AI reading. The next AI tap shows both screens.

## Required changes

1. **Gunduz:** `ai-extract` refuses unless the latest health-data and `ai_logging` rows are both grants at their required majors.
2. **Hirao:** add release checks: the flag is unset on production, there are zero major-0 rows, and `requiredMajor` is at least 1.
3. **Sulaman:** put the agreement line directly above "Agree and continue" (section 2; no longer in a sticky footer, RF-169), build the health-off cascade, and add the checkbox variant behind a per-market setting (on for Azerbaijan).
4. **Halimat:** change the statement to: "By tapping "Agree and continue", I agree that To-the-100 sends my meal photos, voice recordings, text I type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above." Add the health-off dialog line.
5. **Seima:** AZ and JA for the changed strings.
6. **Kataoka:** record decision 44 in the log. Update snap-confirm 15.1, 15.2 (`0.1-{lang}`) and test 12.
7. **Malik:** add tests for the cascade, declining health (no AI screen), a major-0 grant refused on production, and the Azerbaijan checkbox.
8. **Dr. Fatima:** add the UK and MHMDA questions to the [EU, UK and US list](lawyer-questions-eu-uk-us.md) (done: question 27).
