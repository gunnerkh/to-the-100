# To-the-100: decisions log

Decisions made by the founder after the five expert reviews (see [the expert review summary](../research/expert-reviews/00-summary-and-decisions.md)). Newest decisions at the bottom.

## Round 1

| # | Topic | Decision | Notes |
|---|---|---|---|
| 1 | Target devices | Focus on users whose phone or device records steps. Phones that record nothing are out of scope. | Design still needs a fallback for days with no data. |
| 2 | Scope | Split features into **Version 1** (build now) and **Coming soon**. | v1 / coming-soon list still to be written. |
| 3 | On-screen complexity | Design must be simple and user-friendly; decide the score display carefully before visual design. | Open: one score vs score + daily checklist; how Extras show. |
| 4 | Pillar names | **Agreed:** plain labels with icons, grouped into areas. Moai and Ikigai kept for storytelling. | Card-sort labels in each launch language. |
| 5 | Legal risk | Recommended approach (pending founder confirmation): score "measured recently" + user's own "in my doctor's target range"; lab reports are import-and-confirm, never interpretation; WHO-5 as a trend with no alarm; always-visible "Need help?"; crisis lines only on explicit self-harm language; voice AI extracts content only, never mood from tone; wellness wording; prayer data out of v1; two paid clinical advisors. | |
| 6 | AI logging | **AI photo and voice logging are in Version 1.** | Needs an accuracy spike on local dishes (Azerbaijani and Japanese food) and an EU/Japan-compliant, no-retention AI vendor. |
| 7 | Pricing | First month free. | Superseded by round 2 price. |

## Round 2

| # | Topic | Decision | Notes |
|---|---|---|---|
| 8 | Launch languages and markets | **English, Azerbaijani and Japanese.** | See implications below. |
| 9 | Score weights | **Keep the current evidence-based weights**, locked and versioned, method published. | |
| 10 | Circles | **Simple buddy in v1:** invite 1-5 family or friends, see progress, preset cheers. Full circles later. | |
| 11 | Price | **$5/month or $39/year**, first month free. | Regional pricing still possible. |

## Round 3

| # | Topic | Decision | Notes |
|---|---|---|---|
| 12 | Platforms | **iOS and Android together in v1**, one React Native / Expo codebase. | Needed for Japan's high iPhone share. |
| 13 | English market | **Global, no specific country** at first; focus once real usage shows where users come from. | |
| 14 | Who pays | **Individual plan + family plan** (an adult child can buy for parents, e.g. up to 5 people). | Family price still to set. |
| 15 | Legal safety | **Agreed in full** (decision 5 confirmed): measured-recently + user's own target range; lab import only; WHO-5 without alarms; always-visible "Need help?"; voice AI extracts content, not mood; prayer out of v1; two paid clinical advisors. | |

## Round 4

| # | Topic | Decision | Notes |
|---|---|---|---|
| 16 | Free tier | **Everything free, with AI limits:** a few AI photo/voice logs a day for free users; unlimited AI and insights are paid. First month of paid features free. | Daily AI limit still to set. |
| 17 | Family plan | **$8/month or $59/year**, up to 5 people. | |
| 18 | Onboarding | **About 9 screens.** "Typical day" and "invite buddy" move to later moments. | |
| 19 | Extras | **Badges and ticks**, no numeric bonus next to the score. | Replaces the earlier daily-score bonus decision. |

## Round 5

| # | Topic | Decision |
|---|---|---|
| 20 | Free AI limit | **3 AI photo/voice logs a day** for free users; unlimited on paid plans. |
| 21 | Lab reports | **Lab report photo import is in Version 1** (AI reads numbers, user confirms; import only, no interpretation). |

## Round 6: home screen

| # | Topic | Decision |
|---|---|---|
| 22 | Home layout | **Scrollable, about two screens.** First screen: header, score, weekly review card on review day, Today with "Start check-in" and "Snap or say a meal", this week's focus. Below: areas, health numbers row, "Areas to add", family, Extras. |
| 23 | Levels | **Three words: Getting started, Good, Great.** No group-level badges; unmeasured areas show "—"; smokers see "Quit plan" instead of a level. |
| 24 | Tabs | **Home, Progress, Family, Me.** Check-in is a button on Home, not a tab. |
| 25 | Trend wording | Neutral, never red; "Welcome back" after missed days. |

## Round 7: plans, devices, AI bar and legal (29 Nov 2026)

The founder agreed to all five recommendations from the 28 Nov team review ([minutes](../meetings/2026-11-28-team-review.md)).

