# Quit plan for vape-only users: scoring and wording ruling

| | |
|---|---|
| Ruling by | Dr. Fatima (clinical and compliance advisor), 2 December 2026 |
| Founder decision | 59: the quit plan covers vapers too, with the same date flow as smokers; Dr. Fatima sets how vapers score |
| Applies to | [Scoring spec 6.3](../scoring/scoring-spec.md) (quit mode), `core-scoring` `tobaccoInputForQuitPlan`, quit-plan screen copy (Halimat), AZ/JA wording (Seima) |
| Status | Ruling for the team. Vaping points are still provisional ([scoring spec open item 5](../scoring/scoring-spec.md#13-open-items-for-advisor-sign-off); [advisor brief item 5](advisor-brief.md#7-one-sheet-the-10-provisional-scoring-values)); the clinical advisors confirm the values |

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
| "For help with nicotine replacement, talk to a pharmacist or your doctor." | Recommending a product, a nicotine strength, tapering doses, or switching smokers to vaping | Treatment advice; makes the app a cessation tool (clinical review: cessation DiGAs are CE-marked devices) |
| — | Brand names, flavours, where to buy | Could read as promotion |

**Markets.**
- **Japan:** 電子たばこ (liquid vapes) and 加熱式たばこ (heated tobacco) must stay separate in every string; the vaper flow is for 電子たばこ only. Nicotine-containing e-liquids are regulated as medicines in Japan and are not sold in shops **(verify)**, so JA copy must not assume or suggest buying nicotine vapes.
- **Azerbaijan:** use "Veyp" as in onboarding (Seima, batch 2 row 100); "çəkmək" in "Bir az çəkdim" covers vaping.
- **All markets:** a warning like the alcohol withdrawal note is **not** needed: stopping nicotine is not dangerous in the way stopping heavy drinking can be. Mentioning a pharmacist or doctor for support is enough.

## 5. What happens next

1. Kataoka logs decision 59 in the [decisions log](../product/decisions-log.md) with a link to this ruling.
2. Hirao adds the section 3 wording to scoring spec 6.3, the baseline input to `tobaccoInputForQuitPlan`, and tests 13-18; next config version release notes.
3. Halimat writes the vaper quit-plan copy within section 4; Dr. Fatima signs it off; Seima does AZ/JA.
4. Malik adds tests 13-18 and a copy check for "smoke-free days" shown to a vaper.
5. The advisors confirm or change the vaper values under open item 5.
