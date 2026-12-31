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

| State during setup | Health answers from this setup |
|---|---|
| "No", on this phone or another | Clear |
| Never agreed | Clear. There should be none, and there would be no basis to keep them |
| Must be asked again, or the app must be updated first, after an earlier "yes" | Keep, unused and unsent |
| Valid "yes" | Keep and use |

- **When:** when setup finishes, and at each app start while setup isn't finished.
- **Only after the agreement has really been read.** If reading fails: clear nothing, use nothing, check again next time.
- **Never touched:** what the account already has, birth year, sex, height, the main focus, "Hide my weight numbers", and a check-in already saved as a normal check-in.
- **After "must be asked again":** a "yes" copies the answers, dated to the day setup finished. A "no" before setup is finished clears them. A "no" after it follows decision 51: what is saved stays, unused, and the person can delete it.
- **All setup health answers,** not only weight and wheelchair use.

How long answers may be kept while someone hasn't answered is still open with counsel (question L14).
