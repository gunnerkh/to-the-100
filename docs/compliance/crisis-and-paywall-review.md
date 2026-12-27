# Crisis lines, Need help, paywall and Health Connect: compliance review

| | |
|---|---|
| Author | Dr. Fatima (clinical and compliance) |
| Date | 29 November 2026 |
| Status | Guidance for the team. **This is not legal or medical advice.** Every item marked **(verify)** must be confirmed by a qualified lawyer in that market, or by the mental-health advisor for crisis content, before launch |
| Reviewed | [need-help.md](../design/need-help.md), [paywall.md](../design/paywall.md), [permissions.md](../design/permissions.md), [compliance.md](compliance.md), [glossary](../process/glossary.md) |
| Founder decisions used | 29 Nov: free month = the store's own trial (also for the family plan); family plan up to 5 including the payer; lawyer to be hired by 12 Dec; hosting still undecided |

The clear changes are already made in need-help.md (draft 0.3) and paywall.md. This page records the reasoning, the sources, and what is left for the advisor, the founder and counsel.

---

## 1. Need help and the automatic sheet

### 1.1 Decisions (now in need-help.md)

| # | Question | Decision | Why |
|---|---|---|---|
| H1 | Phone-only or server matching | **Phone only** | No sensitive "self-harm hit" record anywhere; works offline; a server hit would arrive too late to help; avoids pressure to build alerts or outreach that we don't offer |
| H2 | False-positive measure | **Yes, from a labelled test set only**: core explicit phrases must all match; idioms trigger 2% of the time or less (the advisor can change these numbers) | Compliance 6.1 asks for documented crisis-flow tests; nothing is measured from users |
| H3 | Automatic-sheet line | EN: **"If things feel very hard right now, you can talk to someone. Your log will be here when you're ready."** AZ and JA drafts in need-help 7.1 | Doesn't claim we detected anything, doesn't assume a crisis (false positives happen), and says the log is safe |
| H4 | Directory for uncovered countries | **Find A Helpline** (findahelpline.com), opened in the system browser with no identifiers | IASP partners with ThroughLine on it and describes it as a directory of verified helplines; it is free and covers more countries than we can check ourselves |
| H5 | Breathing exercise on the screen | **No** (agrees with Halimat) | One job per screen: reach a person. A self-help exercise next to the lines can read as "try this instead", and it moves the screen towards an intervention (compliance 2.2 rule 6) |
| H6 | Azerbaijan adult line | **v1: 112 + "someone you trust" + directory link** | No verified adult line found (section 2) |
| H7 | 「困ったときは」 next to 「とてもつらい」 | Accepted; JA reviewer to check it doesn't read as an FAQ link | The label doesn't reuse つらい, and mood never opens the screen |

### 1.2 Other wording changes made

- Section heading "Talk to someone now" → **"Talk to someone"**, because some lines have set hours.
- A card says "free" only if the verified config entry says so. Japanese Navi Dial (0570) numbers are paid, so they are left out of v1.
- Fallback for countries we don't cover: "Call 112" button, "In many countries this is 112.", then "Find a helpline in your country".
- JA emergency line uses 身の危険 ("danger to yourself"); the automatic line uses 苦しい so it doesn't echo the mood faces.

### 1.3 Still for the mental-health advisor

1. Sign off the EN strings (need-help 7.1) and the back-translations of AZ and JA.
2. Review the phrase lists and the test set thresholds (H2).
3. Call or message every line in section 2 and fill in "verified by" (the role, never the name) and "date checked" in `crisisLines.v1`.
4. Confirm that "If you're in danger now, call {number}" is the wording they want for the emergency block.

---

## 2. Crisis lines: desk check, 29 Nov 2026

**Method:** I looked at each service's own website or a government page on 29 Nov 2026. This is desk research only. **Nobody has called these numbers yet.** All entries stay **(verify)** until a person has called or messaged each one and confirmed the hours and the cost.

