# Rebuild To-the-100 around evidence and automation

To-the-100 is a sound idea with the wrong weights, too much manual logging and too many features on the roadmap. As specified, it gives 25 points to nutrition sub-items that no validated diet index uses. It folds smoking, the largest modifiable mortality factor, into a 15-point "Bad Habits" bucket shared with alcohol and screen time. It awards 18 points to hydration, check-ups, SPF, travel and hobbies, which have weak or null links to lifespan. It also leaves out fitness, strength and the blood pressure, glucose and cholesterol values that make up three of the American Heart Association's eight validated components. The fix is a re-weighted score anchored to Life's Essential 8 plus psychosocial factors. Feed it mostly from HealthKit and Health Connect, plus a check-in of under 30 seconds a day, and replace monthly and yearly questionnaires that the evidence says users will abandon within about 10 weeks. This matters commercially. A holistic 0-100 longevity score already exists (SENSE Longevity and a long tail of small apps), health and fitness apps keep only about 3-4% of installs at Day 30, and the top 10% of apps take about 93% of category revenue. The concept alone is not a moat. A transparent, citation-backed methodology, a score that turns into one concrete action a day, and a social layer of friends and family are realistic ways to stand out, and they are cheaper for an indie team to build than sensors or lab services. Compliance shapes almost every choice. The app processes GDPR special-category health data, and religion data if prayer stays in. It must keep ad SDKs out entirely and speak the language of wellness, not diagnosis.

## Founder decisions after the expert review (these override earlier sections)

After this report was written, five senior reviewers (business analyst, product manager, UX/UI designer, tech lead, clinical and regulatory advisor) reviewed it, and the founder made a series of decisions. Full detail is in [expert-reviews/00-summary-and-decisions.md](expert-reviews/00-summary-and-decisions.md) and [../product/decisions-log.md](../product/decisions-log.md). Where an earlier section of this report disagrees, these decisions win.

**Markets and platforms**
- Launch languages: English (worldwide, no specific country at first), Azerbaijani and Japanese.
- iOS and Android together in Version 1, from one React Native / Expo codebase. (This replaces the earlier Android-first advice; Japan has a very high iPhone share.)
- Target users are people whose phone or device records steps.

**Score and design**
- Keep the current evidence-based weights, locked and versioned, with the method published.
- One score out of 100 on screen. Pillars use plain names with icons, grouped into 4-5 areas. The pillar nicknames (Moai, Ikigai and others) stay for storytelling and the methodology page. Final on-screen design is still to be decided; it must stay simple.
- Extras are rewarded with badges and ticks, with no numeric bonus next to the score (replaces the earlier "+3 daily bonus").
- Onboarding is about 9 screens (replaces the 14-screen flow).

| Methodology name | On-screen label (draft) |
|---|---|
| Move | Activity |
| Fuel | Food |
| Clean Air | Smoke-free |
| Power | Fitness and strength |
| Vital Signs | Health numbers |
| Balance | Body |
| Recharge | Sleep |
| Clear Mind | Alcohol |
| Moai | Family and friends |
| Calm | Mood |
| Ikigai | Purpose |

**Legal safety (adopted in full)**
- Health numbers: points for a measurement in the last 12 months plus the user's own answer to "Is this in the target range your doctor gave you?". The app never computes or labels a range itself.
- Lab reports: photo import only. AI reads the numbers and the user confirms them; the app never interprets them.
- WHO-5 is shown as a wellbeing trend with no thresholds or alarms. An always-visible "Need help?" button sits in Mood, and crisis lines appear only on explicit self-harm language, using a verified list per country.
- Voice AI extracts content only (what was eaten, who was met). It never infers mood from tone of voice; mood always comes from the user's own tap.
- Prayer and religion data are left out of Version 1.
- Two paid clinical advisors (a physician and a mental-health clinician) review scoring and the crisis flow before launch.

**Pricing**
- Individual: $5/month or $39/year. Family plan (up to 5 people, e.g. bought by an adult child for parents): $8/month or $59/year. First month free.
- After the free month, the app stays free with 3 AI photo/voice logs a day; paid plans get unlimited AI logging and insights.

**Version 1 (build now):** score with 11 pillars in plain-named groups; ~9-screen onboarding; daily check-in (mood, drinks for drinkers, food) with AI photo and voice logging; weekly review with one action, monthly WHO-5 and quarterly purpose questions inside it; Health import (steps, workouts, sleep, weight, blood pressure); manual or voice entry of health numbers plus lab report photo import; quit-smoking mode; simple buddy (invite 1-5 people, see progress, preset cheers); Extras badges; methodology page; "Need help?"; individual and family plans; app lock, neutral notifications, account deletion; one nudge a day.

**Coming soon:** calendar integration; quarterly fitness tests; full circles and team challenges; AI coach chat; corporate wellness; strength routines, meal planning and recipes; prayer as a Calm practice; Ramadan / fasting mode.

**Japan adds must-dos:** consent under Japan's APPI for health data; food groups that work across cuisines (the Mediterranean pattern fits a Japanese diet poorly) plus a salt check; Japanese drink sizes and alcohol guidance; a verified Japanese crisis-line list; a local legal check on privacy and medical-device rules.

**Facts flagged by the clinical review, to correct before build:** Life's Essential 8 scores current vaping at 25/100, not 0; the two alcohol tables in this report disagree, the drink size should match a 10 g standard drink, and Zhao 2023 shows risk rising from about 25 g/day in women; full BMI points for 20-25 penalise healthy older adults (use age-adjusted bands or waist-to-height); the chair-stand norms cover ages 60-94 only; UCLA-3 and LSNS-6 need written permission for commercial use, and MEDAS reworded as "how many days" is no longer the validated tool; California SB 243 does not apply to a non-US launch.

## Four of nine pillars carry weight the evidence does not support

