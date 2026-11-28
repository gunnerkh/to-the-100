# Retention, Churn and Engagement Design for Health and Wellness Tracking Apps (plus HealthKit / Health Connect automation)

Context: "To-the-100" computes a 100-point longevity score from HealthKit/Health Connect data plus a lot of manual entry at daily, weekly, monthly and yearly cadences. It plans many reminder notifications, plus community, rewards and calendar features. Research conducted 2026-11-28. A note on source quality: most retention and push benchmarks come from vendors (AppsFlyer compilations, Pushwoosh, Airship, Duolingo). Peer-reviewed evidence is cited where I found it.

## Q1. Day-1/7/30/90 retention benchmarks for health and fitness apps

### Takeaway
Health and fitness apps keep about 20% of users at Day 1, about 10% at Day 7 and about 3-4% at Day 30. Academic panel data for mental-health apps agrees: a median of about 3% at Day 30. Paid subscribers are a separate and much better-retained group. RevenueCat reports subscription retention, not install retention, so its figures should not be mixed with the install-based ones.

### Cited Findings
- AppsFlyer data as compiled by Spreadcast, Fitness subcategory, iOS and Android combined: Day 1 21.1%, Day 7 10.1%, Day 30 3.7% — [Spreadcast compilation](https://spreadcast.app/resources/app-retention-benchmarks)
- The most-cited Day 30 figure for health and fitness, from Business of Apps (2023 data), is about 3% — [The Run Rate](https://therunrate.co/studio-growth/fitness-app-retention-3-percent-day-30-activation/)
- Vendor blogs give higher ranges: 30-35% D1 and 6-8% D30 ([Apsteq](https://apsteq.com/tools/app-marketing/retention-benchmark-checker/)), and 25-40% D1 and 8-15% D30 for health apps ([Lifecycle Architect](https://lifecyclearchitect.com/guides/retention-strategy-for-health-wellness/)). These are less reliable and use inconsistent definitions.
- Top outliers per Sensor Tower 2025: CashWalk at 31% and Sweatcoin at 20% 30-day retention. Both are fitness apps that pay rewards for steps — [Spreadcast compilation](https://spreadcast.app/resources/app-retention-benchmarks)
- Baumel et al. 2019 (JMIR 21(9):e14567) studied 93 Android mental-health apps with 10k+ installs (median 100k) using real-world panel data. Median 15-day retention was 3.9% and median 30-day retention was 3.3% — [JMIR](https://www.jmir.org/2019/9/e14567)
- In the same study, Day 30 medians varied by app type: peer support 8.9%, tracker apps 6.1%, mindfulness/meditation 4.7%, breathing exercise apps 0.0% — [JMIR](https://www.jmir.org/2019/9/e14567)
- RevenueCat State of Subscription Apps 2025: low-priced annual plans kept up to 36% of subscribers after a year, against 6.7% for high-priced monthly plans — [RevenueCat SOSA 2025](https://www.revenuecat.com/state-of-subscription-apps-2025/)
- Health and fitness has the highest revenue per install of any category but unusually high refund rates. Median trial-to-paid conversion was 39.9% (top decile 68.3%). Only 5% of health and fitness apps reached $10k total revenue within two years — [Athletech News on RevenueCat 2025](https://athletechnews.com/?p=124212); [DEV Community summary](https://dev.to/rikh81/what-subscription-developers-can-learn-from-this-years-benchmark-data-3ke9)
- RevenueCat has published a 2026 edition covering 115k+ apps. It defines retention as the share of paid subscriptions still active after a set period — [RevenueCat SOSA 2026](https://www.revenuecat.com/state-of-subscription-apps)

### Inferences
- Plan the business around roughly 3-4% of installs still active at Day 30. Beating 10% at D30 would be top-decile for the category.
- Trackers and peer-support apps retain better than single-technique apps (Baumel). That favors a tracker built on passive data with a community layer over one that depends on content.
- The reward-for-steps outliers (CashWalk, Sweatcoin) show that passive data combined with tangible rewards can sustain usage. Their retention is partly bought, though (see Q4 on incentives).
- Prefer annual pricing, given the much better 12-month subscriber retention.

### Gaps
- I did not find a reliable Day 90 install-retention figure for health and fitness. Adjust and AppsFlyer primary reports were not fetched directly. The AppsFlyer figures above come from a third-party compilation.
- RevenueCat 2025/2026 category-specific subscriber retention for health and fitness (e.g. monthly vs annual, by category) is in the full report, which I did not retrieve.

## Q2. Manual logging dropout, self-report burden and EMA best practice

### Takeaway
Manual self-monitoring decays steeply. In six-month trials, fewer than half of participants were still logging diet after week 10. Food logging in particular is burdensome and inaccurate. EMA compliance meta-analyses mostly find weak or inconsistent links between prompt frequency or length and compliance. One meta-analysis found that, in nonclinical samples, more prompts per day and more items per prompt went with lower compliance. Short, low-friction check-ins are therefore safer, and compliance near 80% is achievable in research settings.

### Cited Findings
- In a secondary analysis of two six-month weight-loss trials, dietary self-monitoring declined over time. Under every adherence definition examined, fewer than half the sample was still tracking after week 10 — [PubMed 31155473](https://pubmed.ncbi.nlm.nih.gov/31155473/)
- The best adherence metric was days with at least 2 eating occasions tracked, which explained the most variance in 6-month weight loss (R²=0.27). This suggests partial logging is valuable — [PubMed 31155473](https://pubmed.ncbi.nlm.nih.gov/31155473/)
- Patel et al. 2019 RCT (MyFitnessPal) compared sequential tracking (weight first, diet later) with simultaneous tracking and app-only. Median diet-tracking days per week: Sequential 1.9, Simultaneous 5.3, App-Only 2.9. Weight loss did not differ significantly at 3 months — [PubMed 30816851](https://pubmed.ncbi.nlm.nih.gov/30816851/)
- Non-regular MyFitnessPal users omitted a mean of 18% of food items, especially energy-dense, nutrient-poor foods. Only 20% said they would keep using the app, citing difficulty matching foods, estimating portions and the time logging takes — [PMC6856872](https://pmc.ncbi.nlm.nih.gov/articles/PMC6856872)
- Wrzus & Neubauer meta-analysis (Assessment 2022/2023, 30(3):825-846) covered 477 articles, 496 samples and N=677,536, coding EMA design, compliance and dropout — [PMC9999286](https://pmc.ncbi.nlm.nih.gov/articles/PMC9999286). I did not retrieve its specific frequency/length moderator results.
- An adult mobile EMA review (2020) estimated compliance at 81.9%. In nonclinical samples, compliance was associated with prompts per day and items per prompt — [REPUB EUR](https://repub.eur.nl/pub/113510/REPUB_113510_OA.pdf)
- A 2021 JMIR mEMA review found no compelling relationship between protocol burden features and compliance, but noted inconsistent reporting — [JMIR 2021 e17023](https://www.jmir.org/2021/3/e17023)
- A substance-use EMA meta-analysis found pooled compliance below the recommended 80%, not associated with prompt frequency or duration — [PMC6492133](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6492133/)
- A 2026 cancer EMA meta-analysis found no significant linear association for study length, prompts per day, items per prompt or assessment window — [JMIR 2026 e87506](https://www.jmir.org/2026/1/e87506/XML)

### Inferences
- The current plan asks for daily/weekly nutrition, weekly habits, monthly mental health and hobbies/social, and yearly check-ups and ikigai. That is a large manual surface, and the evidence predicts most users stop logging within about 10 weeks. Treat manual inputs as optional enrichments that refine the score, not as gates the score depends on.
- Long-interval recall (monthly, yearly) suffers recall bias. Very short daily or weekly micro check-ins (1-3 taps) are generally preferred in EMA practice over long monthly questionnaires. This is a methodological inference; I did not retrieve a source that directly compares daily micro check-ins with monthly recall for retention.
- Score nutrition from "days with ≥2 meals logged" or a simple diet-quality checklist (e.g. "servings of vegetables today: 0/1/2/3+"), not full calorie logging. Partial logging still carries signal (R²=0.27 finding).
- The sequential-onboarding RCT is a caution. Adding a burdensome input later did not raise its use, and diet tracking was lowest in the sequential arm. Progressive disclosure should therefore unlock low-burden inputs, not heavy ones.
- Write-backs that other apps can do help: if a user already logs food in MyFitnessPal, Cronometer and similar apps, read those nutrients from HealthKit/Health Connect instead of asking again (see Q6).

### Gaps
- Large-scale real-world MyFitnessPal engagement curves: a 2022 retrospective 120-day study exists, but I did not retrieve its decline figures.
- I found no head-to-head trial of monthly vs weekly self-report cadence for long-term app retention.

## Q3. Notification fatigue, optimal frequency and just-in-time adaptive interventions (JITAIs)

### Takeaway
No single optimal frequency is established. The best-known JITAI (HeartSteps) deliberately capped activity suggestions at about 2-3 per day because of burden and habituation. Micro-randomized trials (MRTs) show notifications have proximal (near-term) effects that decay with repetition. Notifications sent to users who are already engaged may annoy without benefit. Push opt-in for health and fitness is only around 55% on iOS, so a notification-heavy design reaches at most about half of iOS users.

### Cited Findings
- HeartSteps MRT: because of burden and habituation, on average 3 activity-suggestion messages a day were delivered — [PMC6401341](https://pmc.ncbi.nlm.nih.gov/articles/PMC6401341)
- The original HeartSteps sent 2-5 walking suggestions a day. Two a day was judged the appropriate frequency to minimize burden and habituation risk — [arXiv 2311.09483](https://arxiv.org/pdf/2311.09483)
- Habituation is defined as reduced responsiveness from frequent stimulus exposure. Repeated push interventions can lead to it, and attention fades so notifications lose effect — [Gotzian 2023 thesis](https://pub-data.leuphana.de/files/1333/Master_2023_Gotzian_Modeling.pdf)
- MRTs randomize each decision point, which lets researchers separate diminishing proximal effects from sustained effects — [arXiv 2107.03544](https://arxiv.org/pdf/2107.03544)
- Drink Less MRT: notifications had a strong near-term effect on engagement. The authors suggest notifications sent to already-engaged users may annoy over time — [JMIR mHealth 2023 e38342](https://mhealth.jmir.org/2023/1/e38342/PDF)
- Airship 2025 push opt-in medians for medical/health/fitness: 54.98% on iPhone and 58.48% on Android — [MobiLoud summarizing Airship](https://www.mobiloud.com/blog/push-notification-opt-in-rate); [Airship 2025 benchmarks PDF](https://growth.airship.com/rs/313-QPJ-195/images/Airship-2025-Push-Notification-Benchmarks-EN.pdf?version=0)
- Batch 2025: average Android opt-in fell from 85% to 67%, attributed to Android 13's runtime permission prompt — [Batch](https://batch.com/blog/case-studies/benchmark-notifications-push-crm-mobile)
- Pushwoosh 2025 lists health and fitness opt-in at 53.98% and 85.28%. The platform split is unlabeled; presumably iOS/Android — [Pushwoosh](https://www.pushwoosh.com/blog/increase-push-notifications-opt-in/)
- A widely repeated vendor claim says 2-5 weekly notifications can lead users to disable notifications. I could not trace its origin, so it is unverified — [Wisernotify](https://wisernotify.com/blog/push-notification-stats/)

### Inferences
- The planned reminder set (activity warnings, sleep time, mindfulness/prayer, SPF, check-up, hydration, "no ikigai" warning) could easily exceed the HeartSteps ceiling of about 2-3 per day. Use a notification budget, for example at most one proactive nudge a day plus user-scheduled reminders, and have the different reminders compete for that slot by expected impact.
- Make nudges context-triggered (JITAI-style) rather than fixed-time. Examples: an activity nudge only when steps are behind the user's usual pace and the calendar shows free time; SPF only when the UV index is high; a sleep wind-down tied to the user's own sleep schedule. Suppress nudges when the user has already done the behavior or opened the app recently (the Drink Less finding).
- Avoid negative, guilt-framed warnings like "no ikigai". There is no direct source here, but the habituation and annoyance findings plus general disengagement risk suggest framing nudges as invitations.
- Yearly items (check-ups, ikigai) belong in calendar events the user opts into, not recurring pushes.
- Ask for push permission in context: after the user sees value, and with a pre-permission explanation. Opt-in is only about 55% on iOS.

### Gaps
- I found no peer-reviewed study quantifying uninstall or disable rates as a function of weekly push volume for health apps.
- HeartSteps v2/v3 results on long-term step effects were not retrieved in detail.

## Q4. Gamification, points, streaks and rewards: what works and what backfires; financial incentives; community

### Takeaway
Gamification has a small-to-medium short-term effect on physical activity (g≈0.42) that tends to fade. Competition with social accountability was the strongest gamified design in the STEP UP RCT, and the only one that stayed above control after the game ended. Financial incentives raise activity modestly (SMD 0.25-0.46), but effects shrink once incentives stop. Streak evidence is mostly company-reported (Duolingo) and supports flexible streaks (freezes, "slack"). Peer-reviewed evidence on streak anxiety and overjustification in health apps was not found in this pass.

### Cited Findings
- Mazeas et al. 2022 meta-analysis (JMIR) of 16 RCTs with 2,407 participants: a small-to-medium effect of gamification on physical activity (Hedges g=0.42). The effect "seems volatile with a small long-term effect" — [PMC8767479](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8767479/)
- STEP UP RCT (Patel et al., JAMA Intern Med 2019; n=602 adults with overweight/obesity) ran a 24-week behavioral-economics game with support, collaboration and competition arms. Competition produced the largest increase. During follow-up activity declined in all arms and stayed significantly above control only in the competition arm — [PMC6735420](https://pmc.ncbi.nlm.nih.gov/articles/PMC6735420); [Penn Medicine](https://www.pennmedicine.org/news/news-releases/2019/september/using-a-wearable-device-to-exercise-more-add-competition-to-improve-your-results)
- STEP UP used loss aversion: participants got 70 points each week and lost 10 for each day they missed the step goal — [ACC summary](https://www.acc.org/latest-in-cardiology/articles/2019/11/26/08/23/key-takeaways-regarding-gamification-to-increase-physical-activity)
- A secondary analysis found response to gamification and social incentives varied by behavioral phenotype — [Penn CHIBE](https://chibe.upenn.edu/publications/association-between-behavioral-phenotypes-and-response-to-a-physical-activity-intervention-using-gamification-and-social-incentives-secondary-analysis-of-the-step-up-randomized-clinical-trial)
- Financial incentives meta-analysis (Am J Health Promot, 2020/2021): incentives increased leisure-time physical activity (SMD 0.46, 95% CI 0.28-0.63, n=5,057) and steps (SMD 0.25, 0.13-0.36, n=3,254). Effects after incentives ended were smaller, and certainty about meeting physical activity guidelines was low — [PubMed 32672050](https://pubmed.ncbi.nlm.nih.gov/32672050/)
- Duolingo (company-reported): learners who reach a 7-day streak are 2.4x more likely to return the next day. A streak wager raised D7 retention by 14%. Duolingo cites research that some "slack" in goal pursuit motivates more than rigid rules, which underpins Streak Freeze (up to 2 equipped) — [Duolingo blog](https://blog.duolingo.com/how-duolingo-streak-builds-habit); [Duolingo streak research](https://blog.duolingo.com/duolingo-streak-research/); [Lenny's Newsletter](https://www.lennysnewsletter.com/p/duolingo-streaks)
- A claim that Streak Freeze cut at-risk churn by 21% appears only in a third-party portfolio and is unverified — [portfolio](https://jiwonvyoo.github.io/portfolio/case/duolingo/duo.html)
- Community: peer-support mental-health apps had the highest median D30 retention (8.9%) in Baumel 2019 — [JMIR](https://www.jmir.org/2019/9/e14567)

### Inferences
- The 100-point longevity score works as a meta-goal. Short-term engagement mechanics should sit around behaviors (steps, sleep regularity) and use flexible streaks (weekly targets such as "5 of 7 days", plus freezes) to avoid all-or-nothing failure.
- Competition or collaboration with known people (friends/family teams) is the best-evidenced social mechanic. Prefer small teams or duos over broad public leaderboards.
- Rewards: cash or points incentives work while paid and decay afterwards. Use them for onboarding and habit formation (first 4-8 weeks), then shift to intrinsic and identity framing ("your longevity score", progress). Loss-framed points (STEP UP) were effective but are a design choice to test carefully.
- Overjustification and streak anxiety are plausible risks. Given their absence from the retrieved evidence, the report should flag them as theory-based cautions, not established findings.

### Gaps
- Peer-reviewed evidence specifically on streak anxiety or overjustification in health apps was not found in this pass (only Duolingo self-reports).
- Quantitative effect of community features (forums, feeds) on long-term retention beyond Baumel's peer-support category: not found.

## Q5. Composite score design (Oura Readiness, Whoop Recovery)

### Takeaway
Leading wearables use a daily-changing 0-100 score built from a small set of named contributors, personalized to the user's own baseline, with separate long-term "balance" contributors. Reviewers single out Oura's per-contributor "why" as a differentiator. I found no published engagement study of these scores.

### Cited Findings
- Oura Readiness draws on contributors based on the user's personal averages. The app can take up to two weeks to learn baseline values — [Oura support](https://support.ouraring.com/hc/en-us/articles/360057791533)
- Oura sources disagree on the contributor count: support pages list nine, while an Oura blog describes seven daily contributors grouped into sleep, activity and body stress — [Oura blog](https://ouraring.com/blog/readiness-score/); [Oura support](https://support.ouraring.com/hc/en-us/articles/360057791533)
- Oura includes longer-term balance contributors (Sleep Balance, Activity Balance, HRV Balance) to reflect "health is a journey" — [Oura support](https://support.ouraring.com/hc/en-us/articles/360057791533)
- Whoop has three scores: Strain (0-21), Sleep, and Recovery (0-100%) — [Rouvy](https://rouvy.com/blog/whoop-or-oura)
- DC Rainmaker found Oura more detailed than Whoop or Garmin in explaining *why* something contributes to a score. This is a single reviewer's impression — [DC Rainmaker](https://dcrainmaker.com/2021/11/fitbit-readiness-review.html)
- Readiness and Recovery depend heavily on overnight HRV and HR — [Rouvy](https://rouvy.com/blog/whoop-or-oura)

### Inferences
- A longevity score built mostly on yearly and monthly inputs will barely move day to day, which removes the daily reason to open the app. Consider two layers: (1) a slow "To-the-100" longevity score (weekly/monthly trend), and (2) a fast daily score from passive data (sleep, activity, HRV/RHR, daylight), shown as today's contribution to the longevity score.
- Show contributors with direction (up or down vs the user's own baseline) and one recommended action ("one thing today"), as Oura does. Personal baselines need a calibration window (Oura: about 2 weeks), so onboarding should set that expectation.
- Missing manual data should not crash the score. Show confidence or completeness separately ("score based on 70% of inputs") rather than penalizing users who skip logging.

### Gaps
- No peer-reviewed or company-published data on how explainable scores affect engagement or behavior change.

## Q6. What HealthKit and Health Connect capture automatically (2026), and Screen Time limits

### Takeaway
Activity, sleep, cardio-fitness and vitals (steps, exercise minutes, VO2 max, HRV, resting HR, sleep stages, respiratory rate, wrist temperature, time in daylight, mindful sessions) can be read automatically when a wearable or phone records them. Nutrition, water, alcohol and mood exist as data types but are only populated if the user or another app logs them. HealthKit has no smoking type. iOS screen time cannot practically feed a server-side score: usage data is sandboxed in a DeviceActivityReport extension and stays on-device. A non-tokenized data path on iOS 26.4+ is reportedly EU-only.

### Cited Findings: Apple HealthKit (HKQuantityTypeIdentifier list, current docs)
- Activity: stepCount, distanceWalkingRunning, activeEnergyBurned, basalEnergyBurned, flightsClimbed, appleExerciseTime, appleMoveTime, appleStandTime, vo2Max, physicalEffort, workoutEffortScore / estimatedWorkoutEffortScore — [Apple HKQuantityTypeIdentifier](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier.md)
- Vitals: heartRate, restingHeartRate, walkingHeartRateAverage, heartRateVariabilitySDNN (an RMSSD identifier also now listed), heartRateRecoveryOneMinute, atrialFibrillationBurden, oxygenSaturation, respiratoryRate, bodyTemperature, bloodPressureSystolic/Diastolic, bloodGlucose — [Apple](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier.md)
- Sleep-related: appleSleepingWristTemperature, appleSleepingBreathingDisturbances — [Apple](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier.md)
- Body: height, bodyMass, bodyMassIndex, bodyFatPercentage, leanBodyMass, waistCircumference, hipCircumference. BMI can be derived from height and weight — [Apple](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier.md)
- Nutrition: dietaryWater, dietaryEnergyConsumed, macros, fiber, sugar, sodium, caffeine and many micronutrients — [Apple](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier.md)
- Alcohol: numberOfAlcoholicBeverages and bloodAlcoholContent. These are manual or third-party logged — [Apple](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier.md)
- Sun and environment: timeInDaylight, uvExposure, environmentalAudioExposure, headphoneAudioExposure — [Apple](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier.md)
- Mobility and longevity-relevant: appleWalkingSteadiness, walkingSpeed, walkingStepLength, walkingAsymmetryPercentage, walkingDoubleSupportPercentage, stairAscent/DescentSpeed, sixMinuteWalkTestDistance, numberOfTimesFallen — [Apple](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier.md)
- Developers question Time in Daylight's sample granularity and latency in forums, with no authoritative answer found — [Apple forums](https://developer.apple.com/forums/thread/839051)
- State of Mind (iOS 18+): HKStateOfMind samples have kind (momentary emotion / daily mood), valence, labels and associations, and apps can read and write them — [WWDC24 session 10109](https://developer.apple.com/br/videos/play/wwdc2024/10109/); [JournalingSuggestions docs](https://developer.apple.com/documentation/journalingsuggestions/journalingsuggestion/stateofmind/state.md)
- The free-text notes on State of Mind entries are reportedly not exposed via the API — [Apple forums](https://developer.apple.com/forums/thread/824227)

### Cited Findings: Android Health Connect (data types page, SDK 1.0.0-alpha10+)
- Activity: steps (+ cadence), distance, active/total calories, exercise sessions (60+ types incl. guided breathing, yoga), floors, elevation, activity intensity (moderate/vigorous minutes, feature-flagged), VO2 max, planned exercise, power, speed — [Health Connect data types](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)
- Sleep: SleepSessionRecord with stages — [Health Connect](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)
- Vitals: heart rate, HRV (RMSSD), resting HR, respiratory rate, SpO2, blood pressure, blood glucose, body temperature, skin temperature (feature-flagged) — [Health Connect](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)
- Body: weight, height, body fat, lean mass, bone mass, body water mass, BMR — [Health Connect](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)
- Nutrition: HydrationRecord (volume) and NutritionRecord (energy, macros, caffeine, many micronutrients, with mealType) — [Health Connect](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)
- Wellness: MindfulnessSessionRecord (meditation, breathing, music, movement, unguided; feature-flagged FEATURE_MINDFULNESS_SESSION) — [Health Connect](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)
- Background reads need READ_HEALTH_DATA_IN_BACKGROUND, and data older than 30 days needs READ_HEALTH_DATA_HISTORY. Each data type needs a declared permission, and Play Console requires a health apps declaration — [Health Connect](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)
- The Health Connect data-types table lists no mood/state-of-mind, alcohol, smoking or UV/daylight type — [Health Connect](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)

### Cited Findings: iOS Screen Time (FamilyControls / DeviceActivity)
- Third-party apps can see usage data only inside a sandboxed DeviceActivityReport extension, which renders the UI. The host app cannot extract the data. Apple designed this (WWDC21) to stop the host app accessing underlying activity — [Apple forums 834794](https://developer.apple.com/forums/thread/834794); [Apple forums 809823](https://developer.apple.com/forums/thread/809823)
- Usage data is intended to stay on the device where it was generated, so cross-device reporting is unsupported — [Apple forums 836341](https://developer.apple.com/forums/thread/836341)
- Developers report a consent sheet stating that only one app or service can access this data at a time — [Apple forums 844661](https://developer.apple.com/forums/thread/844661)
- Developers report that on iOS 26.4+ `AuthorizationStatus.approvedWithDataAccess` and `DeviceActivityData.activityData(filteredBy:using:)` give non-tokenized per-app usage, but only on EU devices with EU Apple Accounts. This is an unanswered forum question, not confirmed by Apple in the thread — [Apple forums 849296](https://developer.apple.com/forums/thread/849296)
- Apps can still use DeviceActivity monitoring (thresholds or schedules that trigger extension callbacks) and FamilyControls authorization — [Apple forums 724262](https://developer.apple.com/forums/thread/724262); [Medium](https://medium.com/@nikkieke001/what-no-one-tells-you-about-building-with-apples-screen-time-api-e061d14d1f66)

### Inferences: automation assessment for To-the-100 inputs
| Input | Automatable? | Notes |
|---|---|---|
| Activity (steps, exercise minutes, VO2 max, intensity minutes) | Yes, both platforms | Best with a watch. Phone-only gives steps and distance. |
| Sleep (duration, stages, regularity) | Yes, with a wearable | Phone-only sleep is weak. iOS sleep stages come from Apple Watch (sleepAnalysis category; not in the quantity list fetched). |
| Cardio/recovery (RHR, HRV, respiratory rate, wrist/skin temp) | Yes, with a wearable | Good for a daily dynamic sub-score. |
| Mindfulness/prayer | Partially | Mindful sessions are logged if the user uses a meditation app or Apple's Mindfulness. Prayer would need manual entry or the app writing its own mindful sessions. |
| Mental health / mood | iOS partially (State of Mind, iOS 18+); Android no | Prompting a 1-tap daily mood that writes to HealthKit is low-burden and replaces the monthly questionnaire. |
| Nutrition | Only if another app logs it | Read from MyFitnessPal/Cronometer via Health. Otherwise use a light checklist. |
| Hydration | Only if logged | dietaryWater / HydrationRecord exist but need logging. Weekly self-estimate is fine. |
| Alcohol (bad habits) | iOS type exists (manual) | No Health Connect type. Smoking has no type on either platform, so it stays manual. |
| Sun exposure / SPF | Daylight and UV exposure on iOS (Apple Watch) | Daylight is a positive signal. SPF use remains manual, but UV-triggered prompts are possible. |
| BMI/weight/body comp | Yes if a smart scale is used | Otherwise a yearly or occasional manual entry. |
| Check-ups / labs | Mostly manual | HealthKit clinical records (FHIR) exist in some regions; not researched here. |
| Screen time | iOS: effectively no (on-device, sandboxed display only; EU-only data path reportedly); Android: not via Health Connect | Android UsageStatsManager would be an alternative; not researched. |
| Hobbies/social, purpose/ikigai | Manual | Keep to rare, short check-ins. Calendar integration could infer social events, but that raises privacy concerns. |

- On iOS, screen time cannot be a scored server-side input. At most the app can display it on-device via the report extension, or use threshold events (e.g. "you hit 3h today") as a coarse local signal.

### Gaps
- HealthKit category types (sleepAnalysis stages core/deep/REM, mindfulSession, toothbrushing, handwashing, etc.) and iOS-version availability were not fetched in this pass. Availability fields on the fetched page were blank.
- I did not verify Apple's official documentation for the iOS 26.4 `approvedWithDataAccess` / EU restriction. Only a developer forum claim was found.
- Android screen time (UsageStatsManager / Digital Wellbeing) access was not researched.
- HealthKit clinical records/FHIR availability for check-up data was not researched.

## Q7. Onboarding best practices for health apps

### Takeaway
Little direct evidence surfaced in this pass. What the retention data implies: most churn happens on Day 1 (only about 21% return), and activation is the lever. Front-load an instant score from passive data and minimize manual questions up front.

### Cited Findings
- About 21% of fitness app users return on Day 1 (AppsFlyer via Spreadcast). Vendor sources state 77% of health and fitness users don't return after Day 1 — [Spreadcast](https://spreadcast.app/resources/app-retention-benchmarks); [Wisernotify](https://wisernotify.com/blog/push-notification-stats/)
- The Run Rate argues fitness retention hinges on early activation, not the app's existence (opinion/industry blog) — [The Run Rate](https://therunrate.co/studio-growth/fitness-app-retention-3-percent-day-30-activation/)
- Health trial-to-paid median is 39.9%, so a paywall after onboarding converts well for those who start a trial — [Athletech News](https://athletechnews.com/?p=124212)
- Personalized baselines need about 2 weeks (Oura), which sets an expectation-management requirement — [Oura support](https://support.ouraring.com/hc/en-us/articles/360057791533)

### Inferences
- Suggested flow:
  1. Value proposition.
  2. HealthKit/Health Connect permission, with a clear explanation per data group.
  3. Pull up to 30 days of history. Android needs the history permission for older data.
  4. Show a first estimated score within about 60 seconds, with "confidence" shown.
  5. Ask 3-5 high-leverage questions only (smoking, alcohol, check-up recency, height/weight if missing).
  6. Offer one action for today.
  7. Ask for push permission later and in context.
- Defer monthly and yearly questionnaires (mental health, hobbies, ikigai) to later sessions as "unlock more accuracy" moments.

### Gaps
- No peer-reviewed onboarding study for health apps was retrieved. Permission-priming opt-in lift data was also not found.