| Country | Line | Number and channels | Hours and cost | Source (checked 29 Nov 2026) |
|---|---|---|---|---|
| **Azerbaijan** | **No verified adult crisis or emotional-support line found** | Emergency 112 | — | [Find A Helpline, Azerbaijan](https://findahelpline.com/countries/az) lists only the Child Helpline 116 111 (children and adolescents) |
| Azerbaijan (candidate, not shown) | "İnam" line, Mental Health Centre (Ministry of Health) | 012 566 50 61 | Reported as 24 hours and free, but **the only source is from 2017** | [teleqraf.az, 22 Apr 2017](https://teleqraf.az/news/toplum/133506.html) |
| Azerbaijan (candidate, not shown) | Youth crisis line (Initiative for Development, Ministry of Youth and Sport) | 510-66-36 | For ages 14-29; hours not confirmed | [APA](https://apa.az/en/xeber/social-news/-109869) |
| Japan | よりそいホットライン | 0120-279-338 (from 050 IP phones: 050-3655-0279) | 24 hours, free | [MHLW まもろうよ こころ, phone lines](https://www.mhlw.go.jp/mamorouyokokoro/soudan/tel/index.html) |
| Japan | #いのちSOS (ライフリンク) | 0120-061-338 | 24 hours, 365 days, free | same MHLW page |
| Japan | いのちの電話 | 0120-783-556 (free); Navi Dial 0570-783-556 (paid) | Free line 16:00-21:00 daily, plus 08:00 on the 10th of each month to 08:00 the next day; Navi Dial 10:00-22:00, paid, and carrier free-call plans don't apply | same MHLW page |
| Japan | こころの健康相談統一ダイヤル | 0570-064-556 (Navi Dial, paid) | Varies by prefecture | same MHLW page. Not shown in v1 |
| United States | 988 Suicide & Crisis Lifeline | Call or text 988; chat at chat.988lifeline.org | 24/7, free; Spanish text and chat (and press 2 on calls, verify) | [988lifeline.org](https://988lifeline.org/) |
| United Kingdom | Samaritans | 116 123; Welsh line 0808 164 0123 | 24 hours, free from any phone | [Samaritans, contact](https://www.samaritans.org/how-we-can-help/contact-samaritan/) |
| United Kingdom | Shout | Text SHOUT to 85258 | 24/7, free | [Mind, crisis helplines](https://mind.org.uk/information-support/guides-to-support-and-services/crisis-services/telephone-support/) (check the keyword on giveusashout.org) |
| Ireland | Samaritans | 116 123 | 24 hours, free | [HSE, get urgent help](https://www2.hse.ie/mental-health/services-support/get-urgent-help/) |
| Ireland | Text About It | Text HELLO to 50808 | 24/7, free | same HSE page (not a Samaritans service) |
| Canada | 9-8-8 Suicide Crisis Helpline | Call or text 9-8-8 | 24/7, free, English and French | [Government of Canada](https://www.canada.ca/en/public-health/news/2023/11/9-8-8-suicide-crisis-helpline.html), [CRTC](https://crtc.gc.ca/eng/phone/988.htm) |
| Australia | Lifeline | Call 13 11 14; text 0477 13 11 14; online chat | 24/7 | [Lifeline crisis support](https://www.lifeline.org.au/crisis-support/), [Lifeline text](https://www.lifeline.org.au/text) |
| India | Tele-MANAS (MoHFW) | 14416 or 1-800-891-4416 | 24/7, free, about 20 languages | [PIB, MoHFW](https://pib.gov.in/PressReleasePage.aspx?PRID=2022057) |

**Emergency numbers** (verify): AZ 112; JA 119 ambulance and fire, 110 police; US and CA 911; UK 999 or 112; IE 112 or 999; AU 000; IN 112.

**What I found on Azerbaijan.** I couldn't find a current, official adult line. Other searches turned up an Education Ministry psychological line ("146-3", undated) and pandemic-era lines, all likely out of date. Lines for women survivors of violence and for trafficking exist, but they are not general emotional-support lines. Before the AZ launch, an Azerbaijani-speaking person should call the two candidates, ask who answers, the hours, the cost and whether adults are served, and record the result.

---

## 3. Paywall: price display rules

### 3.1 Rules checked

| Source | What it requires (summary) | Link |
|---|---|---|
| Apple guideline 3.1.2(c) | "Before asking a customer to subscribe, you should clearly describe what the user will get for the price", plus the Schedule 2 items: subscription title, length, price, and working links to the privacy policy and Terms of Use. 3.1.2(a) bars tricking users into a subscription. Reviewers reject paywalls that show the free trial more prominently than the billed amount (reported in rejection notices, not in the guideline text) | [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), [developer forum example](https://developer.apple.com/forums/thread/768364) |
| Google Play subscriptions policy | Describe the offer's duration, price and what is included before enrolment; say how and when the trial converts and how to cancel; link to manage or cancel. Listed violations include: annual plans shown mainly as a monthly price; partly translated terms; not showing what is free without a subscription | [Play policy: Subscriptions](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en) |
| Japan, Specified Commercial Transactions Act (2022 amendment, Art. 12-6) | On the final confirmation screen: quantity, price (for subscriptions, each period's price, not only the first), payment timing and method, delivery or service timing, the application period, and cancellation terms (including any deadline for cancelling). Displays that hide that the tap is a paid application are prohibited; a consumer misled by them can cancel the application. For open-ended subscriptions, showing the amount over a set period is described as desirable | [National Consumer Affairs Center, 2022](https://www.kokusen.go.jp/news/data/n-20220609_1.html), [CAA guideline notice](https://www.caa.go.jp/notice/entry/026648/) |
| EU Consumer Rights Directive | Before purchase: the total price per billing period including taxes, duration and renewal conditions, how to cancel, and the right of withdrawal (Art. 6). The order button must say "order with obligation to pay" or an equally clear wording (Art. 8(2); the CJEU in C-249/21 looks at the button's own words). A "withdrawal function" applies from 19 June 2026 (Directive 2023/2673). New Digital Fairness Act and CRD amendment proposals were published in Nov 2026; they are not law yet | [Commission: CRD](https://commission.europa.eu/law/law-topic/consumer-protection-law/consumer-contract-law/consumer-rights-directive_en), [summary of the withdrawal button](https://www.hlc.com/en/publications/eu-consumer-protection-law-update-new-mandatory-withdrawal-button-what-online-traders-need-to-know), [Lewis Silkin on the Nov 2026 proposals](https://www.lewissilkin.com/insights/2026/11/17/eu-consumer-law-gets-a-trim-whats-changing-in-the-consumer-rights-directive-102o9y1) |
| US, California automatic-renewal law | Clear terms in visual proximity to the request for consent, affirmative consent, an after-purchase acknowledgement with how to cancel, and easy online cancellation **(verify the current text, including the 2024 amendments)** | — (counsel) |

### 3.2 Check of Halimat's wording, with changes

| # | Finding | Change | Status |
|---|---|---|---|
| P1 | Terms said "We'll remind you 3 days before", but the reminder can't arrive with notifications off | "If reminders are on, we'll remind you 3 days before." Our text no longer promises the store's emails | **Done** in paywall 4.1 |
| P2 | The summary line didn't say how to cancel; at 200% the terms block moves away from the button | Summary line: "… then $39 a year. Cancel any time." At least 15 pt; billed amount never smaller than "Free" | **Done** (4, footer) |
| P3 | Apple: the billed amount must be the most prominent price; Google: yearly not shown mainly as monthly | Written as an acceptance rule in 4.2 | **Done** |
| P4 | The subscription title wasn't on our screen (Apple Schedule 2) | Terms start "This is a subscription to Plus ({planName})." | **Done** |
| P5 | "renews every year until you cancel" didn't state each later charge (Japan SCTA asks for each period's price) | "…then $39 every year until you cancel" | **Done** |
| P6 | JA button 「1か月無料で始める」 may read as "costs nothing" | Proposed 「1か月無料で申し込む」 with the summary line directly under it | **Done as a proposal**; Japanese counsel to confirm |
| P7 | JA: seller-information page (特定商取引法に基づく表記) | Link added to the links row for Japanese | **Done**; counsel to confirm whether it's needed when the store is the seller |
| P8 | No after-purchase line on how to cancel (California) | Success screen: "You can cancel any time in Me → Plan and family." | **Done** |
| P9 | EU order button: our button vs the store sheet | Keep "Start free month" / "Subscribe"; EU fallback wording in 4.1 if counsel says our screen is the order step | Open (counsel) |
| P10 | EU withdrawal and refunds | Depends on who the trader is (F8). If it is the store, its refund process applies. Either way, add a "Refunds" row in Me → Plan and family that opens the store's refund page (Apple "Report a problem"; Google Play refund help) | **To do** (Halimat), after counsel |
| P11 | Prices and tax | Always the store's own price string. We expect it to include tax in Japan (総額表示), the EU and the UK; in the US the store may add sales tax **(verify)**. Never our own "excl. tax" price | **Done** (4.2); tax wording changed 23 Dec 2026, Dr. Fatima to check |
| P12 | Family trial eligibility after an individual trial | One introductory offer per subscription group, so the free-month wording disappears | **Done** (section 2) |
| P13 | Yearly pre-selected | Acceptable, because the full yearly price is shown and nothing extra is pre-ticked. Low risk under EU dark-pattern guidance **(verify)** | No change |
| P14 | "Saves $21 a year" | Acceptable as a true calculation against our own monthly price. It is not a "price reduction" under the EU price-indication rules **(verify)** | No change |
| P15 | All languages | The terms block and the "Saves" line must be fully translated, never left in English (Google Play violation) | Seima |

The things that make this paywall compliant were already in Halimat's draft: no countdowns, close and "Not now" visible from the first frame, the yearly price shown in full, cancelling in 2 taps, and no health claims. The changes above are refinements.

---

## 4. Health Connect rationale screen (permissions 3.3)

Checked against compliance 2-4, the [Health Connect "Get started" guide](https://developer.android.com/health-and-fitness/guides/health-connect/develop/get-started) and the [Health Connect policy FAQ](https://support.google.com/googleplay/android-developer/answer/12991134).

| # | Finding | Required change | Owner |
|---|---|---|---|
| HC1 | **The guide says the rationale activity "must display the same privacy policy you provide for your app in the Google Play Console".** Our screen is a short summary with a link, so it may not satisfy this | Make the summary a word-for-word section of the privacy policy ("Health Connect data"). The rationale screen shows that section first, then the **full privacy policy text bundled in the app** at the same version as the published web page (so it still works offline), and keeps the web link. Release check: the bundled version equals the published version **(verify against current Play review practice)** | Hirao (bundling), founder and counsel (policy text) |
| HC2 | The policy must say how data is "used, stored, and potentially shared (including with any third parties)". "We never sell… never use it for ads" leaves out two real flows: our hosting processor, and buddy sharing | Add to "What we never do" / "Where it's kept": "Our hosting provider stores the daily totals for us under contract. We share items with your buddies only if you turn them on in What I share." | Halimat, Dr. Fatima |
| HC3 | "Steps, exercise and active minutes" has to match real permission names. Health Connect has no "active minutes" type; the nearest types are exercise sessions and calories, and **calorie permissions must never be requested** (compliance 6.3, no calorie counts) | Rows named after the actual permissions (Steps, Exercise sessions, Sleep, Weight, Height, Blood pressure, Mindfulness, VO2 max). Active minutes are worked out from exercise sessions, and the screen says so | Hirao, Gunduz |
| HC4 | Blood pressure is a clinical vital and gets heightened Play review. Our scoring needs only "measured recently" (compliance 2.2 rule 1, scoring 6.5) | Data minimisation: read BP, but keep only the date of the latest reading. Don't sync or store the values unless a feature needs them. Then the line can say "We only use the date of your latest reading. We never say whether a reading is high or low." If it is decided to keep values, the line stays as it is and the declaration justifies why | Gunduz, Hirao; Dr. Fatima to approve |
| HC5 | Retention line: also cover data on the phone | Add: "Records on your phone are deleted when you delete the app or your account." | Halimat |
| HC6 | Security practices must be described | "Encrypted on your phone and on our servers." | Halimat |
| HC7 | "We never write anything to Health Connect" | Correct; the manifest must have no WRITE permissions. Malik: add a manifest check to CI | Malik |
| HC8 | Storage region | Leave unnamed until the hosting decision (R5); the founder's hosting choice is still open | Founder |
| HC9 | Optional line "People at To-the-100 don't look at your health data" | Add it only if Hirao confirms that access controls enforce it (no support access to health tables). Otherwise leave it out | Hirao |
| HC10 | Manifest | Matches the current guide (the `ACTION_SHOW_PERMISSIONS_RATIONALE` activity plus the `VIEW_PERMISSION_USAGE` alias with `HEALTH_PERMISSIONS` and `START_VIEW_PERMISSION_USAGE`). Keep the (verify) and recheck at release | Hirao |

The rest of the screen fits compliance.md: no health judgements, "A habits score, not a medical test" (G62), only 30 days of history, no background read, plain offline text, and no sign-in needed.

**Update, 29 Nov (section 6.2):** HC1, HC2, HC3, HC5, HC6 and HC8 are now in permissions.md 3.2-3.3 and in the draft policy section [privacy-policy-health-connect.md](privacy-policy-health-connect.md). HC4 and HC9 are written as placeholders in the policy file until Gunduz and Hirao answer.

---

## 5. Open items for the founder and counsel

The questions below are now full lists for counsel: [Japan, questions 13-22](lawyer-questions-japan.md) and [EU, UK and US](lawyer-questions-eu-uk-us.md).

**For the lawyer (hire by 12 Dec), Japan**
1. When the App Store or Google Play is the seller of record (commissionaire or agent), is the store's sheet the SCTA "final confirmation screen", and is our paywall enough for the Art. 12-6 items?
2. Is 「1か月無料で申し込む」 acceptable for a trial that converts to paid?
3. Do we need a 特定商取引法に基づく表記 page, and what goes on it (seller name, address, phone)?

**EU and UK**

4. Who is the trader for EU and UK buyers on each store? That decides who owes the pre-contract information, the 14-day withdrawal information and the withdrawal function (in force since 19 June 2026).
5. Does our "Start free month" button need the "order with obligation to pay" wording, or is the store's button the order button?
6. Should we watch the Nov 2026 Digital Fairness Act and CRD amendment proposals (subscriptions, dark patterns)? Recommended: review again when the text is adopted.

**US**

7. California and other state automatic-renewal laws: is our disclosure, acknowledgement and cancellation flow enough? Note that our trial lasts about a month (28-31 days).

**Crisis content (mental-health advisor; the founder budgets the hours)**

8. Test-call the Azerbaijani candidates and every line in section 2, and sign `crisisLines.v1`.
9. Is there any duty to show crisis resources in a given market (for example a Japanese guideline for apps)? I found none for a wellness app without chat. **(verify)**
10. Confirm Find A Helpline as the fallback directory, and whether ThroughLine's terms allow deep links by country (linking appears to be free; the widget and API need an agreement).

**Founder**

11. Hosting region (decides the rationale-screen sentence and the Azerbaijani localisation question in compliance 3.1).
12. Privacy policy: draft it with a "Health Connect data" section that exactly matches the rationale screen (HC1). **Drafted 29 Nov** ([privacy-policy-health-connect.md](privacy-policy-health-connect.md)); the founder still has to fill in the controller, address, contact email and storage region.

---

## 6. Follow-up, 29 Nov 2026

### 6.1 Azerbaijan fallback (need-help 5.1 and 5.2)

- **Screen:** need-help 5.1 now lists every element of the AZ screen in order, in EN and AZ: 112 first, then "Talk to someone you trust" moved up into the place of the empty "Talk to someone" section, then "Find a helpline in your country". No unverified number appears anywhere.
- **New finding, 103:** Azerbaijan has separate numbers: 112 (Ministry of Emergency Situations), 102 (police) and 103 (ambulance) ([MES 112 call centre](https://fhn.gov.az/en/education/112-call-center), [Azercell emergency services](https://azercell.com/en/personal/help/emergency-services.html)). Travel advisories differ on whether 112 always reaches an ambulance. 112 stays first. A smaller "Call 103 (ambulance)" button is specified but added only if the official-source check (5.2 step E) shows it's needed. **Nobody test-calls 112 or 103.**
- **Find A Helpline for AZ** currently lists only the Child Helpline. The link stays, with a quarterly re-check; the advisor may drop it for AZ if it misleads adults.
- **Verification:** need-help 5.2 sets out who calls (an Azerbaijani- and Russian-speaking person named by the mental-health advisor), how to call ethically (say at once that it's not a personal call, never role-play a crisis), what to ask (service, who answers, hours, adults and age limits, cost per mobile network, confidentiality, other channels, what happens in danger, permission to list), and what "verified" means: two answered calls on different days (one out of hours if they claim 24 hours), adults confirmed, cost confirmed, a current source or written confirmation, and the advisor's sign-off.

### 6.2 Health Connect privacy text

- New draft: [privacy-policy-health-connect.md](privacy-policy-health-connect.md). It covers the data types and why, phone and server retention, sharing with buddies only for items turned on in "What I share", no selling, no ads, no credit, insurance or employment use, deletion, security and contact. Storage region, controller, address and email are placeholders.
- **Permissions:** the build today requests only `READ_STEPS` and `READ_SLEEP`. The v1 target adds `READ_EXERCISE`, `READ_WEIGHT`, `READ_HEIGHT`, `READ_BLOOD_PRESSURE`, `READ_VO2_MAX` and `READ_MINDFULNESS` (where supported). We never request `WRITE_*`, calorie or nutrition permissions, or background and history reads. The policy lists only what the release manifest requests.
- permissions.md 3.3: the rationale screen shows the policy section word for word first, then the full bundled policy, then the web link, all with one version number.
- **Approved exception:** "We never say whether a reading is high or low" (batch 2 row 261) may use "high" and "low", because it denies a judgement rather than making one. It may not be reused anywhere else.

### 6.3 Tobacco and alcohol "Why we ask" (with Seima; batch 2 rows 90 and 110)

Seima was right to flag the old text: "tobacco is one of the habits linked to a longer life" reads as if tobacco helps. Her rewrite fixes that, but two problems are left:
- **"How much you drink is one of the habits linked to…"** doesn't say which way. A reader can take it as "the right amount of drinking is healthy", which is the J-curve idea our scoring deliberately rejects (longevity notes: no benefit at low intake, Zhao 2023; scoring rewards 0 drinks).
- **"Being smoke-free"** is narrower than the question ("tobacco or nicotine"). Many vape and heated-tobacco users describe those products as "smoke-free", but we score them.

Also, "stays private" is vague. Alcohol and smoking are never shareable (Family "What I share"), so we can say exactly that.

**Final English proposed by Dr. Fatima** (for Halimat and Kataoka; not yet in onboarding.md, because Kataoka may be editing it this week):

| Key | Proposed English |
|---|---|
| `onboarding.tobacco.whyWeAskBody` | Not using tobacco or nicotine is one of the habits linked to a longer, healthier life. Your answer sets your Smoke-free area and is never shared with your buddies or family. |
| `onboarding.alcohol.whyWeAskBody` | Drinking little or no alcohol is one of the habits linked to a longer, healthier life. Your answer sets your Alcohol area and is never shared with your buddies or family. |

Notes:
- I dropped "most strongly" from the tobacco line. It is well supported for smoking, but the line now covers nicotine products too, where the long-term evidence is weaker. The advisor may put it back as "Not smoking is one of the habits most strongly linked…" only if the question is split. *(14 Dec 2026: the onboarding line is unchanged. Area detail `pillar.smokeFree.why` now uses "Not smoking is one of the habits most strongly linked…", with vapes in a separate sentence that makes no claim about strength, so the claim is split there; [rulings 14 Dec, 2](rulings-2026-12-14.md#2-rf-84-pillarsmokefreewhy-a-change-to-my-1-dec-ruling), RF-84.)*
- "Drinking little or no alcohol" describes a habit, not an instruction. It doesn't shame drinkers or ask non-drinkers why (compliance 6.4), and it fits the scoring (0 drinks gets full points, low intake gets partial points).
- Both follow compliance 2.3 ("habits linked to a longer, healthier life"): no lifespan claim, no disease names.

**Drafts for Seima and the native reviewers** (back-translations needed; "buddies" uses glossary G64, AZ "sağlamlıq yoldaşı", JA 「仲間」; "family" covers family-plan members, who see billing only):
- AZ tobacco: "Tütün və nikotin məhsullarından istifadə etməmək uzun və sağlam həyatla əlaqəli vərdişlərdəndir. Cavabınız Tütünsüz sahəsini müəyyən edir və sağlamlıq yoldaşlarınız və ailənizlə heç vaxt paylaşılmır."
- AZ alcohol: "Spirtli içkini az içmək və ya heç içməmək uzun və sağlam həyatla əlaqəli vərdişlərdəndir. Cavabınız Spirtli içkilər sahəsini müəyyən edir və sağlamlıq yoldaşlarınız və ailənizlə heç vaxt paylaşılmır." (Seima: the double "və" may read heavily; "nə sağlamlıq yoldaşlarınıza, nə də ailənizə göstərilmir" is an option.)
- JA tobacco: 「たばこやニコチン製品を使わないことは、健康で長生きにつながるとされる習慣のひとつです。回答は「たばこなし」の項目に使われ、家族や仲間に共有されることはありません。」
- JA alcohol: 「お酒を飲む量が少ない、または飲まないことは、健康で長生きにつながるとされる習慣のひとつです。回答は「お酒」の項目に使われ、家族や仲間に共有されることはありません。」

### 6.4 Still open after this follow-up

1. Founder: controller, address, privacy email and storage region for the policy; budget for the advisor's AZ calls.
2. Mental-health advisor: name the AZ caller, run 5.2, decide on 103 and on keeping the directory link for AZ.
3. Gunduz and Hirao: blood pressure date only (R8, HC4); staff access (HC9); confirm that no Health Connect value goes into AI requests; deletion of imported data without deleting the account (R9).
4. Hirao and Sulaman: bundling the full policy and the version check at release (R7).
5. Counsel: the Japan list (13-22) and the EU, UK and US list, with priority on who the trader is, the order button and the withdrawal function.
6. Kataoka and Halimat: accept the "Why we ask" English in 6.3 and put it into onboarding.md and `en.ts`; Seima then updates rows 90 and 110 in AZ and JA.
