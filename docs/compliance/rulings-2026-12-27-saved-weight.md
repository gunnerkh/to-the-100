# Ruling: old Body points after a weight is deleted (2i) (Dr. Fatima)

| | |
|---|---|
| Belongs with | `rulings-2026-12-27.md`, section 5, condition 5, "Known limit". That file isn't in this branch yet, so this is its own file and the branches don't collide |
| Status | **Team builds only.** Guidance, not legal or medical advice |
| Basis | Hirao's description. I didn't check this case in the code |

**Question:** if the app closes between deleting a weight and working out the scores again, or another phone rewrites the day in between, past days can keep their old Body points. This was accepted for yesterday. Does it also hold (a) for a weight deleted in the health app and (b) for up to 7 past days?

**Answer: yes to both, for team builds.** Only old points stay. The number is gone, and it needs a rare moment.

**Conditions**
1. The deleted number is gone from the phone and the account, and nothing uses it any more, the low-weight protection included.
2. Today's score is worked out without it at the next opening.
3. **Fixed before anyone outside the team gets the app,** together with RF-223. People are told "Your score will be worked out again without the deleted weight", and that must then be true for these days too.
4. The fix saves only the dates of deleted days, never a number. "Delete my health information" and deleting the account remove them. If a date is saved in a new place or sent to the account, compliance 3.4 and the privacy policy name it first.

**For information, no objection:** a day scored from an older weight that is then replaced can lose Body. That is better than using a deleted weight.

## "Is this right?" may also use the health app's weight (28 December 2026)

**Allowed.** Besides the score and the low-weight protection (section 5, condition 1), the saved weight from the health app may be used for one more thing: to check a typed weight for typing mistakes. The latest weight of the past 90 days counts, wherever it came from ([step 1, 3.1](step1-rulings-2026-12-26.md#31-limits)). It protects the same score from a wrong number.

**Conditions:** only on the phone, only with a valid health agreement and health information on, and never with a deleted weight. The result of the check isn't saved or sent. The window keeps its signed words: it never shows or mentions the other weight, also when weight numbers are hidden.

**Privacy policy, Android and iPhone:** the line on what weight is used for gets a few words, before anyone outside the team gets the build:

> **Weight:** your last weight of each day. For your "Body" area, to choose suggestions that suit you, and to check a weight you type for typing mistakes.
