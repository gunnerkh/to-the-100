# To-the-100: privacy, legal and safety requirements

| | |
|---|---|
| Status | Draft 0.1, for review by local counsel and the clinical advisors |
| Last updated | 23 December 2026 ([rulings of 23 Dec](rulings-2026-12-23.md): 3.3, who is asked again when the AI consent text changes; 6.4, RF-146: "An alcohol-free day" and the safety note). 19 December 2026 (6.4, #425: Why your score moved, K1 scope, Q5 Smoke-free and Body lines, "no whole point" line counts skipped areas). 14 December 2026 ([rulings of 14 Dec](rulings-2026-12-14.md): 3.3 and 3.4, RF-100 FS1: a local "first score seen" mark (check-in day only, 7 days at most) is not an event, and `first_score_seen` is sent once after the account exists with both consents; counsel item EU/UK Q33, ePrivacy Art. 5(3), low risk; 3.3 item 1, RF-84: `pillar.smokeFree.why` changed, with the RF-83 condition; 6.4, RF-14: AZ/JA of the alcohol safety note checked (#325), JA 「相談してください」 is the one exception to G61; F7 #320: blood pressure `nameInSentence` OK; 11 row 11 updated). 12 December 2026 (6.4: alcohol safety note English signed with changes, physician to confirm, [rulings 5.5](self-harm-sheet-rulings-2026-12-04.md#55-sign-off-the-alcohol-safety-note-english-d4-english-rf-14-12-dec-2026), RF-14; 3.6: notifications show nothing about health on the lock screen; "Show details in notifications" changes nothing in Version 1, [notifications sign-off](../design/notifications.md#show-details-in-notifications-dr-fatimas-sign-off-12-dec-2026); F7 design strings signed, [health numbers ruling 11](health-numbers-ruling-2026-12-05.md#11-sign-off-design-h-strings-call-button-area-detail-lines-12-dec-2026)). 6 December 2026, review sprint (6.3: low-BMI guard on every focus path, RF-02; 3.4: product events 13 months confirmed, not pseudonymised, RF-18; other rulings in [review-sprint-rulings-2026-12-06.md](review-sprint-rulings-2026-12-06.md): RF-07, RF-05, RF-09, RF-27, RF-47). 4 December 2026, round 26 (3.4 voice row and 6.1: [self-harm sheet rulings SF1 and SF3](self-harm-sheet-rulings-2026-12-04.md): no AI request on a match; no audio or cloud speech without a safety review; onboarding "why" kept as typed). 2 December 2026 (2.3 and 6.4: [vape quit-plan ruling](vape-quit-plan-ruling-2026-12-02.md), founder decision 59: vapers keep 3 until the quit date, then the former-user ladder; any nicotine or tobacco use counts as a slip; 3-of-7 slips return a vaper to 3, not 0; vaper copy limits). 1 December 2026, Round 18 (3.3 and 3.4: [F15 round sign-offs](f15-consent-checklist.md#9-f15-round-sign-offs-1-dec-2026-round-18): Smoke-free lines after decision 54, account-delete copy changes, scoring 6.3 wording; 3.4 corrected, no raw Health samples stored; deletion records added; policy 0.3). 1 December 2026, later (3.3, 3.4, 3.5, 11: founder decisions 51, 53, 55; [F15 consent checklist](f15-consent-checklist.md); privacy policy Health Connect section 0.2). 1 December 2026 (3.3 and 11: [version scheme and lawyer pack](version-scheme-and-lawyer-pack-2026-12-01.md): health-consent version scheme OK with changes, K5 Smoke-free method wording, health-off dialog, lawyer questions on withdrawal, MHMDA and the Azerbaijan form, send-this-week cover note). 1 December 2026 (2.2, 3.3, 6.3: [F8 and consent answers](f8-and-consent-answers-2026-12-01.md): area detail F1-F3, F5, F6, F8, K5; consent rows sync without health consent; health-consent version floor). 30 November 2026 (3.3 [consent ruling](consent-ruling-2026-11-30.md): test versions, explicit consent per market, consent order; 3.3 AI reading consent row, versioning rule and placeholders; 5 vendor requirements; 7 WHO-5 translations, Dr. Fatima). 29 November 2026 (sections 4, 6.1, 8 and 11: see [crisis and paywall review](crisis-and-paywall-review.md), sections 1-6) |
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

**Health numbers (F7), ruling of 5 Dec 2026 ([full text](health-numbers-ruling-2026-12-05.md)):** V1 takes blood pressure (mmHg), HbA1c or fasting blood sugar, and LDL or non-HDL cholesterol, stored as entered with their unit. Entry bands block impossible values and ask the user to confirm unusual ones; the bands are never shown. A confirm sheet carries a neutral safety line (urgent only for blood pressure or sugar measured today), never a category. The value never affects the score. Everyone may leave blood sugar out of the score, with no reason or diagnosis stored. Lab photos use the existing AI-reading consent. **(Physician: bands and safety wording. Counsel: the safety line under MDR Rule 11 and the PMD Act, which must be added to the intended-purpose memo.)**

### 2.3 Wording rules (apply to app, store listing, website, ads)

| Allowed | Not allowed |
|---|---|
| "Habits linked to a longer, healthier life" | "Predicts how long you'll live", "+X years" |
| "In the target range your doctor gave you" (user's answer) | "Your blood pressure is high / normal / abnormal" |
| "Lower mood this week" | "You may be depressed", "anxiety risk" |
| "Talk to your doctor if you have questions" | "You need to see a doctor about this result" |
| "Quit plan", "smoke-free days" | "Treat nicotine addiction" |
| "A quit plan works for vaping too", "vape-free days" (for vapers) | "Vaping is safer / less harmful than smoking", "smoke-free days" for a vaper, recovery timelines for vaping ([vape quit-plan ruling 4](vape-quit-plan-ruling-2026-12-02.md#4-wording-limits-for-the-vaper-quit-plan-copy)) |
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
| Product improvement (product events with neutral names, linked to the account by user ID, not pseudonymised: [RF-18](review-sprint-rulings-2026-12-06.md#42-product-events-13-months-confirmed)) | Separate toggle, off by default; no screen asks for it in order to count something. The text includes "This can include whether you reached your first score in the last 7 days." ([RF-100 FS1](rulings-2026-12-14.md#1-rf-100-fs1-the-local-first-score-seen-mark)) | Consent | No |
| Marketing emails | Separate toggle, off by default | Consent | No |
| Research use of data | Not in Version 1 | — | — |

Rules: no pre-ticked boxes; no bundling into terms; consent text versioned and stored with a timestamp; withdrawing consent stops processing and offers deletion.

**Versioning (all purposes; first applied to AI reading, [snap-confirm 15.5](../design/snap-confirm.md#155-versioning)):** `consent_version` = `{major}.{minor}-{language}` (for example `1.0-az`); the three languages of one version share the number; every version's full text is kept in the repository. A **major** change (new or replaced processor, new region, new kind of data, new use, retention or training change) asks again at the next use of that feature; a **minor** change (wording that keeps the meaning) doesn't. The server refuses processing when the latest grant is older than the required major version. A declined consent is stored as `granted = false`; closing the screen stores nothing. Turning a consent back on always shows the consent text again, never a bare toggle. **AI consent, 23 Dec 2026 ([ruling](rulings-2026-12-23.md#1-ai-consent-who-is-asked-again)):** a text that only promises less is minor; the beta needs 1.0, which asks everyone once; lab photos or activities coming back is major.

**Consent ruling, 30 Nov 2026 ([full text](consent-ruling-2026-11-30.md)):** test builds record AI consent as `0.1-{lang}` (not `0.x-test`); major 0 is accepted only with `AI_ALLOW_FAKE_VENDOR=1`, never on production. A statement plus "Agree and continue" counts as explicit consent in the EU, UK, Japan and the US only when the agreement line stays visible right above the button; Azerbaijan uses the T4 checkbox until counsel answers. The health-data consent comes before the AI consent (decision 44), and withdrawing the health-data consent also turns AI reading off.

**Consent sync and version floor, 1 Dec 2026 ([full text](f8-and-consent-answers-2026-12-01.md)):** a phone without the health-data consent may push its `consents` rows only (grants and refusals; no pulls, no other tables), so withdrawals reach the server. The health-data consent is asked again, before any further health processing or sync, when the data, purpose, processor, storage or transfer country, retention or controller changes, when counsel rules an old way of asking invalid in a market, or when a test-build grant reaches production; never for wording-only changes. The floor is set per market on the server.

**Health-consent versions, 1 Dec 2026 ([full text](version-scheme-and-lawyer-pack-2026-12-01.md)):** the versioning rule above applies to health with three differences:
- The suffix is the **market** for health (`1.0-eu`, `1.0-jp`) and the language for AI reading. Health rows also store the language of the text shown.
- A health major asks again **before any further health processing or sync**, not at the next use of a feature.
- Dated health versions (`YYYY-MM-DD-{market}`) count as major 0, so the first real text is `1.0-{market}`.

Floors are checked on the server and on the phone, and they fail closed: a missing floor, an unknown market or a market mismatch means "below the floor". Floor changes are audited.

Withdrawing the health-data consent must offer deletion of saved health information. Before any health data syncs to a server, counsel decides what happens to server copies **(verify: EU Q28, Japan Q23, Azerbaijan Q17)**.

**Health-off, "Delete my health information" and the F15 plan: ruling of 1 Dec 2026 (Dr. Fatima).** Guidance, not legal or medical advice; **(verify)** items go to counsel. Decision 51 (founder, 1 Dec): turning the health consent off keeps the data on the phone, unused; erasing is a separate two-step action, built in F15. Copy: [other-screens, Health-off and deleting](../design/other-screens.md#health-off-and-deleting-health-information-decision-51-1-dec-2026); inventory rows 517, 538, 582, 586-597. Hirao's plan: [architecture 13.4](../architecture/architecture.md) and `docs/architecture/f15-privacy-and-account-plan.md` (branch `hirao-version-scheme-f15-plan`).

1. **Smoke-free "each year" (rows 517, 538).** Points rise in steps at 1, 5 and 15 years (scoring spec 6.3), so "each year" is inaccurate method disclosure (Apple 1.4.1). "Over the years" is also wrong for row 517, which everyone who quit sees, including people who quit 15 or more years ago. Approved: `pillar.smokeFree.risesEachYear` "Your points go up at 1, 5 and 15 years after quitting. Nothing else to add here."; `pillar.smokeFree.why` "Being smoke-free is the habit most strongly linked to a longer, healthier life. After quitting, the points go up at 1, 5 and 15 years." Both follow the `smokeFree` config bands (HW). Row 523 stays as approved earlier (it is for current smokers, looking forward). **Changed 14 Dec 2026 (RF-84, [rulings 14 Dec, 2](rulings-2026-12-14.md#2-rf-84-pillarsmokefreewhy-a-change-to-my-1-dec-ruling)):** `pillar.smokeFree.why` is now "Not smoking is one of the habits most strongly linked to a longer, healthier life. Vapes count here too. After quitting, the points go up at 1, 5 and 15 years." The area also scores vapes, and "most strongly" now applies only to not smoking (as my 29 Nov note allows). If oral nicotine is scored (RF-83), the second sentence becomes "Vapes and nicotine pouches count here too." and comes back to me. `risesEachYear` is unchanged.
2. **Interim health-off body (row 582).** "To delete everything, use Delete my account" is removed: that row doesn't exist until F15, and a dialog must not point to a missing route. "Delete the app" is not an acceptable substitute (backups, kept sign-in, not "in Me"). Until F15 the body ends "You can turn this back on in Me." This is acceptable **only for internal builds** (decision 42). Gate: both delete rows ship together in F15, `bodyWithDelete` (row 586, approved) replaces `body`, and only then may a build reach anyone outside the team. Withdrawal must offer deletion (this section) and onboarding screen 3 promises "You can delete everything at any time"; without F15 neither is true.
3. **Profile on "Delete my health information" (also Hirao's question 3 / F15 question 1).** Deleted: **wheelchair use** (a disability, so health data: GDPR Art. 4(15) and 9; APPI special-care-required personal information **(verify)**; Azerbaijan special-category data **(verify, Q17)**), the onboarding **main focus** and the **"stay healthy for"** answers including free text or voice ("Quit smoking", "Drink less" and free text can reveal health facts). Kept: **birth year, sex, height and typical day** (ordinary personal data; height alone reveals no health status, and the waist and weight that would make it so are deleted). The screen names exactly what stays. The wheelchair answer goes back to unanswered, never "No": Activity asks again before it scores steps.
4. **The `me.privacy.deleteHealth.*` copy.** Approved for the phone-only beta, with changes: `deleted.numbers` adds lab reports; new `deleted.wheelchair` and `deleted.focusAndWhy`; `kept.account` says "paid plan" (not confused with the quit plan); `kept.profile` names the fields; `kept.choices` says "We keep it to show we followed your choices." instead of claiming a legal duty not yet confirmed per market; `restartLine` says Health copying resumes "from today on" (Hirao's `healthImportSince`; no re-import of past days, which I support: re-importing would undo what the user asked for). Accuracy conditions for the build:
   - consent rows are kept (Art. 7(1) proof of consent and withdrawal; Art. 17(3)(e) legal claims); they hold purpose, version, language, time and decision only, never health content;
   - Apple Health and Health Connect are never written to by the delete; if the app ever writes to them, `kept.healthApp` must say those entries stay there and where to delete them;
   - all deletes run in one SQLite transaction (so "nothing was changed" in the failed state is true), then WAL checkpoint and `VACUUM` (Hirao 5.2), and the in-memory stores, caches and scheduled notifications that hold health content are cleared; files outside SQLite are deleted after commit with a retry flag (Version 1 keeps no lab report files, decision 67; this applies to any temporary file left by an unfinished read). If `VACUUM` fails, for example on a full disk, the delete still counts as done and compacting is tried again at each app start; until it succeeds, deleted rows can remain in free pages of the encrypted database file, where the app can't show them (RF-184, 25 Dec 2026);
   - the local database stays excluded from iCloud and Android backups (3.6); otherwise "deleted from this phone" isn't true;
   - `events` keep only neutral names; any event that reveals a health fact is deleted too or renamed.
   Alignment: GDPR Art. 17(1)(a) and (b) (erasure on request and after withdrawal), Art. 12(2) (make rights easy), Art. 5(1)(c) (minimisation); APPI request to stop using or delete (Art. 35 after the 2022 amendments; article number **verify**); Azerbaijan Law on Personal Data, the subject's right to have data destroyed (article **verify**, Q17). No health claims in the copy.
5. **Hirao's question 1: pushing `user_settings` (consent market) without the health consent.** **Yes**, on conditions. The market is needed to check and prove consent (C3, Art. 7(1)) and is not health data. Conditions: the row carries only `consent_market` plus sync columns; a test allow-lists those columns, so nothing health-related (or the hide-weight flag) can ride along later without a new ruling; it is in export and account deletion (as designed); it is kept by "Delete my health information".
6. **Hirao's question 2: UK and US markets.** **Give them their own markets now, `uk` and `us`, before any `1.0` text is written.** UK GDPR and the Data (Use and Access) Act 2025 can diverge from the EU, and EU list Q31 could force a UK-only change; in the US, Washington's My Health My Data Act needs its own consent to collect and to share, plus a consumer health data privacy policy, and other states (Nevada, Connecticut, California sensitive data) add duties **(verify: EU/UK/US list Q27, Q30, Q31)**. Their first texts can match `ww` word for word; separate floors are the point. `ww` stays the fallback for every other country. EEA countries outside the EU (Norway, Iceland, Liechtenstein) use `eu`; Switzerland uses `eu` until counsel says otherwise **(verify)**.
7. **Hirao's question 4: deleting server copies at once.** **Confirmed: hard delete at once, whatever counsel says on Q28.** Q28 is about what we must do after a *withdrawal*; this is an explicit *erasure request*, and no retention basis covers health logs held on consent (none of the Art. 17(3) exceptions applies). Conditions: backups expire within 30 days and a restore replays erasures (the epoch and `erased_at` survive a restore, or a restore runbook re-runs them) before the data is used; the epoch row keeps no content and goes with the account; nothing health-related sits with processors (crash logs, analytics; AI vendor per its DPA); copies shown to buddies stop at once; offline requests set `healthErasePending` and nothing syncs until the server erase succeeds (Hirao E2).
8. **Before any hosted backend.** Health-off rows 582/586 add a server line after counsel answers Q28 (version scheme section 4). Delete copy changes from "from this phone": proposed `intro` "This deletes your health information from this phone, your other phones and our server. Your account stays, so you can keep using the app."; `confirmBody` "It's deleted straight away. Backup copies are removed within 30 days. This can't be undone." (Step 2 text replaced on 23 December 2026 by RF-162: "It's deleted from this phone and our servers straight away. Backup copies are removed within 30 days. This can't be undone." RF-162 also adds a note about other phones after the intro.) The offline state needs copy (Halimat). Not to ship until the server erase, the epoch and the backup rule are built and tested.

**F15 consent checklist and policy update, 1 Dec 2026 (Dr. Fatima; founder decisions 51, 53, 55).** Guidance, not legal advice. Full list: [f15-consent-checklist.md](f15-consent-checklist.md), which Sulaman's screens and Gunduz's server erase and `delete-account` must meet; I review the built screens against it.
1. **Decision 53 confirms item 4:** after "Delete my health information", past Health days are never re-imported; new days come in while health is on. `healthImportSince` = the moment of deletion (not midnight); it survives health off and on, re-consent and updates; follower phones use no earlier than the server's `erased_at`; **a new phone or signing in again must read `erased_at` before its first Health read** (gap in the F15 plan; Hirao and Gunduz). `restartLine` should say "from now on", not "from today on" (Halimat, Seima).
2. **Decision 55:** every "Turn it on" opens the health consent at the current version and market form; nothing (scoring, Health read, sync, the Health permission prompt) happens before agreement; closing stores nothing; AI reading stays off.
3. **Account deletion:** live server data at once, backups within 30 days; RevenueCat and the sign-in record are retried hourly until done; a failed Apple revoke is closed by a person only after the data and sign-in record are deleted, and never recorded as revoked; then the phone wipe; consent rows go with the account in v1 until counsel answers (checklist L3); Google Play also needs a web deletion link **(verify)**.
4. **Privacy policy, Health Connect section 0.2:** "How to stop and delete" now covers turning off (kept, unused), turning back on (agreement again), deleting health information (two steps, kept consent record), no re-import, and account deletion. Server wording waits on placeholders tied to counsel (EU Q28, Japan Q23, Azerbaijan Q17) and the G3 build gate.
5. **Lawyer pack additions** (checklist section 7, L1-L7): partial deletion, keeping consent records after a health delete and after account deletion, 30-day backups, crash logs, the confirm wording, MHMDA deletion and processor notice. **Added 3 Dec 2026, L8-L11:** the privacy-policy line for the deletion receipt, deleted items left out of both exports, deletion-request rows left out of Export, and the support process for deleting an account by email.

**F15 round sign-offs, 1 Dec 2026 (Round 18, Dr. Fatima; [full text](f15-consent-checklist.md#9-f15-round-sign-offs-1-dec-2026-round-18)).** Guidance, not legal advice.
1. **Decision 54, Smoke-free:** approved `pointsFromQuit` "Points start the day after your quit date and rise over the years after." and `scoreInfo.smokeFreeQuit` "For people who smoke, this area counts 0 points until the day after their quit date. From then it gives part of the points, with more after 1, 5 and 15 years." (keeps the K5 condition true), plus `quitDayOne` and `pointsStartTomorrow`. Scoring spec 6.3 wording accepted for Hirao: 0 up to and including the quit date; "quit less than 1 year" from the next check-in day (04:00).
2. **Account-delete copy:** changes required before it ships: lists of what's deleted and what stays on step 1; phone-only and server variants (the draft `confirmBody` "deleted straight away" without the 30-day backup sentence is not acceptable); no "other phones" until checklist A13; store notice not tied to the phone's platform; a separate state when the result is unknown (A14).
3. **Privacy policy 0.3:** server erase and `delete-account` built (#113), hosted wording still **pending a real-server test**; "detailed records" corrected (3.4).

**AI reading consent placeholders:** `{AI_VENDOR_NAME}`, `{AI_VENDOR_ADDRESS}`, `{AI_REGION}` stay until the vendor is chosen and its DPA signed (checklist 5 and 9). The screen is never shown to real users with a placeholder; the sentence "Neither we nor {AI_VENDOR_NAME} keep it, and it is never used to train AI" is used only if the contract gives zero retention (including abuse-monitoring logs) and no training **(verify against the signed DPA)**.

### 3.4 Data inventory and retention

| Data | Source | Stored where | Synced to server | Retention |
|---|---|---|---|---|
| Individual Health samples (steps, sleep sessions and the other types read) | HealthKit / Health Connect | **Not stored** by us, on the phone or the server: read when needed and reduced in memory to day values (F15 plan 4; corrected 1 Dec 2026, Hirao). We never read heart data | No | Stay in Apple Health / Health Connect |
| Sleep times the user confirms in the check-in (`checkins.sleep_start`, `sleep_end`; RF-210 part S, 27 Dec 2026) | User. Asked only when Apple Health or Health Connect has no sleep for that night; the suggested times are fixed (23:30 to 07:00), not read from Health. A suggestion worked out from Health data needs Dr. Fatima's review first | Phone + EU backend. While the person is signed out or health information is off, new or changed times that haven't been sent stay on the phone; copies already in the account stay there, unused while health information is off, until deleted **(counsel: EU Q28, Japan Q23, Azerbaijan Q17)** | Yes, only confirmed times, only with a valid health agreement | Until the user deletes their health information or their account; turning health off keeps them, unused (decision 51). **Delete my health information:** this phone at once; our servers at once when the phone is signed in and online, otherwise the next time the app is open on this phone, signed in and online; other phones the next time the app is opened there, signed in and online, with two exceptions (L6): entries made on a phone that wasn't signed in when the delete ran, or that had just signed in and hadn't reached our server yet, stay on that phone. When it connects, they go to the account only if the latest answer to the health agreement is a valid yes; the person can delete again on that phone. Backups within 30 days after the server delete (L12). **Delete my account:** needs a connection; this phone and our servers at once, backups within 30 days |
| "Sleep times removed" mark (`checkins.sleep_cleared`: yes or empty, for one night; no times; RF-227, 27 Dec 2026) | Server, when the person removes the sleep times saved for a night, so that older times on another phone don't bring them back | EU backend, on that day's check-in. The person's phones read it when they sync and don't store it | From the server to the person's own phones only, with a valid health agreement. A phone can't set it. Never for buddies | Until times are saved again for that night, the check-in is deleted, or the person deletes their health information or account (timing as for the sleep times above). Not in the export **(counsel: L9)** |
| Day values from Health (`health_daily`: steps, active minutes, sleep start and end, weight, VO2 max, mindful minutes) and pillar results | Calculated on phone | Phone + EU backend | Yes, only with a valid health agreement | As for the sleep times above, also when the phone is offline |
| Check-in answers | User | Phone + EU backend | Yes, only with a valid health agreement | Same as above |
| Setup answers that sync (RF-210 part A): the alcohol answer and the main focus (`setup_answers`), and the setup weight and close people (`periodic_answers`, dated the day setup finished) | User | Phone + EU backend. While health information is off, answers not yet sent stay on the phone; copies already in the account stay there, unused, until deleted | Yes, once, after the first complete download with a valid health agreement | Same as above |
| The weekly review day (`review_days`: the day and the date it counts from) | User | Phone + EU backend | Yes, only with a valid health agreement | Until the account is deleted. A setting: kept by "Delete my health information" |
| Setup answers that don't sync: reasons and the person's own words, vegetable days, the blood pressure question, cigarettes a day | User | Phone only (encrypted database, `onboarding_state`) | No | Until the user deletes their health information or account, signs out, or deletes the app |
| Health numbers and lab values | User / lab import | Phone + EU backend | Yes, only with a valid health agreement | As for the sleep times above |
| Photos of meals and lab reports | User | Temporary processing only | Sent to AI vendor for extraction | Deleted immediately after extraction (target under 1 minute). Lab report photos and files are never kept in Version 1 (decision 67, 5 Dec 2026); keeping a copy is Coming soon and needs a new review (storage, export, delete, consent text) |
| Voice clips | User | Not handled by the app: the phone's keyboard turns speech into text | No audio is sent. Cloud speech-to-text or an audio path needs a new safety review ([SF1](self-harm-sheet-rulings-2026-12-04.md#2-sf1-ruling-on-a-match-nothing-is-sent)) | Not kept |
| Transcripts and AI results | AI vendor | Phone + EU backend (confirmed result only) | Yes | Same as account |
| Account (email or Apple/Google ID) | Sign-in | EU backend | Yes | Until deletion |
| Subscription status | App stores | EU backend | Yes | As required for accounting (verify per market) |
| AI log counts (date, kind, plan, succeeded or failed; no content) | Server, per AI read | EU backend (`private.ai_log_attempts`) | Server only | 35 days, then purged (team decision, Kataoka, 29 Nov 2026; Dr. Fatima adds it to the privacy policy); in export and deletion |
| Health erase record (`private.health_epochs`: user ID, epoch, `erased_at`; no content) | Server, on "Delete my health information" | EU backend | Server only | With the account (#113) |
| Health erase requests (`private.health_erase_requests`: user ID, a random request id, epoch, `erased_at`; no content), so one request deletes once (RF-129) | Phone (request id) and server, on "Delete my health information" | EU backend | Server only | With the account. Not in the export (the latest erase time is) |
| Health erase carried over a sign-out (`tothe100.carried-health-erase.v1`: account ID, erase time, request id, tap time, erase counter; no health data) | Phone, on sign-out while an erase waits | Phone only (secure storage, this device only) | Only the request id, the erase counter the phone knew (known epoch) and how long the request waited, when the erase is sent (RF-132) | Until that account signs in on this phone again, when it moves back into the database, or until the account is deleted from this phone. No time limit. **On iPhone it can stay after the app is deleted, and is used if the app is installed again and the same account signs in (from general knowledge, not tested).** Not in the export |
| Account deletion record (`private.account_deletions`: user ID, step times, attempt count and a short error code; no content) | Server, on "Delete my account" | EU backend | Server only | 30 days after the sign-in record is deleted (#113); disclosed in the privacy policy |
| Crash logs | App | Processor (EU region) | Yes | 30 days; no health content |
| Product metrics (`events`) | App, only with the product-improvement consent | Own database, linked to the account by user ID (not pseudonymised) | Yes | 13 months from the server's insert time, purged daily (confirmed 6 Dec 2026, [RF-18](review-sprint-rulings-2026-12-06.md#42-product-events-13-months-confirmed)); neutral names from an allow-list only; health-revealing events deleted by "Delete my health information"; all events deleted with the account or when the consent is withdrawn. Nothing is queued or sent before the database belongs to an account (RF-22). **Built (FS1):** a first score seen before sign-in is sent as `first_score_seen` once, after the account exists, only with both the product-improvement and health-data consents; name and queue time only ([RF-100 FS1, 14 Dec 2026](rulings-2026-12-14.md#1-rf-100-fs1-the-local-first-score-seen-mark)) |
| "First score seen" mark (`firstScore.seenDay`: check-in day only; no score, level, answer or time of day) | Phone, when onboarding screen 8 shows a score before an account exists | Phone only (encrypted database, `sync_state`, class `health` in `syncStateMarkClasses`; `firstScoreMark.ts`) | No. Never synced, never in a log. On the first sync pass with an account and both the product-improvement and health-data consents, it becomes one `first_score_seen` event (name and queue time only, `appSync.ts`) and is removed in the same transaction | In the export as `phone.firstScoreSeen` while it exists. Deleted when the event is queued, on a product-improvement "no", on "Delete my health information" (in the erase's transaction), on any wipe (sign-out, account deletion), or 7 days after its check-in day (checked at every app start and sync pass, with or without an account), whichever comes first ([RF-100 FS1](rulings-2026-12-14.md#1-rf-100-fs1-the-local-first-score-seen-mark)). ePrivacy Art. 5(3) / PECR reg. 6 for storing it before consent: low risk **(verify, counsel: EU/UK Q33)** |
| Last app-open day (`home.lastOpenDay`: check-in day only, no time of day; RF-53, #373) | Phone, at each app open; Home uses it for "Welcome back" | Phone only (encrypted database, `sync_state`, class `setting` in `syncStateMarkClasses`) | No. Never synced, never sent, never in an event or log | Replaced at every open. In the export as `phone.lastOpenDay` while it exists. Kept by "Delete my health information" (not health data); deleted with account deletion or sign-out (phone database wipe) |
| Sync internals (`sync_state`: pull cursors `cursor.*` and `fullPull.*`, `outbox.sequence`, `deviceId`, `unparkedForVersion`, account binding `syncedUserId`, `syncedProvider`, `firstFullPullFor`, erase state `healthEpoch`, `healthErasePending`, `healthEraseRequestId`, `healthEraseCarried`, `healthImportSince`, `healthVacuumPending`, `healthEraseCount`, the once-only `event.sent.first_score_seen`, and the marks in `syncStateMarkClasses`; #466) | Phone: the sync engine, the health erase and the marks above | Phone only (encrypted database) | No. Never queued, never sent, never in an event or log. Shown only as the sign-in method hint on the account-mismatch screen (`syncedProvider`) and "Welcome back" (`home.lastOpenDay`) | Markers, ids, times, check-in days and counters, no health values (exceptions below). Not in the export: `sync_state` is sync bookkeeping, not information about the person (tests check it); `home.lastOpenDay` and `firstScore.seenDay` are exported on their own rows. "Delete my health information" deletes the health tables' cursors and the `health` marks (`tobacco.copyPending`, `firstScore.seenDay`, `scoreSnapshots.healthEmptyLoads`, `scoreSnapshots.answers`), takes the wheelchair answer out of `profile.copyEdited` and keeps the rest. Every phone database wipe (sign-out, account deletion) deletes all of it. Otherwise each key lives until its job is done or is replaced. **Exceptions:** `profile.copyEdited` holds profile answers (birth year, sex, height, typical day; class `setting`) until the first full pull (open, Hirao); `scoreSnapshots.answers` holds the answers the score last used (birth year, sex, height, wheelchair, alcohol, tobacco and quit plan, setup weight and close people) and the check-in day each changed (in a phone's first note, the day the answer's row was last written), so a change doesn't alter an earlier day's saved score (RF-219; class `health`, kept until "Delete my health information" or a wipe). An answer that was changed, cleared or deleted stays here until the score is next worked out, so it can stay longer while health information is off. It is a copy: the current answers are in the export from their own places, but the day of each change is not **(counsel: may it be left out?)**; `carry.checkins.<day>` (sleep start and end, and whether the account has them) and `carry.food_days.<day>` (alcohol grams, meal-log count) hold health values that were typed on a row a sync re-key removed. They stay until the next record for that day is written or that day's tombstone is revived by sync, then are deleted (#471). The entries themselves are never queued, synced, logged or exported. **Changed 27 Dec 2026 (RF-210 part S):** sleep times from an entry can go back onto that day's check-in. From there they sync like any confirmed sleep time, only with a valid health agreement; times from before the update may be sent when the phone's last download showed none for that night, and the server saves them only if the account still has none. Alcohol grams and the meal-log count still never sync. A leftover (the app stopped mid re-key, or the day's tombstone has a pending change and is never revived) is deleted by "Delete my health information" and when that table's full re-pull completes (RF-114) |

Hosting for Azerbaijani users depends on the localisation check in 3.1.

### 3.5 User rights

In-app: export my data (machine-readable), delete my health information (two-step; keeps the account, decision 51; deleted days are never re-imported, decision 53), delete my account (two-step, live data at once, backups within 30 days), withdraw each consent (turning health off keeps the data unused; turning it back on always shows the consent again, decision 55), correct profile data. Build rules: [F15 consent checklist](f15-consent-checklist.md). By email: access, objection and complaint routes per market. Response within 30 days (GDPR) and per APPI timelines. Account deletion by email (the in-app fallback when the app can't finish a delete): the written support process in [F15 checklist section 10](f15-consent-checklist.md#10-deleting-an-account-by-email-support-process-draft-for-the-founder) (identity check through the address on the account, one month from arrival at most), draft of 3 Dec 2026 for the founder to adopt, counsel question L11; the same identity check applies to the other emailed requests.

### 3.6 Technical and organisational measures

- Encryption in transit (TLS 1.2+) and at rest; encrypted local database excluded from iCloud and Android backups.
- No health data in iCloud (Apple guideline 5.1.3).
- Least-privilege access to the backend; access logs; two-factor authentication for all admin accounts.
- **No third-party advertising or analytics SDKs** in the app. Product metrics come from the app's own database with neutral event names (no "quit_mode_opened", "drinks_logged").
- Crash reporting configured to strip screen content and user input.
- **Notifications show nothing about health on the lock screen.** Reminder text is neutral and the same for everyone. "Show details in notifications" (decision 65) stays in Version 1 but changes nothing a user can see. Any future use of it needs a new ruling, and it may never add health values, area words, the score, buddy names or anything about Need help ([notifications, Show details sign-off, 12 Dec 2026](../design/notifications.md#show-details-in-notifications-dr-fatimas-sign-off-12-dec-2026)).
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
- Self-harm phrase matching runs **on the phone only**; no record of a match is kept anywhere. Miss and false-trigger rates are measured on a labelled test set, never on users' data ([need help 4](../design/need-help.md#4-automatic-opening-on-explicit-self-harm-language)). English draft list, matching rules and test set: [self-harm-phrases-draft-2026-12-04.md](self-harm-phrases-draft-2026-12-04.md) (draft until the mental-health advisor signs off; release builds fail the check while it is a draft).
- **On a match, the text is not sent to the AI vendor** (no request, nothing counted); "Back to my log" returns to the text, and only the person's own later send goes out, as a normal read. The onboarding "why" text is kept as typed, on the phone only, with no marker ([SF1 and SF3 rulings](self-harm-sheet-rulings-2026-12-04.md)).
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
- **Low-BMI guard on every focus path (RF-02, Dr. Fatima, 6 Dec 2026).** Area detail, the weekly review (suggestion, picker, ideas, carry forward) and onboarding screen 8 (RF-33) all use the one `hasLowWeight` check, with no separate copy:
  1. **Unknown BMI means no guard.** With no height or no weight at all, the check is off and Body behaves as for anyone else. **Changed (Dr. Fatima, 26 Dec 2026, [step 1 ruling 5.7](step1-rulings-2026-12-26.md), item 3):** the check uses the last known weight, however old, until there is a newer one or the person deletes it. The weight stops counting in the score after 90 days; the protection doesn't stop. This is for the protection only, never for the score **(physician)**. We don't guess a BMI, and we don't hide Body from everyone who hasn't weighed themselves. While health information isn't on, or the saved weights can't be read yet, no weight is used and the protection counts as on (Dr. Fatima, 26 Dec 2026).
  2. **Body is hidden from the picker.** When the guard is on, Body isn't offered as a focus area at all: no Body ideas, never the suggested area, and no greyed-out or locked row.
  3. **A running Body focus finishes its week and is never carried forward.** If the guard turns on during a week with a Body focus, that week ends normally: days already counted stay, and nothing is removed mid-week. At the next review it isn't kept, copied or suggested again, and the person chooses from the other areas.
  4. **No explanatory text.** Nothing on screen mentions BMI, weight or why Body is missing: no "because of your BMI" and no note or badge. A shorter list must look like an ordinary list (2.3, no judgement; the weight-hiding option and "Never shown" below).
- Never shown: BMI, waist-to-height ratio, VO2 max values or percentiles, or a cardio-fitness class imported from Health.

### 6.4 Alcohol and smoking
- No messages that encourage drinking; non-drinkers are never asked why.
- Sober challenges carry a note that heavy drinkers should get medical advice before stopping suddenly (risk of withdrawal) **(advisor to confirm wording)**. Team English signed with changes on 12 Dec 2026 (`focusDetail.alcoholCaution`, [rulings 5.5](self-harm-sheet-rulings-2026-12-04.md#55-sign-off-the-alcohol-safety-note-english-d4-english-rf-14-12-dec-2026)): "If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day." It is shown to people with drinks on 6 or 7 of the last 7 days or a heavy-day answer. **Since 23 Dec 2026 (RF-146, [ruling](rulings-2026-12-23.md#2-rf-146-an-alcohol-free-day-and-the-safety-note)):** it also shows on the focus page of "An alcohol-free day" while drinks answers are missing; that idea is offered only after 7 answered days with drinks on fewer than 6; and people who said "no or rarely", or didn't answer in setup, get no alcohol ideas. The note is plain text and never says "heavy", "dependent", "addiction" or "withdrawal" about the person. The physician still confirms it (advisor-brief D4) before beta. AZ/JA checked 14 Dec 2026 (#325, RF-14, [rulings 14 Dec, 3](rulings-2026-12-14.md#3-rf-14-azja-of-the-d4-alcohol-safety-note)); JA uses 「医師に相談してください」, the one exception to G61's gentler form, because this is a safety step. Not native-approved yet.
- **Our own three alcohol questions (27 Dec 2026, team builds only, not built yet):** they never change the score and give no result. The safety note stands under them for everyone. Their answers can only block "An alcohol-free day", never allow it ([words and rules](alcohol-questions-2026-12-27.md)).
- Quit plan uses supportive language only; slips are not punished.
- Quit plan for vape-only users (decision 59): starting a plan never lowers the score (vape-only points stay until the quit date); after 3 slips in 7 days a vaper returns to vape-only, never below where they started. Never suggest switching from smoking to vaping, name products, or recommend nicotine doses; send people to a pharmacist or doctor for nicotine replacement ([vape quit-plan ruling](vape-quit-plan-ruling-2026-12-02.md)).
- **Why your score moved (#425, Dr. Fatima, 19 Dec 2026).** Guidance, not legal or medical advice.
  - **K1 scope.** Per-area point changes appear only on this screen, and only as changes. Home and weekly review step 1 may link to it but never show the lines ([why-score-moved 1, rule 2](../design/why-score-moved.md#1-rules-this-screen-never-breaks)).
  - Never today's shares, never all areas, no "because you…" lines. A Health numbers line names the area only, never a measure or a value ([3.2](../design/why-score-moved.md#32-which-lines-show)).
  - **Q5, Smoke-free.** For a current smoker or someone in a quit plan, Smoke-free gets no point line in either direction: a fall usually comes from a slip, and slips are never punished (K5) ([3.3](../design/why-score-moved.md#33-areas-never-given-a-point-line)).
  - **Q5, Body.** With "Hide weight numbers" on, Body gets no line (6.3).
  - **Q5, vape-only.** Vape-only users not in a quit plan keep normal lines.
  - **"No one area moved by a whole point."** This line counts skipped areas too. If only a skipped area moved, neither the area lines nor this line show ([4](../design/why-score-moved.md#4-when-nothing-explains-the-change)).

## 7. Questionnaire and content licensing

| Instrument | Use in Version 1 | Action |
|---|---|---|
| WHO-5 | Monthly wellbeing | WHO's 2024 version is CC BY-NC-SA 3.0 IGO (non-commercial), so a paid app needs WHO's written permission **(verify)**. Request drafted: [licence requests](licence-requests.md); fallback is to drop the 2 WHO-5 points. Translations (30 Nov 2026, [weekly review F1](../design/weekly-review.md#dr-fatimas-answers-f1-f8-30-nov-2026)): EN = WHO 2024 text; JA = WHO-5-J (Awata et al.), six answers; AZ = only an academic translation (Aliyev et al. 2024), so WHO-5 stays off in AZ until the authors' permission, the AZ answer labels and a native check are in hand. Every translation must be covered by WHO's permission **(verify)** |
| AUDIT-C | Onboarding for drinkers | The WHO AUDIT manual bars use "in conjunction with commercial purposes" **(verify)**. Request drafted: [licence requests](licence-requests.md); fallback is app-written drinking questions; keep wording exact if licensed. **27 Dec 2026: the founder chose our own three questions**, for team builds only until the physician, the mental-health advisor and counsel have signed ([words and rules](alcohol-questions-2026-12-27.md)) |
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
| 3 | Privacy policy per market, including US consumer health data policy | Founder + counsel | Open. "Health Connect data" section drafted ([privacy-policy-health-connect.md](privacy-policy-health-connect.md)); storage region, controller and contact are placeholders. 17 Dec (Dr. Fatima, #373): the full notice must list every row of the 3.4 table, including the two phone-only records (first score seen, last app-open day) |
| 4 | DPIA, ROPA, DPO and EU/UK representatives as required | Founder | Open |
| 5 | DPAs signed with hosting, AI vendor and all processors | Tech lead | Open |
| 6 | Consent screens implemented per the matrix; consent records stored | Tech lead | Open |
| 7 | Export and deletion working end to end, including backups | Tech lead | Open. **External-beta gate (1 Dec 2026):** "Delete my health information" and "Delete my account" (F15) ship before any build reaches anyone outside the team ([3.3 ruling of 1 Dec 2026](#33-consent-matrix)). Must meet the [F15 consent checklist](f15-consent-checklist.md); Dr. Fatima reviews the built screens |
| 8 | No third-party ad/analytics SDKs; event names reviewed | Tech lead | Open |
| 9 | AI vendor: region, no retention, no training, accuracy test passed | Tech lead | Open |
| 10 | All copy checked against the wording table | Product lead + clinical advisor | Open |
| 11 | Clinical advisors sign off scoring provisional values and crisis flow | Advisors | Open. Mental-health advisor budget approved (founder decision 38, 30 Nov 2026), candidates being shortlisted; crisis-flow sign-off (advisor brief D5) blocks beta. Physician advisor budget approved (decision 70, 6 Dec 2026); shortlists for both roles written ([advisor-shortlists-2026-12-15.md](advisor-shortlists-2026-12-15.md)); outreach approved 12 Dec (decision 86); hire by 18 Dec (RF-04). Updated 14 Dec 2026 |
| 12 | Verified crisis-line lists for each launch country | Mental-health advisor | Open. Advisor and paid hours for the Azerbaijani line calls approved (decision 38). **Not a launch blocker for showing help:** until a line is verified, production builds show only the emergency number, "Talk to someone you trust" and the helpline directory ([need help 5.1](../design/need-help.md#51-azerbaijan-in-v1-the-fallback-screen-exactly-dr-fatima-29-nov-2026)). It is a beta blocker for the verified list itself (advisor brief D6) |
| 13 | Questionnaire licences confirmed (WHO-5, AUDIT-C) | Founder | Open (requests drafted: [licence requests](licence-requests.md)) |
| 14 | Apple and Google health declarations, privacy labels and data safety forms | Tech lead | Open |
| 15 | Subscription screens meet EU, Japan and US rules | Product lead + counsel | Open |
| 16 | Breach response plan written and tested | Founder | Open |
| 17 | Security review / penetration test | Tech lead | Open |
| 18 | Accessibility check (WCAG 2.2 AA) | Design lead | Open |
| 19 | Account deletion retry set up in every regional project: a retry-only secret (32+ characters, per project) set as `ACCOUNT_DELETION_RETRY_SECRET` on `delete-account`; the two Vault secrets stored (URL, retry secret) and neither `account_deletion_retry_key` (service-role key) nor `account_deletion_retry_anon_key` (gateway key, before RF-98) left in Vault; both pg_cron jobs active; an alert on `account_deletions_overdue`; the hosted Data API exposes only `public` and `graphql_public`; the step 5 staging result recorded here: date and status, with no key values; the retry secret rotated per the README (RF-19, [backend README](../../apps/backend/README.md#delete-my-health-information-and-account-deletion-f15)) | Tech lead | Open |

**Row 19, accepted risk (Dr. Fatima sign-off, #262; Hirao's decision on #248):** pg_net's request queue is readable by every database role (Supabase-owned grants); accepted because it carries only a retry-only secret (since RF-98, 17 Dec 2026, no gateway key) and no personal data. Conditions: (a) every hosted project exposes only `public` and `graphql_public`; (b) no outside tool or person outside the core team gets a direct database login or connection string. pgTAP 28 asserts the gap as KNOWN GAP, so a change by Supabase is noticed; details in the [backend README](../../apps/backend/README.md#delete-my-health-information-and-account-deletion-f15) ("The queue").
