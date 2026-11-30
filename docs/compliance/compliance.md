# To-the-100: privacy, legal and safety requirements

| | |
|---|---|
| Status | Draft 0.1, for review by local counsel and the clinical advisors |
| Last updated | 1 December 2026 (3.3 and 11: [version scheme and lawyer pack](version-scheme-and-lawyer-pack-2026-12-01.md): health-consent version scheme OK with changes, K5 Smoke-free method wording, health-off dialog, lawyer questions on withdrawal, MHMDA and the Azerbaijan form, send-this-week cover note). 1 December 2026 (2.2, 3.3, 6.3: [F8 and consent answers](f8-and-consent-answers-2026-12-01.md): area detail F1-F3, F5, F6, F8, K5; consent rows sync without health consent; health-consent version floor). 30 November 2026 (3.3 [consent ruling](consent-ruling-2026-11-30.md): test versions, explicit consent per market, consent order; 3.3 AI reading consent row, versioning rule and placeholders; 5 vendor requirements; 7 WHO-5 translations, Dr. Fatima). 29 November 2026 (sections 4, 6.1, 8 and 11: see [crisis and paywall review](crisis-and-paywall-review.md), sections 1-6) |
| Related | [PRD section 12](../product/prd.md), [scoring spec](../scoring/scoring-spec.md), [design foundations](../design/README.md), [clinical and regulatory review](../research/expert-reviews/clinical-regulatory.md) |

**This is not legal advice.** It turns the research and expert reviews into concrete requirements for the team. Items marked **(verify)** must be confirmed by a qualified lawyer in that market before launch. Laws change; review this document every 6 months.

## 1. Scope

- **Product:** To-the-100 mobile app (iOS and Android), its backend, AI processing, and the public method page.
- **Markets at launch:** Azerbaijan (Azerbaijani), Japan (Japanese), English worldwide, which in practice includes users in the EU, the UK and the US.
- **Users:** adults 18 and over.
- **Data:** health and lifestyle data (steps, sleep, food, alcohol, tobacco, mood, weight, blood pressure, lab values), photos and voice clips (processed then deleted), account and payment status.

## 2. Positioning: a wellness app, not a medical device

The app must stay outside medical-device rules in every market. That depends on what the app **does** and **says**, not on a disclaimer.

### 2.1 Rules by market

| Market | Rule | What would make the app a medical device |
|---|---|---|
| EU | Medical Device Regulation (MDR) 2017/745; software guidance MDCG 2019-11 Rev.1, Rule 11 | Software intended to diagnose, predict or monitor disease, or to interpret an individual's clinical values (for example flagging blood pressure as hypertensive) |
| UK | UK MDR 2002 (MHRA) | Same principle as the EU |
| Japan | PMD Act; software as a medical device (SaMD) guidance from MHLW / PMDA **(verify)** | Programs intended to diagnose, treat or prevent disease, including disease-risk assessment of the individual |
| US | FDA General Wellness guidance (updated January 2026) | Naming diseases, clinical thresholds, flagging values as abnormal, prompting specific clinical action |
| Azerbaijan | Ministry of Health rules on medical products **(verify)** | To confirm with local counsel; Eurasian Economic Union device rules do not apply (Azerbaijan is not a member) |

### 2.2 Product rules that keep the app in the wellness lane

1. **No app-computed medical ranges.** Health numbers are scored on "measured in the last 12 months" plus the user's own answer about their doctor's target range ([scoring spec 6.5](../scoring/scoring-spec.md)).
2. **Lab reports are import only.** AI extracts values, units and dates; the user confirms; the app never explains what a value means medically.
3. **No disease prediction or lifespan prediction.** The score is "a habits score, not a medical test". No "biological age", "heart age", "years added" or risk percentages.
4. **WHO-5 is a continuous trend with no cut-offs.** It never labels mood, never triggers alerts, never opens the crisis screen.
5. **No emotion recognition.** Mood comes only from the user's own taps; voice is used for content, never tone (also required by the EU AI Act, section 5).
6. **No treatment claims.** The quit plan is "quit plan" and "smoke-free days", never "treatment", "therapy" or "cure".
7. **No diagnosis-based personalisation** in Version 1 (for example, users who report diabetes are not scored on blood sugar).