The scoring model should follow the size of each mortality association, and the current weights largely invert it. Smoking roughly triples all-cause mortality and costs more than 10 years of life. Quitting before 40 removes about 90% of the excess risk ([Jha et al., NEJM 2013](https://doi.org/10.1056/NEJMsa1211128)). In UK Biobank, the tobacco/nicotine component had the greatest impact on mortality and life expectancy of all eight Life's Essential 8 components ([Huang et al., Am J Prev Cardiol 2026](https://doi.org/10.1016/j.ajpc.2026.101433)). Physical activity is equally strong. In harmonised accelerometer data, the most active quarter had **HR 0.27** against the least active ([Ekelund et al., BMJ 2019](https://doi.org/10.1136/bmj.l4570)). Daily steps show a plateau at roughly **6,000-8,000 for over-60s and 8,000-10,000 for under-60s** ([Paluch et al., Lancet Public Health 2022](https://doi.org/10.1016/S2468-2667(21)00302-9)). Cardiorespiratory fitness and strength, both absent from the concept, are among the strongest predictors measured. Low versus elite treadmill fitness carried **HR 5.04** with no observed upper limit of benefit, in a clinically referred cohort ([Mandsager et al., JAMA Netw Open 2018](https://doi.org/10.1001/jamanetworkopen.2018.3605)). Each 5 kg of lower grip strength gave HR 1.16, a stronger predictor than systolic blood pressure ([Leong et al., Lancet 2015](https://doi.org/10.1016/S0140-6736(14)62000-6)). Muscle-strengthening work of 30-60 minutes a week was associated with 10-17% lower mortality ([Momma et al., BJSM 2022](https://doi.org/10.1136/bjsports-2021-105061)).

Diet quality matters, but less than its current 25 points imply. Across four validated indices (AHEI, Mediterranean, HEI-2015 and healthful plant-based), top versus bottom quintile gave **HR 0.80-0.86** over up to 36 years of follow-up ([Shan et al., JAMA Intern Med 2023](https://doi.org/10.1001/jamainternmed.2022.6117)). All of these indices score food-group patterns: vegetables, fruit, whole grains, legumes and nuts, fish, unsaturated fat, and limits on processed meat, sugary drinks and sodium. None scores protein grams, "carbs" or fermented food as separate items. The current sub-items therefore have no validated mapping to longevity. Social connection, by contrast, is under-weighted in the concept. Social isolation carried **HR 1.32** for all-cause mortality across 90 cohorts and 2.2 million people ([Wang et al., Nat Hum Behav 2023](https://doi.org/10.1038/s41562-023-01617-6)), and stronger social relationships gave an OR of 1.50 for survival across 148 studies ([Holt-Lunstad et al., PLoS Med 2010](https://doi.org/10.1371/journal.pmed.1000316)). In the concept, social life is one sub-item inside a 7-point "Colorful Life" pillar, alongside travel and hobbies.

At the weak end, general health check-ups had **no effect on total mortality** (RR 1.00, high certainty) across 17 RCTs and 251,891 people ([Krogsbøll et al., Cochrane 2019](https://doi.org/10.1002/14651858.CD009009.pub3)). What matters is the measured values, not the attendance. Sunscreen roughly halved melanomas in one small RCT and reduced photoaging by 24%, but no all-cause mortality outcome exists ([Green et al., JCO 2011](https://doi.org/10.1200/JCO.2010.28.7078); [Hughes et al., Ann Intern Med 2013](https://doi.org/10.7326/0003-4819-158-11-201306040-00002)). The hydration evidence is one observational study that used serum sodium as a proxy, and its authors say intervention trials are needed ([Dmitrieva et al., eBioMedicine 2023](https://doi.org/10.1016/j.ebiom.2022.104404)). No large cohort or RCT with a mortality outcome turned up for meditation, breathing, spa, forest bathing, travel or hobbies. Alcohol also needs a different rule from the "moderate is fine" assumption. After correcting for abstainer and former-drinker bias, low-volume drinking showed no mortality benefit, and risk rose clearly at **45 g/day or more** (RR 1.19-1.35) ([Zhao et al., JAMA Netw Open 2023](https://doi.org/10.1001/jamanetworkopen.2023.6185)).

Purpose (ikigai) and religious attendance deserve honest framing. Low purpose carried HR 2.43 in one short cohort, which is likely inflated by health status ([Alimujiang et al., JAMA Netw Open 2019](https://doi.org/10.1001/jamanetworkopen.2019.4270)). Weekly religious attendance carried HR 0.67 in US nurses, but about half of that effect ran through social support, lower smoking and fewer depressive symptoms, which are scored elsewhere ([Li et al., JAMA Intern Med 2016](https://doi.org/10.1001/jamainternmed.2016.1615)). Both can stay in the app as options, but neither should be a required behaviour worth many points.

### Change, improve, remove, add

| Action | Item | What to do and why |
|---|---|---|
| **Change** | Nutrition 25 (protein, veg, fiber, carbs, fats, fermented) | Rename to **Fuel**, cut to 15 points and score a short Mediterranean/AHEI-style pattern checklist (veg, fruit, whole grains, legumes/nuts, fish, olive oil; limit processed meat, sugary drinks, salt). Macronutrient sub-items have no validated mortality mapping. |
| **Change** | Bad Habits 15 (smoking + alcohol + screen time) | Split it. Tobacco/nicotine becomes its own 13-point domain (**Clean Air**), alcohol its own 6 points (**Clear Mind**) (zero drinks scores full, more than 2/day for men or 1/day for women or any binge scores zero), and screen time moves into Activity as sedentary/TV time. |
| **Change** | Health 8 (check-ups, SPF, BMI) | Replace attendance with **Vital Signs**, a "know your numbers" domain (BP, glucose/HbA1c, non-HDL/LDL measured in the last 12 months, plus whether they are in range) and a separate body-composition domain, **Balance** (BMI plus waist-to-height). |
| **Change** | Mental Health 10 (list of practices, monthly) | Rename to **Calm**. Score a short wellbeing/stress outcome, not activities. The user picks a practice (meditation, prayer, breathing, nature, sauna) as a supporting habit. |
| **Change** | Notifications ("no ikigai" warning, activity warnings) | Use invitation framing, at most one proactive nudge a day, triggered by context rather than a fixed time. |
| **Improve** | Activity 15 | Rename to **Move**. Graded dose-response by age (steps plateau 6-8k for 60+, 8-10k for under 60), MVPA minutes and sitting time, all from OS APIs. |
| **Improve** | Sleep 10 | Rename to **Recharge** and reduce to 8 points. Score 7-8 h duration plus regularity. Long sleep is partly a marker of illness, so do not reward it. |
| **Improve** | Ikigai 5 | Keep the name **Ikigai**; reduce to 3 points, measured with a short purpose item asked a few times a year, not a yearly "warning". |
| **Improve** | Colorful Life 7 | Becomes **Moai**, social connection (8 pts), named after the Okinawan lifelong friend circle: contact frequency, close confidants, group membership (including religious community if the user opts in). |
| **Remove** | Hydration 5 from the score | Move to **Extras** as an optional water tracker with zero score points. |
| **Remove** | SPF from the score | Move to **Extras** as a Skin Care badge with UV-triggered reminders. |
| **Remove** | Travel, hobbies, spa as scored items | Move to **Extras** (Hobbies, Adventures, Sauna & Spa); they still feed Moai and Calm indirectly. |
| **Remove** | Screen time as an iOS-scored input | iOS keeps usage data sandboxed on the device (see below), so it cannot feed a server-side score. |
| **Remove / defer** | Blog accounts, expert advice, cash rewards, broad community feed | Too much scope, plus licensure, moderation and incentive-law exposure (see the roadmap). |
| **Add** | **Power**, fitness & strength (10 pts) | Wearable VO2 max estimate, strength sessions per week, optional chair-stand or grip self-test. |
| **Add** | Two-layer score | A slow To-the-100 score (weekly trend) plus a fast daily score from passive data, so there is a reason to open the app each day. |
| **Add** | Completeness indicator | "Score based on 70% of inputs" instead of penalizing skipped logs. |
| **Add** | Published methodology page | Weights, citations and "why your score moved". Answers the main critique of competitor scores and is required by Apple 1.4.1 for health-measurement claims. |
| **Add** | Target user, business model, MVP definition | Missing today. Recommended below. |

## A re-weighted score puts 53 points on the strongest behaviours

The proposal below follows the structure of the most validated public composite. The AHA's Life's Essential 8 scores diet, activity, nicotine, sleep, BMI, non-HDL cholesterol, glucose and blood pressure from 0-100 each and averages them with equal weights. High versus low scores gave **+6.9 to +9.4 disease-free years** at age 50 ([Wang et al., JAMA Intern Med 2023](https://doi.org/10.1001/jamainternmed.2023.0015)), and each +10 points was associated with about **20% lower all-cause mortality** ([Huang et al., 2026](https://doi.org/10.1016/j.ajpc.2026.101433)). The VA Million Veteran Program supports adding psychosocial factors. It combined eight habits, including stress management and positive social relationships, and projected about 24 more years of life for men at 40 who had all eight. That result is a conference abstract, not peer reviewed, from a mostly male population ([EurekAlert](https://www.eurekalert.org/news-releases/995553)). The weights below tilt modestly toward effect size, with heavier smoking and activity and light weights for speculative factors. This is a judgment call: validated scores mostly use equal weights because components are correlated. The final weights reflect the founder's review: tobacco at 13 so it stays the largest single domain while Moai (social) sits at 8, fitness raised to 10 because VO2 max is among the strongest predictors measured, and sleep raised to 8 because it is measured passively every night and drives the daily score, with body composition trimmed to 6 since BMI overlaps with diet and activity.

| Proposed domain | Pts | Was | Key evidence | Primary data source |
|---|---|---|---|---|
| **Clean Air**: tobacco / nicotine (never, ex with years since quitting, current, vaping) | 13 | part of Bad Habits 15 | HR ~3, >10 y lost ([Jha 2013](https://doi.org/10.1056/NEJMsa1211128)) | One onboarding question (never / quit + when / current + products); yearly 1-tap check; weekly slider or opt-in quit mode for smokers |
| **Move**: physical activity (steps by age, MVPA ≥150 min/wk, sitting/TV time) | 15 | Activity 15 | Top vs bottom quarter HR 0.27 ([Ekelund 2019](https://doi.org/10.1136/bmj.l4570)); steps plateau ([Paluch 2022](https://doi.org/10.1016/S2468-2667(21)00302-9)) | HealthKit / Health Connect (automatic); activity chips or voice for missed activity; weekly sitting/TV sliders for phone-only users |
| **Power**: fitness & strength (VO2 max percentile, strength 2x/wk, chair-stand/grip test) | 10 | new | HR 5.04 low vs elite ([Mandsager 2018](https://doi.org/10.1001/jamanetworkopen.2018.3605)); strength 10-17% ([Momma 2022](https://doi.org/10.1136/bjsports-2021-105061)) | Wearable VO2 max or non-exercise estimate + walking speed; workouts from Health, check-in tap or voice; quarterly chair stand test |
| **Fuel**: diet quality (short Mediterranean/AHEI-style pattern items) | 15 | Nutrition 25 | Top vs bottom quintile HR ~0.80 ([Shan 2023](https://doi.org/10.1001/jamainternmed.2022.6117)) | Photo or voice meal log with AI food-group detection (user confirms); Plate tap fallback; weekly MEDAS catch-up; MyFitnessPal etc. import |
| **Vital Signs**: know your numbers (BP, glucose/HbA1c, non-HDL/LDL: measured and in range) | 10 | Health 8 | 3 of 8 LE8 components ([Wang 2023](https://doi.org/10.1001/jamainternmed.2023.0015)) | Smart cuff/meter via Health; lab report photo or PDF (AI reads values, user confirms); number pad or voice; 'unknown' becomes a pharmacy/lab action |
| **Balance**: body composition (BMI 20-25, waist-to-height <0.5) | 6 | part of Health | BMI 30-35 HR 1.45, 35-40 HR 1.94 ([GBMC, Lancet 2016](https://doi.org/10.1016/S0140-6736(16)30175-1)) | Smart scale via Health or monthly tap/voice entry; quarterly guided waist measurement |
| **Recharge**: sleep (7-8 h, regularity) | 8 | Sleep 10 | Short RR 1.12, long RR 1.30 ([Cappuccio 2010](https://doi.org/10.1093/sleep/33.5.585)) | Wearable (automatic); phone sleep schedule via Health; pre-filled morning tap or voice fallback |
| **Clear Mind**: alcohol (0 = full; ≤1/day partial; over the limit or binge = 0) | 6 | part of Bad Habits | No low-dose benefit; harm ≥45 g/day ([Zhao 2023](https://doi.org/10.1001/jamanetworkopen.2023.6185)) | One onboarding question (AUDIT-C for drinkers); daily 0/1/2/3+ tap with drink-size pictures or voice; weekly catch-up; HealthKit sync on iOS |
| **Moai**: social connection (contacts, confidants, groups) | 8 | Colorful Life 7 | Isolation HR 1.32 ([Wang 2023](https://doi.org/10.1038/s41562-023-01617-6)) | Circles and calendar (automatic, opt-in); voice/photo moments; 2x/week check-in tap; quarterly UCLA-3 and LSNS-6 |
| **Calm**: mental wellbeing (short non-diagnostic mood/stress; user-chosen practice) | 6 | Mental Health 10 | Depression RR 1.52 ([Cuijpers 2014](https://doi.org/10.1176/appi.ajp.2013.13030325)) | Daily 1-tap mood (State of Mind import on iOS) with optional voice note; mindful minutes from Health; monthly WHO-5 |
| **Ikigai**: purpose (short purpose item) | 3 | Ikigai 5 | HR 2.43, single cohort, likely inflated ([Alimujiang 2019](https://doi.org/10.1001/jamanetworkopen.2019.4270)) | Quarterly 1-2 items |
| Hydration, SPF, travel/hobbies | 0 | 5 + part of 8 + part of 7 | Proxy-only or no mortality data | Optional nudges and badges |
| **Total** | **100** | | | |

Three design rules make this table work in practice. First, score within domains on graded curves rather than pass/fail thresholds. For example, steps earn nothing below about 4,000 a day and full points at 8,000 for users over 60 or 10,000 for younger users, which matches the non-linear dose-response data. Second, if a user has no lab or blood pressure values, do not score the 10 "know your numbers" points as zero. Mark them as missing, lower the completeness percentage, and offer a concrete action such as "measure your BP at a pharmacy". Third, acknowledge the floor effect. A never-smoker who drinks nothing starts with 19 points before doing anything. Tell users this openly as good news, and let the daily score carry the sense of day-to-day progress.

The founder has a defensible alternative if public credibility matters more than effect-size tuning. Score the eight LE8 domains at 10 points each and add 20 for social (8), mental wellbeing (6), alcohol (4) and purpose (2). This stays closest to a published, validated weighting. Either way, the weights are not empirically calibrated. A later step is to fit them against a cohort with mortality follow-up, such as NHANES-linked mortality files. Until then, present the score as "evidence-weighted habits associated with longer, healthier lives", never as a predicted lifespan.

There is one unresolved tension in the mental wellbeing domain. The epidemiology points to depression as the relevant signal, which would suggest validated screeners such as PHQ-2. But labelling a user's result from a clinical instrument looks like diagnosis under FDA and EU device rules. The safer path is a self-reported mood and stress item that never produces a clinical label. If a validated item is used internally, never show a diagnostic-style result.

## Extras keep the feel-good habits without diluting the score

Removing hydration, SPF, spa and similar items from the 100 points does not mean removing them from the app. Users like these habits, and several of them feed the pillars that do count. They move into a separate **Extras** section shown under the main score, with its own badges and flexible streaks. Extras earn **bonus points on the daily score only** and **zero points** in the To-the-100 score. The rule users see is simple: *every point in your To-the-100 score is backed by research; Extras boost your daily score and support your pillars.*

| Extra | What the user does | How it connects to the score | Data source | Reminder |
|---|---|---|---|---|
| **Hydration** | Water tracker and daily target | None directly; evidence is one proxy-based observational study ([Dmitrieva 2023](https://doi.org/10.1016/j.ebiom.2022.104404)) | HealthKit / Health Connect water type, or 1-tap glasses | Optional, user-scheduled |
| **Skin Care** (SPF) | Sunscreen on high-UV days | None directly; fewer melanomas and less photoaging, no mortality outcome ([Green 2011](https://doi.org/10.1200/JCO.2010.28.7078); [Hughes 2013](https://doi.org/10.7326/0003-4819-158-11-201306040-00002)) | iOS UV exposure / local UV index, 1-tap confirm | Only when UV is high |
| **Nature Time** (forest bathing, outdoor walks) | Log time outdoors | Walks count toward **Move**; mood effect shows up in **Calm** | iOS time in daylight; workouts | None by default |
| **Sauna & Spa** | Log sessions | Can be the user's chosen practice in **Calm** | Manual tap | None |
| **Mindful Minutes** (meditation, breathing, muscle relaxation, prayer) | Log practice | The practice supports **Calm**; prayer is opt-in with its own consent (see compliance) | Mindful minutes in both platforms | User-scheduled only |
| **Hobbies** | Log a hobby session | Supports **Calm**; counts toward **Moai** when done with others | Manual tap | None |
| **Adventures** (travel, new experiences) | Log a trip or new experience | Counts toward **Moai** when shared with friends or family | Manual tap, optional photo | None |

Four rules keep Extras useful without undermining credibility:

1. **Bonus on the daily score, never on the To-the-100 score.** Extras earn badges, streaks and daily-score bonus points (see below), but nothing in the evidence-based 100. Completing them can still improve a real pillar indirectly (a forest walk adds steps to Move; a sauna with friends counts as Moai time).
2. **Same notification budget.** Extras share the single proactive nudge a day described below. Context triggers only: SPF on high-UV days, nothing for hydration unless the user asks.
3. **Fully optional.** Extras are off until the user picks the ones they care about during or after onboarding. Nobody is penalised for ignoring them.
4. **A path into the score.** If strong mortality evidence appears (a large cohort or RCT), an Extra can graduate into a scored pillar. The public methodology page should list the evidence bar for that, which reinforces the transparency positioning.

### Extras earn badges and ticks, not points

*Decision 19 replaced the earlier design, which added up to +3 bonus points to a separate daily score.* Extras now earn badges and ticks only, with no number shown next to the score. This keeps one clean score on screen, and the To-the-100 score keeps its claim that every point is backed by research: a smoker cannot drink water and wear sunscreen to "earn back" Smoke-free points.

| Extra | Tick or badge earned when |
|---|---|
| Hydration | Daily water goal reached |
| Skin Care | Sunscreen confirmed on a high-UV day |
| Nature Time | 20+ minutes outdoors or in daylight |
| Sauna & Spa | A session logged |
| Mindful Minutes | 10+ minutes of meditation or breathing |
| Hobbies | A hobby session logged |
| Adventures | A trip or new experience logged |

Skipping Extras never lowers any score. If an Extra later meets the evidence bar for the main score, it becomes a weighted pillar on the methodology page.

Extras also help monetization and retention without touching the score. Free users get a few; premium can unlock the full Extras library, custom habits and themed challenges for circles (for example "Nature Week" or "Sober October" for Clear Mind).

## Automate eight inputs and replace the monthly questionnaires

Manual logging is the single biggest threat to this product. In two six-month weight-loss trials, **fewer than half of participants were still logging diet after week 10** under every adherence definition ([PubMed 31155473](https://pubmed.ncbi.nlm.nih.gov/31155473/)). Non-regular MyFitnessPal users left out 18% of food items, and only 20% said they would keep using the app ([PMC6856872](https://pmc.ncbi.nlm.nih.gov/articles/PMC6856872)). Partial logging still carried signal. "Days with at least 2 eating occasions logged" was the best adherence predictor of weight loss. An RCT found that adding a burdensome input later in the journey did not raise its use: sequential trackers logged diet only 1.9 days a week, against 5.3 for those who started both at once ([PubMed 30816851](https://pubmed.ncbi.nlm.nih.gov/30816851/)). The current plan mixes daily, weekly, monthly and yearly manual inputs across seven pillars. That is exactly the design these data predict users will abandon, and long recall windows (monthly hobbies, yearly ikigai) add recall bias on top.

The platform APIs cover more than the concept assumes. HealthKit exposes steps, exercise minutes, VO2 max, resting HR, HRV, respiratory rate, sleeping wrist temperature, time in daylight, UV exposure, blood pressure, blood glucose, weight and waist circumference, plus nutrition, water and alcohol types that other apps or the user can fill ([Apple HKQuantityTypeIdentifier](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier.md)). iOS 18+ adds readable and writable State of Mind mood samples ([WWDC24](https://developer.apple.com/br/videos/play/wwdc2024/10109/)). Health Connect covers activity, sleep stages, vitals, body measurements, hydration, nutrition and mindfulness sessions, but has no mood, alcohol, smoking or UV type, and needs explicit permissions for background reads and history older than 30 days ([Health Connect data types](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)). Screen time is the hard limit. On iOS, third-party apps see usage data only inside a sandboxed report extension the host app cannot read, and the data stays on the device ([Apple forums](https://developer.apple.com/forums/thread/834794)). That is why screen time leaves the server-side score.

| Input | How it gets in | Cadence for the user |
|---|---|---|
| Steps, MVPA, workouts, strength sessions, VO2 max | HealthKit / Health Connect | None (automatic) |
| Sleep duration and regularity, RHR, HRV | Wearable via OS APIs | None (automatic); phone-only users get a 1-tap "bedtime/wake" fallback |
| Weight, waist, BP, glucose | Smart scale / cuff via OS APIs, or lab PDF upload | Automatic if devices exist; else a calendar prompt every few months |
| Mindful minutes | Read from meditation apps; app writes its own sessions (including prayer, if opted in) | Automatic |
| Mood | 1 tap, written to State of Mind on iOS | Daily check-in |
| Alcohol | 1 tap ("drinks today: none / 1 / 2 / 3+") or voice | Daily check-in, drinkers only |
| Cigarettes (current smokers) | Weekly slider; daily "smoke-free today?" in quit mode or an opt-in cut-down counter | Weekly review by default |
| Diet pattern | Photo or voice with AI food-group detection, or food-group taps | Daily check-in |
| Social connection, strength days, sitting/TV time | 1-2 taps each | Weekly review |
| Wellbeing (WHO-5), weight without a smart scale | Short questions | Monthly, inside the weekly review |
| Purpose, loneliness and network scales, fitness and waist tests | Short questions and guided tests | Quarterly, inside the weekly review |
| Smoking and alcohol status re-check | 1 tap | Yearly |
| Check-ups and screenings | Calendar events the user opts into | Yearly, never a push |

The daily check-in should take 3 taps and under 30 seconds: mood, drinks (drinkers only) and food groups. Slower-changing items move to the weekly review (see "Onboarding and check-in rhythm" below). That uses up the low-burden budget the EMA literature supports. Research-setting compliance near 80% has been observed, and in nonclinical samples more prompts per day and more items per prompt went with lower compliance ([REPUB EUR review](https://repub.eur.nl/pub/113510/REPUB_113510_OA.pdf)). Then layer two scores, as the wearables do. Oura's Readiness uses named contributors measured against a personal baseline that takes up to two weeks to learn, plus longer-term "balance" contributors ([Oura support](https://support.ouraring.com/hc/en-us/articles/360057791533)). A slow To-the-100 score built on weekly and quarterly inputs would barely move day to day. A fast daily score from passive data, shown as "today's contribution", gives users a reason to come back.

Onboarding should deliver a first score within about 90 seconds, because only about 21% of fitness-app users return on Day 1 ([Spreadcast/AppsFlyer](https://spreadcast.app/resources/app-retention-benchmarks)). The full flow is in "Onboarding and check-in rhythm" below.

Cut the planned notification set hard. HeartSteps, the best-known just-in-time intervention, capped activity suggestions at about 2-3 a day because of burden and habituation ([PMC6401341](https://pmc.ncbi.nlm.nih.gov/articles/PMC6401341)). The Drink Less trial found nudges sent to already-engaged users may annoy without helping ([JMIR mHealth 2023](https://mhealth.jmir.org/2023/1/e38342/PDF)). Seven reminder types (activity, nutrition, sleep, mindfulness/prayer, check-up/SPF, ikigai, hydration) would easily pass that ceiling. Give the app a budget of one proactive nudge a day, plus reminders the user schedules, and let the candidates compete by expected impact. Trigger them by context: an activity nudge only when steps are behind the user's usual pace, SPF only when UV is high, wind-down tied to the user's own sleep window. Suppress a nudge when the behaviour is already done. Drop the "no ikigai" warning entirely. Guilt framing about purpose is likely to push users away, though that is a design inference rather than a tested finding.

### Fuel input: snap or say it, and let AI do the logging

Fuel is the pillar most at risk of drop-off. In two six-month trials, fewer than half of participants were still logging diet after week 10 ([PubMed 31155473](https://pubmed.ncbi.nlm.nih.gov/31155473/)). The design principle is to **never ask users to log food items or calories**. The score only needs the weekly *pattern* of food groups, so input should be as close to zero effort as possible.

**Primary input: photo or voice, with AI detecting food groups**

- **Photo.** The user snaps the meal. A vision model identifies the dishes and maps them to food groups (vegetables, fruit, whole grains, legumes, nuts, fish, olive oil; and the limit groups: processed meat, sugary drinks, fried/fast food, sweets).
- **Voice.** The user says something like "lentil soup, bread and a salad, plus a cola". A language model parses it into the same food groups. This works well for mixed and home-cooked dishes that photos struggle with, and for people who eat before thinking of the app.
- **Confirm in one tap.** The app shows the detected groups as icons ("🫘 legumes · 🌾 grains · 🥦 vegetables · 🥤 sugary drink"), and the user taps ✓ or adjusts. The user always has the final say, which handles AI mistakes and keeps the data honest.
- **Groups, not calories.** AI estimates portion size and calories poorly, but it recognises what kind of food is on the plate much more reliably. Aiming at food groups keeps accuracy good enough for a weekly pattern score. Never show calorie numbers as precise.

**Fallbacks and catch-up**

- **Plate tap.** One screen of food-group icons for users who prefer tapping, are offline, or don't want AI. It includes a "same as yesterday" button.
- **Weekly catch-up.** For missed days, a short "on how many days this week did you…" check based on the validated MEDAS 14-item Mediterranean diet screener.
- **Import.** If the user already logs in MyFitnessPal, Yazio or similar, read nutrition through HealthKit / Health Connect so they never log twice.

**Scoring the 15 Fuel points**

About 10 points come from good food groups eaten on most days, and up to 5 from staying low on limit groups, over a rolling 7 days. One pizza night does not crash the score. Partial logging still counts, with completeness shown ("Fuel based on 4 of 7 days"), because partial logging still carried signal in the adherence studies.

**Requirements for the AI input**

- **AI disclosure.** Label the feature as AI-powered (EU AI Act Article 50, in force since 2 August 2026).
- **Privacy.** Process photos and voice clips to extract food groups, then delete them by default; store only the food-group result. Never send them to advertising or analytics tools. Ask for camera and microphone access only when the user first taps the button.
- **No medical framing.** Describe output as "food pattern", never "nutritional diagnosis". No disease or allergy claims.
- **Localisation.** Test the models on regional dishes the target market actually eats, and show local food examples in the icons, or detection and taps will be wrong.
- **Cost.** Vision and speech calls cost money per meal. Free users could get a few AI logs a day with unlimited Plate taps, and premium unlimited AI logging. That fits "charge for the plan, not the score".

### Moai input: capture connection without a social diary

There is no sensor for friendship, so Moai follows the same principle as Fuel: **never ask users to keep a social diary**. Capture what can be captured passively, make the rest one tap or one sentence, and use short validated scales a few times a year for the deeper picture.

**Automatic signals (zero effort, opt-in)**

- **Circles activity.** Joining a family or friend circle, completing a challenge together or cheering a member on counts automatically.
- **Calendar.** With the planned calendar integration, events that have other attendees (dinners, meetups, club practice) count as social time. Only the fact that a shared event happened is used, never names, titles or attendee lists.
- **No contacts, calls or messages.** iOS gives apps no call or message history, Google Play heavily restricts call-log permissions, and users would find it intrusive. Do not attempt it.

**Snap or say it**

- **Voice.** "Had dinner with my sister" or "played football with the guys". AI tags it as a social moment with a type (family, friend, group) and mode (in person, call).
- **Photo.** A photo of a moment together, read only as "social moment" with no face recognition, deleted after processing by default.
- **One-tap confirm**, as with Fuel.

**Social question in the weekly review**

Once a week, the weekly review asks: *"On how many days this week did you have a real conversation with someone you care about?"* (0-7, with in person or call). Social life is easy to recall over a week, so it does not need a daily question.

**Quarterly one-minute check (inside the weekly review when due)**

- **3-item UCLA Loneliness Scale**, measuring how connected the user feels.
- **Lubben Social Network Scale (LSNS-6)**, measuring how many people the user can talk to or rely on.

**Scoring the 8 Moai points**

| Part | Points | Source |
|---|---|---|
| Social moments in the last 4 weeks (in person weighted above calls) | 4 | Weekly review, voice/photo, calendar, circles |
| Close confidants: people the user can talk to or rely on | 2 | Quarterly LSNS-6 |
| Group belonging: club, team, volunteering, religious community (opt-in), circle | 2 | Onboarding plus quarterly check |

**Rules**

- **Gentle about loneliness.** Never say "you are isolated". A high loneliness score triggers warm, concrete suggestions ("invite someone for a walk this week") and, where appropriate, signposting to local support. Never alarm.
- **Score to action.** "You haven't seen a friend in 2 weeks. Send a message to someone?" Tapping **Sent** counts as a step.
- **Privacy.** Store moments as friend/family/group without names. If the user adds names for their own reference, keep them on the device only.
- **Circles feed Moai.** Competition among people who know each other was the gamified mechanic with the most lasting effect in the STEP UP trial ([Patel et al., JAMA IM 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6735420)), so circles both raise the score and keep users in the app.

### Calm input: one tap a day, one short check a month

Calm measures how the user feels, not how many wellness activities they log. Mood is also the most sensitive data in the app, so the design has to be quick, kind and safe. As with Fuel and Moai, the user should never fill in a mood journal unless they want to.

**Automatic signals (zero effort)**

- **Mindful minutes.** Read from Apple Health and Health Connect, so sessions in Headspace, Calm, Apple's Mindfulness app or similar count without re-entry.
- **State of Mind.** On iOS 18+, mood entries the user already makes in the Health app are imported.
- **Practices that overlap other pillars.** Yoga workouts and Nature Time (an Extra) count as the user's chosen practice automatically.
- **Body stress signals as context only.** HRV and resting heart rate trends can be shown as "your body may be under more strain this week", but they are not scored as mental health. Scoring physiology as mood would be inaccurate and moves toward medical claims.

**Daily mood tap (about 2 seconds)**

- Part of the daily check-in: five faces from 😞 to 😄.
- Optional one-tap "why" tags (work, sleep, family, health, money) so the app can spot patterns ("low mood days follow short sleep"). Skipping the tags costs nothing.

**Say it (optional)**

- A short voice note such as "rough day at work but a good walk in the evening". AI turns it into topic tags (work, walk) and the user picks the mood themselves; mood is never inferred from tone of voice. The clip is deleted after processing. Useful for people who prefer talking to tapping.

**Monthly one-minute check (inside the first weekly review of the month)**

- **WHO-5 Wellbeing Index** (5 items). Shown as a continuous wellbeing trend with no thresholds or alarms. (The clinical review notes WHO-5 is also used as a depression screener with published cut-offs, so the app must never apply cut-offs to it.) Do not use clinical screeners such as PHQ-9 for scoring or show any diagnostic-style result.

**Practice in one tap**

The user picks their practice once (meditation, breathing, nature, sauna, yoga; prayer is coming soon). A single "done" tap logs it when nothing was captured automatically. Prayer stays opt-in with separate consent.

**Scoring the 6 Calm points**

| Part | Points | Source |
|---|---|---|
| Mood trend over the last 30 days | 3 | Daily mood tap, State of Mind import |
| Monthly wellbeing | 2 | WHO-5 |
| Practice consistency (any chosen practice on 3+ days a week) | 1 | Mindful minutes, workouts, Nature Time, "done" tap |

Missing days lower the completeness percentage rather than the score. Ikigai (3 points) keeps its quarterly purpose questions and is scored separately.

**Safety and tone rules**

- **Crisis protocol.** An always-visible "Need help?" button in Mood. Crisis lines (a verified list per country, with 112 or the local emergency number as fallback) appear only on explicit self-harm language in a voice note, text or AI chat, never on a low WHO-5 score. Never diagnose and never ignore it.
- **No guilt.** No streaks for mood logging and no "you seem stressed" pushes. Practice reminders are user-scheduled only.
- **No labels.** Never show "depressed", "anxious" or clinical thresholds. Use plain language such as "lower mood this week".
- **Privacy.** Mood data needs explicit GDPR health-data consent. Keep raw mood and voice data to the minimum needed, and never send it to analytics or advertising tools.

### Recharge input: automatic with a wearable, one morning tap without

Sleep is the easiest pillar to automate when the user wears a watch or ring, because sleep sessions arrive in HealthKit and Health Connect every night. The real design work is for the target user who has **no wearable**. The app should use the best source available, in this order, and never ask for a sleep diary.

**Source hierarchy**

1. **Wearable (automatic).** Sleep sessions and stages from Apple Watch, Oura, Galaxy Watch, Fitbit, Garmin and others via HealthKit / Health Connect. No user action.
2. **Phone-only, still automatic.** iPhone's Sleep Schedule and Sleep Focus write "in bed" time to the Health app. On Android, bedtime mode and phone-based sleep detection in apps such as Samsung Health or Google's clock can write sleep sessions to Health Connect. During onboarding, offer to turn these on with a one-screen guide rather than asking users to find the settings.
3. **Morning tap (about 3 seconds).** If nothing was recorded, the morning check-in shows last night's estimate pre-filled from the user's usual schedule ("Slept ~23:30 to 07:00?") with ✓ to confirm or a quick slider to adjust.
4. **Say it (optional).** "Fell asleep around midnight, up at seven" is parsed by AI and confirmed with one tap, as with Fuel.

**Feeling rested (optional, 1 tap)**

The morning check-in can include "How rested do you feel?" (five faces). It adds a small subjective signal and helps users connect habits to how they feel, and it costs nothing to skip.

**Scoring the 8 Recharge points**

| Part | Points | Source |
|---|---|---|
| Duration: 7-8 h average over 7 nights (graded; partial credit for 6-7 h and 8-9 h) | 4 | Wearable, phone schedule, morning tap |
| Regularity: consistent sleep and wake times across the week | 3 | Same |
| Feeling rested, 7-day average | 1 | Optional morning tap |

Rules for the score:

- **Rolling 7 nights.** One bad night never crashes the score.
- **Don't reward very long sleep.** Long sleep is partly a marker of illness in the evidence (RR 1.30, [Cappuccio 2010](https://doi.org/10.1093/sleep/33.5.585)), so credit stops above 9 hours, phrased neutrally ("more sleep than usual this week").
- **Shift workers.** The work-pattern question at onboarding sets a custom sleep window from day one, and regularity is judged against the user's own schedule, not a 23:00 to 07:00 default.
- **Missing nights** lower the completeness percentage, not the score.

**Notifications**

One optional wind-down reminder at a time the user chooses (for example 30 minutes before their target bedtime), sharing the one-nudge-a-day budget. No "you slept badly" morning messages.

The sleep-regularity evidence was not reviewed in this research. Before finalising the 3-point regularity weight, check newer cohort studies on sleep regularity and mortality.

### Power input: wearable when available, simple home tests when not

Power combines cardiorespiratory fitness and strength, two of the strongest longevity predictors in the evidence. It is also the hardest pillar for phone-only users, because a phone cannot measure VO2 max and no sensor detects strength training. The design uses the best automatic data available and fills the gaps with short, guided tests a few times a year.

**Cardio fitness, from best source to fallback**

1. **Wearable VO2 max (automatic).** Apple Watch Cardio Fitness, Garmin, Fitbit Cardio Fitness Score, Galaxy Watch and others write VO2 max estimates to HealthKit / Health Connect.
2. **Phone-only signals (automatic).** iPhone records walking speed and flights of stairs climbed in the Health app without a watch. A brisk habitual walking pace is a practical proxy for fitness when no VO2 max exists.
3. **Non-exercise fitness estimate (1 minute, at onboarding and quarterly).** A validated calculator that estimates VO2 max from age, sex, waist, resting pulse and activity habits, such as the one developed from Norway's HUNT Fitness Study. Resting pulse can come from Health or be counted by the user with a 30-second guided timer.
4. **Guided walk test (optional, quarterly).** A timed brisk walk with GPS and on-screen pacing, compared with age norms. It suits users who want a more personal number than the calculator gives.

**Strength, without a workout diary**

- **Automatic.** Strength, functional and yoga workouts recorded by a watch or by apps such as Strong, Hevy or Fitbod arrive through HealthKit / Health Connect.
- **Weekly review.** If no workouts were recorded, the weekly review asks "On how many days did you do strength training this week?" (0-7).
- **Say it.** "Did squats and push-ups for 15 minutes" is parsed by AI and confirmed with one tap, as with Fuel.
- **Home routines.** A 10-minute no-equipment routine inside the app logs itself when completed (and can become a premium feature).

**Quarterly functional test (2 minutes)**

- **30-second chair stand test** (CDC STEADI): stand up and sit down from a chair as many times as possible in 30 seconds. The app runs a timer with voice countdown and the user enters the count, compared with age and sex norms. Grip strength can be entered optionally by users who own a dynamometer.

**Scoring the 10 Power points**

| Part | Points | Source |
|---|---|---|
| Cardio fitness for age and sex | 5 | Wearable VO2 max; otherwise non-exercise estimate, walking speed and optional walk test |
| Strength training on 2+ days a week (4-week average) | 3 | Workouts from Health, weekly review, voice, in-app routines |
| Functional test vs age norms | 2 | Quarterly chair stand test (optional grip) |

Rules:

- **Show the source.** Label estimates honestly ("estimated from your profile; add a watch or take the walk test for more accuracy") and raise completeness when better data arrives.
- **Wellness wording.** Say "fitness level for your age", never "heart age" or any disease risk, to stay clear of medical-device claims.
- **Safety first.** Before any test: "Stop if you feel chest pain, dizziness or unusual breathlessness. If you have a heart condition or haven't exercised in a long time, check with a doctor first." Choose low-risk tests only (no maximal efforts).
- **Notifications.** Only a calendar reminder for the quarterly test. Strength nudges share the one-nudge-a-day budget and stay off by default.

### Move input: automatic steps, plus quick fixes for what the phone misses

Move is the most automatic pillar, because every modern phone counts steps. The design work is filling three gaps: activity the phone does not see, sitting time, and users who do not walk.

**Automatic (zero effort)**

- **Steps and walking/running distance** from the phone or watch via HealthKit / Health Connect.
- **Exercise minutes and workouts** from a watch, or from apps such as Strava, Nike Run Club, Samsung Health or Google Fit that write to Health.
- **Wheelchair users.** HealthKit's wheelchair mode records pushes instead of steps, and targets switch accordingly. Onboarding asks once.

**Activity the phone missed**

- **Activity chips (about 5 seconds).** 🚴 cycling, 🏊 swimming, ⚽ sports, 🧘 yoga, 🏃 gym cardio, 💃 dancing, each with a duration slider.
- **Say it.** "Played football for an hour" or "cycled to work and back". AI converts it to moderate or vigorous minutes using standard intensity values (the Compendium of Physical Activities), and the user confirms with one tap.
- **Gap prompt.** If steps are unusually low on a day the user is normally active, the evening check-in asks once: "Were you active without your phone today?" No prompt otherwise.

**Sitting and TV time**

Screen time cannot feed the score on iOS, and phones measure sitting poorly. So:
- **With a watch:** stand hours or inactivity data come in automatically.
- **Phone only:** a weekly two-slider question: "On a typical day this week, how many hours did you sit outside work?" and "How many hours of TV or streaming?" It takes about 10 seconds.

**Scoring the 15 Move points**

| Part | Points | Source |
|---|---|---|
| Daily steps, graded by age (0 below ~4,000; full at 8,000 for 60+ and 10,000 under 60), 7-day average | 8 | Phone or watch (automatic); wheelchair pushes where relevant |
| Moderate-to-vigorous minutes: 150+ a week | 5 | Watch exercise minutes, workout apps, activity chips, voice |
| Sitting and TV time: under about 6 h sitting and 3 h TV a day | 2 | Watch stand/inactivity data or weekly sliders |

Rules:

- **No double counting with Power.** Strength sessions count in Power. Cardio activity counts in Move.
- **Personal baseline.** Show progress against the user's own usual level as well as the target, so a 3,000-step user who reaches 5,000 sees real progress.
- **Rolling 7 days**, so a rest day or illness does not crash the score.

**Notifications**

At most one afternoon nudge when steps are clearly behind the user's usual pace (for example "a 15-minute walk now gets you back on track"), sharing the one-nudge-a-day budget. It is suppressed if the user is already on pace or has logged activity, and never sent late in the evening.

### Clean Air input: one question for most users, real support for smokers

Clean Air is the easiest pillar to fill: most users answer one onboarding question and never need to log anything again. Effort goes where it matters, into supporting current smokers who want to quit.

**Onboarding (one question, about 5 seconds)**

"Do you use tobacco or nicotine?" with three answers:
- **Never.** Done. A one-tap "still smoke-free?" check once a year.
- **I quit.** One follow-up: when (less than 1 year, 1-5 years, 5-15 years, 15+ years ago). After that, the score **improves automatically** as time passes, because the app counts the years since quitting. That is a motivating message the user gets for free.
- **Yes.** One follow-up: which products (cigarettes, vape, hookah/shisha, heated tobacco, cigars) and roughly how much per day. Include hookah and heated tobacco explicitly, as they are common in the target markets and often not thought of as "smoking".

**Second-hand smoke (optional, one question)**

"Does anyone smoke inside your home?" Life's Essential 8 penalises second-hand smoke exposure at home in its nicotine component (check the current scoring rule before finalising). It applies to never-smokers too.

**Current smokers: two light options**

- **Default (weekly, 1 tap).** A slider in the weekly review: "Roughly how many per day this week?" Nothing more is required. Asking a smoker who is not trying to change every day feels like judgement and does not change the score, since any current smoking scores 0.
- **Cut-down counter (opt-in, daily).** A +/- counter or home-screen widget for smokers who want to reduce. Counting is a useful first step, and the app can offer quit mode when the trend falls.
- **Quit mode (opt-in).**
  - Set a quit date.
  - A daily one-tap "Smoke-free today? ✓". A slip is logged with one tap and never wipes all progress (streaks with freezes, not all-or-nothing).
  - Progress cards: days smoke-free, money saved (from the user's own pack price) and a general recovery timeline from public health sources.
  - **Craving SOS button**: a 2-minute guided breathing exercise (linked to Calm) and an option to say what triggered it ("coffee with colleagues"), which helps the user spot patterns.
  - Circle support: a family or friend circle can cheer the user on.

**Scoring the 13 Clean Air points**

| Status | Points |
|---|---|
| Never used tobacco or nicotine | 13 |
| Quit 15+ years ago | 13 |
| Quit 5-15 years ago | 11 |
| Quit 1-5 years ago | 9 |
| Quit less than 1 year ago | 6 |
| Current use of any inhaled nicotine (cigarettes, vape, hookah, heated tobacco) | 0 |
| Second-hand smoke at home | minus 2 (not below 0) |

The quit bands follow the evidence that quitting before 40 removes about 90% of the excess risk ([Jha 2013](https://doi.org/10.1056/NEJMsa1211128)). They are a design proposal, not a fitted model. Vaping and hookah are counted as current nicotine use, in line with Life's Essential 8, because their long-term mortality effects are not yet known. Cutting down does not raise the main score, since the mortality benefit of reduction without quitting is limited, but in quit mode each smoke-free day earns a daily-score bonus, so effort is visible straight away.

**Tone and privacy**

- **No shame.** Never use words like "bad habit" or show red warnings. Use plain, supportive language ("every smoke-free day counts").
- **Privacy.** Smoking status is sensitive health data. It never goes to analytics or advertising tools and never appears in circles unless the user shares it.
- **Notifications.** None for never-smokers and ex-smokers. In quit mode, one daily check-in at a time the user picks, plus the on-demand SOS button.

### Vital Signs and Balance input: help users get their numbers, then enter them in seconds

Most users do not know their blood pressure, blood sugar or cholesterol. Vital Signs therefore has two jobs: make entering numbers effortless, and turn "I don't know" into a simple action instead of a zero. Balance (body measurements) uses the same approach and shares the row in the Notion table.

**Vital Signs: sources, automatic first**

- **Smart devices (automatic).** Blood pressure from connected cuffs (Omron, Withings and others) and glucose from meters or continuous glucose monitors arrive through HealthKit / Health Connect. Some watches offer blood-pressure features in certain regions; use only values written to Health, and never present them as a diagnosis.
- **Lab report photo or PDF (about 10 seconds).** The user snaps or uploads a blood test. AI reads LDL or non-HDL cholesterol, HbA1c or fasting glucose and the test date, converts units (mmol/L and mg/dL), and the user confirms each value. The file is deleted after extraction unless the user chooses to keep it in encrypted storage.
- **Quick entry.** A number pad for a pharmacy or home reading ("128 / 82"), or voice ("one twenty-eight over eighty-two"), confirmed with one tap.
- **Clinical records.** Where Apple Health Records or similar FHIR imports exist in the user's country, read lab values from there. Coverage outside the US is limited, so treat this as a bonus.

**"I don't know" is an answer, not a zero**

- Unknown values are shown as **unknown** and lower the completeness percentage, not the score.
- Each unknown becomes one concrete action, such as "Get your blood pressure checked at a pharmacy this month", added to the calendar with one tap. Completing it and entering the reading closes the loop.
- **Freshness.** Values count for 12 months. After that they become "due for an update", with one calendar reminder and no push warnings.

**Scoring the 10 Vital Signs points**

| Part | Points | How |
|---|---|---|
| Blood pressure | 4 | 1 for a reading in the last 12 months + 3 if the user says it is in the target range their doctor gave them |
| Blood sugar (HbA1c or fasting glucose) | 3 | 1 for a recent value + 2 if the user says it is in their doctor's target range |
| Cholesterol (non-HDL or LDL) | 3 | 1 for a recent value + 2 if the user says it is in their doctor's target range |

The app never computes or labels a range itself; the user answers "Is this in the target range your doctor gave you?" (Yes / No / Not sure). Comparing values against clinical cut-offs would move the app toward regulated medical-device software (EU MDR Rule 11). People taking medication are not penalised. Wording stays in the wellness lane, never "abnormal" and never a diagnosis.

**Balance: body measurements without weight obsession**

- **Height** once at onboarding.
- **Weight:** automatic from a smart scale via Health, or a monthly one-tap or voice entry. Do not ask for daily weighing.
- **Waist:** a guided measurement once a quarter. A short illustration shows where to measure (midway between the lowest rib and the top of the hip bone), with one entry field.
- **Scoring the 6 Balance points:** 3 for BMI in the 20-25 range (graded) and 3 for waist-to-height under 0.5 (graded). Waist-to-height matters for muscular people and older adults, for whom BMI alone misleads.

**Tone and safety for Balance**

- No streaks, badges or challenges for weight loss, and no "lose weight" messages for users with a low BMI.
- The user can hide the weight number and see only the pillar score.
- Body data never appears in circles unless the user chooses to share it.

**Notifications**

Only calendar reminders when a value is due (blood pressure and labs yearly, waist quarterly). No warning pushes about results.

### Clear Mind input: one question for non-drinkers, one tap a day for drinkers

Alcohol has no sensor, but it is easy to capture with very little effort. Non-drinkers, a large share of users in many target markets, should never be asked again after onboarding.

**Onboarding (5-20 seconds)**

"Do you drink alcohol?"
- **No, or only a few times a year.** Done: full points and a one-tap check once a year. No follow-up questions about why, which respects users who abstain for religious, health or personal reasons.
- **Yes.** Three quick questions from **AUDIT-C**, a validated alcohol screener: how often, how many drinks on a typical day, and how often 6 or more on one occasion. This gives a starting picture without any logging.

**Drinkers: daily logging in one tap**

- **Daily check-in:** 🚫 none · 1 · 2 · 3+. Already one of the three daily check-in items.
- **Drink-size helper.** Pictures show what counts as one standard drink (a 330 ml beer, a 150 ml glass of wine, a 40 ml shot of spirits), including drinks common in the target markets. Without this, people under-count.
- **Say it.** "Two glasses of wine at dinner" or "three beers at the match". AI converts it to standard drinks and the user confirms with one tap.
- **Weekly catch-up.** For missed days, one screen with the 7 days of the week and a tap for each.
- **Automatic.** On iOS, alcohol logged in other apps arrives through HealthKit, and the app writes its own entries back. Health Connect has no alcohol type, so Android users rely on the tap or voice.

**Scoring the 6 Clear Mind points (rolling 7 days)**

| Pattern | Points |
|---|---|
| No alcohol | 6 |
| Up to about 1 drink a day on average and no heavy-drinking day | 4 |
| Within common low-risk limits (about 14 a week for men, 7 for women) and no heavy-drinking day | 2 |
| Above those limits, or any heavy-drinking day (5+ drinks for men, 4+ for women) | 0 |

This follows the evidence that low intake brings no mortality benefit and that risk rises clearly at higher intake ([Zhao 2023](https://doi.org/10.1001/jamanetworkopen.2023.6185)). The exact limits vary by country, so localise them.

**Positive tools, not warnings**

- **Alcohol-free days** shown as a weekly count, with flexible streaks and freezes.
- **Sober challenges in circles** (for example Sober October or a dry month with friends).
- **Money saved and sleep link.** Show the user's own pattern ("you slept 40 minutes longer on alcohol-free nights") when Recharge data supports it.

**Tone, safety and privacy**

- **No labels.** Never "heavy drinker" or "alcoholic". Use neutral language such as "more drinks than usual this week".
- **Support signposting.** A high AUDIT-C result shows a gentle message with optional links to local support services, never a diagnosis.
- **Privacy.** Alcohol data is never shared with circles unless the user chooses, never sent to analytics or advertising tools, and never used to target alcohol-related content.
- **Notifications.** None by default. Users who set a goal (for example "max 2 drinking days a week") can opt in to one weekly reminder at a time they choose.

## Onboarding and check-in rhythm

The pillar designs above share one principle: ask each question only as often as the thing it measures changes. Mood, drinks and food change daily and are hard to recall later. Social life, strength and sitting are easy to recall over a week. Wellbeing, purpose and body measurements move slowly. Onboarding sets the profile answers that decide which questions each person sees and how often.

### Onboarding: about 90 seconds, mostly one tap per screen

*Decision 18 cut Version 1 onboarding to about 9 screens:* (1) welcome and your why, (2) main focus, (3) health-data consent and Health permission, (4) confirm profile, (5) tobacco, (6) alcohol, (7) quick baseline, (8) first check-in and first score, (9) rhythm, notifications and save your score (sign in). "Your typical day" and "invite a buddy" move to later moments in the app. The 14-screen table below is the full set those screens draw from.

Onboarding has five jobs: set the check-in rules, give a believable first score, find the user's reason to care, collect the legal consents, and start the habit. The biggest saving is to **ask Apple Health or Health Connect before asking the user**. HealthKit already stores date of birth, sex, height, weight and wheelchair use, 30 days of steps and sleep, and which devices are connected, so most profile questions are pre-filled and the "do you have a wearable?" question disappears.

| # | Screen | What it asks | Why |
|---|---|---|---|
| 1 | Welcome | Nothing: "A score out of 100 for the habits linked to a longer, healthier life" | Sets the promise in wellness language |
| 2 | Your why | "What do you want to be healthy for?" Chips: see my grandkids grow up, stay independent, travel, more energy, be there for family, other (text or voice) | Not scored. Used later in nudges, and a soft first touch on Ikigai |
| 3 | Main focus | "What would you most like to improve?" Energy, sleep, stress, fitness, eating, quitting smoking, drinking less | Picks the first focus pillar and first action |
| 4 | Health data consent | GDPR explicit consent in plain language, then the HealthKit / Health Connect permission | Legally required before health data; unlocks pre-fill |
| 5 | Confirm your profile | Pre-filled birth year, sex ("prefer not to say" uses averaged norms), height, weight, wheelchair use; only missing fields asked. Toggle: "Hide weight numbers from me" | Targets and norms; protects users with a difficult relationship with weight |
| 6 | Your typical day (optional) | Mostly sitting / mostly on my feet / physically hard work / shift or night work / not working right now | Shapes Move (sitting focus; work activity is not treated as leisure exercise), Recharge (shift sleep window) and notification timing |
| 7 | Tobacco | Never / I quit (+ when) / Yes (+ products incl. vape, hookah, heated tobacco) | Sets Clean Air and its cadence |
| 8 | Alcohol | No or rarely / Yes, then 3 AUDIT-C taps | Sets Clear Mind and whether the drinks card appears |
| 9 | Quick baseline (4 one-tap questions, each with "Not sure") | Days a week with vegetables (Fuel); people you could call in a crisis (Moai); strength training in a typical week (Power); do you know your blood pressure (Vital Signs) | A meaningful first score without logging. "No" or "Not sure" becomes a first action, not a zero |
| 10 | First check-in | Today's mood (plus drinks for drinkers) | Teaches the daily habit by doing it once |
| 11 | Your first score | Score with completeness, best and weakest pillar, one action for this week | The "aha" moment |
| 12 | Rhythm | Daily check-in time (morning or evening) and weekly review day, then the notification permission in context | Opt-in is higher once value is clear |
| 13 | Save your score | Sign in with Apple, Google or email | Account creation after the first score reduces drop-off; data stays on the device until then |
| 14 | Invite (optional) | "Start your Moai: invite 1-5 people" | Growth loop that also feeds the social pillar |

**Taken automatically, never asked:** steps, sleep and activity history; whether a wearable is connected (from the data sources); units and local alcohol guidance (from the phone's region).

**Deliberately not asked at onboarding:** waist, chair stand test, fitness estimate, Ikigai and loneliness scales (first quarterly check); practice and prayer opt-in (when Calm is first opened); blood pressure and lab values (through the Vital Signs action); heart conditions or pregnancy (right before a fitness test); job title, employer, income, diagnoses, medication and religion (never needed at signup).

**Safety and legal:** an 18+ age gate is recommended, because health data from minors carries extra duties and the norms are for adults. Consents are separate: health data at signup; AI features, prayer and circles each when first used. Each sensitive screen has a visible "Why we ask" link.

**Measure:** track drop-off per screen. The riskiest are the Health permission (4), alcohol (8) and sign-in (13). A/B test permission before versus after "Your why", and four versus two baseline questions.

**Profiles change.** Users can update any answer at any time ("I quit smoking", "I stopped drinking") and the check-ins adjust immediately. Quit-mode users move to the ex-smoker path automatically after their quit date, and a slip is handled kindly inside quit mode rather than resetting them to "smoker".

The work-pattern rule for physical jobs relies on the "physical activity paradox" (occupational activity not showing the protective effect of leisure activity, for example Holtermann et al., BJSM 2018). It was not part of this research and should be verified before it appears in the methodology.

### Check-in rhythm

| Cadence | Time | What is asked | Pillar |
|---|---|---|---|
| **Daily check-in** | ~20 s | Mood (5 faces) | Calm |
| | | Drinks (drinkers only) | Clear Mind |
| | | Food groups, or snap / say it | Fuel |
| | | Only when needed: sleep confirm (no sleep data), smoke-free today (quit mode), cut-down counter (opt-in) | Recharge, Clean Air |
| **Weekly review** (user's chosen day, Sunday evening by default) | ~1 min | Days with a real conversation (in person or call) | Moai |
| | | Strength days, if not tracked automatically | Power |
| | | Sitting and TV sliders (phone-only users) | Move |
| | | Catch-up for missed food and drink days | Fuel, Clear Mind |
| | | Cigarettes per day (smokers not in quit mode) | Clean Air |
| **Monthly** (inside the first weekly review of the month) | +1 min | WHO-5 wellbeing; weight if no smart scale | Calm, Balance |
| **Quarterly** (inside the weekly review when due) | +2-3 min | Ikigai purpose questions; UCLA-3 and LSNS-6; chair stand test, fitness estimate, waist | Ikigai, Moai, Power, Balance |
| **Yearly** | Reminders | Blood pressure and labs; smoke-free and alcohol re-check | Vital Signs, Clean Air, Clear Mind |

Rules that make the rhythm work:

- **The weekly review is a reward first.** It opens with "Your week": score trend, best pillar and one personal insight ("you slept better on alcohol-free nights"). The questions follow, and it ends with choosing one goal for next week.
- **Never stack long checks.** Monthly and quarterly items ride inside the weekly review, so there is no separate form day. The longest session in a quarter is about 4 minutes.
- **Skipped weekly review:** its questions fold into the next few daily check-ins, one at a time. Nothing is lost and nobody is penalised.
- **Ikigai is quarterly, not monthly.** Purpose changes slowly and a monthly "do you have a sense of purpose?" gets repetitive. An optional, unscored monthly reflection prompt ("What gave you meaning this month?") can sit in the review.
- **Smoking follows intent.** Daily only for users in quit mode or using the cut-down counter; weekly for other smokers; yearly for never- and ex-smokers.

## Home screen design

The home screen follows the founder's "simple, no complexity" rule and the senior UX/UI designer's home-screen review ([expert-reviews/ux-home-screen-review.md](expert-reviews/ux-home-screen-review.md)). It scrolls over about two screens. Everything a user needs each day sits on the first screen; the rest is optional detail.

**First screen (no scrolling)**
1. **Header:** "Good evening, [name]" and the date. No bell icon. After missed days: "Welcome back".
2. **Score card:** a ring with the one To-the-100 score out of 100, one neutral trend line ("3 higher than last week", or "2 lower than last week · See why", never red), and "How it works". In week 1 the trend line reads "Building your baseline · day 3 of 7". Tapping opens "How your score works": the groups with their maximum points, that areas not added yet don't lower the score, the method and sources, and "A habits score, not a medical test".
3. **Weekly review card** (review day only), directly under the score.
4. **Today:** a checklist (check-in, sleep, steps) with one primary "Start check-in" button and a full-width "Snap or say a meal" button. When everything is done: "All done for today". The 3-a-day AI limit is mentioned only when it applies.
5. **This week's focus:** one habit from the weakest measured pillar, with progress ("Walk 20 min after lunch · 3 of 5 days"). The user can change it.

**Below the first screen**
6. **Your areas:** three groups (Body; Daily habits; Mind and people), each listing its pillars with one of three levels in words: **Getting started**, **Good**, **Great**. No group-level badge. Areas not added yet show a quiet grey "—". A current smoker sees "Quit plan →" on Smoke-free instead of a level.
7. **Health numbers:** one row, for example "Blood pressure ✓ · Sugar — · Cholesterol —".
8. **Areas to add:** one card suggesting one missing area at a time ("A pharmacy reading takes 2 minutes"), saying these areas don't lower the score, with a "Not now" option.
9. **Family:** at most two buddy updates, showing only what each buddy chose to share, with a Cheer button. With no buddy: an "Invite a buddy" card.
10. **Extras this week:** badge icons with counts; hidden when the user has none.

**Pillar detail:** "Your next step" first, with "Make it my focus" or "Add now"; then the level; then points, data source and "Why this matters · sources" in smaller text. Mood shows "Need help?" at the top.

**Tabs:** Home, Progress, Family, Me. Check-in is an action on Home, not a tab. Progress holds score history, "why my score moved" and past weekly reviews. Me holds profile and goals, plan and family billing, privacy and app lock, notifications, method and sources, language, and "Need help?".

**States to design:** day 1, first week, no check-in yet, all done today, missed days, no step data, review day, no buddy, quit mode, 200% text size, and long Japanese and Azerbaijani labels.

**Accessibility:** 17-18pt body text, 48pt tap targets, a word next to every colour (no colour-only meaning), screen-reader wording for the score ("Score 68 out of 100, 3 higher than last week"), reduced motion, and layouts aligned to start and end so right-to-left languages can be added later.

## Win on transparency, action and circles rather than on another score

The competitive field is crowded at the top and fragmented below. Hardware ecosystems now sell "age" and healthspan metrics plus AI coaches behind subscriptions. Whoop's Healthspan and Whoop Age sit only on its $239 and $359/yr tiers ([Whoop](https://www.whoop.com/us/en/thelocker/which-membership-is-right-for-you/)). Oura bundles Cardiovascular Age and an AI Advisor at $69.99/yr plus the ring, and sells $99 Quest blood panels ([Recurdash](https://recurdash.com/subscription-pricing/oura); [Android Central](https://www.androidcentral.com/wearables/oura-ring/oura-ring-users-can-now-access-over-50-blood-biomarkers-for-usd99)). Oura raised more than $900M at about an $11B valuation ([Fortune](https://fortune.com/2025/09/23/oura-ring-11-billion-valuation-series-e-finland-875-million-raise-unicorn/)). ChatGPT Health already reads Apple Health data for free ([OpenAI](https://openai.com/index/introducing-chatgpt-health/)), so an "AI coach over your HealthKit data" no longer differentiates anything. Holistic 0-100 scores already exist. SENSE Longevity scores sleep, exercise, nutrition, social connection and emotional wellness from 1 to 100 ([SENSE](https://www.senselongevity.com/)). Bryan Johnson's Don't Die Score adds friend leaderboards ([App Store](https://apps.apple.com/us/app/id6479563760)). A free web calculator even publishes its weights ([fatcalc](https://www.fatcalc.com/longevity-calculator)). None of the small score apps shows evidence of breakout traction.

That leaves three openings an indie team can actually hold. The first is **radical transparency**. A 2025 peer-reviewed review of 14 composite scores from 10 manufacturers found none disclosed its formula and few offered validation ([Doherty et al., De Gruyter 2025](https://www.degruyterbrill.com/document/doi/10.1515/teb-2025-0001/html)). Publishing every weight with its citation, and showing "why your score moved", answers that critique directly. It also meets Apple's methodology rule. The second is **score to action**. Every domain deficit should produce one concrete, calendar-scheduled step: a walk with a friend, booking an overdue BP check, tomorrow's vegetable target. Calendar-linked check-up and screening schedules are almost absent among competitors. The third is **circles, not feeds**. In the STEP UP RCT, competition among people who knew each other produced the largest activity gain and was the only arm still above control after the game ended ([Patel et al., JAMA IM 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6735420)). Peer-support apps had the best Day 30 retention among mental-health app types, at 8.9% ([Baumel et al., JMIR 2019](https://www.jmir.org/2019/9/e14567)). Small family or friend circles also feed the social-connection pillar itself, a native fit no wearable company offers.

The target user should be explicit. The strongest fit is adults aged about 40-70 who care about healthy aging but do not own a $300+ wearable or a $365/yr lab membership, starting in non-US markets where Function, Superpower and ChatGPT Health's medical-record features are unavailable or US-only ([OpenAI](https://openai.com/index/introducing-chatgpt-health/)). Families and "sandwich generation" households are the natural unit for circles. This calls for phone-first design on both iOS and Android with localized food examples and local screening schedules. The "To the 100" name and the ikigai pillar fit Okinawa-style storytelling, but "Blue Zones" is a trademarked brand, and its official app is distributed through an insurer ([MedCity News](https://medcitynews.com/2024/08/blue-shield-of-california-blue-zones/)). Avoid the term in marketing. The main risk is that Apple, Google or Samsung add a holistic lifestyle score. Samsung already blends sleep, stress, activity and body composition into a daily Heart Health Score ([Samsung Newsroom](https://news.samsung.com/global/samsung-introduces-next-gen-galaxy-watch-features-for-ai-powered-everyday-health-companion)). Transparency, circles and cross-platform reach are the defences, because platforms rarely do any of the three.

## Compliance must-dos shape the architecture from day one

Compliance here is not a launch checklist. It decides how the stack is built. Under GDPR, nearly every input is Article 9 special-category health data, and wearable data used in a health context is treated the same way even without a medical purpose ([Thryve](https://www.thryve.health/blog/wearable-data-special-category-gdpr)). That requires explicit consent, separate from the terms of service and revocable. Regulators enforce this: Finland fined a company EUR 122,000 over heart-rate data consent ([EDPB](https://www.edpb.europa.eu/system/files/2024-03/fi-2022-12-summarypublic.pdf)). Prayer and religion inputs add a second special category, religious belief, for little product value. Make them strictly optional, with their own consent, and keep them out of the core score. Large-scale processing of two special categories plus profiling into a score means a DPIA is effectively required ([Mason Hayes & Curran](https://mhc.ie/latest/insights/gdpr-and-digital-health-is-your-software-fit-for-purpose)). A founder based outside the EU who targets EU users falls under GDPR's extraterritorial scope and probably needs an EU representative.

The US enforcement record points to one decisive control: **no advertising or analytics SDK should ever receive health events**. The FTC's Health Breach Notification Rule, amended in 2024, explicitly covers most health apps and counts unauthorized disclosure as a breach ([FTC](https://www.ftc.gov/business-guidance/blog/2024/04/updated-ftc-health-breach-notification-rule-puts-new-provisions-place-protect-users-health-apps)). GoodRx paid $1.5M and BetterHelp $7.8M for sharing health data with advertisers ([Manatt](https://manatt.com/insights/newsletters/health-highlights/ftc-signals-new-era-of-enforcement-with-1-5-milli); [FTC](https://ftc.gov/news-events/news/press-releases/2024/05/betterhelp-customers-will-begin-receiving-notices-about-refunds-related-2023-privacy-settlement-ftc)). Flo and Google settled a class action for $56M ([Malwarebytes](https://www.malwarebytes.com/blog/news/2025/09/google-and-flo-to-pay-56-million-after-misusing-users-health-data)). Washington's My Health My Data Act adds a private right of action, and its first class action targeted SDK collection ([Orrick](https://www.orrick.com/en/Insights/2025/02/First-Lawsuit-Filed-Under-Washingtons-My-Health-My-Data-Act)). HIPAA almost certainly does not apply to a direct-to-consumer app unless it contracts with US health plans or providers.

The app stores add concrete rules ([Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)). HealthKit data may not be used for marketing, advertising or data mining. Personal health information may not be stored in iCloud, so use a separate, ideally EU-hosted backend. Health-measurement claims need disclosed methodology. Paid features may not depend on granting data access. Rewards may not be tied to enabling system permissions. Account deletion must be available in-app. Any community feature needs filtering, reporting and blocking. Apple also bans inaccurate quotation of religious texts, which is another reason to keep prayer out of community at launch. Google Play requires a Health apps declaration and a per-data-type Health Connect declaration, resubmitted whenever data types change ([Android Developers](https://developer.android.com/health-and-fitness/guides/health-connect/publish/declare-access)).

Claim wording determines whether the app stays in the wellness lane. FDA's January 2026 General Wellness guidance widened that lane, but it still bars naming diseases, flagging values as "abnormal", using clinical thresholds or prompting specific clinical action. The guidance allows the notice "evaluation by a healthcare professional may be helpful" ([Covington](https://www.cov.com/news-and-insights/insights/2026/01/fda-issues-revised-guidance-on-general-wellness-products)). In the EU, software that predicts or stratifies an individual's disease risk can qualify as medical device software under MDCG 2019-11 Rev.1 ([European Commission](https://health.ec.europa.eu/latest-updates/update-mdcg-2019-11-rev1-qualification-and-classification-software-regulation-eu-2017745-and-2025-06-17_en)). Safe framings are "healthy-habits score out of 100" and "habits associated with longer, healthier lives". Avoid "predicts your lifespan", "adds X years", "your heart-disease risk", a clinical-sounding "biological age" and "detects depression". The "know your numbers" domain needs care for the same reason: show whether a value was measured and whether the user says it is in their target range, not a red/green clinical judgment. Any AI coach must disclose that it is an AI under EU AI Act Article 50, in force since 2 August 2026 ([Goodwin](https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force)). It also needs a documented crisis protocol that detects self-harm language and shows local crisis lines, in line with California SB 243 ([Skadden](https://www.skadden.com/insights/publications/2025/10/new-california-companion-chatbot-law)). That rules out the planned "mental health support" being anything more than self-care content with clear signposting to professional help.

## Charge for the plan, not the score, and ship in three phases

Health and fitness is the strongest subscription category but also the most concentrated. Adapty reports the highest median one-year install LTV of any category, at $1.21. Annual plans grew to 61% of revenue, trial-to-paid conversion is 35%, and the top 10% of apps capture 92.6% of revenue ([Adapty](https://adapty.io/blog/health-fitness-app-subscription-benchmarks/)). RevenueCat finds hard paywalls convert installs to paid at 10.7% by Day 35 against 2.1% for freemium, with similar one-year retention. Trials of 17-32 days convert at a 42.5% median against 25.5% for trials under four days ([RevenueCat 2026](https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026)). Low-priced annual plans kept up to 36% of subscribers after a year, against 6.7% for high-priced monthly plans ([RevenueCat 2025](https://www.revenuecat.com/state-of-subscription-apps-2025/)).

Those numbers push toward a hard paywall, but a score app grows by being shared, so the recommendation is a hybrid. Keep the full To-the-100 score, its methodology and one circle free, since that is the acquisition hook. Show the paywall right after onboarding, with a 14-day trial that is worth testing against a longer one. Premium includes the personalized weekly plan and calendar actions, full trend history, unlimited circles and challenges, lab-PDF interpretation and, later, the score-anchored AI coach. Decided pricing (decisions 11, 16, 17, 20): individual $5/month or $39/year; family plan $8/month or $59/year for up to 5 people; first month free; after that the app stays free with 3 AI photo/voice logs a day, and paid plans get unlimited AI logging and insights.

Rewards should be points and badges with no cash value at first. Financial incentives raise activity (SMD 0.25-0.46), but the effect shrinks once payments stop ([PubMed 32672050](https://pubmed.ncbi.nlm.nih.gov/32672050/)). Gamification's effect (g≈0.42) is volatile over time ([Mazeas et al., JMIR 2022](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8767479/)). Prize draws also trigger sweepstakes law country by country. Use flexible streaks such as "5 of 7 days" and freezes rather than all-or-nothing chains. Duolingo reports that some slack in goal pursuit motivates more than rigid rules ([Duolingo](https://blog.duolingo.com/duolingo-streak-research/)), though that evidence is company-reported.

*The phases below were the original proposal. The decided Version 1 and Coming soon scope is in "Founder decisions after the expert review" at the top of this report and replaces Phases 1-2 where they differ.*

| Phase | Timing | Ship | Defer or cut | Exit gate |
|---|---|---|---|---|
| 0: Foundations | Weeks 0-4 | Target user and market chosen; methodology page with weights and citations; DPIA; consent architecture (health, separate religion); EU-hosted backend; privacy-safe analytics with no health event names; claim-wording guide | Everything else | Methodology reviewed by a clinician-advisor; counsel sign-off on consent and wording |
| 1: Core MVP | Months 1-3 | Re-weighted score plus daily fast score; HealthKit/Health Connect import with 30-day history; 3-5 onboarding questions; 3-tap daily check-in; completeness indicator; "one thing today"; one proactive nudge a day; in-app account deletion | Meal planning, recipes, blog, expert advice, AI chat, rewards, community | Day 1 above ~25%, Day 30 above ~8-10% (category median ~3-4%), daily check-in completion above ~50% of weekly actives |
| 2: Retention and revenue | Months 4-6 | Family/friend circles (2-6 people) with team challenges and moderation tools; calendar-scheduled actions and screening reminders; lab PDF and BP/glucose import for "know your numbers"; post-onboarding paywall with trial; regional pricing | Public feeds, cash rewards, insurer talks | Trial-to-paid near the 35% category median; circle members retaining better than solo users |
| 3: Depth and channels | Months 6-12 | AI coach anchored to the user's score and plan (AI disclosure, crisis protocol); light meal ideas tied to diet-pattern gaps; localization for a second market; corporate wellness pilot with aggregate-only dashboards; weight calibration against NHANES-linked mortality | Clinician advice, biological-age claims, in-house lab testing | Paying retention at 12 months; one B2B pilot signed |

## Conclusion

The most important change is conceptual, not numerical. To-the-100 currently treats longevity as a checklist of good things to log. The evidence and the retention data both say it should be a small set of high-impact behaviours, measured passively wherever possible, with the user's attention spent on one action a day and on the people around them. The new 100-point table matters less for its exact numbers than for what it signals: the app scores what moves mortality, publishes why, and refuses to give points for things that merely feel healthy. That stance is the brand. It is also the strongest compliance posture and the cheapest moat available.

Two open questions should drive the next research and product work. Do app-collected self-reports of these domains actually track the outcomes they claim to? No consumer app has shown this, so calibrating the weights against a mortality-linked dataset would give To-the-100 a claim almost no competitor can make. And do circles keep people engaged after the novelty fades? STEP UP suggests competition among people who know each other is the one gamified mechanic that outlasts the game. If Phase 2 confirms that, the social pillar stops being a scoring line and becomes the product.