| # | Topic | Decision | Notes |
|---|---|---|---|
| 26 | Free month | **The free month is the app store's own 1-month free trial** (App Store / Google Play introductory offer). It also applies to the family plan. **No extra free-month offer after sign-in.** | Replaces the "app-granted free month" option. The user starts it from the paywall and confirms in the store sheet; the store decides eligibility. See [paywall 2](../design/paywall.md#2-free-month-the-stores-1-month-trial). |
| 27 | Family plan rules | **"Up to 5 people" includes the payer. Apple Family Sharing is off. A member who leaves (or is removed) keeps all their data and returns to Free.** | The payer manages the plan and sees billing only. Membership is handled in our backend ([architecture 9](../architecture/architecture.md#9-subscriptions)). Closes PRD open question 7. |
| 28 | Huawei phones | **Not supported in v1.** Phones without Health Connect (for example Huawei without Google services) get a clear message and can add steps and sleep by hand. A Huawei adapter is listed under "Coming soon". | See [permissions 3.1](../design/permissions.md#31-before-asking-is-health-connect-there) and device test sheet D9. |
| 29 | AI accuracy bar | **Food-group micro-F1 of at least 0.85 per cuisine** (Azerbaijani, Japanese, international), measured before launch. | Replaces "85% food-group accuracy" in PRD F4. Recall per group and exact-set match are reported too. The bar is judged on the **point estimate**; the 95% interval is reported next to it (team decision, Kataoka, 29 Nov 2026; [labelling guide 1](../ai/labelling-guide.md#1-why-this-exists)). |
| 30 | Azerbaijani lawyer and hosting | **Send Dr. Fatima's question list to 2-3 Azerbaijani lawyers this week; hire one by 12 Dec 2026. That lawyer's advice decides where the production backend is hosted.** | [Question list](../compliance/lawyer-questions-azerbaijan.md). Until the answer, only a local Supabase is used and no storage region is named in the app. |

## Round 8: alcohol limits, AI vendors and native reviewers (29 Nov 2026)

The founder agreed to all three recommendations ("agree with all 3"), from the 28 Nov team review ([minutes](../meetings/2026-11-28-team-review.md), founder items 6 and 9) and the status list.

| # | Topic | Decision | Notes |
|---|---|---|---|
| 31 | Japan alcohol limits | **Keep our stricter default limits in every market, Japan included:** 1 standard drink = 10 g of pure alcohol; low-risk weekly limit 14 drinks (140 g) for men, 7 drinks (70 g) for women and "prefer not to say"; heavy day 6 or more (men) and 4 or more (women). **We do not copy MHLW's 40 g / 20 g a day.** Japan gets Japanese drink pictures (beer cans, sake, chuhai, shochu) with grams shown. | MHLW's figures would loosen the men's limit from 140 g to 280 g a week. Values stay marked for clinical-advisor review ([scoring spec 6.8 and 13](../scoring/scoring-spec.md#68-alcohol-6)); a change after review comes back to the founder. Japanese counsel still answers whether the app may cite the MHLW guideline ([Japan question 9](../compliance/lawyer-questions-japan.md)). |
| 32 | AI vendor accounts | **Approved now: AI vendor accounts with a budget of about $50**, so meal photo and voice logging can be tested before launch. | 2-3 vendors from Hirao's shortlist, EU or Japan regions, no data retention. Only consented evaluation photos (no faces) and test voice clips are sent; never real user data. Gunduz runs the spike on the first 50 photos ([labelling guide](../ai/labelling-guide.md)); the vendor choice (PRD open question 6) follows from the spike. |
| 33 | Native reviewers | **Budget approved for two paid native reviewers: one Azerbaijani, one Japanese** (about 4 hours a week each; ideally one aged 50+). | They review the batches in `docs/localisation/` and approve glossary terms (status `native-approved`). Seima writes the brief and checks their work. The budget for usability test incentives is **not** part of this decision and is still open. |

## Round 9: Home buttons, "Why we ask" and Plus fair use (29 Nov 2026)

The founder agreed to all three recommendations ("agree with all 3").

| # | Topic | Decision | Notes |
|---|---|---|---|
| 34 | Home Today buttons | **"Start check-in" and "Snap or say a meal" sit side by side** on Home at default text, half width each, primary at the start side (Halimat's spec). They stack at 150% text and up, and when the card is narrower than 288 pt. | Keeps the order of decision 22; saves about 50 pt so the focus card's title stays on the first screen on 360 dp phones. Closes Home open question 1. See [Home 4.2](../design/home-and-pillars.md#4-today-card). |
| 35 | "Why we ask" texts (tobacco, alcohol) | **Dr. Fatima's English wording is used.** Tobacco: "Not using tobacco or nicotine is one of the habits linked to a longer, healthier life. Your answer sets your Smoke-free area and is never shared with your buddies or family." Alcohol: "Drinking little or no alcohol is one of the habits linked to a longer, healthier life. Your answer sets your Alcohol area and is never shared with your buddies or family." **Then Seima localises AZ and JA, and Dr. Fatima re-checks them.** | Keys `onboarding.tobacco.whyWeAskBody` and `onboarding.alcohol.whyWeAskBody` (native review batch 2 rows 90 and 110). Replaces the texts in the app now. Source: [crisis and paywall review 6.3](../compliance/crisis-and-paywall-review.md). See [onboarding screens 5 and 6](../design/onboarding.md#screen-5-tobacco). |
| 36 | Plus fair use | **Plus (and the free month and family plan) has a fair-use cap of 30 AI reads a day, with a kind message when it is reached. Reviewed after launch.** | Counted with the same rule as the Free limit (a returned result counts; errors, "no food found", Cancel before the result and lab reports don't), per local day. Whether the paywall may still say "Unlimited" with a fair-use line in the terms, or must say "Up to 30 a day", is for Dr. Fatima to check before the paywall copy is final. See [snap-confirm 6](../design/snap-confirm.md#6-free-plan-counter-3-ai-logs-a-day) and [paywall 1](../design/paywall.md#1-what-is-paid-and-what-is-free). |

## Round 10: Plus limits, crisis-line advisor and paywall wording (30 Nov 2026)

The founder agreed with all three of Kataoka's recommendations of 30 Nov 2026 (status list, "Founder decisions pending").

| # | Topic | Decision | Notes |
|---|---|---|---|
| 37 | Plus 24-hour ceiling and reads before upgrading | **Paid plans (Plus, the free month, family members) also have a ceiling of 60 counted AI reads in any 24 hours, on top of the 30 a local day. Counted reads made on Free earlier the same local day count toward that day's 30: one counter, no reset on upgrade** (a user who upgrades after 3 Free reads has 27 left that day). | Same idea as the Free ceiling of 6 in 24 hours: someone who stays in one time zone never reaches it; it only stops extra reads by changing time zones. Reaching either paid limit shows the fair-use sheet, never the paywall. Same counting rules as decision 36. Gunduz: `ai_log_reserve` checks the 24-hour ceiling for paid plans and keeps one counter per local day across plan changes; Malik: snap-confirm tests 6d and 6e. See [snap-confirm 6](../design/snap-confirm.md#6-free-plan-counter-3-ai-logs-a-day) and [paywall 1](../design/paywall.md#1-what-is-paid-and-what-is-free). |
| 38 | Mental-health advisor budget | **Budget approved for one paid mental-health advisor now** (scope and hours in the [advisor brief](../compliance/advisor-brief.md), section 3.2 and 4), **plus a few paid hours for the Azerbaijani crisis-line calls** ([need help 5.2](../design/need-help.md#52-verifying-the-two-azerbaijani-candidates)). | The advisor verifies the crisis lines (deliverable D6) and signs off the crisis flow (D5); beta is blocked without both. **Until a line is verified, production builds show only the emergency number, "Talk to someone you trust" and the helpline directory** (need help rule 6 and 5.1; no change to that rule). The rate is within the brief's indicative range and is agreed after 2-3 real quotes. The physician advisor's budget is **not** part of this decision and is still open. Kataoka and Dr. Fatima shortlist candidates; the founder signs the contract. |
| 39 | Paywall wording for AI logging | **The paywall says "Up to 30 AI reads a day" instead of "Unlimited"** for Plus photo and voice logging. | True, matches decision 36 and avoids an "Unlimited" claim with a cap stated only in the terms. Closes [paywall F9](../design/paywall.md#10-open-questions). Applied to every place that promised "unlimited" logging: the comparison table, the Plus benefit line, the limit sheet and the purchase success line ([paywall 1, 3.1, 4, 5.1](../design/paywall.md)). The number comes from the fair-use config, so a change after the launch review changes the text too. Seima redoes AZ and JA for the changed keys. **Small wording question for the founder (decision not changed):** the rest of the app calls these "AI logs" (glossary G49: "You've used today's 3 AI logs"). Kataoka proposes the user-facing strings say "AI logs" ("Up to 30 AI logs a day") so one sheet never mixes "logs" and "reads"; until the founder answers, the specs use the decided words "AI reads". **Answered by decision 40: "AI logs".** |

## Round 11: AI logging wording (30 Nov 2026)

The founder answered the small wording question left open in decision 39.

| # | Topic | Decision | Notes |
|---|---|---|---|
| 40 | "AI logs" or "AI reads" | **Every user-facing string says "AI logs", never "AI reads": "Up to 30 AI logs a day"**, matching glossary G49 ("You've used today's 3 AI logs"). | Refines the wording of decision 39; the decision itself (no "Unlimited") is unchanged. Applied to the paywall table, benefit line, success line and 200% list, the limit sheet body ([paywall 1, 3.1, 4, 5.1, 6, 9](../design/paywall.md)), [snap-confirm 6 and 15.2](../design/snap-confirm.md) ("We keep a count of AI logs…") and the PRD. Key `paywall.cell.upToReadsPerDay` is renamed `paywall.cell.upToLogsPerDay` (not built yet). **Not changed:** internal and server words (`ai_log_attempts`, "a counted read" in the counting rules, code comments, migrations) and the G48 label "AI read this. Check it looks right.", which describes what the AI did rather than counting logs. Seima: AZ and JA for the decision-39 keys use the G49 term (AZ "süni intellekt qeydləri", JA 「AI記録」). Sulaman: `ai.limit.freeReached` still says "unlimited logs" in EN, AZ and JA and needs the decision-39/40 text. |

## Round 12: app name (30 Nov 2026)

The founder chose from the shortlist in the [naming review](../meetings/2026-11-30-naming-review.md).

| # | Topic | Decision | Notes |
|---|---|---|---|
| 41 | App name | **Hale is the working name for Version 1** (replaces "To-the-100", which reads like a promise to live to 100). Japanese reading ハレ (晴れ), chosen on purpose. | **Not final until the checks in [naming review 7](../meetings/2026-11-30-naming-review.md#7-checks-before-deciding-aim-7-dec) pass:** native AZ and JA speakers, a trademark lawyer (EUIPO, JPO, AZ IP Agency, USPTO; classes 9, 42, 44), a store, domain and handle search, a 5-second user test and Dr. Fatima's wording check. Ippo is the backup if Hale fails. Until then nothing in the app is renamed, and glossary G01 stays as it is. Hirao registers a neutral bundle ID (company-based, not the product name) so a later change costs nothing in the stores. Icon direction chosen by the founder: **sun ring D (blue sky), with G (evening) for dark mode**. See [design/brand/hale](../design/brand/hale/README.md#chosen-direction-founder-30-nov-2026). |

## Round 13: first internal build (30 Nov 2026)

The founder agreed with Kataoka's plan for the next batch and both of the recommendations below.

| # | Topic | Decision | Notes |
|---|---|---|---|
| 42 | First beta | **The first TestFlight and Play build is internal only:** the team and the founder, with no paywall. | No crisis line is verified yet (decision 38), so the Need help screen shows only the emergency number, "Talk to someone you trust" and the helpline directory. An external beta still waits for the mental-health advisor to sign off the crisis flow. Hirao's runbook: [first TestFlight](../process/first-testflight.md). |
| 43 | Bundle ID | **The iOS bundle ID and Android package are neutral and company-based, containing neither "To-the-100" nor "Hale".** | A bundle ID can never change after the first upload, so this keeps the rename (decision 41) from ever blocking a build. The founder provides the company reverse-domain before the first upload. The display name, the package scope and the other internal names stay as they are. |

## Round 14: consent order, name checks and AI vendor (30 Nov 2026)

The founder agreed with Kataoka's recommendations for the next batch.

| # | Topic | Decision | Notes |
|---|---|---|---|
| 44 | AI consent needs health-data consent | **AI logging needs the health-data consent first.** If it's missing, Snap or say asks for the health-data consent, then the AI consent. An AI consent is never saved or synced on its own. | Food results are health data, so the server is right to refuse them without the health-data consent. Gunduz enforces this in the data layer and Sulaman builds the screens. Dr. Fatima rules on whether withdrawing the health-data consent also stops AI reading ([consent ruling](../compliance/consent-ruling-2026-11-30.md)). |
| 45 | Hale name checks | **Approved to start:** native-speaker checks (AZ and JA), the domain and handle search, and Malik's 5-second user test. **The trademark lawyer is hired after 2-3 quotes.** | The checks listed in [naming review 7](../meetings/2026-11-30-naming-review.md). Hale stays the working name (decision 41) until they pass. |
| 46 | AI vendor account | **Google Cloud Vertex AI, in an EU region, with no data retention, within the decision 32 budget.** | The founder creates the account and keeps the keys out of chat and the repo. Gunduz builds the Claude-on-Vertex adapter once the founder says the account is ready. |

## Round 15: area detail and "How your score works" (30 Nov 2026)

The founder approved Kataoka's answers K1-K6 to the open questions in the F8 build spec ([area detail 23](../design/pillar-detail.md#23-open-questions)).

| # | Topic | Decision | Notes |
|---|---|---|---|
| 47 | Area detail (F8) open questions K1-K6 | **K1:** area detail shows the area's weight ("worth up to 15 of the 100 points") and the user's points within the area ("11 of 15"). The area's contribution to today's total stays in Progress → Why my score moved. **K2:** "Make it my focus" in the middle of a week opens a confirm sheet; the new focus counts from today with its normal target, and days already counted for the old focus stay counted in its history. **K3:** the Me row "Method and sources" is renamed "How your score works" and opens the in-app screen. **K4:** the public method page moves to Coming soon; the "Full method and sources" link is hidden in V1. **K5:** current smokers see no points in Smoke-free (only "Points start from your quit date…"); the score still counts 0 there. **K6:** the quit-mode row on Home opens Smoke-free area detail, which has "Open your quit plan". | K1: the contribution changes when another area is added, which reads as the area changing by itself. K2: a shortened target would be a second number to explain. K4: the in-app screen and Why this matters already list the weights and sources; Hirao builds the page in `apps/web` after the P0s, reading the same content file, and the link comes back then. Added to the PRD's Coming soon list. K5: "0 of 13" in a smoker's biggest area reads as a verdict (UX review finding 4); **Dr. Fatima co-signs** the wording before it ships. K6: one row, one destination for everyone, at the cost of one extra tap for daily quit-plan users. Halimat applies K1-K6 to the [area detail spec](../design/pillar-detail.md); Sulaman builds; Malik covers them in its test cases. |

## Round 16: build order, lawyers and test runs (1 Dec 2026)

The founder agreed with Kataoka's plan of 1 Dec 2026.

| # | Topic | Decision | Notes |
|---|---|---|---|
| 48 | Order of the remaining P0 features | **F8 (area detail and How your score works) first, then F15 (app lock and deletion), then F16 (notifications), then F7 (health numbers).** | Deletion comes before notifications because it is a compliance need even for the internal beta (decision 42). F8 starts when Hirao's per-area progress count lands. |
| 49 | Lawyer questions | **The founder sends the lawyer questions this week**, using Dr. Fatima's cover note. | The Azerbaijani lawyer must be hired by 12 December (decision 30), and hosting depends on that advice. The questions cover the UK statement and button, the Azerbaijan consent form, Japan's foreign transfer, US MHMDA "sharing", and erasure after a health withdrawal. |
| 50 | Device test runs | **Malik's full device runs happen in a quiet window** (simulators and other apps closed, disk and memory freed first), following the checklist in [e2e 7](../qa/e2e.md). | The 30 Nov and 1 Dec runs were unreliable because the Mac was overloaded (#90). |

## Round 17: turning health information off (1 Dec 2026)

The founder agreed with Kataoka's plan of 1 Dec 2026 ("Agree, start team"), including the team plan in [status](../process/status.md) (Sulaman F8 build; Halimat F8 Smoke-free line and the new deletion copy; Hirao consent-version architecture C1-C7, then the F15 technical plan; Gunduz the server part of C1-C7 and the `test.sh` Docker timeout; Malik F8 test cases and the quiet-window device run plan).

| # | Topic | Decision | Notes |
|---|---|---|---|
| 51 | Health information off, and deleting it | **Turning health information off in Me does not wipe the health answers.** They stay on the phone, unused (not scored, not synced, not sent anywhere). **A separate two-step "Delete my health information" action** in Me → Privacy and data is added and built as part of F15. **Until that action exists,** the health-off dialog uses Dr. Fatima's fuller wording and points to "Delete account". **Declining the health-data consent in onboarding still clears the answers**, because there is no history yet. | Dr. Fatima's ruling: [version scheme and lawyer pack 4](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#4-the-health-off-dialog-meprivacyhealthoffbody). Keeping the data means a user who turns health back on doesn't lose their history; deleting stays one clear, deliberate choice. "Delete my health information" deletes health logs, check-in answers, health numbers and score history on the phone, and keeps the account, the settings and the `consents` rows (proof of consent and withdrawal). Interim last sentence of the dialog: "You can turn this back on in Me. To delete everything, use Delete account." Halimat writes the copy, Seima translates it, Dr. Fatima checks it; Hirao plans it in the F15 technical plan. **Before any hosted backend**, the dialog must also say what happens to server copies (after counsel answers EU Q28). |

## Round 18: app lock, health deletion, quit day one and "Turn it on" (1 Dec 2026)

The founder agreed with Kataoka's plan of 1 Dec 2026 ("Agree, start team"), including the team plan in [status](../process/status.md). Decisions 52 and 53 answer the two questions in Hirao's [F15 plan](../architecture/f15-privacy-and-account-plan.md).

| # | Topic | Decision | Notes |
|---|---|---|---|
| 52 | App lock grace time | **The app locks again after 60 seconds away** (in the background), and on every cold start. | One constant, `appLockGraceSeconds` ([F15 plan](../architecture/f15-privacy-and-account-plan.md)). Long enough to answer a message and come back; short enough that a phone left on a table locks. App lock stays optional (F15). |
| 53 | Health import after "Delete my health information" | **Past Health days are never re-imported** from Apple Health or Health Connect. **New days still come in if health information is on.** | The user asked for deletion, so the score builds again from new data only (`healthImportSince`, F15 plan; test E1). **Dr. Fatima agrees** (F15 plan item 4). The privacy policy says so (Dr. Fatima). |
| 54 | Smoke-free on the quit date "Today" | **With quit date "Today", Smoke-free shows no points on day one.** It shows a "Day 1" message instead; **points start from the first full smoke-free day.** | Extends K5 (decision 47): no "0 of 13" verdict on the day someone quits. Halimat writes the Day 1 copy, Seima AZ/JA, Dr. Fatima checks it; Sulaman builds; Malik tests. The score counts 0 in Smoke-free that day, as for current smokers. |
| 55 | "Turn it on" when the score is off | **"Turn it on" opens the health consent screen.** **Nothing switches on without the user's agreement** on that screen; "Not now" or going back leaves everything off. | Applies everywhere the link appears (Home, area detail, How your score works). Matches the consent rule that only the agree action gives consent (onboarding team decisions). |

## Round 19: export timing, account-delete retry and the deletion day (1 Dec 2026)

The founder agreed with Kataoka's plan of 1 Dec 2026 ("Agree, start team"), including Kataoka's three recommendations and the round 20 team plan in [status](../process/status.md).

| # | Topic | Decision | Notes |
|---|---|---|---|
| 56 | When "Export my data" must ship | **Export my data is required before public launch, not before the first test build.** | The test-build gate stays G1: both deletes work (decision 51, F15). Export matters for users' rights at launch, not for a team test build. Gunduz's export builder and `export-data` are merged (#120); Sulaman wires the button in a later round. The export link on step 1 of both deletes appears once the button exists (W8). |
| 57 | Account-delete server retry on test builds | **The account-delete retry job stays off in test builds until a hosted project exists.** | Test builds are phone only (decision 30): there is no server account, so there is nothing for the retry to finish. It is built and tested on local Supabase and switched on with the first hosted project (checklist A2-A3, PD3). |
| 58 | Steps on the day of "Delete my health information" | **On the day of the deletion, that whole day's steps are dropped**; steps come back from the next day. **Halimat rewords the "from now on" line to match.** | Apple Health and Health Connect give steps as one daily total, so the app can't keep only the steps after the moment of deletion. Dropping the day is the honest choice: nothing from before the deletion comes back (decision 53). Found by Malik (F17). Changes the "moment of deletion" reading for steps in PD2 (R1). Halimat's new line goes to Seima for AZ/JA and to Dr. Fatima. |

## Round 20: vapers in the quit plan and the mobile build order (2 Dec 2026)

The founder agreed with Kataoka's plan of 2 Dec 2026 ("Agree, start team"), including the round 21 team plan in [status](../process/status.md).

| # | Topic | Decision | Notes |
|---|---|---|---|
| 59 | Quit plan for vapers | **The quit plan covers vapers too, with the same date flow as smokers** (set a date, "Today" or "Tomorrow", Day 1, daily smoke-free tap). **Dr. Fatima sets how a vaper's Smoke-free points work** in the quit plan (her ruling is due this round). | Matches the existing "A quit plan works for vaping too" line on area detail ([pillar detail](../design/pillar-detail.md), `pillar.smokeFree.vapeQuit`) and PRD F9. Vaping alone scores 3 of 13 today (provisional, scoring spec 6, Life's Essential 8). Open for Dr. Fatima: what a vaper scores on day 1 and after (stay at 3 until day 2, or 0 on day 1 as for smokers, decision 54), and when the "quit" points start. Hirao builds her rule in `core-scoring`; Halimat's quit-plan spec and copy follow it; Seima translates after Dr. Fatima's sign-off. Stories PD6. |
| 60 | Mobile build order | **Sulaman builds, in this order: app lock (PD5), then the Export my data button (PD4), then the quit-plan screen and the account-delete receipt wiring in the app.** **RevenueCat (subscriptions, F14) waits until the Apple and Google developer accounts exist.** | App lock and Export are F15 (P0); Export is needed before public launch (decision 56). The quit plan is F9 (P1). RevenueCat can't be tested without store products, which need the developer accounts (founder). |

**Note to decision 59 (2 Dec 2026, round 22).** Dr. Fatima has ruled ([vape quit-plan ruling](../compliance/vape-quit-plan-ruling-2026-12-02.md)): a vape-only user keeps 3 of 13 up to and including the quit date (level `quitPlan`), counts as "quit less than 1 year" (6) from the next check-in day, then follows the smoker ladder; 3 or more slip days in the last 7 return them to 3, never 0. Recorded in [scoring spec 6.3, 7, 9 and 12](../scoring/scoring-spec.md#63-smoke-free-13). **Her condition, agreed by the founder: the vaper quit-plan text ships only together with Hirao's `core-scoring` vaper change** (the vaper baseline in `tobaccoInputForQuitPlan`, tests 13-18). The vaper lines (for example `quitDayOneVape`, `pointsUpTomorrowVape`, `pointsPausedVape`) promise points going up; without the engine change a vaper would score 0 and the lines would be untrue. Sulaman keeps them out of any build that doesn't have that change; Malik checks it.

## Round 21: how the quit plan ends, and the buddy prompt (2 Dec 2026)

The founder agreed with Kataoka's plan of 2 Dec 2026 ("Agree, start team"), including both recommendations below and the round 22 team plan in [status](../process/status.md). They answer Q2 and Q4 of the [quit-plan spec](../design/quit-plan.md#15-open-questions).

| # | Topic | Decision | Notes |
|---|---|---|---|
| 61 | End of the quit plan | **The quit plan ends by itself, quietly, at the first anniversary of the quit date, with no message.** It finishes exactly as "Yes, keep my quit date" does (status `finished`), on the first check-in day (from 04:00) a full year after the quit date, using the same date maths as years since quitting. **Guard (Dr. Fatima):** if slips were reported on 3 or more of the last 7 days on the anniversary, the plan ends as "No, not right now" instead (back to the starting points: smoker 0, vaper 3), still with no message. | Dr. Fatima's addendum: [vape quit-plan ruling, section 7](../compliance/vape-quit-plan-ruling-2026-12-02.md). Matches scoring, which already treats quit mode as over after one year (`quitModeYears` = 1). The guard stops someone who is smoking or vaping again from being counted as quit for years without saying so. No message because a celebration of a health milestone would be a new claim for Dr. Fatima to check, and a notification would put quitting on the lock screen (compliance 4). Smoke-free then shows the normal "quit" rows; points keep rising on the 1, 5 and 15-year anniversaries without new input. Closes quit-plan Q2. Halimat updates the spec; Hirao stores the `finished` status (quit-plan 11); Malik tests it. |
| 62 | "Tell a buddy you're quitting?" | **Removed from the quit plan for good. It is not "Coming soon".** | Dr. Fatima's addendum: [vape quit-plan ruling, section 7](../compliance/vape-quit-plan-ruling-2026-12-02.md). Smoking and vaping are never shareable with buddies or family ("Why we ask", decision 35; Family rules). A prompt to tell a buddy would go against that promise. A user can still tell anyone they like outside the app. Quit-plan data is never a Family share item (Dr. Fatima, ruling section 7), so **the string `quitPlan.share.dayLine` (what a buddy would have seen; string inventory row 337) is retired too**; Seima marks it in the inventory and no translation is needed. Closes quit-plan Q4. Halimat removes the line from quit-plan 14. |

## Round 22: "Another country" on Need help (3 Dec 2026)

The founder said yes to Kataoka's recommendation C.

| # | Topic | Decision | Notes |
|---|---|---|---|
| 63 | "Another country" on the Need help screen | **"Another country" is remembered, stored as `ZZ`, and every open (manual or automatic) shows the [3.1 fallback](../design/need-help.md#31-which-countrys-list) until the person picks a country or "Use my phone's region".** | Showing a wrong country's number is worse than showing general help; this also follows the 30 Nov team rule that a saved choice lasts "until the user picks another country or Use my phone's region" ([need help 11](../design/need-help.md#11-team-decisions), item 1). The value (`needHelpCountry`: country code, `ZZ`, or null for the phone's region) stays on the phone only: not synced, no event; it is included in the user's own export as `phone.settings.needHelpCountry`. **Hirao confirmed `ZZ` fits EF4** (the export value stays a 2-letter code or null). Halimat updated need help 3.1, 6, 7.1 and test T14 (section 8); Sulaman builds; Malik tests T14. |

## Version 1 gap check (4 Dec 2026)

The founder said "Yes, that order" to founder decision 1 in Kataoka's [Version 1 gap check](v1-gap-check-2026-12-04.md).

| # | Topic | Decision | Notes |
|---|---|---|---|
| 64 | Order of the remaining P0 features | **Build focus days (F5), the automatic self-harm sheet (F13) and notifications (F16) next, in parallel; health numbers (F7) after.** **This replaces the order in decision 48 for the remaining features** (F8 and F15 are done). | The self-harm sheet is a launch blocker (need-help 4.3). Focus days drive our north-star metric (weekly acted users), and `focus.progress_days` is never counted today. Notifications need no developer accounts (local reminders only), so they are not blocked. Owners as in the gap check, round 25: Hirao (focus-day storage and rule), Gunduz (notifications package), Sulaman (self-harm sheet, with Dr. Fatima's draft English list), Malik (tests). F7 entry follows in round 26. |

## Round 26: "Show details in notifications" and Russian self-harm phrases (5 Dec 2026)

The founder answered round 26 question (a) in the [status](../process/status.md): "No, keep it". Kataoka had proposed moving the setting to "Coming soon"; the founder declined. No further reason was given. The founder answered question (b): "Yes, add it".

| # | Topic | Decision | Notes |
|---|---|---|---|
| 65 | "Show details in notifications" (notifications rule 3) | **The setting stays in Version 1. It does not move to "Coming soon".** The proposal to move it was declined. | **What follows:** the toggle stays in Me → Notifications as in the [notifications design](../design/notifications.md) rule 3 (neutral text by default, users can turn details on); string 357 `settings.notifications.showDetails` stays in Version 1 and keeps its AZ/JA translation (Seima); PRD F16 and section 8 are unchanged. **What it does in Version 1 is not defined yet.** The Version 1 reminders (check-in, weekly review) are neutral by design and carry no details, and no document says what "details" means. Until that is settled, the reminder text stays neutral whatever the setting is (stories NT4). **Open question** ([notifications stories, Open 3](stories/notifications.md#open)): what the setting changes, if anything, for Version 1 notifications. Owners: Halimat (design: what the toggle shows and does), Dr. Fatima (what may appear on the lock screen when it is on), Hirao (how it is built and stored). Kataoka brings their answer back to the founder if it changes scope. |
| 66 | Russian phrases for the automatic self-harm sheet (round 26 question (b), Seima's AQ1) | **A short Russian list of explicit self-harm phrases is added to the on-phone check, for users who write in Russian.** Founder, 5 Dec 2026: "Yes, add it". **The app's interface language stays EN, AZ and JA**; Russian is only recognised in the check, never shown. | **Why:** many people aged 40-70 in Azerbaijan type in Russian, and the automatic sheet would miss them; a missed sheet is the worst failure of this feature (need-help 4.2). **Release gate:** the same as the AZ and JA lists. The list is a draft until a native Russian reviewer and the mental-health advisor have checked it; the release check keeps failing while it is a draft; the labelled test set and thresholds of [need-help 4.4](../design/need-help.md#44-what-is-stored) (H2) apply. **Owners:** Dr. Fatima drafts the phrases (`docs/compliance/self-harm-phrases-ru-draft-2026-12-05.md`); a native Russian reviewer checks them before release; Hirao adds `ru` to the matcher design (architecture 7.5, PR #193); Sulaman wires it into the matcher; Malik tests it. |

## Round 27: keeping the lab report photo (5 Dec 2026)

The founder answered round 27 question (a) in the [status](../process/status.md) (health numbers stories, Open 8): "Yes, move it".

| # | Topic | Decision | Notes |
|---|---|---|---|
| 67 | Keeping the lab report photo (PRD F7) | **Keeping the lab report photo, encrypted, on the phone moves to Coming soon.** **In Version 1 the photo is used only to read the values, then discarded: never stored or synced.** The extracted values are kept only after the user confirms them, as in Dr. Fatima's ruling (PR #207). | **Why:** a kept photo adds a file outside the encrypted database, a delete retry after "Delete my health information" (H5) and export questions, and nobody needs it to get points. **What follows:** PRD F7 and section 8 updated (PRD 0.11); [health numbers stories](stories/health-numbers.md) HN6, HN7 and Open 8 updated; no lab file storage is built, so H5 in the [F15 checklist](../compliance/f15-consent-checklist.md) and the lab-file lines in the [F15 plan](../architecture/f15-privacy-and-account-plan.md) do not apply in Version 1 (Dr. Fatima and Hirao note this in their docs). Halimat's F7 build spec has no "keep the photo" choice; Malik tests that no photo file exists after a lab read, whether it succeeds, fails or is closed. |

## Review sprint: founder decisions (6 Dec 2026)

The founder answered review sprint questions 1 and 2 ([minutes](../meetings/2026-12-05-review-meeting.md) section 6): "Yes, approve" and "Yes, require them".

| # | Topic | Decision | Notes |
|---|---|---|---|
| 68 | Review sprint fix plan | **The fix plan is approved.** The four P0s (RF-01 to RF-04) are fixed first, then the safety and consent P1s. Held round 27 work, including the F7 screens, restarts only after those, as in minutes section 7. The other P1s are fixed before any build goes to people outside the team. | **Sprint rule:** every fix PR names its RF ID in the title; Malik verifies each fix against its RF row; Dr. Fatima checks every fix that touches health wording, consent or the self-harm path; nothing merges without the founder's say. The register ([review findings](../process/review-findings-2026-12-05.md)) is updated with the PR number and status as fixes land. |
| 69 | Required checks on main (review sprint question 2, RF-45) | **"Typecheck and test" and "Database tests" are required to pass before any PR merges to main.** Founder, 6 Dec 2026: "Yes, require them". A branch must also be up to date with main before it merges. | **Why:** the consent and sync fixes are SQL that only pgTAP proves, and pgTAP runs only in CI; local runs skip it silently. **Done 6 Dec:** set in GitHub branch protection for main (admins included). Malik updates the test strategy and the PR template (RF-80). |
| 70 | Physician (clinical) advisor budget (review sprint question 3, RF-04) | **Budget approved for one paid physician advisor, on the same terms as the mental-health advisor (decision 38).** Founder, 6 Dec 2026: "Yes, approve". About 4-6 hours a month before launch; the rate is within the [advisor brief](../compliance/advisor-brief.md) range (guide about USD 110-150 an hour) and is agreed after 2-3 real quotes; hire by 18 Dec 2026. | **Why:** F7 bands, the 10 provisional scoring values and the F7 ruling items (including scoring spec open items 8 and 11) cannot reach any tester outside the team without a physician's signature. **What follows:** Kataoka and Dr. Fatima send the founder a shortlist of 2-3 candidates from the advisor brief; the founder signs the contract; Dr. Fatima aligns advisor-brief item 8 with the "Leave blood sugar out of my score" ruling before the brief goes out. RF-04 moves to "in progress" until the physician is hired. |
| 71 | Version 1 cut, part A (review sprint question 4, RF-50) | **Three items move from Version 1 to Coming soon: (1) importing lab reports as PDF files; (2) the "one nudge a day" engine, the app's own proactive nudge chosen by expected impact; (3) reading mindful minutes, State of Mind and VO2 max from Apple Health and Health Connect.** Founder, 6 Dec 2026: "Yes, move all three". **What stays in Version 1:** lab report photo import (decision 67), the reminders the user sets (daily check-in and weekly review), and reading steps, sleep, workouts and weight. Part B, the two target dates, is a separate decision (proposal: [V1 dates](v1-dates-proposal.md)). | **Why:** none of the three had a story or an owner (RF-50), none is needed for anyone to earn points, and each adds work to the path to launch: a second import path for F7; an impact-ranking engine with back-off on top of the local reminders for F16; three more Health permissions, readers and tests for F6. **What follows:** PRD 0.12 (F6, F7, F16, sections 8 and 10); [health numbers stories](stories/health-numbers.md) 0.3 and [notifications stories](stories/notifications.md) 0.2; register RF-50 "Part A decided (71); dates pending". Mood still comes from the daily tap and WHO-5, and Mindful minutes stays a hand-logged Extra (badge only). Fitness is scored on strength days only, as [scoring spec 6.4](../scoring/scoring-spec.md#64-fitness-and-strength-10) already does for anyone without a VO2 max, so the VO2 max reference table (scoring open item 1) leaves the Version 1 path. Blood pressure from Apple Health and Health Connect is not part of this decision and stays in Version 1. **Owners:** Kataoka (PRD, stories, register, the dates proposal); Halimat (removes the nudge rows from the [notifications design](../design/notifications.md) and any PDF state from the F7 spec); Gunduz (F6 scope for RF-23 is now workouts and weight, plus blood pressure); Hirao (notes the cut in scoring spec 5, 6.1 and 6.4, and checks that no Health permission list asks for a cut type); Seima (no new strings for the cut items); Malik (drops them from the test plans). |
| 72 | Version 1 target dates, part B (review sprint question 4, RF-50) | **First internal test build: Monday 14 Dec 2026. Public launch: Tuesday 2 Mar 2027.** Founder, 6 Dec 2026: "Yes, set dates". The critical path, milestones and assumptions are in the [V1 dates](v1-dates-proposal.md) plan. | **Why:** the internal build needs only the P0s and the safety and consent P1s, and it runs on development builds on our own phones, so it waits for no store or advisor. The launch date is set by the advisors (hired by 18 Dec, signing by about 15 Jan), then a four-week external beta from 18 Jan and store submission on 15 Feb. That puts the launch a week before Eid al-Fitr and three weeks before Novruz. **Watch:** the assumptions in the plan (Apple account by 10 Dec, Google Play by 4 Jan, Vertex AI by 18 Dec, the first 50 meal photos by 8 Jan, merges keeping pace). If one slips, Kataoka brings the founder a revised date rather than moving it silently. **What follows:** register RF-50 is done; Kataoka tracks the milestones in [status](../process/status.md). |
| 73 | Scoring rules sign-off (review sprint question 5, RF-51) | **The scoring rules the app already runs on are approved as built:** the score shows once 6 of the 11 areas have data; the level boundaries are 45 and 80; and the food, alcohol (decision 31), BMI and vaping (3 of 13) rules stand. **Every clinical value marked (provisional) in the scoring spec stays provisional until the physician and mental-health advisors sign it** (decisions 38 and 70). Founder, 6 Dec 2026: "Yes, sign off". | **Why:** the app already calculates scores with these rules. Signing them gives the team an approved baseline, and the PRD and scoring spec can leave "Draft", while the medical numbers remain the advisors' call. **How a change works:** an advisor change to a provisional value goes into a new scoring config version with release notes (spec section 11), with no code change. A change to the alcohol limits goes back to the founder (decision 31). **What follows:** PRD status "Approved by the founder (decision 73)"; scoring spec status "Approved by the founder (decision 73); clinical values provisional until advisor sign-off (section 13)"; register RF-51 done. |
| 74 | The 14 Dec internal test without EAS (sprint planning question 1, RF-85) | **If the company bundle ID and the EAS organisation are not ready by 11 Dec 12:00, the 14 Dec internal test runs on local Android development builds, installed by hand on team phones. iPhone follows once the Apple account is active and EAS builds work.** Testers lose their test data when they move to the EAS build. Founder, 10 Dec 2026: "Yes, local Android". | **Why:** every EAS build, Android included, needs the bundle ID and the EAS organisation (`eas.json:11`, `app.config.ts:94`; T-SP5). A local build keeps the date and costs nothing. **What follows:** Sulaman and Hirao prepare the local build on 11 Dec; Kataoka's RF-85 test plan says which build each tester gets; the tester notice (Dr. Fatima) applies to both. |
| 75 | EU staging project (sprint planning question 2) | **Create a hosted Supabase staging project now, in an EU region, with test data only: made-up test accounts, no real users and no personal data.** Founder, 10 Dec 2026: "Yes, create it now". | **Why:** the backend has never run on a real host, so the hosted steps (gateway key test, exposed-schemas check, deletion retry, AI calls, rollbacks) are untested. Finding problems in December is cheaper than during the January beta. It holds no personal data, so it does not wait for the lawyer (decision 30); production hosting still does. **What follows:** Gunduz sets it up and runs the staging steps (README launch checklist 19, step 5; architecture 13.5) by 22 Dec. The database password and keys never go into chat, files or tickets. **Done 10 Dec:** project `to-the-100-staging` (ref `fdugnjyfvdgstblalbag`, `eu-central-1` Frankfurt, organisation "hajilov org", $0 a month) created empty; no migrations applied yet. |
| 76 | Oral nicotine: pouches, snus and chewing tobacco (sprint planning question 3, RF-83) | **Oral nicotine is Coming soon. Version 1 does not ask about it or score it.** Dr. Fatima rewords the Smoke-free lines so they never suggest pouches, snus or chewing tobacco are counted. Founder, 10 Dec 2026: "Yes, Coming soon". | **Why:** adding it would mean a new question, a new scoring rule, the physician's sign-off and strings in three languages on the critical path to 2 Mar. The honest wording keeps users from thinking it is scored. **What follows:** Dr. Fatima writes the English (Seima translates after her sign-off); Kataoka adds oral nicotine to the PRD Coming soon list; RF-83 is fixed when the wording is in the app. |
| 77 | Usability test incentives and recruiting (sprint planning question 4, RF-49) | **The 18 Jan usability round (5 people per language, 15 in total, about 15 minutes each) gives each participant a small thank-you. Participants are recruited beyond friends and family.** The amount is not set yet: Halimat proposes it by 15 Dec and the founder approves it then. Founder, 10 Dec 2026: "Yes, a thank-you". | **Why:** friends and family are too kind to show real problems, and people aged 40-70 who do not know us are harder to recruit without a thank-you. **What follows:** Halimat proposes the amount, the form of the thank-you and the recruiting channels by 15 Dec; RF-49's incentive item is answered (its other items stay open). |
| 78 | Deleting an account by email: support process (sprint planning question 5; draft in #155) | **The support process in [f15-consent-checklist.md section 10](../compliance/f15-consent-checklist.md#10-deleting-an-account-by-email-support-process-draft-for-the-founder) is adopted. The founder owns the support mailbox; a backup person is named before `capBody` ships outside the team.** Founder, 10 Dec 2026: "Yes, adopt it". | **Why:** the app promises "we'll delete your account for you", so the email route must be safe (identity check through the address on the account), on time (one month hard limit) and recorded. **What follows:** counsel still reviews it as L11; before `capBody` ships outside the team, the real support mailbox is live (founder item), the backup is named, and Seima translates the reply templates into AZ and JA after Dr. Fatima's English sign-off; Gunduz builds the admin delete path that records the action in `private.account_deletions`. |
| 79 | Japan legal check: APPI and medical-device rules (sprint planning question 6) | **Get a quote from Japanese counsel by 8 Jan 2027. Decide by 15 Feb 2027 whether Japan launches on 2 Mar with the other markets.** Japan stays in the launch plan until then. Founder, 10 Dec 2026: "Yes, get a quote". | **Why:** no one has checked the app against Japan's privacy law (APPI) or its medical-device rules (PMD Act); the Azerbaijani lawyer covers Azerbaijan only. A quote keeps Japan possible without paying before the cost is known. **What follows:** Dr. Fatima writes a short brief for Japanese counsel (scope: APPI, cross-border transfer, PMD Act wellness line, health wording) by 18 Dec; the founder asks for quotes; Kataoka adds the 15 Feb decision to the dates plan. |
| 80 | Which build testers take home on 14 Dec (decision 74 said "local Android development builds") | **Testers take home a local release-variant APK; a debug build with Metro is used only in a short in-room session for Snap and the unverified-lines banner.** This replaces "development builds" in decision 74 and T-SP6. Founder, 10 Dec 2026: "Yes, release APK". | **Why:** a development build loads its code from a laptop running Metro, so it does not work at home (Malik's C1 on #270). The release APK was built and opened on the Pixel_7 emulator on 10 Dec (#268). It hides every unverified crisis line, so testers see the store layout (the emergency number, "Talk to someone you trust", the directory). Snap shows "unavailable" at home. The draft self-harm lists ship in any local build, as before. Recommended by Hirao and Kataoka. Dr. Fatima has no safety objection (the release APK shows no unverified number) and re-signed the tester notice for both builds (#265). |
| 81 | G1 for the 14 Dec team-only test (status check question 1) | **Malik's 11 Dec manual run (55 P0 cases, every finding fixed and rechecked) plus a Maestro run on the Pixel_7 emulator from the build commit, with the counts written down, counts as the G1 result for the 14 Dec team-only test.** The full quiet-evening G1 run (decision 50) still happens before any build leaves the team. Founder, 12 Dec 2026: "Yes to both". | **Why:** the 11 Dec run covered more P0 cases on the take-home APK than G1 would, and waiting for an evening "go" would move the test day by day. **What follows:** Malik runs Maestro on Sun 13 or by 09:30 Mon 14 and writes the G1 record; go item 1 is judged on it at the 10:00 go/no-go. Recommended by Kataoka and Malik. |
| 82 | Docker Desktop during work hours (status check question 2) | **Docker Desktop stays on during work hours on the team machine, so the Database, Edge function and Sync/AI jobs run locally before every backend or sync merge while GitHub Actions is paused (T-SC2).** Founder, 12 Dec 2026: "Yes to both". | **Why:** with Actions paused these three jobs ran nowhere, so backend changes merged untested. **What follows:** Gunduz runs the three jobs on `main` on Mon 14 as a baseline; every backend or sync PR lists its counts before merge. Recommended by Kataoka, Hirao, Gunduz and Malik. |
| 84 | Which commit testers take home, after the five 12 Dec merges (#288 to #292) | **Testers take home the release APK built from `main` at 4b79e4f, not 7cb96c3/2c4e0e3.** This sets aside T-SC3's "no app code merges before go/no-go" for those five PRs only. Founder, 12 Dec 2026: "Yes, rebuild the APK from new main". (Number 83 stays reserved for the GitHub Actions pause question, due Wed 16.) | **Why:** the merges add safety fixes (the AZ/JA self-harm rows and the delete-safety race fix) that testers should have. **What follows:** the go/no-go of 12 Dec is a conditional go on 4b79e4f ([record](../qa/internal-test-2026-12-14.md)); Malik runs the emulator smoke (C3) and the Maestro rerun (C4) on 4b79e4f; no further app code merges to `main` until Mon 14 10:00. |

## Review sprint: team decisions (5 Dec 2026)

**These are team decisions, not founder decisions.** The whole team made them at the review sprint meeting ([minutes](../meetings/2026-12-05-review-meeting.md), [findings register](../process/review-findings-2026-12-05.md)). They are numbered T-RS1 to T-RS12 so they don't take founder numbers. The founder may overrule any of them. The five founder questions from the same meeting are open and will be logged with numbers when answered.

| # | Topic | Decision | Notes |
|---|---|---|---|
| T-RS1 | Review findings process | **Findings get register IDs (RF-xx) and a severity.** P0 = safety, or a broken founder or clinical decision; P1 = before any build for people outside the team; P2 = before public launch. Status goes open → in PR → fixed → verified. **Malik verifies every fix against its ID**, and Dr. Fatima checks every fix touching health wording, consent or the self-harm path. | Fix PR titles start with the register ID. Nothing merges without the founder's say. |
| T-RS2 | Server write path (RF-15) | **All writes to user tables go through the sync RPCs.** Direct insert, update and delete are revoked from signed-in users on every registry table, and reading stays. | Chosen over adding the consent check to each policy: one rule, the app never writes directly, and a pgTAP loop over the registry covers new tables. Gunduz builds; Hirao reviews. |
| T-RS3 | Feature layer (architecture 5.3.1 decision 4; RF-28) | **Amended for Version 1:** features stay as folders in `apps/mobile`, with a lint rule blocking imports between feature folders. Pure rules move to `core-*` as they are touched. | Moving about 29,000 lines before launch costs more than it saves. Hirao updates architecture.md. |
| T-RS4 | Maestro flows (RF-41, RF-42) | **A flow whose screen exists is not `pending`.** A PR that adds a screen adds or un-pends its flow. QA reports flows run and cases covered, not test counts. | Malik. |
| T-RS5 | Build order for new tables (RF-20, RF-21) | **Storage and sync merge before any screen writes a new table**, and a guard test checks the sync, erase, export and unsynced-count lists. | Hand-kept lists fell behind on the first new table (health numbers). |
| T-RS6 | F7 entry points (RF-38) | **The Me → Health numbers row is dropped from Version 1; "See all readings" stays.** | "See all readings" lets people see and delete every reading they stored. Kataoka updates stories HN1 and HN4; Halimat edits the spec. |
| T-RS7 | Onboarding reminder promise (RF-10) | **The primer line changes to Dr. Fatima's approved "Only the reminders you choose. The text stays neutral, with nothing personal on your lock screen."** Scheduling is unchanged. | Two user-set reminders on review day are allowed (notifications design); the old line promised one. |
| T-RS8 | Data location line (RF-09) | **The onboarding storage line is per market. The Azerbaijan line names no location until counsel answers** (Dr. Fatima signs the wording). | Hosting for Azerbaijan is still open with the lawyer (decision 30). |
| T-RS9 | AI hard ceiling (RF-16) | **20 attempts an hour and 60 per 24 hours per user, every kind and every outcome**, separate from the visible daily count. | Above the paid limit of 30 a day (decisions 36, 37, 39) with room for failures; stops unlimited free vendor calls. Numbers are in `private.ai_log_limits`, so they can change without a migration. |
| T-RS10 | Account-deletion retry (RF-19) | **Scheduled with pg_cron plus pg_net in each regional Supabase project**, with an alert on deletions unfinished after 24 hours. | No external scheduler needed. |
| T-RS11 | PR rules before test phones exist (RF-45) | **Until test phones exist:** template sections filled in; "How it was tested" says "no device yet" plus what ran; one review comment before merge (Hirao for code, Dr. Fatima for health wording, or an AI code review); PRs over about 400 lines (excluding tests, translations and data lists) give a reason; the PR says whether pgTAP ran locally or only in CI. | Making CI checks required is the founder's call (founder question 2 of the meeting). Hirao updates `pr-checklist.md`. |
| T-RS12 | Free-text fields (RF-11) | **Every free-text field, including edits of existing text, goes through the on-phone self-harm check.** It is added to the PR checklist. | Restates need-help 4.1 ("Any future free-text field: Yes, by default"), which the Snap rename field missed. |

## Sprint planning: team decisions (10 Dec 2026)

**These are team decisions, not founder decisions.** The whole team made them at the sprint planning meeting for 11-24 Dec ([minutes](../meetings/2026-12-10-sprint-planning.md), [findings register](../process/review-findings-2026-12-05.md)). They are numbered T-SP1 to T-SP10 so they don't take founder numbers. The founder may overrule any of them. The six founder questions from the same meeting (minutes section 6) are open and will be logged with numbers when answered.

| # | Topic | Decision | Notes |
|---|---|---|---|
| T-SP1 | Focus-detail Undo (RF-74) | **Undo works only on the check-in day the tap was made.** No next-morning Undo for last night's tap. Inside `undoableFocusDays`, a day before today is undoable only in the morning window (until 12:00). | Hirao's built rule and story WR11 ("undone the same day") win over focus-detail 5.2 and case 8; Halimat had already accepted this in spec 13.1. Hirao adds the 12:00 cap and a test; Halimat changes 5.2 and case 8 and adds the 12:00 case; Malik tests it. |
| T-SP2 | When a row is "fixed" (Malik) | **A row moves to "fixed" only when its PR is merged and the PR names a test or check Malik can rerun** (test file and name, script, or file and line for a docs fix). Otherwise it stays "in PR". | From 11 Dec. Rows fixed before then keep their status. Stops each verification turning into a search for evidence. |
| T-SP3 | PR cap and review order (Hirao) | **At most two open PRs per person.** Review order: safety (self-harm, consent, deletion, privacy), CI, build blockers, features, docs. A docs-only PR with no health wording and no code may be reviewed by Kataoka instead of Hirao. | Hirao is the single code reviewer; F7, RF-24 and RF-89 all queue on him this sprint. Hirao adds it to `pr-checklist.md`. |
| T-SP4 | Register updates | **Every fix PR updates its own register row** (status, PR number, rerunnable test) in the same PR. | Five rows had the wrong status on 10 Dec (RF-19, 21, 86, 88, 91). If two PRs touch the register, the later one merges `origin/main` in. Kataoka checks after each merge. |
| T-SP5 | Android builds (RF-85) | **Android needs no store account for development builds, but every EAS build, Android included, needs the company bundle ID and the EAS organisation.** "Android needs no store account" is no longer a fallback. | `appIdentity.ts` refuses every EAS profile while `APP_BUNDLE_ID` is a placeholder, and `eas init` has not run. The fallback is a local development build installed by cable (founder question 1). Kataoka corrects the [V1 dates](v1-dates-proposal.md) plan. |
| T-SP6 | First internal test (RF-85) | Confirmed by the founder as decision 80 (10 Dec). **14 Dec runs on a local release-variant APK for testers, plus a debug build in the room for Snap and the unverified-lines check**, on team phones only, after Dr. Fatima's written tester notice. No EAS preview build with the draft self-harm lists is requested. | The release gate blocks EAS preview builds until all four lists are signed, so the notice tells testers to call the local emergency number. **Amended 10 Dec (Hirao's recommendation, 10 Dec):** the first wording was "development builds only", but a development build loads its code from a laptop running Metro, so it does not work at home (Malik's finding C1 on #270). The release APK hides the unverified crisis lines (Need help shows the country's own emergency number, "Talk to someone you trust" and the directory), shows Snap as "unavailable", and still ships the draft self-harm lists. Malik and Sulaman run a short in-room session on a debug build with Metro for Snap's fake AI and the "unverified" banner. Confirmed as decision 80; plan: [internal test, 14 Dec](../qa/internal-test-2026-12-14.md). |
| T-SP7 | Branch updates | **Never rebase or force-push. Update a branch by merging `origin/main` into it.** | Required because branches must be up to date with `main` (decision 69). |
| T-SP8 | Verification and new rows | **Malik verifies in batches by area, safety and deletion first. A new register row is added only if it blocks the beta.** | 36 fixed rows wait for verification at about 3 a day. Other findings go into the owner's notes for that area's next PR. |
| T-SP9 | RF-23 and RF-21 | **Score snapshots (RF-23) start this sprint**, storage and sync first (T-RS5). **RF-21 is fixed for the server half (#249); RF-89 carries the phone half**, including counting the profile in the sign-out warning. | The Home trend, What changed and Progress need snapshots before the beta; the F6 types and the Home trend follow in January. |
| T-SP10 | Progress on external items | **Founder items show a "sent" date in status. An AZ/JA string counts as done only when the batch register shows it as sent.** | Dr. Fatima and Seima: drafts sat unsent for over a week while being counted as progress. |

## Status check: team decisions (12 Dec 2026)

**These are team decisions, not founder decisions.** The whole team made them at the status check for the 14-16 Dec plan ([minutes](../meetings/2026-12-12-status-check.md)). They are numbered T-SC1 to T-SC10 so they don't take founder numbers. The founder may overrule any of them. T-SP3 (two open PRs each) and T-SP7 (never rebase or force-push) stand. The five founder questions from the same meeting (minutes section 5) are open and will be logged with numbers when answered.

| # | Topic | Decision | Notes |
|---|---|---|---|
| T-SC1 | Go item 6 for 14 Dec (RF-85) | **While GitHub Actions is paused, go item 6 means the 39 local checks are green on the build commit**, run by Hirao and written in the test plan. The Docker jobs are not part of go item 6. | The item said "all CI jobs green", which cannot be met while Actions is paused. The take-home APK has no backend (decision 57), so the backend jobs do not test it. Kataoka changes the [test plan](../qa/internal-test-2026-12-14.md) on 14 Dec. |
| T-SC2 | Backend checks while Actions is paused | **Any PR touching `apps/backend`, migrations, edge functions or `packages/sync` runs the Database, Edge function and Sync/AI jobs locally with Docker before merge.** The author pastes pass/fail counts in the PR; the reviewer does not approve without them. | Gunduz runs a baseline on `main` (7cb96c3) on 14 Dec; it covers RF-89 (#272-#274), merged without them. Malik's separate Docker run is dropped. Needs Docker Desktop on (founder question 2); if the answer is no, backend and sync merges pause. Hirao adds it to `pr-checklist.md`. |
| T-SC3 | Build commit and "read" replies (RF-85) | **The 14 Dec APK is built from `main` at 7cb96c3, and no app code merges to `main` until the go/no-go (Mon 10:00).** Malik's Maestro run uses the same commit. **A tester who has not replied "read" to the tester notice gets no APK until they do**; go item 3 is met when every tester given an APK has replied. | Keeps the notice a hard condition per person without holding the whole test for one late reply. |
| T-SC4 | Order of sign-offs | **Dr. Fatima signs the F7 "H" strings and the "Show details" helper line by Mon 14 Dec, 12:00, before anything except a live safety note, and the D4 alcohol English by Tue 15 Dec, 12:00.** Kataoka's F7 stories, Seima's F7 AZ/JA and Sulaman's F7 part 1 follow; Seima's RF-14 drafts follow D4. | Kataoka, Seima and Sulaman all waited on the F7 sign-off (due 14 Dec). Seima translates nothing before its English is signed. |
| T-SC5 | #255 timing (RF-35, RF-88) | **Sulaman merges `origin/main` into #255 at Tue 15 Dec, 09:00; TalkBack with Malik and Hirao's review the same day; merge Wed 16.** If not merged by Wed, Sulaman writes the reason and a date on the PR. | Settles Hirao's "Mon noon" against Sulaman's "Tue": Monday is install day. VoiceOver waits for the iPhone build. |
| T-SC6 | Reviewers this week | **Gunduz reviews Hirao's code PRs. Kataoka reviews docs-only PRs with no code: Dr. Fatima's, Hirao's checklist, Gunduz's RF-93 note, Malik's run records and plans. Dr. Fatima reviews Kataoka's F7 stories.** | Takes load off Hirao and gives his own PRs a reviewer. Dr. Fatima's docs PRs are the health-wording sign-off themselves; a second review checks only form. |
| T-SC7 | MT-SAFE-02 (non-English self-harm rows) | **The team runs it: Seima types the AZ and JA rows and Malik the RU rows from the source file, on a team phone not in daily use, Tue 15 Dec, with Dr. Fatima on call.** App data is wiped afterwards; same safety rules as the 11 Dec run. | Blocked on 11 Dec by tooling. No founder ask is needed. Records go to Dr. Fatima by Wed. |
| T-SC8 | PR slots this week (T-SP3) | **A new PR opens only when one of the author's two slots is free.** Hirao's checklist after PR A merges; Malik's verification PR after his smoke-result PR; Seima's batches PR after her PR 1; Sulaman's F7 part 1 after #255. Work continues on branches. | Several reports planned three open PRs at once. |
| T-SC9 | F7 part 1 date | **F7 part 1 keeps 21 Dec, in 2-3 small PRs, only if the F7 "H" strings are signed Mon and Malik's F7 plan is open Tue.** If either slips past Tue, Kataoka tells the founder on Wed that part 1 moves to January. | Sulaman's and Halimat's risk: a late, single large PR with rushed design review. |
| T-SC10 | Check-in "Clear" link (~168 px shift) | **Halimat's ruling is adopted: "Clear" sits in the Food card header row, right-aligned, always in the layout (hidden means invisible, not removed).** | Not a 14 Dec blocker. Sulaman fixes it in the next check-in PR; Malik adds a "chips do not move" check. |

## Version 1 scope

**Version 1 (build now)**
- iOS and Android together (React Native / Expo); English (global), Azerbaijani, Japanese
- About 9 onboarding screens
- One score out of 100; 11 pillars with plain names, grouped into 4-5 areas; current evidence-based weights, locked and versioned
- Daily check-in: mood, drinks (drinkers only), food groups (yes/no per group, no portion sizes; team decision); AI photo and voice logging (3 a day free; paid: up to 30 a day, decisions 36, 37 and 39)
- Weekly review with one action; monthly WHO-5 and quarterly purpose questions inside it
- Health import: steps, workouts, sleep, weight, blood pressure (where available)
- Health numbers: manual or voice entry, plus lab report photo import (import and confirm only; the photo is discarded after reading, decision 67)
- Quit-smoking mode
- Simple buddy: invite 1-5 family or friends, see progress, preset cheers
- Extras as badges and ticks
- In-app "How your score works" screen (the public web method page is Coming soon, decision 47); always-visible "Need help?" with verified crisis lines per country
- Individual plan ($5/month or $39/year) and family plan ($8/month or $59/year, up to 5 people including the payer); first month free as the store's 1-month trial on both plans (decision 26)
- Phones without Health Connect (for example Huawei without Google services) are not supported: clear message, manual entry (decision 28)
- App lock, neutral notifications (only the reminders the user sets; decision 71), in-app account deletion

**Coming soon**
- Calendar integration
- Quarterly fitness tests (chair stand, walk test, fitness estimate) with safety questions
- Full circles and team challenges
- AI coach chat
- Corporate wellness
- In-app strength routines, meal planning and recipes
- Prayer as a Calm practice (needs separate consent)
- Ramadan / fasting mode
- Huawei support (an adapter for phones without Health Connect; decision 28)
- Portion sizes for food (v1 records only yes/no per food group; team decision, 29 Nov 2026)
- Public method page on the web (`apps/web`); the "Full method and sources" link is hidden until it exists. Hirao builds it after the P0s (decision 47)
- Keeping a lab report photo, encrypted, on the phone (decision 67)
- Importing lab reports as PDF files (decision 71)
- The app's own proactive nudge, at most one a day (decision 71)
- Reading mindful minutes, State of Mind and VO2 max from Apple Health and Health Connect (decision 71)

**Still to decide in design:** how the one score, daily progress and pillar groups look on screen (decision 3).

## Implications of launching in Japan

- **Privacy law:** Japan's APPI treats health data as "special care-required personal information": explicit consent is needed to collect it, and transfers outside Japan need consent or adequate safeguards. Japan and the EU have a mutual adequacy decision, which helps if data is hosted in the EU. Verify with a local expert.
- **Medical device rules:** Japan regulates software as a medical device (SaMD) under the PMD Act. The same wellness-only wording and "no app-computed ranges" approach applies. Verify with a local expert.
- **Platform:** iPhone has a very large share in Japan (roughly half or more of smartphones). An Android-first launch would miss many Japanese users, so iOS likely needs to be in v1.
- **Diet scoring:** the Fuel pillar is built on a Mediterranean pattern (olive oil, whole grains). A typical Japanese diet (fish, soy, seaweed, vegetables, fermented foods, white rice, miso and soy sauce high in salt) scores oddly on it. Fuel needs food groups and examples that work across cuisines, plus a salt check that suits Japan.
- **Alcohol:** Japan's national drinking guideline uses grams of pure alcohol and its own limits; standard-drink pictures must match local drinks (beer cans, sake, chuhai, shochu). Decided (31): we keep our stricter default limits in Japan too and show grams with Japanese drink pictures.
- **Crisis lines:** a verified Japanese crisis-line list is needed for the "Need help?" button.
- **Culture:** Ikigai and Moai are Japanese ideas, which may feel natural in Japan, but check they don't come across as clichéd to Japanese users.
- **English:** decide which countries the English version targets, since pricing, food and legal checks depend on it.
