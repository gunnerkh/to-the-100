# The AI agreement names the country (RF-172)

| | |
|---|---|
| Status | Design, 2 January 2027. For Hirao's review |
| Rules from | Dr. Fatima's ruling of 23 December 2026 and Hirao's conditions, both in the RF-172 row of the [findings](../process/review-findings-2026-12-05.md) |
| Not included | Different legal lines inside the EU. Counsel still has to answer. The EU stays one choice until then |

## The problem

What a person sees on the AI agreement depends on their country: Azerbaijan has a tick box, the others a statement, and the legal line may differ. The saved version has only the number and the language (`0.2-az`), so it doesn't show what the person agreed to.

## What is saved

- **Version:** `{major}.{minor}-{country}`, as for the health agreement, for example `0.3-az`. The countries are the same six: `ww`, `uk`, `us`, `eu`, `jp`, `az`.
- **Language:** in the `language` column of `consents`, which the phone and the server already have. No new migration.
- **Old answers** have no language saved. `az` in an old answer means the language, so an answer without a language never counts. Only team phones have such answers; they are asked again. Nothing is rewritten.
- The AI text goes from 0.2 to 0.3, because the form of the version changes. The words stay the same.
- A health "no" that also turns AI reading off copies the version **and the language** of the AI "yes".

## When an AI "yes" counts

All of these, on the phone and on the server:
1. It is the latest AI answer, and the health agreement counts, with no health "no" since (as today).
2. It has a language, and its major is the required one or newer (as today).
3. **New:** its country is the saved country. No saved country means no.

Nothing is written when the country changes. So going back to the old country makes the old "yes" count again, but only while it is still the latest answer and the other rules hold.

## Phone

- `status()` answers `granted`, `needed`, `changed` (the text changed) or, new, `countryChanged`. Only `granted` allows reading. Me shows "Off" for the others.
- `decide` also gets the country whose text was shown. If another country was saved meanwhile, nothing is stored and the page shows the right text.
- **A result on its way:** when the answer comes back, the phone checks `status()` again and drops the result if it isn't `granted`.
- **Before a read,** the phone now also sends a waiting country change, not only a waiting answer. Otherwise the server would refuse after someone goes back to the old country.
- **After a country change,** the AI agreement doesn't follow the health one. It shows at the next tap on an AI feature, or when the person turns AI reading on in Me.

## Server

`ai-extract` also reads the saved country (`user_settings.consent_market`, as the caller) and refuses with `consent_required` and `ai_logging` when rule 2 or 3 fails. A country that can't be read is an error, never a yes. Storing an answer for another country stays allowed: it is history.

## Frozen copies

One file per version, country and language: `ai/0.3/az.en.json`. It holds only the form that country shows: the tick box line or the statement. The copies under `ai/0.2` stay. Switching a country between the two forms changes its copy, so from 1.0 it needs a new version.

## Texts (signed by Dr. Fatima for team builds on 2 January 2027, in English, Azerbaijani and Japanese; native review and counsel are open)

- On the AI agreement, after a country change: "You changed your country, so we're asking you again. Until you agree, AI reading is off."
- In "Change your country?", only if AI reading is on: "AI reading will turn off too. We'll ask you again the next time you use it."

"AI reading is on" means that `status()` is `granted` for the country saved before the change. `hasAiGrant` isn't enough: it is also true while health information is paused, so someone who goes from A to B to C without answering would read that AI reading will turn off, although it is already off.

**For counsel, before the AI text becomes 1.0:** someone goes from A to B, agrees to the health agreement there, doesn't answer about AI reading, later goes back to A and agrees to the health agreement again. Their old AI "yes" for A counts again without a new question. The rule allows it, and Dr. Fatima accepts it for team builds. But the person had read "We'll ask you again".

## Tests Dr. Fatima asked for

1. From A to B and straight back: AI reading is on again, with no question.
2. The longer way back, as above.
3. From A to B to C without answering: the second window doesn't have the line about AI reading.
4. An AI "no" given in B: AI reading stays off after going back to A.

## Order

The server and the app change together. An older app would be asked again on every read by the new server; only the team has one. Must be in before the AI text becomes 1.0.
