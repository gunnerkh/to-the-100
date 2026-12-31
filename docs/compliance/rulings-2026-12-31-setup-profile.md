# The setup page Profile without a health agreement: ruling, 31 Dec 2026 (Dr. Fatima)

| | |
|---|---|
| For | RF-248 |
| Status | For team builds. Counsel confirms that birth year, sex and height may be asked without the health agreement in each market |
| Based on | [Step 1 rulings](step1-rulings-2026-12-26.md) 5.4 no. 4 (Profile in Me already hides the health fields), [compliance](compliance.md) 3.3 item 3 (wheelchair use is health data), decision 51 |

This is not legal or medical advice.

## Fields without a valid agreement

| | Fields |
|---|---|
| May be asked and kept | Birth year (with the 18+ check), sex, height. Each can be skipped |
| Not asked, not saved | Weight and wheelchair use. "Hide my weight numbers" goes too, because there is no weight to hide. The switch isn't shown, but a choice that is already saved stays, also after "yes" and then "no" |

## What happens when

- **Declined:** the page stays, with only the three fields.
- **Never answered, or must be asked again:** a link goes to the agreement first, like the other setup health pages.
- **The agreement stops counting while the page is open:** weight and wheelchair use aren't saved. The other three may be.
- **"Yes", then back and "no", during setup:** the weight and wheelchair use given in this setup are cleared if the account doesn't have them yet. What the account has is never cleared or overwritten. For someone who has finished setup, decision 51 stays: turning health information off keeps what is saved.
- **"Yes" later in setup:** weight and wheelchair use must still be reachable. How is a design choice (Halimat).

## Text

For the version without the agreement: "You can skip these. They help us set fair targets if you turn on health information later." English signed for team builds; Azerbaijani and Japanese by Seima are [approved for meaning](../localisation/setup-profile-without-agreement-strings.md) for team builds (31 Dec); the native review is still needed.

## Tests

Each state of the agreement; "yes" and then "no"; a wheelchair answer from the account that survives a "no".

## Answers from a setup whose agreement stopped counting (31 December 2026)

Found by Gunduz in the review of this part: answers could stay on the phone after a "no" from another phone, or when the app closed right after "no". After a later "yes" they would have gone to the account.

**Rule: if the latest answer is "no" while setup isn't finished on this phone, all health answers from this setup are cleared. If the agreement must be asked again, they are kept but not used or sent, until the person answers.**

**Clarified 31 December 2026 (Dr. Fatima): while setup isn't finished on this phone, any "no" it hasn't handled yet clears the health answers given in this setup before that "no", even if a "yes" came after it.** The "no" ended the agreement they were given under, and a later "yes" doesn't bring them back. The person can answer again.

- This holds when the phone learns of the "no" and the "yes" in one sync, and when clearing failed after the "no" and a "yes" then comes from another phone. The "no" counts as handled only once clearing has worked; until then the answers aren't used or sent.
- An older "no", from before the "yes" these answers were given under, clears nothing. An example is a "no" from last year in the history of an account the person signs in to now. If the order isn't known, clear.

| State during setup | Health answers from this setup |
|---|---|
| "No", on this phone or another | Clear |
| Never agreed | Clear. There should be none, and there would be no basis to keep them |
| Must be asked again, or the app must be updated first, after an earlier "yes" | Keep, unused and unsent |
| Valid "yes", with no unhandled "no" after the answers were given | Keep and use |

