# Compliance and Monetization for "To-the-100" (consumer longevity score app)

> Not legal advice. Research notes current as of late November 2026, drawn from public guidance, law-firm commentary and vendor benchmark reports. Have counsel in the founder's home jurisdiction and target markets confirm before launch.

## 1. GDPR (Art. 9 special-category data), DPIA, EU AI Act, EHDS

### Takeaway
Nearly everything the app collects (HealthKit/Health Connect metrics, BMI, check-ups, mental health, smoking/alcohol) is health data under GDPR, and prayer/religion inputs add a second Art. 9 category (religious beliefs). That means a separate explicit-consent flow, a DPIA, and strict minimization. The EU AI Act's chatbot transparency duty (Art. 50) has applied since 2 Aug 2026. High-risk AI duties are pushed to Dec 2027/Aug 2028 and would only matter if the app became a medical device. EHDS (applies from March 2027) mainly matters if the app claims interoperability with EHR systems.

### Cited Findings
- Art. 9 bans processing health data unless an exception applies. For consumer apps the usual basis is explicit consent (Art. 9(2)(a)), which must be freely given, specific, informed and unambiguous, and commentary advises keeping it separate from the ToS and revocable. — [Thryve](https://www.thryve.health/blog/wearable-data-special-category-gdpr); [Momentum](https://www.themomentum.ai/blog/gdpr-consent-requirements-health-data)
- Fitness/wearable data processed in a health-relevant context is reported as Art. 9 data even without a medical purpose (attributed to EDPB Opinion 04/2022 in secondary sources; primary text not verified). — [Thryve](https://www.thryve.health/blog/wearable-data-special-category-gdpr)
- Enforcement precedent: the Finnish SA fined a company EUR 122,000 over processing heart-rate data on an Art. 9(2)(a) basis. — [EDPB summary](https://www.edpb.europa.eu/system/files/2024-03/fi-2022-12-summarypublic.pdf); [EDPB news](https://www.edpb.europa.eu/news/national-news/2023/finnish-sa-administrative-fine-company-processing-health-information_de)
- CNIL fined the health site Doctissimo EUR 280,000 (2023), partly over consent for health-data processing. — [JD Supra](https://jdsupra.com/legalnews/cnil-fines-health-website-for-unlawful-6551213)
- DPIA (Art. 35) is "particularly important" for large-scale processing of sensitive data. — [Mason Hayes & Curran](https://mhc.ie/latest/insights/gdpr-and-digital-health-is-your-software-fit-for-purpose)
- EU AI Act / Digital Omnibus: the Art. 50(1) duty to tell users they are talking to an AI was not delayed and became enforceable on 2 Aug 2026. — [Goodwin](https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force); [Taylor Wessing](https://www.taylorwessing.com/de/global-data-hub/2026/the-digital-omnibus-proposal/gdh---the-digital-omnibus-changes-to-the-ai-act)
- Art. 50(2) watermarking of synthetic content gets a short grace period for existing systems (reported as to 2 Dec 2026). — [Simmons & Simmons](https://www.simmons-simmons.com/en/publications/cmoveo6ke00icuxskpgueb0od/ai-omnibus-update); [Cooley](https://cdp.cooley.com/digital-ai-omnibus-delays-key-deadlines-introduces-new-rules/)
- High-risk AI obligations move to 2 Dec 2027 (standalone, Annex III) and 2 Aug 2028 (AI embedded in regulated products such as medical devices, Annex I). Gibson Dunn describes this as a provisional political agreement. — [CMS](https://cms.law/en/gbr/publication/The-EU-s-Digital-Omnibus-on-AI-What-the-Provisional-Agreement-Really-Changes); [Gibson Dunn](https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/)
- EHDS is Regulation (EU) 2025/327 and applies from 26 Mar 2027. — [EUR-Lex](https://eur-lex.europa.eu/eli/reg/2025/327/oj/eng)
- EHDS Art. 47 sets up labelling for wellness apps that claim interoperability with EHR systems. Sources disagree on whether it is mandatory or voluntary. Under Art. 48, such apps may send data to an EHR only with user consent and category-level control, and interoperability does not mean automatic transfer. — [Covington Inside Privacy](https://www.insideprivacy.com/digital-health/ehds-series-4-the-european-health-data-spaces-implications-for-wellness-applications-and-medical-devices/); [Ringholm Art. 47](https://www.ringholm.com/ehds/article-47.htm); [EU Health Data API IG](https://build.fhir.org/ig/euridice-org/eu-health-data-api/en/usecase-wellness-app.html)

### Inferences
- Religion/prayer data is a separate Art. 9 category. Make it optional, ask for consent separately from the health consent, and keep it out of the core score unless the user turns it on. It adds risk and does little for the product.
- Mental-health, alcohol and smoking inputs are high-sensitivity health data. Encrypt them at rest, keep minimal retention, and never pass them to ad or analytics SDKs (see the FTC/BetterHelp section below).
- A DPIA is effectively required: large-scale processing of two special categories, plus profiling into a "score".
- A score on its own is profiling, but probably not an Art. 22 "solely automated decision with legal or similarly significant effects" unless an insurer or employer uses it to set prices or benefits. In that case Art. 22 safeguards and higher risk apply.
- AI Act: an AI coach needs an "you're talking to an AI" disclosure now. Other AI Act duties are light unless the app becomes medical device software. The founder should also check AI literacy duties (Art. 4, in force since Feb 2025; not re-verified here).
- If the founder is outside the EU (e.g. in the Caucasus) but targets EU users, Art. 3(2) extraterritorial scope plus Art. 27 (EU representative) likely apply. Azerbaijan, Georgia and Armenia also have local data-protection laws I did not research.
- EHDS is low priority for the MVP. It matters only if the app markets EHR interoperability.

### Gaps
- Primary text of EDPB Opinion 04/2022 and any EDPB guidance specific to health apps not fetched.
- National DPIA "blacklists" (most EU DPAs list health data plus profiling) not checked one by one.
- Final EHDS Art. 47 wording (mandatory vs voluntary label) and its application date not confirmed.
- Whether the AI Omnibus was formally adopted (not just politically agreed) as of Nov 2026 not confirmed.

## 2. Apple App Store and Google Play health rules

### Takeaway
Apple bans using HealthKit data for advertising, marketing or data mining, bans storing personal health information in iCloud, requires disclosure of methodology for any health-measurement accuracy claims, and requires in-app account deletion plus UGC moderation tools. Google Play requires the Health apps declaration and a Health Connect permission declaration listing each data type, with resubmission whenever data types change.

### Cited Findings (Apple, quoted from live guidelines)
- 1.4.1: medical apps "may be reviewed with greater scrutiny". Apps "must clearly disclose data and methodology to support accuracy claims relating to health measurements". Apps "should remind users to check with a doctor". — [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- 5.1.1(i): a privacy policy is required in metadata and in-app, covering data collected, all uses, third-party SDK protections, retention/deletion, and how to revoke consent. — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- 5.1.1(ii): consent is required for collection. "Paid functionality must not be dependent on or require a user to grant access to this data". An easy way to withdraw consent is required. — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- 5.1.1(v): an app that supports account creation must offer account deletion in-app. Login is not allowed to be required without significant account-based features. — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- 5.1.2(i): explicit permission is required before sharing personal data with third parties, "including with third-party AI". Apps may not require users to enable system functionality to get "monetary or other compensation, including but not limited to gift cards and codes". — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- 5.1.2(vi): HealthKit data "may not be used for marketing, advertising or use-based data mining, including by third parties". — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- 5.1.3(i): health data may not be used or disclosed for advertising or marketing. A direct benefit to the user (e.g. a reduced insurance premium) is allowed only if "the app is submitted by the entity providing the benefit, and the data is not shared with a third party". — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- 5.1.3(ii): no false data written into HealthKit; apps "may not store personal health information in iCloud". — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- 5.1.3(iii–iv): human-subject health research requires informed consent and ethics board approval. — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- 1.2 UGC: filtering, reporting with timely response, user blocking, and published contact info are required. 1.1.5 bans "inflammatory religious commentary or inaccurate or misleading quotations of religious texts". — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- 3.1.2: subscriptions must last at least 7 days, provide ongoing value, clearly describe what the user gets before purchase, and avoid bait-and-switch. 3.2.2(x) lets apps incentivize in-app actions but not ratings or reviews. — [Apple](https://developer.apple.com/app-store/review/guidelines/)

### Cited Findings (Google Play / Health Connect)
- Health and medical apps must complete the Health apps declaration in Play Console and post a privacy policy. Health Connect data is treated as personal and sensitive user data. — [Play Console Help](https://support.google.com/googleplay/android-developer/answer/16555673); [Health Connect FAQs](https://support.google.com/googleplay/android-developer/answer/12991134)
- The publishing process is: review policies, then complete Data Safety, then complete the Health Apps declaration. Apps must resubmit when they add or drop a data type, and missing the declaration blocks review of registration changes. — [Android Developers: Publish/declare access](https://developer.android.com/health-and-fitness/guides/health-connect/publish/declare-access)
- Apps must not request health permissions not needed for core functionality. — [Health Connect FAQs](https://support.google.com/googleplay/android-developer/answer/12991134); [Health Connect user privacy](https://developer.android.google.cn/health-and-fitness/guides/health-connect/plan/user-privacy)

### Inferences
- The insurer-discount route (5.1.3(i)) works on iOS only if the insurer itself submits the app or the data never reaches the insurer. A third-party app sending HealthKit data to an insurer is a clear rejection risk. This shapes the insurance monetization option below.
- Use a backend that is not iCloud (e.g. EU-hosted), and do not sync health data through CloudKit.
- Do not run ad SDKs alongside health data. Keep analytics SDKs configured so they never receive health events.
- Prayer and religion community features attract 1.1.1/1.1.5 risk. Moderate religious content strictly, or leave it out of community at launch.
- Gating rewards on "enable HealthKit/notifications" could breach 5.1.2(i). Tie rewards to behavior, not permission grants.

### Gaps
- No 2026-specific Google Play health policy changes confirmed; the latest preview found was Oct 2025. Check Play Console Policy Center directly.
- Apple guideline 5.3 (contests and sweepstakes) not captured because the fetch was truncated.

## 3. US: FTC HBNR, FTC enforcement, Washington MHMDA, HIPAA

### Takeaway
A direct-to-consumer longevity app is generally not covered by HIPAA. It is squarely covered by the FTC Health Breach Notification Rule (amended 2024, explicitly reaching health apps), FTC Act §5, and state consumer-health-data laws led by Washington's MHMDA, which has a private right of action. Every major FTC health-app case so far turned on sharing data with ad and analytics SDKs (Meta, Google) against privacy promises.

### Cited Findings
- HBNR amendments were finalized 26 Apr 2024 (3–2 vote), published 30 May 2024, and effective 29 Jul 2024. The FTC says they underscore that the Rule applies to "most health apps and similar technologies". — [Federal Register](https://www.federalregister.gov/documents/2024/05/30/2024-10855/health-breach-notification-rule); [FTC business blog](https://www.ftc.gov/business-guidance/blog/2024/04/updated-ftc-health-breach-notification-rule-puts-new-provisions-place-protect-users-health-apps)
- Under the HBNR, unauthorized disclosure counts as a "breach" (not only hacking). Failing to notify the FTC, consumers or media can bring civil penalties. — [Hogan Lovells](https://hoganlovells.com/en/publications/ftc-finalizes-revised-health-breach-notification-rule-expanding-its-scope-and-updating-companies-obligations); [WSGR](https://wsgr.com/en/insights/ftc-final-rule-officially-broadens-health-breach-notification-rule-targets-health-and-wellness-apps.html)
- GoodRx: the first-ever HBNR enforcement, a $1.5M civil penalty for sharing health information with Facebook, Google and others without consent. — [Manatt](https://manatt.com/insights/newsletters/health-highlights/ftc-signals-new-era-of-enforcement-with-1-5-milli); [Bloomberg Law](https://news.bloomberglaw.com/us-law-week/goodrx-ftc-privacy-fine-is-warning-shot-for-health-tech-firms)
- BetterHelp: $7.8M for about 800,000 consumers under FTC Act §5, for sharing health data (including mental-health intake answers) with advertisers. Refund notices went out in 2024. — [FTC press release](https://ftc.gov/news-events/news/press-releases/2024/05/betterhelp-customers-will-begin-receiving-notices-about-refunds-related-2023-privacy-settlement-ftc); [TechCrunch](https://techcrunch.com/2023/03/02/betterhelp-owes-customers-7-8m-after-ftc-alleges-data-mishandling)
- Premom: a HBNR action for sharing sensitive data with third parties, including two China-based firms, despite a privacy policy saying it "never" disclosed health info. — [Davis Polk](https://davispolk.com/insights/client-update/ftc-brings-enforcement-action-under-health-breach-notification-rule-against); [Crowell](https://www.crowell.com/en/insights/client-alerts/ftc-enforcement-against-sharing-consumer-health-information-continues)
- Flo Health: FTC action 2020–21 for sharing data with Facebook and Google despite promises. In a July 2025 class-action settlement, Google pays $48M and Flo pays $8M; a jury found Meta liable under California's privacy law (CIPA). — [SC World](https://www.scworld.com/analysis/health-apps-ftc-signals-privacy-enforcement); [Malwarebytes](https://www.malwarebytes.com/blog/news/2025/09/google-and-flo-to-pay-56-million-after-misusing-users-health-data)
- Washington MHMDA: requires consent for collecting and sharing consumer health data and applies to non-residents whose data is collected in WA. A private right of action runs via the WA Consumer Protection Act (actual damages, fees, possible trebling). The first class action (Maxwell v. Amazon, Feb 2025, W.D. Wash. 2:25-cv-00261) targets SDK data collection. — [Orrick](https://www.orrick.com/en/Insights/2025/02/First-Lawsuit-Filed-Under-Washingtons-My-Health-My-Data-Act); [Proskauer](https://www.proskauer.com/blog/my-health-my-dollar-amazons-health-data-troubles-in-washington)

### Inferences
- HIPAA almost certainly does not apply unless the app contracts with covered entities such as US health plans or providers (e.g. a B2B deal with a US health plan could make the app a business associate).
- The lowest-cost, highest-impact control is to keep Meta, Google Ads and TikTok pixels/SDKs out of the app entirely, and to use privacy-safe analytics with no health event names.
- MHMDA also requires a separate consumer health data privacy policy, separate consent for collection versus sharing, and signed authorization for any "sale". These details come from background knowledge and were not verified in this session. Nevada and Connecticut have similar laws (not researched).

### Gaps
- Premom penalty amount not verified (background: about $100k civil penalty, unconfirmed).
- Current status of Maxwell v. Amazon not found.
- Other state laws (NV SB 370, CT, NY Health Information Privacy Act status) not researched.

## 4. Wellness vs medical device (FDA, EU MDR), safe claim wording

### Takeaway
FDA's revised General Wellness guidance (6 Jan 2026) widened the wellness lane, especially for non-invasive sensor estimates, but the red line still holds. Claims to diagnose, treat or detect disease, references to specific diseases, clinical thresholds, or "abnormal" flags take an app out of wellness. In the EU (MDCG 2019-11 Rev.1, June 2025), software that predicts or stratifies disease risk for an individual can qualify as medical device software. A lifestyle "longevity score" framed around habits is safe; "your risk of heart disease/death" or a "biological age" presented as a clinical measure is not.

### Cited Findings
- FDA reissued the General Wellness guidance on 6 Jan 2026, replacing the 2019 version, alongside a revised Clinical Decision Support guidance. It was issued as a final guidance without a comment period. — [Covington](https://www.cov.com/news-and-insights/insights/2026/01/fda-issues-revised-guidance-on-general-wellness-products); [Faegre Drinker](https://www.faegredrinker.com/zh/insights/publications/2026/1/key-updates-in-fdas-2026-general-wellness-and-clinical-decision-support-software-guidance); [FDA PDF](https://www.fda.gov/media/99809/download)
- Two wellness categories: (1) products solely for maintaining or encouraging a healthy lifestyle, unrelated to disease; (2) products to reduce the risk of, or help users live well with, certain chronic diseases through healthy lifestyle choices, where it is well understood that lifestyle affects the condition. — [Covington](https://www.cov.com/news-and-insights/insights/2026/01/fda-issues-revised-guidance-on-general-wellness-products)
- Non-invasive estimates (e.g. blood pressure) can now be wellness products if the use is strictly wellness, reversing the 2025 Whoop warning-letter stance. Values that "mimic those used clinically" must be validated, and claims of "clinical equivalence, clinical accuracy, or medical grade" are not allowed. — [Covington](https://www.cov.com/news-and-insights/insights/2026/01/fda-issues-revised-guidance-on-general-wellness-products); [McGuireWoods](https://www.mcguirewoods.com/client-resources/alerts/2026/1/signaling-more-flexibility-fda-says-more-wearable-devices-qualify-for-general-wellness-exception/)
- Allowed notice: "evaluation by a healthcare professional may be helpful" when values fall outside wellness ranges. Notices must not name diseases, call outputs abnormal or diagnostic, include clinical thresholds or treatment recommendations, or prompt specific clinical action. — [Covington](https://www.cov.com/news-and-insights/insights/2026/01/fda-issues-revised-guidance-on-general-wellness-products)
- The guidance does not directly address AI; FDA may revise its device software policy in FY26. — [Covington](https://www.cov.com/news-and-insights/insights/2026/01/fda-issues-revised-guidance-on-general-wellness-products); [Foley](https://www.foley.com/insights/publications/2026/01/digital-health-policy-fda-relaxes-restrictions-over-wearables-and-ai-decision-ma/)
- MDCG 2019-11 Rev.1 was published 17 Jun 2025. It clarifies predictive functionality, disease-prediction and risk-stratification boundaries, and introduces "MDAI" for AI/ML medical software. — [European Commission](https://health.ec.europa.eu/latest-updates/update-mdcg-2019-11-rev1-qualification-and-classification-software-regulation-eu-2017745-and-2025-06-17_en); [Emergo by UL](https://www.emergobyul.com/news/european-revision-primary-software-guidance-mdcg-2019-11-revision-1-small-changes-meaningful); [NSF](https://www.nsf.org/au/en/life-science-news/mdcg-2019-11-rev-1-important-updates-for-medical-device-software-mdsw-manufacturers)
- EU confirmation that app stores and developers fall under medical device laws when an app has a medical intended purpose. — [Osborne Clarke](https://www.osborneclarke.com/insights/eu-confirms-app-stores-and-developers-are-subject-medical-device-laws)
- Apple 1.4.1 independently requires disclosed methodology for accuracy claims. — [Apple](https://developer.apple.com/app-store/review/guidelines/)

### Inferences (claim wording, not sourced as legal standards)
- Safer framings: "lifestyle score", "healthy-habits score out of 100", "supports healthy aging", "habits associated with longer, healthier lives", "track your progress toward your wellness goals".
- Risky framings: "predicts your lifespan", "adds X years to your life", "your risk of heart disease/diabetes/cancer", "biological age" derived from health data and presented as a clinical measurement, "detects depression/anxiety", "diagnosis", "abnormal". Under EU MDR, an individual disease-risk prediction or prognosis is the most likely trigger for MDSW qualification (Rule 11 usually puts it in class IIa or higher).
- "Extend lifespan" as an aspiration ("aim for a balanced, long life") is lower risk than a promise. FTC substantiation rules still apply to any quantitative claim (e.g. "+5 years"). Avoid those unless backed by competent and reliable scientific evidence.
- If "biological age" is offered, frame it as an "estimated lifestyle age" or "habit age", disclose the methodology (Apple 1.4.1), and avoid referencing clinical biomarkers or thresholds.
- Mental-health inputs: stick to self-reported mood and wellbeing tracking. Do not screen with clinical instruments (PHQ-9/GAD-7) and label results, which looks like diagnosis.

### Gaps
- Full MDCG 2019-11 Rev.1 text on lifestyle/wellbeing apps and risk-prediction examples not read directly.
- No regulator guidance found specifically on "longevity" or "biological age" claims.
- UK MHRA position not researched.

## 5. Rewards, community moderation, crisis escalation

### Takeaway
Rewards must not be tied to granting data permissions (Apple 5.1.2) and must not make health-data consent "not freely given" under GDPR. Prize draws trigger sweepstakes/lottery law in each jurisdiction. Community requires Apple 1.2 moderation tooling (and EU DSA duties, not researched). Mental-health features increasingly carry statutory crisis-protocol duties, e.g. California SB 243 for companion chatbots.

### Cited Findings
- Apple: apps may not require users to enable system functionality to receive "monetary or other compensation, including... gift cards". Apps may incentivize in-app actions but not store reviews. — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- Apple 3.1.1: IAP-purchased credits/currencies may not expire. — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- Apple 1.2 UGC: filtering, reporting, blocking and contact info required; developer is responsible for removal; failure can mean removal from the store. — [Apple](https://developer.apple.com/app-store/review/guidelines/)
- California SB 243 (signed 13 Oct 2025, Ch. 677): companion-chatbot operators must keep and publish a protocol for suicidal ideation and self-harm, including referral to crisis services, and face a private right of action. Effective date reported as 1 Jan 2026, with annual reporting from 1 Jul 2027 (sources conflict). — [TechCrunch](https://techcrunch.com/2025/10/13/california-becomes-first-state-to-regulate-ai-companion-chatbots); [Skadden](https://www.skadden.com/insights/publications/2025/10/new-california-companion-chatbot-law); [LegiScan](https://legiscan.com/CA/text/SB243/2025)
- Illinois, Nevada and Utah have laws restricting or banning AI chatbots as a substitute for licensed mental-health care. — [TechCrunch](https://techcrunch.com/2025/10/13/california-becomes-first-state-to-regulate-ai-companion-chatbots); [Epstein Becker Green](https://www.ebglaw.com/health-law-advisor/novel-ai-laws-target-companion-ai-and-mental-health)

### Inferences
- GDPR: consent to Art. 9 processing tied to a reward or required for core use risks being "not freely given". Keep reward eligibility independent of optional data categories (religion, mental health).
- Cash or gift-card rewards for health behaviors may be taxable or regulated, and raffles need "no purchase necessary" structures in many countries. A points/badges system with no cash value is lowest risk at the MVP stage.
- "Expert advice": if it comes from licensed clinicians, licensure and telehealth rules kick in by jurisdiction. Present content as general education by credentialed authors, not individualized medical advice.
- For any mental-health check-in or AI coach: detect crisis language, show local crisis lines (localized per country), never position the app as therapy, and document the protocol (this aligns with SB 243 even where it does not legally apply).
- EU users: the Digital Services Act applies to community/hosting features (notice-and-action, statement of reasons). Not researched in depth.

### Gaps
- Illinois statute name and enforcement details (HB 1806 / WOPR Act, from background) not verified.
- DSA obligations for small platforms not researched.
- Sweepstakes law by country not researched.

## 6. Monetization models and benchmarks

### Takeaway
Health & Fitness is the best-performing subscription category. Adapty reports the highest median 1-year install LTV ($1.21) and an annual-plan revenue share rising to 61%. RevenueCat shows hard paywalls earn about 8x more revenue per install than freemium, and 17–32-day trials convert far better than short trials. Revenue is extremely concentrated, though: the top 10% of H&F apps take about 93%. Lab-test bundles (Function Health, roughly $365–$599/yr) and B2B wellness (about $1–$12 PEPM) are proven but capital- or sales-heavy. Insurer partnerships (Vitality/John Hancock) are a late-stage play and are constrained by Apple 5.1.3.

### Cited Findings: subscription benchmarks
- RevenueCat SOSA 2026 (115k+ apps, $16B+ revenue): trials of 17–32 days convert at a 42.5% median vs 25.5% for trials under 4 days. — [RevenueCat blog](https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026); [SaaStr](https://saastr.com/the-top-10-learnings-from-revenuecats-state-of-subscription-apps-how-115000-mobile-apps-deliver-16b-in-revenue-whats-working-whats-quietly-killing-growth)
- RevenueCat 2026: Day-35 download-to-paid is 10.7% for hard paywalls vs 2.1% for freemium. Revenue per install at D60 is $3.09 vs $0.38. One-year annual retention is about the same (27% vs 28%). — [RevenueCat blog](https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026)
- RevenueCat 2026: 35% of annual cancellations happen in month 1. About 72% of annual subscribers cancel (turn off auto-renew) within year 1, up from about 56%. 55.4% of 3-day-trial cancellations happen on Day 0. — [RevenueCat blog](https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026)
- RevenueCat 2026: AI apps have a year-1 realized LTV median of $30.16 vs $21.37 for non-AI apps, but AI monthly plans retain 36% worse. Google Play involuntary billing failures cause 31% of cancellations vs 14% on the App Store. — [RevenueCat blog](https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026)
- RevenueCat 2025 named Health & Fitness among the strongest categories. — [RevenueCat SOSA 2025](https://revenuecat.com/state-of-subscription-apps-2025)
- Adapty SOIS 2026 (16k apps, $3B revenue), Health & Fitness: median 1-yr install LTV $1.21 (highest category). Install-to-trial 11.2% global and 14.5% in North America. Direct install-to-paid about 3.7%. Trial-to-paid 35.0% (vs 25.6% across all categories). Weekly-with-trial funnel: 9.5% install-to-trial, 42.2% trial-to-paid, 67.7% first renewal. — [Adapty H&F benchmarks](https://adapty.io/blog/health-fitness-app-subscription-benchmarks/); [Adapty SOIS 2026](https://adapty.io/state-of-in-app-subscriptions-2026)
- Adapty H&F: annual plans grew from 51% (2023) to 61% (2025) of revenue. High-priced annual plans reach about $70 1-yr LTV vs $17 for low-priced ones. About 90% of subscriptions sell at full price. Annual price gap is 4.4x between Germany and Turkey. 86.1% of trial conversions happen on Day 0. The top 10% of apps capture 92.6% of revenue. Hard paywalls show 21% higher LTV than soft paywalls, while soft paywalls convert about 50% better. — [Adapty H&F benchmarks](https://adapty.io/blog/health-fitness-app-subscription-benchmarks/)
- Note: RevenueCat and Adapty define metrics differently, so their figures should not be compared directly. — [RevenueCat](https://www.revenuecat.com/state-of-subscription-apps-2026/); [Adapty](https://adapty.io/state-of-in-app-subscriptions-2026)

### Cited Findings: other models
- Biomarker test bundles: Function Health reached about $100M/yr in revenue on a membership quoted at $499/yr (Sacra), $365/yr on Function's own site, and $599 standard / $1,199 advanced per HealthRx (unverified). It adds specialty-panel upsells and MRI after acquiring Ezra. Rivals include Rythm at about $79 per monthly kit. — [Sacra](https://sacra.com/research/function-health-at-100m-year/); [Function pricing](https://functionhealth.com/pricing); [HealthRx](https://healthrx.com/brands-function-health/pricing-history); [Superpower comparison](https://superpower.com/biomarker-testing-companies/function-health-vs-rythm)
- Insurance partnership: John Hancock Vitality life-insurance customers get an Apple Watch for $25 upfront, with monthly payments over 2 years reduced to $0 through exercise, plus points toward premium savings. It is only open to John Hancock policyholders (not NY/PR). The insurer reports watch users earn about 8x more points. — [John Hancock](https://www.johnhancock.com/life-insurance/vitality/apple-watch.html); [John Hancock 2023 release](https://www.johnhancock.com/about-us/newsroom/news/john-hancock/2023/11/john-hancock-adds-new-apple-watch-series-9--apple-watch-ultra-2-and-apple-watch-se-to-its-vitality-program.html)
- B2B corporate wellness pricing (PEPM): Wellable modules list at $0.75–$1.75 PEPM. Wellhub lists a basic tier at about $7–$10 and premium at $49–$52 PEPM, though G2 cites $0.50 PEPM entry. Vendor blogs cite a typical $2–$12 PEPM range. — [Wellable pricing](https://www.wellable.co/pricing?hsLang=en); [Wellhub plans](https://wellhub.com/en-us/companies/plans-pricing/); [G2 Wellhub](https://www.g2.com/products/wellhub/pricing); [Meditopia for Work](https://meditopia.com/en/forwork/articles/cost-of-employee-wellness-programs)
- Apple constraint on insurer models: a health-data-based benefit is allowed only if the benefit provider submits the app and data isn't shared with third parties. — [Apple 5.1.3(i)](https://developer.apple.com/app-store/review/guidelines/)

### Inferences: fit for an early-stage indie app
- Best first model: freemium core (the free score keeps the viral/top-of-funnel hook), with a premium subscription for a personalized plan, AI coach, trend history, expert content and challenges. Use an annual-first paywall with a 7–14-day trial, since longer trials convert better per RevenueCat. Use regional pricing; the 4.4x DE/TR gap matters for a Caucasus/Turkey-adjacent founder.
- Hard paywall vs freemium: the benchmarks favor a hard paywall or onboarding paywall for revenue, but a "score out of 100" app depends on shareability. A hybrid fits: free basic score, with the paywall shown right after onboarding offering the trial.
- Price anchors (inference; no H&F median prices found): many H&F apps price annual plans around $40–$80 in the US. Test a $49.99–$69.99/yr annual against a $9.99–$12.99/mo monthly. Verify against RevenueCat's category data before committing.
- Avoid advertising-based monetization: it conflicts with Apple 5.1.2(vi)/5.1.3, the FTC cases and MHMDA.
- Affiliate (wearables, supplements, lab tests): feasible, but no health data can flow to the partner. Disclose affiliate links under FTC endorsement rules. Supplement affiliate content carries claim risk.
- Biomarker bundles: high revenue per user but need lab partners, physician oversight (in the US many states require a physician order) and capital. Better as a later partnership (e.g. referral to an existing lab-test provider) than built in-house.
- B2B corporate wellness: a realistic second channel once retention data exists. Expect $1–$5 PEPM for an app-only product, long sales cycles, and employer demands for aggregate-only reporting. GDPR employment-context consent is weak, so build aggregate dashboards only.
- Insurance partnerships: a late stage option only. It requires the insurer as app publisher or a white-label build because of Apple 5.1.3, plus actuarial validation of the score.
- Concentration warning: with the top 10% of H&F apps taking about 93% of revenue, the median indie H&F app earns little. Plan for low CAC (organic/social sharing of the score) rather than paid UA.

### Gaps
- RevenueCat 2026 Health & Fitness category specifics (median prices, trial conversion, realized LTV, refund rates) were not in the public blog; the category page needs to be checked directly.
- No Business of Apps longevity-app revenue data gathered.
- No public PEPM price for Vitality; no examples found of indie apps getting insurer deals.
- No data on conversion for longevity-specific apps (e.g. Bryan Johnson's Blueprint/"Don't Die" app, Welltory, Humanity) gathered.
