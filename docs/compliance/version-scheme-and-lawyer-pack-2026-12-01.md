# Health-consent versions, K5 disclosure, lawyer pack and the health-off dialog: Dr. Fatima, 1 Dec 2026

The founder approved this task on 1 Dec 2026. **Guidance, not legal or medical advice.** Items marked **(verify)** go to counsel in that market. Background: [F8 and consent answers](f8-and-consent-answers-2026-12-01.md), [consent ruling](consent-ruling-2026-11-30.md), [architecture 13.3](../architecture/architecture.md#133-health-data-consent-versions-1-dec-2026-hirao-ruled-by-dr-fatima-with-changes-c1-c7), [compliance 3.3](compliance.md#33-consent-matrix).

## 1. Hirao's health-consent version scheme (architecture 13.3)

**Ruling: OK with changes.** `{major}.{minor}-{market}` meets the requirement in [F8 answers](f8-and-consent-answers-2026-12-01.md#health-consent-version-floor-requirement). A major marks a forcing version, so no separate list is needed. The server floor per market can change without an app release. Declining runs the withdrawal cascade. Build it with the seven changes below.

**C1. Old dated rows count as major 0, not 1.** No real user has seen a health-consent text yet. Builds are internal (decision 42) and there is no hosted project (decision 30). The dated texts have not been checked by counsel, and the Azerbaijan form is still open. If dated rows counted as major 1, test-build grants would pass as real ones, which is one of the five forcing triggers. So:
- Map `YYYY-MM-DD-{market}` to `0.0-{market}`.
- The first text shown to real users is `1.0-{market}`. Real users are everyone outside the team, beta testers included.
- A 0.x number is never used for a different draft. Corrections to the same draft may keep its number while only the team has agreed to it. Once anyone outside the team has agreed to it, any change needs a new number ([consent ruling 1](consent-ruling-2026-11-30.md#1-test-consents-as-01-en-01-az-01-ja)). (Changed by Dr. Fatima, 23 Dec 2026, RF-149)
- Hirao: extend release check 13.2(b) to health. No health `consents` row with major 0 may exist on a launch project.

**C2. Fail closed.** A grant counts only if all three hold:
- its market has a row in `consent_floors`;
- its major is at least that row's `required_major`;
- its market matches the user's current market.

A missing floor row, an unknown market or a version that can't be parsed all mean "below the floor", never "pass". Add a floor row for every market code, including the fallback market for English worldwide.

**C3. The market comes from a setting, not from location.** The user's market must be a stored account or app setting (the market whose text they were shown), never GPS or IP, so travel never triggers a re-consent. If the user changes market, the grant for the old market's text doesn't count. They see the new market's text first.

**C4. Store the language shown.** Each health `consents` row must also record the language of the text the user saw (a `language` column; the version string can stay `1.0-jp`). Proving consent (GDPR Art. 7(1)) means we can show the exact text, and one market can have texts in more than one language (for example English in Japan). Keep every market and language text for every version in the repository (compliance 3.3).

**C5. The phone enforces the floor too.** The first beta runs on the phone only (decision 30), and scoring and Health reading happen on the phone. A server-only floor would gate nothing there.
- The app ships a built-in floor per market.
- It applies the higher of that built-in floor and the last floor it fetched from the server.
- Below the floor, the phone treats the health consent as off. That means Home state H1: no scoring, no Health reading, no health sync. The app then shows the consent again with the "changed" line.

**C6. Floor changes are audited and safe to roll out.**
- In production, change floors only by a reviewed migration, or by the service role writing to an append-only history table (who, when, old and new value, reason, linked text version). Silent edits are not allowed.
- Never raise a floor above the highest major whose text is in a released app build for that market, or users can't re-consent at all. Builds that are too old show "Update the app to keep using your score" while the floor stays raised. The legal trigger comes first; the rollout plan has to follow it.
- Lowering a floor is only for fixing a mistake, with my sign-off.

**C7. What happens to the AI consent when health is forced again.**
- A user who agrees again to the new health major keeps their existing AI grant, because it wasn't withdrawn and has its own floor.
- A user who declines gets the full cascade: health `granted = false` and `ai_logging` `granted = false` (consent ruling 3).
- Closing the "changed" screen stores nothing, and processing stays stopped.

**Compliance 3.3 note:** added. The version suffix is the language for AI reading and the market for health (health rows also store the language). A health major asks again before any further health processing or sync, not "at the next use of that feature". Dated health versions count as major 0.

**For Hirao:** please edit the "Old rows" bullet in architecture 13.3 to match C1, and add C2 to C6 to the build notes. Gunduz and Sulaman's estimates probably grow a little because of C4 (a column) and C5 (the phone-side floor).

## 2. K5 Smoke-free disclosure (`scoreInfo.smokeFreeQuit`)

**Not approved as written.** "After that, points rise each year" is not what the method does. Scoring spec 6.3 gives:

| Time since quit date | Points (of 13) |
|---|---|
| Less than 1 year | 6 |
| 1-5 years | 9 |
| 5-15 years | 11 |
| 15 or more years | 13 |

So points rise in steps, not every year. Method disclosure (Apple 1.4.1) has to be accurate.

**Superseded on 1 Dec 2026 by decision 54** (no points on the quit date): the current approved wording of both strings is in [F15 checklist 9.1](f15-consent-checklist.md#91-f10-smoke-free-lines-after-decision-54-approved) ("…0 points until the day after their quit date. From then…" and "Points start the day after your quit date…"). The text below is kept as the record.

**Replacement wording (co-signed):**

> For people who smoke, this area counts 0 points until their quit date. From that date it gives part of the points, with more after 1, 5 and 15 years.

- It is general method text, the same for every user, and never shows the user's own state.
- "People who smoke" is correct: vaping only scores 3, not 0. Don't widen it to "smoke or vape".
- If the quit-year bands in the `smokeFree` config change, this string changes with them (HW).
- **Same problem on area detail:** `pillar.smokeFree.pointsFromQuit` says "Points start from your quit date and rise each year after." Replace it with: "Points start from your quit date and rise over the years after." (Halimat to update the spec, Seima to update the AZ and JA strings; string inventory row 523.)

## 3. Lawyer pack: send this week (decision 49)

Added on 1 Dec 2026 (unless a question was already in a list):

| Topic | EU, UK and US list | Japan list | Azerbaijan list |
|---|---|---|---|
| Erasing already-synced health data after a health withdrawal | Q28 (GDPR Art. 17(1)(b), 7(3); UK) | Q23 (APPI) | Q17 |
| Data kept on the phone only without the health consent (F6, H1) | Q29 | Q24 | Q17(c) |
| US MHMDA "sharing" (processors, buddies) and consent to collect | Q27(b) already asked for AI; Q30 widens it to the health consent and buddy sharing | — | — |
| UK statement plus button | Q27(a) already asked; it applies to the AI consent only, because the onboarding health consent is a ticked box in every market (T4). Q31 asks whether the two forms side by side are a problem | Q2 covers the form | — |
| Azerbaijan consent form (the checkbox) | — | — | Q18 quotes both checkbox forms exactly (Q7 kept) |
| The re-consent trigger list (version floor) | Q32 | Q25 | Q19 |
| **Added 14 Dec 2026:** the local "first score seen" mark stored before the product-improvement consent (ePrivacy Art. 5(3), UK PECR reg. 6; low risk; nothing waits on it; [rulings 14 Dec, 1](rulings-2026-12-14.md#1-rf-100-fs1-the-local-first-score-seen-mark)) | Q33 | — (no ePrivacy equivalent; the mark leaves the phone only as a first-party event) **(verify)** | — **(verify)** |

### Cover note (the founder can copy this)

> Subject: To-the-100: questions for a written opinion and a fee quote
>
> We are building a consumer wellness app (a healthy-habits score, not a medical test). Attached are our questions for your market and the documents they refer to. Please send back a fixed or capped fee quote and a timeline. We plan a test with real users from 1 February 2027. The part "What we need back" says which questions we need answered before it, and by when. We can send screenshots on request.

| Send to | List | Attach | Priority questions | Timing |
|---|---|---|---|---|
| **Azerbaijan**: 2-3 lawyers, ask each for a quote | [lawyer-questions-azerbaijan.md](lawyer-questions-azerbaijan.md) | [Intended-purpose memo](intended-purpose.md) | Q1-Q2 hosting and localisation (decides the backend); then Q7 and Q18 consent form; Q17 erasure | Send this week; **hire one by 12 Dec 2026 (decision 30)**; hosting answer within 2 weeks of hiring |
| **Japan**: one firm | [lawyer-questions-japan.md](lawyer-questions-japan.md) | Memo, [Health Connect text](privacy-policy-health-connect.md), [paywall spec](../design/paywall.md) | Q7 (PMD Act), Q5 (EU hosting), Q13-16 and Q18 (paywall), Q23-24 (withdrawal) | Send this week |
| **EU and UK**: one firm; **US (California and Washington)**: same firm or a separate, smaller engagement | [lawyer-questions-eu-uk-us.md](lawyer-questions-eu-uk-us.md) | Memo, Health Connect text, paywall spec, [consent ruling](consent-ruling-2026-11-30.md) | Q1, 5, 10, 15, 20 (trader, order button, withdrawal function); Q16 (DMCC, Jan 2027); Q27-31 (consent form, MHMDA, erasure) | Send this week |

**Changed 23 Dec 2026 (Kataoka):** each list now has its own "Attachments" row and "Dates" part. Use those instead of the "Attach", "Priority questions" and "Timing" columns above. Don't send the consent ruling: attachment D has the texts. The attachments are the files `lawyer-attachment-a` to `-d`, not our own pages. Attachment C isn't for Azerbaijan.

Don't send internal notes such as hosting cost plans or team names. Delete the last part of each file, "Not for sending", before you send it.

## 4. The health-off dialog (`me.privacy.healthOff.body`)

Current text: "Your score, area levels and weekly review will turn off. What you've already saved stays. You can turn this back on in Me."

**Accurate as far as it goes. Not sufficient as written.**

1. **What it leaves out.** The same consent covers reading Apple Health and Health Connect (3.3), Home's Steps and Sleep rows (F6), the Health numbers row (H1) and the score that buddies see (H15). A user turning off their consent needs to know all of these stop.
2. **No deletion offer.** Compliance 3.3 says "withdrawing consent stops processing and offers deletion", and onboarding screen 3 promises "You can delete everything at any time." The dialog offers neither deletion nor a route to it. "Delete my account" is the only deletion in Me today.
3. **"Stays" is ambiguous.** It doesn't say where, or that the data is no longer used. In the phone-only beta it is true for this phone. Once health data syncs to a server, keeping the server copies after withdrawal may not be lawful. GDPR Art. 17(1)(b) and the EDPB consent guidelines 05/2020 (withdrawal section; paragraph to verify) suggest deleting data held only on consent once consent is withdrawn, unless another basis applies. **(verify: EU Q28, Japan Q23, Azerbaijan Q17).**

**Replacement body (beta, phone only):**

> Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me.

- `{healthApp}` = "Apple Health" or "Health Connect" (existing platform names). The AI line (`aiLine`) stays as a separate paragraph, as specified.
- **New action needed:** "Delete my health information" in Me → Privacy and data. It deletes health logs, check-in answers, health numbers and score history on the phone and keeps the account, the settings and the `consents` rows. The consent rows are proof of consent and withdrawal (Art. 7(1)) and are not health data. Use two steps, like account deletion. Halimat writes the copy, Seima translates it, and I check it (HW). ~~Until this action exists, the last sentence reads "You can turn this back on in Me. To delete everything, use Delete account."~~ **Superseded later on 1 Dec 2026** ([compliance 3.3, ruling of 1 Dec 2026](compliance.md#33-consent-matrix), item 2): account deletion is also F15, so the interim body ends at "You can turn this back on in Me.", internal builds only.
- **Before any hosted backend:** the body must also cover server copies. After counsel answers Q28, the line will be either "Copies on our server are deleted" or "Copies on our server are kept until you delete them". Don't ship sync with the beta wording.
- **Check-ins with the consent off (score display rules, open point 4):** keep the answers on the phone only: not scored, not synced and not sent anywhere, as built. This matches F6 and stays until counsel answers EU Q29, Japan Q24 and Azerbaijan Q17(c).

**For Malik's device run:** after "Turn off", check each of these:
- no new Health reads;
- the Steps and Sleep rows are hidden;
- the score is hidden for buddies;
- no sync of health tables (once sync exists);
- `ai_logging` is set to `granted = false` if AI reading was on;
- data saved earlier is still on the phone and unchanged;
- turning health back on shows the consent text and leaves AI reading off.
