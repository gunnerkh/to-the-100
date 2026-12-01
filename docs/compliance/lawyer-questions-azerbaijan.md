# Questions for Azerbaijani counsel: data protection and health law

| | |
|---|---|
| Status | Draft 0.1, for the founder to send to counsel |
| Prepared by | Dr. Fatima (clinical and compliance advisor) |
| Last updated | 1 December 2026 (questions 17-19: withdrawal and deletion, the checkbox consent form, asking again; "Anything we missed" is now 20). 28 November 2026 |
| Related | [Privacy, legal and safety requirements](compliance.md), [intended-purpose memo](intended-purpose.md), [Japan questions](lawyer-questions-japan.md) |

**This is not legal advice.** It is a list of questions for a qualified Azerbaijani lawyer. Items marked **(verify)** are our current understanding and may be wrong.

---

## 1. Product summary (can be sent as-is)

To-the-100 is a consumer wellness app for adults (18 and over) on iOS and Android. It gives users one "healthy habits" score out of 100, built from 11 areas such as activity, sleep, food, alcohol, smoking, mood, social life and a few health numbers. It is a habits score, not a medical test. It does not diagnose, predict disease or estimate lifespan.

- **Languages and markets:** Azerbaijani, Japanese and English (worldwide).
- **Data we collect:** steps, workouts and sleep (from Apple Health or Android Health Connect, with the user's permission); daily answers about mood, food groups and drinks; smoking status; weight and waist; optional blood pressure, blood sugar and cholesterol values. For these values we record only the date measured and the user's own answer to "Is this in the target range your doctor gave you?" The app never judges the number.
- **AI features:** the user can photograph a meal, say what they ate, or photograph a lab report. An AI service extracts food groups or lab values; the user checks and confirms them. Photos and voice clips are deleted right after processing. The app never explains what a lab value means.
- **Wellbeing questions:** a monthly WHO-5 wellbeing questionnaire, shown only as a trend. It has no cut-offs and triggers no alerts.
- **Safety:** an always-visible "Need help?" button with crisis phone lines for each country.
- **Sharing:** users can invite 1-5 family members or friends ("buddies") and choose, item by item, what they see.
- **Hosting:** backend planned in an EU data centre (for example, a cloud provider's EU region). Raw health samples stay on the phone. No advertising or third-party analytics SDKs.
- **Payments:** through Apple App Store and Google Play in-app purchase. Individual plan $5/month or $39/year; family plan $8/month or $59/year (up to 5 people, including the payer); first month free as the app store's own 1-month free trial, which renews into the paid plan unless cancelled.
- **Company:** the legal entity and data controller are not yet decided. The founder may set up the company in Azerbaijan or abroad. Please tell us if this choice changes your answers.

---

## 2. Questions

### Data localisation and registration

1. **Data localisation.** Does the Law on Personal Data (No. 998-IIIQ of 11 May 2010, as amended) require personal data of Azerbaijani citizens to be stored in information systems located in Azerbaijan **(verify the exact article)**? Does this apply to a foreign company with no presence in Azerbaijan that offers an app through the app stores? Does it change if the company is registered in Azerbaijan?
2. **What counts as "stored".** If localisation applies, is it enough to keep a primary copy in Azerbaijan and a secondary copy in the EU, or must all copies stay in Azerbaijan? Does data that stays only on the user's phone count as stored in Azerbaijan?
3. **Registration of the information system.** Must we register our information system or personal-data database with a state register or authority **(verify which body)**? What is the process, timeline and cost? Is registration needed before launch?
4. **Certification of protection measures.** Are there mandatory technical standards or certification for information systems holding sensitive personal data? Do we need a local security audit?

### Cross-border transfers

5. **Transfer to the EU.** May we transfer Azerbaijani users' data to a backend hosted in the EU? Is the EU (or specific EU states) treated as providing adequate protection **(verify whether a list exists)**? If not, is the user's explicit consent enough, and how must that consent be worded?
6. **AI processing abroad.** Meal photos, voice clips and lab report photos are sent to an AI service (EU or Japan region) for a few seconds and then deleted. Is this a cross-border transfer that needs separate consent or other safeguards?

### Lawful basis and consent

7. **Consent for health data.** Is health and lifestyle data "special category" (sensitive) data under Azerbaijani law? What form must consent take: in-app tap, written, electronic signature? Must it be in Azerbaijani? We plan separate consents for (a) scoring, (b) Apple Health / Health Connect, (c) AI photo and voice logging, (d) buddy sharing per item, (e) product improvement, (f) marketing. Is this enough, and is anything missing?
8. **Withdrawal and deletion.** What are the rules for withdrawing consent, deleting data and answering access requests (timelines, format)? Our plan: in-app deletion completed within 30 days, including backups.

### Medical-product status

9. **Medical product status.** Under Azerbaijani law (Ministry of Health rules on medical devices or medical products **(verify the applicable law)**), could any of these be treated as a medical product or medical service: (a) the habits score, (b) health numbers scored only on "measured recently" plus the user's own answer about their doctor's target, (c) AI import of lab values with user confirmation and no interpretation, (d) the WHO-5 trend, (e) the quit-smoking plan? Please see the attached [intended-purpose memo](intended-purpose.md).
10. **Health advertising.** Are there rules on health claims in apps, app store listings or ads (for example, a ban on certain words, or a need for approval of health information)? Is "habits linked to a longer, healthier life" acceptable wording?

### Breach, minors, consumers

11. **Breach notification.** Must we notify an authority or users after a data breach? To whom, within what time, and in what form **(verify)**?
12. **Minors.** The app is for adults 18 and over, with a self-declared age gate. Is a self-declared gate enough? What is the age at which a person can consent to processing of their own health data?
13. **Consumer and subscription rules.** Under the Law on Consumer Rights Protection **(verify)** and e-commerce rules, what must we show before purchase (price, renewal, cancellation)? Are there rules on free trials that turn into paid subscriptions, reminders, refunds, or a right of withdrawal for digital services? Must prices be shown in manat? Must terms be in Azerbaijani?

### Processors and documents

14. **Processor agreements.** What must a contract with a processor (cloud hosting, AI service, email, crash reporting) contain under Azerbaijani law? Are EU-style data processing agreements accepted, or is a local form needed? Must we appoint a local representative or responsible person?
15. **Documents to prepare.** Which documents should we have before launch: privacy policy (in Azerbaijani?), terms of use, consent texts, internal data-protection policy, register of processing, breach plan, registration filings? Can one privacy policy cover Azerbaijan, the EU and Japan, with a local annex?
### Consent form, withdrawal and asking again (added 1 Dec 2026)

17. **Withdrawal.** When a user withdraws the health-data consent in the app, we immediately stop scoring, reading Apple Health or Health Connect, AI reading and syncing health data. Only the consent record itself (purpose, version, yes or no, time) still reaches our server. (a) Must we then delete the health data already on our server without a request, or only when the user asks? Within what time? (b) May we keep the consent records as proof of consent and withdrawal? (c) Without the consent, the app keeps the user's own check-in answers (mood, drinks) on their phone only, never sent to us. Is that processing by us that needs consent?
18. **Our consent form for Azerbaijan.** Until you advise, Azerbaijani users see a checkbox form for both consents:
    - **Health data (onboarding):** three short points, a "Read more" layer (what data, where it is stored, for how long, the user's rights), then one unticked checkbox: "I agree that To-the-100 may process my health information to calculate my score". The primary button is "Connect Apple Health" or "Connect Health Connect", and the secondary is "Not now".
    - **AI reading (on first use):** a screen naming the AI service and its region, then one unticked checkbox: "I agree that To-the-100 sends my meal photos, voice recordings, text I type for reading and lab reports, which can show health information, to {AI service} to be read, as described above", then "Agree and continue".

    Consent counts only when the box is ticked and the primary button tapped. Tapping the button unticked shows "Tick the box to continue". A ticked box followed by the secondary button counts as declined. We store the version of the text, the language, the yes or no and the time. All texts are in Azerbaijani. (a) Is this valid consent for sensitive (health) data under the Law on Personal Data **(verify the article on the form of consent)**, or is written consent, an electronic document or an electronic signature (for example ASAN İmza) required? (b) If the checkbox isn't enough, what is the simplest valid form inside a mobile app? (c) Must the text be in Azerbaijani only, or may an Azerbaijani user choose English? (d) If you advise a different form, do consents already given with the checkbox stay valid for processing done before the change?
19. **When we must ask again.** We plan to ask for consent again, and stop processing until the user answers, when any of these change: the kind of data, purpose or use; a processor, storage country or transfer country; retention; the controller; you advise that an old way of asking no longer counts; or a test-build consent reaches production. We won't ask again for wording-only changes. Is anything missing or unnecessary under Azerbaijani law?
20. **Anything we missed.** Are there other laws we should know about (for example, on information, electronic commerce, telecommunications, or the Azerbaijani-language requirement for consumer products) **(verify)**?

---

## 3. What we need back

1. **A short written opinion** answering each question above, with the article numbers you rely on. Please flag where the law is unclear or where practice differs from the text.
2. **A clear answer on hosting:** can Azerbaijani users' data be hosted in the EU, yes or no, and under what conditions. This decides our architecture, so we need it first.
3. **A list of filings and documents** with who files, where, the timeline and any state fees.
4. **Timeline:** when you can deliver the hosting answer and the full opinion. We would like the hosting answer within 2 weeks if possible.
5. **Cost estimate:** a fixed fee or capped estimate for the opinion, and a separate estimate for drafting or reviewing the privacy policy, terms and consent texts in Azerbaijani.
6. **Conflicts check** and your engagement terms.
