# Quit plan for vape-only users: scoring and wording ruling

| | |
|---|---|
| Ruling by | Dr. Fatima (clinical and compliance advisor), 2 December 2026 |
| Founder decision | 59: the quit plan covers vapers too, with the same date flow as smokers; Dr. Fatima sets how vapers score |
| Applies to | [Scoring spec 6.3](../scoring/scoring-spec.md) (quit mode), `core-scoring` `tobaccoInputForQuitPlan`, quit-plan screen copy (Halimat), AZ/JA wording (Seima) |
| Status | Ruling for the team. Vaping points are still provisional ([scoring spec open item 5](../scoring/scoring-spec.md#13-open-items-for-advisor-sign-off); [advisor brief item 5](advisor-brief.md#7-one-sheet-the-10-provisional-scoring-values)); the clinical advisors confirm the values. Section 6: HW sign-off of the quit-plan screen copy, 2 Dec 2026. Section 7: addendum for decisions 61 and 62, and answers to the team in 7.4, 2 Dec 2026 ([AZ/JA check](quit-plan-azja-check-2026-12-02.md)) |

**This is not medical or legal advice.** It is a product-safety and scoring ruling. Items marked **(verify)** need a qualified lawyer in that market.

## 1. Who this covers

- **Vape-only user:** the onboarding answer is "Yes" with **Vape** as the only product (status "Currently vapes only", 3 of 13).
- **Anyone who also uses tobacco** (cigarettes, heated tobacco, hookah, cigars or pipe), with or without a vape, is a current smoker and follows the smoker quit-mode rules already in 6.3. Heated tobacco (JA 加熱式たばこ, IQOS and similar) **is tobacco**, not vaping.

## 2. The ruling

| # | Question | Ruling |
|---|---|---|
| 1 | Up to and including the quit date | **The vaper keeps their vape-only points (3), not 0.** The level shown is `quitPlan`, as for smokers. Starting a quit plan must never lower a score; giving 0 would punish the intent to quit and would score a vaper like a smoker, which Life's Essential 8 does not do. |
| 2 | After the quit date | **From the next check-in day (04:00) they count as "quit less than 1 year" (6).** The steps then follow the smoker ladder on the anniversaries of the quit date: **9 at 1 year, 11 at 5 years, 13 at 15 years.** Years count from the quit date, as for smokers. |
| 3 | Slips and the 3-of-7 rule | **A slip is any day the user reports using any tobacco or nicotine product: vaping counts, and smoking counts.** The check-in's "I slipped" doesn't ask which product, and it shouldn't in v1 (data minimisation, no blame). A slip on the quit date itself doesn't count. **On 3 or more slip days in the last 7, a vaper goes back to vape-only (3), not to current smoker (0)**: we can't tell from a slip what they used, and the 3-of-7 rule returns people to where they started, never below it. If they now smoke tobacco, that is a change to their tobacco answer (in Me), scored by the main 6.3 table. |
| 4 | Wording | See section 4. |

### Why these values

- **Life's Essential 8** (Lloyd-Jones et al., Circulation 2022) scores current e-cigarette use at 25 of 100, not 0. That is why vape-only is 3 of 13 and why a vaper's quit date must not drop them to 0.
- **The long-term health effects of vaping are not established** (US National Academies, *Public Health Consequences of E-Cigarettes*, 2018; research report, "Scoring the 13 Clean Air points"). There is no published curve of risk after someone stops vaping. So the 1, 5 and 15-year steps for vapers are a **design choice, not evidence-fitted**: we reuse the smoker ladder (built on Jha et al., NEJM 2013) because (a) it is one rule and one date flow, as decision 59 asks; (b) we don't know a vaper's earlier smoking history, so we must not give an ex-vaper more than an ex-smoker; and (c) it ends at 13, the same as "never used".
- **A known deviation, for the advisors.** In Life's Essential 8, "quit less than 1 year" and "current vaping" score the same (25). Our ladder already gives "quit less than 1 year" more (6 of 13, about 46%), so a vaper rises from 3 to 6 the day after the quit date. I accept this: it rewards stopping nicotine and matches the smoker flow. The advisors may change it under open item 5; if they change the vape-only value, the value before the quit date and after 3-of-7 slips changes with it.

## 3. Scoring spec 6.3 addition (approved wording)

Hirao can paste this as a new bullet after "Quit mode (decision 54)" and its approval line:

> - **Quit mode for vape-only users (decision 59).** Users whose only product is a vape follow the same quit-date and check-in-day rules, with three differences. Up to and including the quit date, Smoke-free keeps the vape-only points (3; level `quitPlan`): starting a quit plan never lowers the score. From the next check-in day they count as "quit less than 1 year", and the 1, 5 and 15-year steps come on the anniversaries of the quit date, as for smokers. A slip is any day they report using any tobacco or nicotine product, vape or tobacco; if they report this on 3 or more of the last 7 days (not counting the quit date), they count as vape-only again, not as a current smoker. Anyone who also uses a tobacco product (cigarettes, heated tobacco, hookah, cigars or pipe) follows the smoker rules above.
> - *Approved by Dr. Fatima, 2 Dec 2026 ([vape quit-plan ruling](../compliance/vape-quit-plan-ruling-2026-12-02.md)).* The vape-only value is provisional (open item 5); if the advisors change it, the values before the quit date and after 3-of-7 slips follow. This changes how scores are calculated, so the next config version lists it in its release notes.

Related spec lines (Kataoka to apply):
- Section 7, exception line: "a current smoker, **or a vape-only user before their quit date,** sees 'Quit plan' on Smoke-free instead of a level."
- Section 9, weekly focus: exclude Smoke-free for current smokers **and for anyone with an active quit plan** (they get the quit plan instead).
- Section 12, proposed tests:

| # | Situation | Expected |
|---|---|---|
| 13 | Vape only, quit date tomorrow | Smoke-free = 3, level `quitPlan` |
| 14 | Vape only, quit date 2 Dec; check-in day 3 Dec (04:00), no slips | Smoke-free = 6 |
| 15 | Vape only, quit date passed 10 days ago, slips on 3 of the last 7 days | Smoke-free = 3 (vape-only again), not 0 |
| 16 | Vape only, quit date 2 years ago, no recent slips | Smoke-free = 9 |
| 17 | Vape and cigarettes, quit date tomorrow | Smoke-free = 0 (smoker rules) |
| 18 | Vape only, slip on the quit date and 2 more in the window | Smoke-free = 6 (the quit-date slip doesn't count) |

**Engine note (Hirao).** `tobaccoInputForQuitPlan` needs the user's status before the plan (for example `baseline: 'current' | 'vapeOnly'`, taken from the onboarding answer in `firstScore.ts`). It returns the baseline up to the quit date and on 3-of-7 slips, and the former-user status after the quit date. The slip path must not send a vaper to `current` through `isCurrentSmoker`. The status line on the area detail ("Quit less than a year ago") is neutral and works for vapers as is.

## 4. Wording limits for the vaper quit-plan copy

The 2.3 wording table in [compliance](compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) still applies. For vapers, also:

| Allowed | Not allowed | Why |
|---|---|---|
| "A quit plan works for vaping too, when you're ready." (already approved, `pillar.smokeFree.vapeQuit`) | "Vaping is safer / less harmful than smoking", "95% safer", "harm reduction" | Comparative health claims about a nicotine product; contested evidence; in the EU and UK, text that promotes e-cigarettes is restricted (Tobacco Products Directive 2014/40/EU, Art. 20(5); UK TRPR 2016) **(verify)** |
| "Day {day} of your quit plan." / "{n} vape-free days" | "Smoke-free days" for a vaper (they weren't smoking) | Accuracy |
| "Your Smoke-free points stay as they are until your quit date. From the next day, they go up." | "Quitting vaping adds years", "protects your lungs/heart", any disease name | No lifespan or disease claims (2.2 rule 3) |
| "Slipped? One day doesn't undo your plan." | "You failed", "relapse", "addiction", "withdrawal", "dependence" as labels for the user | Supportive language; no diagnosis (6.4; 2.3 "treat nicotine addiction") |
| "Urges usually pass. Try a short walk or a glass of water." | Recovery timelines for vaping ("after 20 minutes…", "after 2 weeks your lungs…") | Timelines only from WHO or a national health service, and none of these is established for vaping (clinical review) |
| "For help with nicotine replacement, talk to a pharmacist or your doctor." (widened in section 6, item 2) | Recommending a product, a nicotine strength, tapering doses, or switching smokers to vaping | Treatment advice; makes the app a cessation tool (clinical review: cessation DiGAs are CE-marked devices) |
| — | Brand names, flavours, where to buy | Could read as promotion |
| — | "Tell a buddy", "Share your progress" or any social prompt about quitting (added 2 Dec 2026, decision 62, section 7.2) | Smoking status is never shareable; a prompt pressures disclosure |

**Markets.**
- **Japan:** 電子たばこ (liquid vapes) and 加熱式たばこ (heated tobacco) must stay separate in every string; the vaper flow is for 電子たばこ only. Nicotine-containing e-liquids are regulated as medicines in Japan and are not sold in shops **(verify)**, so JA copy must not assume or suggest buying nicotine vapes.
- **Azerbaijan:** use "elektron siqaret" as in onboarding (batch 2 row 100 replaced "Veyp"; glossary G107, G108; corrected 2 Dec 2026, section 7); "çəkmək" in "Bir az çəkdim" covers vaping.
- **All markets:** a warning like the alcohol withdrawal note is **not** needed: stopping nicotine is not dangerous in the way stopping heavy drinking can be. Mentioning a pharmacist or doctor for support is enough.

## 5. What happens next

1. Kataoka logs decision 59 in the [decisions log](../product/decisions-log.md) with a link to this ruling.
2. Hirao adds the section 3 wording to scoring spec 6.3, the baseline input to `tobaccoInputForQuitPlan`, and tests 13-18; next config version release notes.
3. Halimat writes the vaper quit-plan copy within section 4; Dr. Fatima signs it off; Seima does AZ/JA.
4. Malik adds tests 13-18 and a copy check for "smoke-free days" shown to a vaper.
5. The advisors confirm or change the vaper values under open item 5.

## 6. Sign-off: quit-plan screen health wording (HW), 2 Dec 2026

Dr. Fatima. Guidance, not legal or medical advice. Checked: [quit-plan.md](../design/quit-plan.md) sections 4, 5, 6, 7, 12, 13 and 15, and Halimat's edits in pillar-detail 11, home-and-pillars 6 and daily-check-in card E, against section 4 above, compliance 2.2-2.3 and 6.4, F15 checklist 9.1 and 9.5, and scoring spec 5 and 6.3. **Result: approved with the changes below, already made in quit-plan.md.** Seima may translate the quit-plan key tables (section 12) as they now stand.

| # | Item | Verdict |
|---|---|---|
| 1a | `pillar.smokeFree.pointsPaused` (smokers) | **Approved.** "Paused" and "by themselves" are true: the 3-of-7 window moves on with no action, and nothing is counted or named. **Condition (K5):** this line hides a 0 in a case the method text doesn't cover yet. Before it ships, `scoreInfo.smokeFreeQuit` (pillar detail 14.3) adds: "If smoking is reported on 3 or more of the last 7 days, it counts 0 again until that changes." (HW pre-approved; Halimat places it, Seima translates) |
| 1b | `pillar.smokeFree.pointsPausedVape` | **Changed.** "Your points" could be read as the whole score; the change is to the area only. Now "Your Smoke-free points are back where they started for now. They go up again by themselves after a few vape-free days." True to ruling 2.3 (back to 3, never 0) |
| 1c | `quitDayOneVape`, `pointsUpTomorrowVape` | **Changed** for the 04:00 problem (item 6). Otherwise true: a slip on the quit date doesn't count (ruling 2.3), so day 2 always goes up. Ship only with the engine change (quit-plan 11.3) |
| 1d | `quitPlan.change.pointsRestart` (both) | **Approved.** Honest about the effect of a new date (scoring 6.3: years and the day-after rule count from the quit date) without warning anyone off changing it |
| 1e | `quitPlan.how.slips` | **Approved.** Says what happens, not what it means; "still counts" refers to the day count, which never resets; no mention of the 3-of-7 rule |
| 1f | `quitPlan.stop.question` | **Vaper branch changed** to "Are you vape-free and smoke-free now?" (see item 3). Smoker branch approved: a smoker's quit mode is defined by smoking (scoring 6.3), so "smoke-free" matches it |
| 1g | `checkIn.smokeFree.slippedReplyVape` | **Approved.** Same as the G55 smoker reply with the accurate term |
| 2a | `pointsFromQuitVape` in place (setup, area detail ahead) | **Approved.** "The next day" is a check-in day and is true at any hour, as is the F10 "the day after your quit date" |
| 2b | `quitPlan.support` for smokers and vapers, all markets (Q5) | **Approved with a change.** Signposting to a pharmacist or doctor is not treatment advice (no product, strength or dose). For smokers, first-line help is wider than nicotine replacement (WHO 2024 tobacco cessation guideline: behavioural support, NRT, varenicline, bupropion, cytisine), so the line now reads "For help with quitting, including nicotine replacement, talk to a pharmacist or your doctor." NRT is sold in pharmacies in Japan (OTC) **(verify current classes)** and in Azerbaijan **(verify)**; the line doesn't depend on it. JA: no word suggesting buying nicotine vapes; avoid 「療法」/「治療」 wording, no brand |
| 3 | Q3: "Yes, keep my quit date" counts as quit, no daily question, no slip rule | **Acceptable.** Self-report is the basis of every Smoke-free status (onboarding, Me, the yearly re-check); a "Yes" here is no weaker than an onboarding "quit less than a year ago". Conditions (Hirao): (a) the "Yes" is stored as a fresh tobacco answer dated that day, so the 13-month re-check (scoring 5) applies; (b) any later change in Me wins over the finished plan; (c) "Delete my health information" removes it like the tobacco answer; (d) the vaper question asks about vaping **and** smoking: a vaper's "quit" means no tobacco or nicotine (ruling 2.3), and a vaper who now smokes would otherwise answer "Yes" and score 6 to 13 for a year instead of 0 |
| 4 | Q6: daily "Vape-free today?" while any tobacco or nicotine use is a slip | **Keep.** Daily, low stakes (single slips never change status; the worst case is staying at 6 for a few days instead of 3), short in AZ, and the "I slipped" tap is never asked which product (data minimisation). A vaper who now smokes changes the tobacco answer in Me (ruling 2.3). The stop question is the one place where the wider wording is needed (item 3) |
| 5 | No new health claims | **Confirmed.** No recovery timeline, money saved or craving help in this build (section 14 keeps them for later, timeline only from WHO or a national health service with my sign-off); no "safer", "less harmful", "harm reduction", no switching, product, brand, flavour or strength; no disease names, lifespan claims or failure words; heated tobacco follows the smoker flow and the JA vaper flow is 電子たばこ only. Seima's open point on 「禁煙プラン」 shown to vapers is a wording question, not a claim: her call |
| 6 | "Tomorrow" in the day-1 lines (Seima) | **Changed, all four.** Day 1 lasts until 04:00 on the next calendar day, so "tomorrow" is wrong after midnight. The new lines name the plan's own day and the time it starts, which is true at any hour and matches the pill the user sees: `quitDayOne` "Day 1 of your quit plan. Your Smoke-free points start on day 2, from {time}." · `pointsStartTomorrow` "Points start on day 2 of your quit plan, from {time}." · `quitDayOneVape` "Day 1 of your quit plan. Your Smoke-free points go up on day 2, from {time}." · `pointsUpTomorrowVape` "Your Smoke-free points go up on day 2 of your quit plan, from {time}." `{time}` comes from the check-in day config, formatted with `Intl`. **Condition (Malik):** set "Today" at 10:00, 23:30 and 02:00; the line shows the same text, and the points appear at 04:00, not at midnight |

**Replaces F10 text.** `quitDayOne` and `pointsStartTomorrow` were approved in [F15 checklist 9.1](f15-consent-checklist.md#91-f10-smoke-free-lines-after-decision-54-approved); this sign-off replaces their English. Halimat updates pillar detail 11 (table and test 22) to match; Seima redoes AZ and JA for both (#110 translations).

**Not changed, noted:** the plan screen and every quit-plan line stay out of notifications, the lock screen and analytics names (quit-plan 1.6, compliance 4); this sign-off depends on that.

## 7. Addendum: decisions 61 and 62, 2 Dec 2026

Dr. Fatima. Guidance, not legal or medical advice. Founder decisions this round: **61:** the quit plan ends quietly at the first anniversary. **62:** the quit plan has no buddy prompt. Sections 2 to 4 still apply. The scoring values and the 1, 5 and 15-year ladder are unchanged. What changes or is added:

### 7.1 Decision 61: the plan ends at the first anniversary

| # | Rule | Why |
|---|---|---|
| 1 | **When.** The plan finishes on the first check-in day (from 04:00) on which `fullYearsBetween(quitDate, checkInDay)` is 1 or more. This is the same function `tobaccoInputForQuitPlan` uses, so the plan ends on the same day the points step up to 9 and the 3-of-7 rule stops (`quitModeYears` = 1). **Don't count "day 365 + 1".** For example, with a quit date of 1 Mar 2027, the morning after day 365 is 29 Feb 2028, but the anniversary is 1 Mar 2028. Quit-plan 6 says "the morning after day 365", so Halimat needs to update that line | One rule for the plan and the score. With "day 365" counting in a leap year, the plan would have no slip question for a day while the score still counted as "quit less than 1 year" |
| 2 | **How it ends, usual case.** The same as "Yes, keep my quit date" (status `finished`). Conditions (a) to (c) in section 6, item 3 apply: (a) the finish is stored as a fresh tobacco answer dated the anniversary day, so the 13-month re-check applies; (b) any later change in Me wins; (c) "Delete my health information" removes it. Condition (d) is not needed because no question is asked | Self-report is the basis, as in section 6, item 3 |
| 3 | **How it ends if slips were reported on 3 or more of the last 7 days of the plan** (the 7 check-in days before the anniversary; the anniversary day itself doesn't count, see 7.4 A). Then the plan ends as **"No, not right now"**: the quit date is removed and the person goes back to their status from before the plan (smoker 0, vaper 3). There is no message, and the area offers "Start a quit plan" again | Otherwise the engine would move someone who is reporting smoking or vaping most days from 0 or 3 straight to 9 ("quit 1 year ago") overnight. With this rule nobody's score drops: they are already at their baseline because of 3-of-7 |
| 4 | **Quietly.** No notification, toast, badge, animation, weekly-review line or "1 year" message. Any later idea for an anniversary line is HW and needs my sign-off. It must not make a health-benefit claim (no "your risk has halved", "your lungs have recovered" or "you've added years"), and it stays off notifications and the lock screen | Decision 61; compliance 2.2 rule 3; quit-plan 1.6 |
| 5 | **Data.** Store only the plan status (`finished`) and the quit date. Don't store how the plan ended (no "auto-finished", "failed" or "relapsed" flag). Check-in records stay as they are. The finished plan is included in Export and deleted by both deletes | Data minimisation; no labels for the user (section 4) |

**Tests (Malik):** quit date 1 Mar 2027: active on 29 Feb 2028, `finished` on 1 Mar 2028 (Smoke-free = 9). Quit date 29 Feb 2028: active on 28 Feb 2029, `finished` on 1 Mar 2029 (as in `quitPlan.test.ts`). Vaper with slips on 3 of the last 7 days on the anniversary: plan removed, Smoke-free = 3. Smoker in the same case: plan removed, Smoke-free = 0. In none of these cases is a notification or toast shown.

### 7.2 Decision 62: no buddy prompt

- There is no prompt to tell, invite or share with a buddy, family member or anyone else at any step of the plan: setup, Day 1, the plan screen, the check-in reply, the stop sheet or the anniversary. This applies in every market. There is also no share button or share sheet on the quit-plan screens.
- Quit-plan data (quit date, day count, vape-free or smoke-free days, slips, plan status) is never one of the Family "What I share" items. The Smoke-free area and its pill are not shared either. A shared Score is the total only. This follows the existing rule that smoking is never shareable (other-screens 4; quit-plan 1.6).
- Added to the section 4 "Not allowed" list: **"Tell a buddy", "Share your progress" or any social prompt about quitting.** Why: smoking status is health data that is never shared, and a prompt would pressure the user to disclose it.

### 7.3 Correction

- Section 4, Azerbaijan: the vape term is **"elektron siqaret"**, not "Veyp" (onboarding batch 2 row 100; G107). Corrected above. Quit-plan 7 ("AZ: 'Veyp' as in onboarding") has the same error, and Halimat should correct it. Seima's #140 text already uses the right term.

### 7.4 Answers to the team, round 22

Dr. Fatima, 2 Dec 2026. Guidance, not legal or medical advice. (The coordinator asked for these answers as "7.2". They are here because 7.2 already holds decision 62.)

| # | Question | Ruling |
|---|---|---|
| A | The anniversary guard window: Hirao (#146) counts the 7 check-in days ending with the anniversary, including a slip on that day; Halimat (#143, test 20a) counts the 7 days before it | **Halimat is right. Hirao changes the code.** The window is the 7 check-in days before the anniversary, which are the last 7 days of the plan. A slip on the anniversary day itself doesn't count. Why: the plan finishes at 04:00 on the anniversary, so from then on there is no daily card and no slip question. A rule that counts that day would depend on an answer the app no longer asks for. It would also let the outcome change hours after the finish, which goes against "quietly" and against rule 7.1.4. **Missing days count as no slip: agreed.** This is the same as the 3-of-7 rule during the plan, which only counts reported slips. The outcome must be a pure function of the quit date and the check-in records for those 7 days. Then two phones holding the same records always reach the same answer (see C) |
| B | When the guard removes the plan, set `answered_on` = anniversary so the 13-month tobacco re-check restarts | **No.** In this case the person has answered nothing new. Their status goes back to their earlier answer, and a slip never says which product was used (ruling 2.3), so a vaper who now smokes is exactly the case the re-check exists to catch. `answered_on` must keep meaning "the day the person last answered the tobacco question", so leave it unchanged. Do the same for "No, not right now" and for Stop. Only a real answer moves the date: "Yes, keep my quit date", the anniversary finish in rule 7.1.2 (which counts as a "Yes"), or a change in Me. If the re-check is already due, it comes up as usual. Halimat: the re-check must not appear in the same session as the moment the plan ends, so it isn't read as a reaction to the slips. **Note, 1 Jan 2027 (Dr. Fatima, RF-285):** the 13 months now count in the score for "Never" and "I used to" only. A "Yes" keeps counting, so in this case nothing falls due after the plan: the page always offers a plain way to change the answer instead ([scoring spec 5](../scoring/scoring-spec.md)). This ruling on `answered_on` stays |
| C | Two phones can briefly reach different outcomes while a slip is unsynced; the next sync settles it | **Acceptable**, on three conditions: (1) the outcome is recomputed from the synced records (A), never stored as a one-off event that sync can't correct; (2) neither outcome shows a message, so a short-lived flip is invisible except in the score; (3) Malik tests that two phones end with the same plan status and the same Smoke-free points after a sync. Phones disagreeing about an unsynced check-in is already accepted in the rest of the app |
| D | "Yes, keep my quit date" on day 2 or later never changes that day's score (a finished plan is scored like an active plan with no slips) | **The rule matches section 6, item 3, but the claim "never changes" is only true when the 3-of-7 rule isn't active.** If slips were reported on 3 or more of the last 7 days, the person is back at their starting points (0 or 3). A "Yes" removes the slip rule, so the score goes up that day to the "quit" value (6, or the ladder value). That is intended: a "Yes" is a new, explicit answer, which wins as in condition (a), and for a vaper it covers both vaping and smoking (condition d). This differs from the anniversary guard, where nobody answers anything. Hirao: correct the comment or doc that says "never changes", and add the case (3 slips in 7, then "Yes": Smoke-free goes from 0 to 6 for a smoker, from 3 to 6 for a vaper). No copy changes: `yesHelper` makes no claim about points |
| E | Receipts are purged after 1 year, so a phone left in "unknown" for over a year after a delete that did run reads `not_found`, drops the receipt and keeps its local copy without telling the user | **Not acceptable as built. The retention stays at 1 year or less (F15 checklist 9.5).** The user asked for the delete and confirmed it with device authentication, so health data must not stay on the phone silently. Change (Gunduz, Sulaman): treat `not_found` after "unknown" as "can't tell yet", not as "the delete didn't run". Then check whether the account still exists, for example with a session refresh or a sign-in lookup. **Account gone:** finish the local wipe and show `deletedNotice` once. **Account still there:** the delete didn't run, so keep the data and show the unknown state again (`unknownBody`: "may already be deleted… try again to finish"). **Can't check (offline):** stay "unknown". The phone never decides on its own, without telling the user, to keep data after a delete it started. Malik: test a purged receipt in both cases (account gone, account still there) |
| F | Seima's back-translations, batch 5 (#145) | **Row 3** (`vapeQuit`, AZ: "you can use this plan to stop e-cigarettes too"): **yes**. **Row 15** (`pointsPausedVape`, AZ "başladığı yerə", "back to where they started"): **yes**. It also avoids the clash with the level name "Başlanğıc", and stays true to ruling 2.3 (back to 3, never 0). **Row 34** (`change.pointsRestart` vape, AZ "başladığı yerə"): **yes**. **Row 72** (`quitOfferZero`, AZ "tütünsüz qalmaq", "tərk etmə planı"): **yes**. No health claim, and the glossary terms now match. **Row 50, JA `quitPlan.support` 「サポートについては」**: **yes**. It is a grammar fix only; the line still names no brand, dose or 療法. Every row is still subject to native review |