### 2.3 Wording rules (apply to app, store listing, website, ads)

| Allowed | Not allowed |
|---|---|
| "Habits linked to a longer, healthier life" | "Predicts how long you'll live", "+X years" |
| "In the target range your doctor gave you" (user's answer) | "Your blood pressure is high / normal / abnormal" |
| "Lower mood this week" | "You may be depressed", "anxiety risk" |
| "Talk to your doctor if you have questions" | "You need to see a doctor about this result" |
| "Quit plan", "smoke-free days" | "Treat nicotine addiction" |
| "Based on published research" | "Clinically proven", "medical grade" |
| "Research: Strong / Moderate / Early" | "Research: Good" (clashes with the level word) |
| "The score's weekly line" (alcohol, method page only) | "Safe limit", "within limits", "moderate drinking" |

Every new screen, notification, store text and ad is checked against this table before release (owner: product lead; second check: clinical advisor for anything health-related).

## 3. Data protection

### 3.1 Laws that apply

| Market | Law | Key points for To-the-100 |
|---|---|---|
| EU / EEA | GDPR | Health data is special-category data (Art. 9): needs explicit consent; DPIA required; likely needs a Data Protection Officer (large-scale special-category processing, Art. 37) **(verify)**; EU representative needed if the company is not established in the EU (Art. 27) |
| UK | UK GDPR and Data Protection Act 2018 | Same principles; UK representative if not established in the UK **(verify)** |
| Japan | Act on the Protection of Personal Information (APPI) | Health data is "special care-required personal information": collection needs prior consent; transfers abroad need consent or equivalent safeguards (EU-Japan mutual adequacy helps if data is in the EU); mandatory breach reporting to the PPC and users for sensitive data **(verify)** |
| Azerbaijan | Law on Personal Data (2010, amended) | Consent for processing; special rules for sensitive data; possible requirement to keep personal data of Azerbaijani citizens in information systems located in Azerbaijan **(verify: this decides where Azerbaijani users' data can be hosted)** |
| US (English users) | FTC Act Section 5; FTC Health Breach Notification Rule (2024 amendments); state laws such as Washington My Health My Data Act and California CCPA/CPRA | Unauthorised sharing of health data counts as a breach; no sharing with ad or analytics SDKs; consumer health data needs separate consent and a separate health privacy policy in Washington; HIPAA normally does not apply |

### 3.2 Roles and documents

| Item | Requirement | Owner |
|---|---|---|
| Legal entity and controller | Decide which company is the data controller and where it is registered | Founder |
| Privacy policy | Plain language, per market; includes a consumer health data policy for US users | Founder + counsel |
| Record of processing (ROPA) | List of all processing activities (GDPR Art. 30) | Founder |
| DPIA | Before launch; covers health data, AI processing, buddy sharing, profiling into a score | Founder + DPO |
| DPO | Appoint (external is fine) if required | Founder |
| EU / UK representatives | Appoint if the company is outside the EU / UK | Founder |
| Processor agreements (DPAs) | With every processor: hosting (for example Supabase, EU region), AI vendor, email, crash reporting, payments | Tech lead |
| Transfer safeguards | Standard contractual clauses where data leaves the EU or Japan to a country without adequacy; transfer impact assessment | Counsel |

### 3.3 Consent matrix

Each purpose has its own consent, shown when first needed, and each can be withdrawn in Me → Privacy at any time.

| Purpose | When asked | Legal basis | Required for the app to work? |
|---|---|---|---|
| Account and subscription | Sign-in | Contract | Yes |
| Processing health and lifestyle data to calculate the score | Onboarding screen 3 | Explicit consent (GDPR Art. 9(2)(a)); prior consent (APPI) | Yes for scoring; the app explains what still works without it |
| Reading Apple Health / Health Connect | Onboarding screen 3 (system dialog) | Same consent + platform permission | No |
| AI reading (`ai_logging`): meal and drink photos (camera or gallery), voice, text typed for reading (only if [snap-confirm open question 4](../design/snap-confirm.md#13-open-questions) sends it) and lab report photos or files | On the user's first tap of any AI feature, before capture and before the camera or microphone prompt; never in onboarding or unprompted ([snap-confirm 15](../design/snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026)) | Explicit consent (GDPR Art. 9(2)(a)), naming the AI vendor and region; prior consent (APPI), plus transfer consent or safeguards if the vendor processes outside Japan and the EU **(verify)**; needs the health-data consent too | No. "No" opens the tap route ("Choose foods instead", "Type the numbers instead"); nothing else changes |
| Buddy sharing | Per item, when joining a buddy | Explicit consent per data item | No |
| Product improvement using pseudonymised data | Separate toggle, off by default | Consent | No |
| Marketing emails | Separate toggle, off by default | Consent | No |
| Research use of data | Not in Version 1 | — | — |

Rules: no pre-ticked boxes; no bundling into terms; consent text versioned and stored with a timestamp; withdrawing consent stops processing and offers deletion.

**Versioning (all purposes; first applied to AI reading, [snap-confirm 15.5](../design/snap-confirm.md#155-versioning)):** `consent_version` = `{major}.{minor}-{language}` (for example `1.0-az`); the three languages of one version share the number; every version's full text is kept in the repository. A **major** change (new or replaced processor, new region, new kind of data, new use, retention or training change) asks again at the next use of that feature; a **minor** change (wording that keeps the meaning) doesn't. The server refuses processing when the latest grant is older than the required major version. A declined consent is stored as `granted = false`; closing the screen stores nothing. Turning a consent back on always shows the consent text again, never a bare toggle.

**Consent ruling, 30 Nov 2026 ([full text](consent-ruling-2026-11-30.md)):** test builds record AI consent as `0.1-{lang}` (not `0.x-test`); major 0 is accepted only with `AI_ALLOW_FAKE_VENDOR=1`, never on production. A statement plus "Agree and continue" counts as explicit consent in the EU, UK, Japan and the US only when the agreement line stays visible right above the button; Azerbaijan uses the T4 checkbox until counsel answers. The health-data consent comes before the AI consent (decision 44), and withdrawing the health-data consent also turns AI reading off.

**Consent sync and version floor, 1 Dec 2026 ([full text](f8-and-consent-answers-2026-12-01.md)):** a phone without the health-data consent may push its `consents` rows only (grants and refusals; no pulls, no other tables), so withdrawals reach the server. The health-data consent is asked again, before any further health processing or sync, when the data, purpose, processor, storage or transfer country, retention or controller changes, when counsel rules an old way of asking invalid in a market, or when a test-build grant reaches production; never for wording-only changes. The floor is set per market on the server.

**Health-consent versions, 1 Dec 2026 ([full text](version-scheme-and-lawyer-pack-2026-12-01.md)):** the versioning rule above applies to health with three differences:
- The suffix is the **market** for health (`1.0-eu`, `1.0-jp`) and the language for AI reading. Health rows also store the language of the text shown.
- A health major asks again **before any further health processing or sync**, not at the next use of a feature.
- Dated health versions (`YYYY-MM-DD-{market}`) count as major 0, so the first real text is `1.0-{market}`.

Floors are checked on the server and on the phone, and they fail closed: a missing floor, an unknown market or a market mismatch means "below the floor". Floor changes are audited.

Withdrawing the health-data consent must offer deletion of saved health information. Before any health data syncs to a server, counsel decides what happens to server copies **(verify: EU Q28, Japan Q23, Azerbaijan Q17)**.

**AI reading consent placeholders:** `{AI_VENDOR_NAME}`, `{AI_VENDOR_ADDRESS}`, `{AI_REGION}` stay until the vendor is chosen and its DPA signed (checklist 5 and 9). The screen is never shown to real users with a placeholder; the sentence "Neither we nor {AI_VENDOR_NAME} keep it, and it is never used to train AI" is used only if the contract gives zero retention (including abuse-monitoring logs) and no training **(verify against the signed DPA)**.

### 3.4 Data inventory and retention

| Data | Source | Stored where | Synced to server | Retention |
|---|---|---|---|---|
| Raw Health samples (steps, sleep, heart data) | HealthKit / Health Connect | Phone only (encrypted database) | No | Phone only; deleted with the app or account |
| Daily totals and pillar results | Calculated on phone | Phone + EU backend | Yes | While the account exists; deleted within 30 days of account deletion |
| Check-in answers | User | Phone + EU backend | Yes | Same as above |
| Health numbers and lab values | User / lab import | Phone + EU backend | Yes | Same as above |
| Photos of meals and lab reports | User | Temporary processing only | Sent to AI vendor for extraction | Deleted immediately after extraction (target under 1 minute); lab file kept only if the user chooses encrypted storage |
| Voice clips | User | Temporary processing only | Sent to AI vendor for transcription | Deleted immediately after extraction |
| Transcripts and AI results | AI vendor | Phone + EU backend (confirmed result only) | Yes | Same as account |
| Account (email or Apple/Google ID) | Sign-in | EU backend | Yes | Until deletion |
| Subscription status | App stores | EU backend | Yes | As required for accounting (verify per market) |
| AI log counts (date, kind, plan, succeeded or failed; no content) | Server, per AI read | EU backend (`private.ai_log_attempts`) | Server only | 35 days, then purged (team decision, Kataoka, 29 Nov 2026; Dr. Fatima adds it to the privacy policy); in export and deletion |
| Crash logs | App | Processor (EU region) | Yes | 90 days; no health content |
| Product metrics | App | Own database, pseudonymised | Yes | 13 months; neutral event names only |

Hosting for Azerbaijani users depends on the localisation check in 3.1.

### 3.5 User rights

In-app: export my data (machine-readable), delete my account (two-step, completes within 30 days, including backups), withdraw each consent, correct profile data. By email: access, objection and complaint routes per market. Response within 30 days (GDPR) and per APPI timelines.

### 3.6 Technical and organisational measures

- Encryption in transit (TLS 1.2+) and at rest; encrypted local database excluded from iCloud and Android backups.
- No health data in iCloud (Apple guideline 5.1.3).
- Least-privilege access to the backend; access logs; two-factor authentication for all admin accounts.
- **No third-party advertising or analytics SDKs** in the app. Product metrics come from the app's own database with neutral event names (no "quit_mode_opened", "drinks_logged").
- Crash reporting configured to strip screen content and user input.
- Regular dependency and security updates; a basic penetration test before launch.

### 3.7 Breach response

- Internal response plan with named owner.
- Notify: EU supervisory authority within 72 hours (GDPR Art. 33); Japan's Personal Information Protection Commission promptly for sensitive data **(verify timelines)**; US FTC and affected users under the Health Breach Notification Rule where applicable; Azerbaijan per local law **(verify)**.
- Notify affected users without undue delay in plain language.

## 4. App store requirements

### Apple
- HealthKit data never used for advertising, marketing or data mining; never sold; never stored in iCloud.
- Privacy policy link and accurate App Privacy "nutrition label".
- Account deletion inside the app (guideline 5.1.1(v)).
- Health measurement claims need disclosed methodology (guideline 1.4.1): link to the method page.
- Rewards or features never conditional on granting data permissions.
- Subscriptions use In-App Purchase; clear renewal terms.

### Google Play
- Health apps declaration and Health Connect data-type declaration, updated whenever data types change.
- Request only the Health Connect permissions used; background and history permissions only if needed. Never request calorie permissions (6.3).
- The Health Connect rationale screen must show the same privacy policy as the Play Console listing (Health Connect "Get started" guide): bundle the full policy, with the Health Connect section first ([review 4](crisis-and-paywall-review.md#4-health-connect-rationale-screen-permissions-33)). Draft section and the exact permission list: [privacy-policy-health-connect.md](privacy-policy-health-connect.md). Read permissions only; never `WRITE_*`, calorie, nutrition, background or history permissions.
- Data safety form accurate and consistent with the privacy policy.
- Account deletion in app and on a web link.
- Grace period and account hold on for subscriptions.

## 5. AI requirements

- **EU AI Act Art. 50 transparency:** label AI features clearly ("AI read this. Please check.") and in the privacy policy.
- **No emotion recognition** from voice, face or text (the AI Act bans it in workplaces and education, and the app does not need it anywhere).
- **Vendor requirements:** EU (or Japan) region processing, no training on our data, zero retention (the consent text promises it; anything else changes the text, [snap-confirm 15.2](../design/snap-confirm.md#152-the-screen-exact-english)), signed DPA. The vendor gets the content and the app language only: no name, email, account ID, score or Health data. A change of vendor or region is a new major version of the AI consent.
- **Output limits:** AI returns only fixed fields (food groups, drinks, activities, social moments, lab values); it never gives medical or nutrition advice and never computes ranges.
- **Prompt and input safety:** treat photo and voice content as data, not instructions; reject unexpected outputs.
- **Accuracy:** measured before launch (target in [PRD F4](../product/prd.md)) and re-checked after each model change.

## 6. Safety requirements

### 6.1 Mental health and crisis
- "Need help?" always visible in Mood and Me; works offline.
- Verified crisis lines per launch country (Azerbaijan, Japan, and major English-speaking countries), with the local emergency number as fallback. Reviewed every 3 months by the mental-health advisor.
- Crisis screen opens automatically only on explicit self-harm language in voice or text, never from a questionnaire score.
- Documented crisis-flow test cases, reviewed by the advisor before launch.
- Self-harm phrase matching runs **on the phone only**; no record of a match is kept anywhere. Miss and false-trigger rates are measured on a labelled test set, never on users' data ([need help 4](../design/need-help.md#4-automatic-opening-on-explicit-self-harm-language)).
- Countries without a verified list fall back to 112 and [Find A Helpline](https://findahelpline.com/). **Azerbaijan has no verified adult crisis line yet (desk check 29 Nov 2026)**; v1 shows 112, then "Talk to someone you trust", then the directory link, until a line passes the verification steps ([need help 5.1 and 5.2](../design/need-help.md#51-azerbaijan-in-v1-the-fallback-screen-exactly-dr-fatima-29-nov-2026); [review 2](crisis-and-paywall-review.md#2-crisis-lines-desk-check-29-nov-2026)). A line counts as verified only after two calls on different days by an Azerbaijani-speaking person named by the advisor, a current source or written confirmation, and the advisor's sign-off. Nobody test-calls emergency numbers.
- No breathing exercises, tips or questionnaires on the Need help screen.
- If an AI chat feature is added later (coming soon), it needs its own safety review and AI disclosure.

### 6.2 Physical safety
- PAR-Q+-style questions before any fitness test (fitness tests are coming soon).
- Activity suggestions stay moderate; no maximal-effort challenges.
- Pregnancy: not supported in Version 1; Body and Activity show a note for pregnant users **(design to confirm)**.

### 6.3 Eating disorders and weight
- "Hide weight numbers" option; no weight-loss streaks, challenges or badges.
- No calorie counts anywhere.
- "Limit foods" wording stays neutral; no "bad food" language.
- Users with a low BMI never see weight-loss suggestions, and get no Body food or activity idea when their BMI is in a band scored lower for being low (under 18.5; under 22 from age 65) ([F3](f8-and-consent-answers-2026-12-01.md)).
- Never shown: BMI, waist-to-height ratio, VO2 max values or percentiles, or a cardio-fitness class imported from Health.

### 6.4 Alcohol and smoking
- No messages that encourage drinking; non-drinkers are never asked why.
- Sober challenges carry a note that heavy drinkers should get medical advice before stopping suddenly (risk of withdrawal) **(advisor to confirm wording)**.
- Quit plan uses supportive language only; slips are not punished.

## 7. Questionnaire and content licensing

| Instrument | Use in Version 1 | Action |
|---|---|---|
| WHO-5 | Monthly wellbeing | WHO's 2024 version is CC BY-NC-SA 3.0 IGO (non-commercial), so a paid app needs WHO's written permission **(verify)**. Request drafted: [licence requests](licence-requests.md); fallback is to drop the 2 WHO-5 points. Translations (30 Nov 2026, [weekly review F1](../design/weekly-review.md#dr-fatimas-answers-f1-f8-30-nov-2026)): EN = WHO 2024 text; JA = WHO-5-J (Awata et al.), six answers; AZ = only an academic translation (Aliyev et al. 2024), so WHO-5 stays off in AZ until the authors' permission, the AZ answer labels and a native check are in hand. Every translation must be covered by WHO's permission **(verify)** |
| AUDIT-C | Onboarding for drinkers | The WHO AUDIT manual bars use "in conjunction with commercial purposes" **(verify)**. Request drafted: [licence requests](licence-requests.md); fallback is app-written drinking questions; keep wording exact if licensed |
| UCLA-3, LSNS-6 | Not used in v1 | Use only after written commercial permission |
| MEDAS | Not used as a validated tool | Our food questions are app-written; do not call them MEDAS |
| Purpose and social questions | App-written | Advisor review of wording |
| Food and drink icons, illustrations | Design | Own or properly licensed |
| Research citations on the method page | Public | Cite sources; quote under fair use only |

## 8. Consumer and subscription rules

- **Clear pricing:** price, billing period, renewal and how to cancel shown before purchase.
- **Free month:** the store's 1-month introductory free trial on individual and family plans (founder decision 26); it renews into a paid plan unless cancelled, so the terms block on the paywall states the first charge date and amount. Remind users 3 days before it ends ([notifications](../design/notifications.md)), in addition to the store's notices.
- **EU:** right of withdrawal rules for digital services and the information required before purchase **(verify)**; no dark patterns (no countdowns, no hidden cancel).
- **Japan:** Specified Commercial Transactions Act display requirements for subscriptions (price, period, cancellation on the final confirmation screen) **(verify)**.
- **US:** state automatic-renewal laws (for example California, amended by AB 2863 from 1 July 2025) require clear disclosure, express affirmative consent, an acknowledgement and easy online cancellation **(verify)**.
- **UK:** the DMCC Act subscription contracts regime (trial-end reminders, a cooling-off window after a trial converts, easy exit) is expected from January 2027 **(verify the commencement date)**. Questions: [EU, UK and US list](lawyer-questions-eu-uk-us.md).
- **Family plan:** each member keeps their own data private; the payer sees billing only. Up to 5 people including the payer; Apple Family Sharing off; a member who leaves keeps their data and returns to Free (founder decision 27).
- **Store rules:** the billed amount is the most prominent price (Apple 3.1.2 review practice); the yearly price isn't shown mainly as a monthly figure, and pricing terms are fully translated (Google Play subscriptions policy).
- **Who is the trader** for EU, UK and Japanese buyers (the store as seller or commissionaire, or us) decides who owes withdrawal information and the EU withdrawal function **(verify with counsel)**. Paywall checks and open questions: [review 3 and 5](crisis-and-paywall-review.md#3-paywall-price-display-rules).

## 9. Accessibility

- Target WCAG 2.2 AA for the app and the method page.
- The EU Accessibility Act (applies from 28 June 2025) may cover parts of the service such as consumer e-commerce flows **(verify)**.
- Design requirements are in [design foundations section 5](../design/README.md).

## 10. Advisors and governance

- **Two paid clinical advisors:** a physician (preventive medicine or cardiology) and a mental-health clinician. They sign off the scoring spec's provisional values, health wording, the crisis flow and safety notes before launch, and review changes after. Scope, hours, deliverables, budget and the one-sheet of proposed values: [advisor brief](advisor-brief.md).
- **Local counsel:** one review per launch market (Azerbaijan, Japan, EU/UK; US if marketing there).
- **Change control:** any change to scoring, health wording, data use or AI vendor goes through this checklist and is recorded in the [decisions log](../product/decisions-log.md).

## 11. Launch checklist

| # | Item | Owner | Status |
|---|---|---|---|
| 1 | Company and data controller decided | Founder | Open |
| 2 | Local counsel review: Azerbaijan (including data localisation), Japan (APPI, PMD Act), EU/UK. Question lists: [Azerbaijan](lawyer-questions-azerbaijan.md), [Japan](lawyer-questions-japan.md), [EU, UK and US](lawyer-questions-eu-uk-us.md); [intended-purpose memo](intended-purpose.md) to attach | Founder | Open. All three lists go out this week (decision 49) with the [cover note](version-scheme-and-lawyer-pack-2026-12-01.md#cover-note-the-founder-can-copy-this) (withdrawal, MHMDA and the Azerbaijan form added 1 Dec). Azerbaijan: 2-3 lawyers, one hired by 12 Dec 2026; their advice decides hosting (founder decision 30). Japan (incl. subscriptions, 29 Nov), EU/UK/US: questions drafted |
| 3 | Privacy policy per market, including US consumer health data policy | Founder + counsel | Open. "Health Connect data" section drafted ([privacy-policy-health-connect.md](privacy-policy-health-connect.md)); storage region, controller and contact are placeholders |
| 4 | DPIA, ROPA, DPO and EU/UK representatives as required | Founder | Open |
| 5 | DPAs signed with hosting, AI vendor and all processors | Tech lead | Open |
| 6 | Consent screens implemented per the matrix; consent records stored | Tech lead | Open |
| 7 | Export and deletion working end to end, including backups | Tech lead | Open |
| 8 | No third-party ad/analytics SDKs; event names reviewed | Tech lead | Open |
| 9 | AI vendor: region, no retention, no training, accuracy test passed | Tech lead | Open |
| 10 | All copy checked against the wording table | Product lead + clinical advisor | Open |
| 11 | Clinical advisors sign off scoring provisional values and crisis flow | Advisors | Open. Mental-health advisor budget approved (founder decision 38, 30 Nov 2026), candidates being shortlisted; crisis-flow sign-off (advisor brief D5) blocks beta. Physician advisor budget still open |
| 12 | Verified crisis-line lists for each launch country | Mental-health advisor | Open. Advisor and paid hours for the Azerbaijani line calls approved (decision 38). **Not a launch blocker for showing help:** until a line is verified, production builds show only the emergency number, "Talk to someone you trust" and the helpline directory ([need help 5.1](../design/need-help.md#51-azerbaijan-in-v1-the-fallback-screen-exactly-dr-fatima-29-nov-2026)). It is a beta blocker for the verified list itself (advisor brief D6) |
| 13 | Questionnaire licences confirmed (WHO-5, AUDIT-C) | Founder | Open (requests drafted: [licence requests](licence-requests.md)) |
| 14 | Apple and Google health declarations, privacy labels and data safety forms | Tech lead | Open |
| 15 | Subscription screens meet EU, Japan and US rules | Product lead + counsel | Open |
| 16 | Breach response plan written and tested | Founder | Open |
| 17 | Security review / penetration test | Tech lead | Open |
| 18 | Accessibility check (WCAG 2.2 AA) | Design lead | Open |
