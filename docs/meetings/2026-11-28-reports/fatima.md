## Dr. Fatima (clinical and compliance)

I'm Dr. Fatima. This is guidance, not legal or medical advice. Items marked [unverified] come from web searches and need checking by counsel or a clinician.

### Done and how good it is
- compliance.md 0.1 is a solid frame: wellness rules, a wording table, a consent matrix, a data inventory and an 18-item checklist. The scoring spec follows the founder's decisions (6.5 health numbers, WHO-5 with no cut-offs, unmeasured never becomes zero). Good enough to design against.
- Weak points: none of the 18 checklist items is started, there is no intended-purpose statement, and several "(verify)" items are really unknowns.

### Risks and gaps
1. **Hosting is blocked by Azerbaijan.** The law (998-IIIQ, 2010) may require local storage for some data, may limit transfers abroad (Art. 13) and requires registering the information system with the ministry [unverified, single law-firm source]. This decides the backend design, so it goes first.
2. **Questionnaire licences.** The WHO-5 PDF on WHO's site is CC BY-NC-SA 3.0 IGO, which means non-commercial use only [unverified]. A paid app may need WHO's written permission. AUDIT-C probably has the same issue. Our review said both were "free with attribution", which may be wrong.
3. **Crisis lines.** I found no verified adult crisis line in Azerbaijan; there is a youth line (510-66-36) [unverified] and 112 for emergencies. "English global" means every country needs coverage, so we need a scope rule and a fallback.
4. **Alcohol in Japan.** MHLW's 2024 guideline gives 40 g a day for men and 20 g for women as the level where lifestyle-disease risk rises, and says it is not a safe limit [unverified on the primary text]. Copying it would loosen our men's limit (280 g vs 140 g a week). My draft: keep the stricter defaults and use local drink pictures.
5. **Missing safety rules.** No question about heart-rate-lowering medication (it distorts watch VO2 max). No wording for the withdrawal warning. The pregnancy note is not designed. Lab import has no check on units (mmol/L vs mg/dL), which can give false reassurance.
6. **Diabetes question.** Asking it collects a diagnosis. A safer option is "Skip blood sugar scoring" with an optional "my doctor manages this", and no disease label stored.
7. There is no intended-purpose memo for MDR or the PMD Act. The review asked for one before build.

**Order of blockers:** (a) hosting and localisation; (b) intended purpose plus the wording table, which Halimat's copy depends on; (c) consent screens; (d) licences, before the WHO-5 and AUDIT-C screens; (e) the provisional values, before beta (they live in the config, so the build is not blocked); (f) crisis lines, before beta.

### My top 3 priorities for the next 2 weeks
1. **Lawyer question lists and an intended-purpose memo.**
   - Why: localisation decides hosting, and the memo backs every wording decision.
   - Done means: about 15 questions for Azerbaijan (localisation, registration, transfers, the health-data basis, medical-product status, breach rules), about 12 for Japan (APPI consent and transfers, PMD Act status of lab import, the Specified Commercial Transactions Act, breach timelines), and a 2-page memo. All sent as a pull request.
   - Effort: 3 days.
2. **Draft answers to the 10 open items, plus an advisor brief.**
   - Why: advisors sign off faster on a proposal with evidence than on a blank page.
   - Done means: one sheet with a proposed value, evidence, risk and an accept/change box for each item. Examples: FRIEND registry for VO2 max [to verify that it suits Japan]; keep the 65+ BMI bands (Winter 2014); waist-to-height 0.5; keep vaping at 3 of 13, close to the Life's Essential 8 value; regularity scored from wearables only; no push targets until an advisor gives them (active minutes only). Plus a scope-of-work brief for the two advisors.
   - Effort: 4-5 days.
3. **Licences and crisis lines.**
   - Why: these are launch blockers that take weeks to come back.
   - Done means: permission requests drafted for WHO-5 and AUDIT-C (founder signs), with a fallback of app-written items; and a crisis-line table for Azerbaijan, Japan, the UK, the US, Canada, Australia, Ireland and India, each with source, hours, language, date checked and the 112/119/911 fallback, for the mental-health advisor to verify.
   - Effort: 3 days.

### What I need (from the founder or a named teammate)
- **Founder:** hire an Azerbaijani lawyer within 2 weeks (hosting depends on it); name the controller entity; approve the advisor brief and budget; sign the licence requests.
- **Hirao:** a hosting design that can add an Azerbaijan region later, and the shortlist of AI vendors (region, retention, DPA).
- **Halimat:** a list of all health copy for checking against the wording table.
- **Seima:** Japanese and Azerbaijani terms for "target range", "standard drink" and the crisis text.
- **Gunduz:** unit and date checks on the lab-import confirm screen.
- **Kataoka:** put the blocker order into the roadmap.
