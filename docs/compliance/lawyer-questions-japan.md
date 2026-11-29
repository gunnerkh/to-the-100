# Questions for Japanese counsel: privacy, medical-device and consumer law

| | |
|---|---|
| Status | Draft 0.1, for the founder to send to counsel |
| Prepared by | Dr. Fatima (clinical and compliance advisor) |
| Last updated | 28 November 2026 |
| Related | [Privacy, legal and safety requirements](compliance.md), [intended-purpose memo](intended-purpose.md), [Azerbaijan questions](lawyer-questions-azerbaijan.md) |

**This is not legal advice.** It is a list of questions for a qualified Japanese lawyer. Items marked **(verify)** are our current understanding and may be wrong.

---

## 1. Product summary (can be sent as-is)

To-the-100 is a consumer wellness app for adults (18 and over) on iOS and Android, available in Japanese, English and Azerbaijani. It gives users one "healthy habits" score out of 100, built from 11 areas such as activity, sleep, food, alcohol, smoking, mood, social life and a few health numbers. It is a habits score, not a medical test. It does not diagnose, predict disease or estimate lifespan.

- **Data we collect:** steps, workouts and sleep (from Apple Health or Android Health Connect, with permission); daily answers about mood, food groups and drinks; smoking status; weight and waist; optional blood pressure, blood sugar and cholesterol values. For these values we record only the date measured and the user's own answer to "Is this in the target range your doctor gave you?" The app never judges the number.
- **AI features:** the user can photograph a meal, say what they ate, or photograph a lab report (for example, a 健康診断 result sheet). An AI service extracts food groups or lab values; the user checks and confirms them. Photos and voice clips are deleted right after processing. The app never explains what a lab value means.
- **Wellbeing:** a monthly WHO-5 questionnaire, shown only as a trend, with no cut-offs and no alerts. An always-visible "Need help?" button lists Japanese crisis lines.
- **Alcohol:** drinks are logged with pictures of local drinks (beer, sake, chuhai, shochu) and converted to grams of pure alcohol.
- **Sharing:** users can invite 1-5 family members or friends and choose, item by item, what they see.
- **Hosting:** backend planned in an EU data centre. AI processing in an EU or Japan region. Raw health samples stay on the phone. No advertising or third-party analytics SDKs.
- **Payments:** Apple App Store and Google Play in-app purchase. Individual plan $5/month or $39/year; family plan $8/month or $59/year (up to 5 people, including the payer); first month free as the app store's own 1-month free trial, which renews into the paid plan unless cancelled. Yen prices set by the stores.
- **Company:** the legal entity is not yet decided and will likely be outside Japan. We have no office in Japan.

---

## 2. Questions

### APPI

1. **Special care-required information.** Which of our data items are "special care-required personal information" (要配慮個人情報) under the APPI **(verify: we assume lab values, health check results and possibly mood and smoking data)**? Are step counts, sleep and alcohol logs ordinary personal information? Does it matter that the user enters the data themselves?
2. **Prior consent.** What form of prior consent is required to acquire special care-required information through an app (tap on a consent screen, checkbox, separate screen)? Is our plan of separate consents per purpose (scoring, Health access, AI logging, buddy sharing, product improvement, marketing) adequate? Do purposes of use need to be stated in a specific way?
3. **Extraterritorial reach.** As a foreign company with no presence in Japan offering an app to Japanese users, which APPI duties apply to us, and do we need a representative or contact point in Japan **(verify)**?
4. **Buddy sharing.** Is showing a user's progress to buddies they invited a "provision to a third party" that needs consent under the APPI? Is our per-item consent enough?

### Transfers abroad

5. **EU-hosted backend.** Can we rely on the EU-Japan mutual adequacy arrangement (the EU/EEA being a designated country under APPI Art. 28 **(verify article number)**) to store Japanese users' data in the EU without separate transfer consent? What information about the destination country must we still give users? Does the answer change for the UK?
6. **AI and other vendors.** If an AI vendor or a crash-reporting processor is based in the US but processes in an EU or Japan region, is that a transfer to the US? What contract terms or disclosures are needed for an "entrustment" (委託) to a foreign processor?

### Medical-device status

7. **PMD Act / SaMD.** Under the PMD Act and MHLW guidance on whether programs are medical devices (プログラムの医療機器該当性に関するガイドライン **(verify current version)**), could any of these be a program medical device: (a) the habits score, (b) health numbers scored on "measured recently" plus the user's own target-range answer, (c) AI import of lab values with confirmation and no interpretation, (d) the WHO-5 trend, (e) the quit-smoking plan? Please see the attached [intended-purpose memo](intended-purpose.md). Would you recommend a pre-consultation with PMDA or the prefecture (verify which route applies)?
8. **Advertising and wording.** Which rules limit our store listing and ads (PMD Act advertising rules for unapproved devices, Act against Unjustifiable Premiums and Misleading Representations, Health Promotion Act on exaggerated health claims **(verify)**)? Please review our wording list in [compliance.md section 2.3](compliance.md), and Japanese translations of "habits score", "linked to a longer, healthier life" and "quit plan" (禁煙プラン).
9. **Alcohol guideline and wording.** We plan to base alcohol scoring and wording on MHLW's 2024 drinking guideline (健康に配慮した飲酒に関するガイドライン), using grams of pure alcohol. Can the app cite this guideline and show the user's weekly grams against it without being a medical claim? Is there any rule on alcohol-related content or on depicting alcohol brands?

### Consumer and subscriptions

10. **Specified Commercial Transactions Act.** What must the final confirmation screen show for a subscription with a first month free (price, billing period, automatic renewal, when charging starts, how to cancel), under the 2022 rules on final confirmation screens **(verify article)**? Does the store's own purchase sheet satisfy this, or must our paywall show it too? Do we need a 特定商取引法に基づく表記 page, and what must it list for a foreign company?

### Breach and other rules

11. **Breach reporting.** For a leak of special care-required information, what are the deadlines and content for the preliminary and final reports to the Personal Information Protection Commission and the notice to users **(verify: we understand a prompt preliminary report, a final report within 30 days, and that any leak of special care-required data must be reported regardless of number)**?
12. **Other rules.** Does the Telecommunications Business Act rule on external transmission of user information (外部送信規律) apply to our app, given we use crash reporting but no advertising SDKs? Are there other rules we should know (for example on health-check data, 18+ age gates, or the age at which users can consent alone)?

---

## 3. What we need back

1. **A short written opinion** answering each question, with the provisions and guidelines you rely on, and where practice differs from the text.
2. **Priority answers first:** the PMD Act position (question 7) and the EU hosting position (question 5), since they affect product design.
3. **A review of our Japanese wording** for the score, health numbers, quit plan and alcohol screens (we can send screens and copy).
4. **A list of documents** we need: privacy policy in Japanese, terms, consent texts, 特定商取引法 page, breach plan.
5. **Timeline and cost estimate:** fixed fee or capped estimate for the opinion, and separately for drafting or reviewing Japanese documents.