- **When:** as soon as this phone learns of the "no" (also one from another phone, while setup is open here), when setup finishes, and at each app start while setup isn't finished. At the latest, before a new "yes" is stored: answers from before a "no" never count again under a later "yes". If that clearing fails, the "yes" isn't stored and the person can try again. This doesn't apply to "must be asked again" without a "no": those answers are kept.
- **Only after the agreement has really been read.** If reading fails: clear nothing, use nothing, check again next time.
- **Never touched:** what the account already has, birth year, sex, height, the main focus, "Hide my weight numbers", and a check-in already saved as a normal check-in.
- **After "must be asked again":** a "yes" copies the answers, dated to the day setup finished, except mood and drinks (next point). A "no" before setup is finished clears them. A "no" after it follows decision 51: what is saved stays, unused, and the person can delete it.
- **Mood and drinks from the setup check-in are an exception: never back-dated.** They describe one day.
  - "Yes" on the check-in day setup finished (until 04:00): they become that day's check-in, as now, but only if that day has no saved check-in yet. If it has one, even partly filled in, nothing is added and the setup copy is cleared: an answer the person cleared must not come back. They can still answer in the check-in.
  - "Yes" on a later day: they aren't saved as a check-in for any day. Once setup is finished and the "yes" has been stored and read, the setup copy is cleared and isn't used for a score first, so no unused health answer stays behind. This also applies if that day's check-in holds only some of the answers.
  - Clearing never touches a saved check-in. If it fails, the copy stays unused and clearing is tried again at the next start.
- **Wheelchair use when the account has another answer:** after a valid "yes", the answer given in this setup replaces the account's, as with a normal "yes". It is the person's own, newer answer, and they can change it in Profile. Until the "yes", the account's answer isn't touched; after a "no", it stays. A question left empty or skipped never replaces or clears the account's answer.
- **All setup health answers,** not only weight and wheelchair use.
- **Tests for these two:** "yes" on the same day and on a later day, with no check-in, a partly filled one and a full one; a failed clear; a different wheelchair answer in the account with "yes", "no", still waiting, and the question skipped.

How long answers may be kept while someone hasn't answered is still open with counsel (question L14).

## Health answers after setup: saving needs a valid agreement (RF-250, 1 January 2027)

For team builds. Not legal or medical advice.

**Rule: new or changed health information is stored only if the agreement is valid in the same step as the save. Deleting and stopping always work.** What was saved before stays, unused (decision 51). This includes what the app saves by itself.

| Action | Without a valid agreement |
|---|---|
| Save or change an answer, reading, weight, check-in, review or quit plan | Refused, nothing stored |
| Delete a reading, weight or answer, or clear an answer without giving a new one | Works |
| Stop the quit plan, or "No, not right now": the quit date goes | Works, also if the plan's last day has passed. It must not first end the plan by itself (next rows) |
| "Yes, keep my quit date" | Refused: it saves a new answer, that the person has quit |
| The plan ends by itself after a year | Waits. It reads the check-ins and saves a new answer about smoking. It runs at the first read after a valid "yes", dated to the anniversary as now |
| "Leave blood sugar out of my score", and "Count it again" | Refused, both. The choice is health information itself, and no score is worked out meanwhile, so nothing is lost by waiting. The switch goes back and never looks saved |

- **Deleting without an agreement** stores only the usual delete marker. RF-250 changes nothing about when it is sent. Past scores are worked out again only after a valid "yes".
- **"Must be asked again", "update the app first" and "never answered":** refused in the same way.

**What the person sees**

- The page then shows or closes as it already does for that state. **If the person tapped to save something, one short message is needed too,** or they would think it was saved. Never "Try again": that can't work here. English signed for team builds; AZ and JA by Seima, then my meaning check:

| State | Text |
|---|---|
| "No" | That wasn't saved, because health information is off. |
| Must be asked again, or never answered | That wasn't saved. Please answer the health agreement first. |
| Update the app first | That wasn't saved. Please update the app first, then answer the health agreement. |

- No message for what the app saves by itself.
- **The typed answer:** after a "no" it goes. In the other states it may stay on the open page, only in memory. It is never stored, and never saved by itself after a "yes": the person taps again. If the page closes, it goes. Keeping it isn't required.

**Tests:** for each kind of save, the "no" arrives between the tap and the save, and the same with "must be asked again"; each delete and stop works in both states; a plan whose year has passed is stopped, and another ends by itself after a later "yes"; both directions of leaving out blood sugar.
