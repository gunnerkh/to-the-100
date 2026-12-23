# Questions for EU, UK and US counsel: subscriptions, withdrawal and automatic renewal

| | |
|---|---|
| Status | Draft 0.1, for the founder to send to counsel |
| Prepared by | Dr. Fatima (clinical and compliance advisor) |
| Last updated | 14 December 2026 (question 33: a local "first score seen" mark under ePrivacy Art. 5(3) and PECR, RF-100). 1 December 2026 (questions 28-32: erasure after a health withdrawal, phone-only data, MHMDA sharing and the UK form for the health-data consent, re-consent triggers). 29 November 2026 |
| Related | [Privacy, legal and safety requirements](compliance.md) (section 8), [crisis and paywall review](crisis-and-paywall-review.md) (sections 3 and 5), [paywall spec](../design/paywall.md), [Health Connect privacy text](privacy-policy-health-connect.md), [Japan questions](lawyer-questions-japan.md), [Azerbaijan questions](lawyer-questions-azerbaijan.md), [intended-purpose memo](intended-purpose.md) |

**This is not legal advice.** It is a list of questions for qualified lawyers in the EU, the UK and the US (California). Items marked **(verify)** are our current understanding and may be wrong. One firm may cover the EU and the UK; California can be a separate, smaller engagement. Privacy questions (GDPR, UK GDPR, US health privacy) can be added to the same engagement; a short list is at the end.

---

## 1. Product and purchase summary (can be sent as-is)

To-the-100 is a consumer wellness app for adults (18 and over) on iOS and Android. It gives users one "healthy habits" score out of 100 from 11 areas (activity, sleep, food, alcohol, smoking, mood, social life and a few health numbers). It is a habits score, not a medical test. English is offered worldwide, so we expect users in the EU, the UK and the US.

- **Plans:** Free, and Plus. Individual $5 a month or $39 a year; family $8 a month or $59 a year (up to 5 people including the payer). Local prices are set in each store and shown as the store's tax-inclusive price string.
- **Free month:** the store's own 1-month introductory free trial, on individual and family plans. It turns into the paid plan unless cancelled. One trial per subscription group.
- **Purchase flow:** our paywall shows the plan, the price, the free month and a terms block. The user taps our button ("Start free month", or "Subscribe" if not eligible). The store's own purchase sheet (Apple App Store or Google Play) opens with the store's price and confirm button. The store takes the money, sends receipts and handles refunds. Cancelling is in the store's subscription settings; our app links there (Me → Plan and family, 2 taps).
- **Our wording (English):** under the button: "Free for 1 month, then $39 a year. Cancel any time." Terms block: "This is a subscription to Plus ({planName}). Your free month starts today. On {renewDate} you'll be charged $39, and then $39 every year until you cancel. If reminders are on, we'll remind you 3 days before. Cancel any time in your {store} subscriptions." iOS adds: "To avoid the charge, cancel at least 24 hours before {renewDate}." Links: Terms of Use, Privacy policy, Restore purchases. After purchase: "You can cancel any time in Me → Plan and family."
- **What we don't do:** no countdowns, no "offer ends soon", no crossed-out prices, no pre-ticked extras; close and "Not now" visible from the first frame. Yearly is pre-selected and shown first as the full yearly price, with "$3.25 a month · Saves $21 a year" as a second line.
- **Reminder:** an in-app local notification 3 days before the free month ends, only if the user allows notifications. The stores send their own notices as well **(verify what each store sends)**.
- **Company:** legal entity not decided yet; possibly in Azerbaijan or elsewhere outside the EU, the UK and the US. Please tell us if the choice changes your answers.

---

## 2. EU (Consumer Rights Directive and national law)

**Who is the trader**

1. **For EU buyers, who is the trader** under the Consumer Rights Directive (2011/83/EU) for an in-app subscription bought through (a) the Apple App Store and (b) Google Play? We understand that Apple acts as the developer's agent or commissionaire in some regions and that Google Play is the merchant of record for most countries **(verify both, per store and per country)**. Is the answer the same in every EU country, and does it depend on the store's developer agreement or on what the consumer sees?
2. **What follows from that answer.** If the store is the trader, which duties (if any) stay with us: pre-contract information, confirmation of the contract, withdrawal information, the withdrawal function? If we are the trader, does the store's flow meet any of these for us? Is there a risk that both are treated as traders?
3. **Alternative payments.** If we later sell Plus outside the store (for example on our website, or through a link-out allowed under the Digital Markets Act **(verify)**), we would clearly be the trader. Please list what changes.

**Pre-contract information and the order button**

4. **Information before purchase (CRD Art. 6 and 8).** Is our paywall plus the store sheet enough for: the main characteristics, the total price per billing period including taxes, the duration and renewal conditions, how to cancel, and the right of withdrawal? Must our screen show the right of withdrawal, or is the store's information enough?
5. **The order button (Art. 8(2)).** Does our "Start free month" or "Subscribe" button need the wording "order with obligation to pay" (or an equally clear phrase such as "Subscribe and pay" or "Start free month, then pay")? Or is the store's confirm button the order button? Our fallback if our button is the order step: "Start free month, then $39 a year" or "Subscribe and pay $39 a year". Which would you accept? (CJEU C-249/21 looks at the button's own words.)
6. **Free trial wording.** Is "Start free month" itself acceptable, given that the contract becomes paid automatically?

**Right of withdrawal (14 days)**

7. **Withdrawal for a digital service.** Plus is a digital service (Art. 2(16) of the Digital Content Directive **(verify)**). When does the 14-day withdrawal period start for a subscription that begins with a free month: at the start of the free month, or at the first paid period? Does the first paid renewal start a new withdrawal period?
8. **Starting during the withdrawal period.** The service starts immediately. If a consumer withdraws within 14 days, must they pay a proportionate amount (Art. 14(3))? Do we need an express request to start straight away and an acknowledgement (Art. 7(3) and 8(8))? Where should that appear, given the store sheet comes after our screen?
9. **Withdrawal information text.** If we owe it: please provide or approve a short withdrawal notice for the app (model form in Annex I(A) **(verify)**), in English, and say whether it must also be in the consumer's language when the app's language is English.

**The withdrawal function (in force since 19 June 2026)**

10. **Do we need a withdrawal button?** Directive (EU) 2023/2673 added a withdrawal function to the CRD (new Art. 11a **(verify article number)**), applying from 19 June 2026 to distance contracts concluded through an online interface. If the store is the trader, is the store's interface the one that must offer it? If we are the trader, must the function be in our app (for example in Me → Plan and family), and what must it look like (label, the confirmation step, the acknowledgement on a durable medium)?
11. **Refunds row.** We plan a "Refunds" row in Me → Plan and family that opens the store's refund page (Apple "Report a problem"; Google Play refund help). Is that useful, enough, or risky (could it be taken as our own withdrawal function)?

**Dark patterns and coming changes**

12. **Our paywall choices.** Are these acceptable under the Unfair Commercial Practices Directive and the Digital Services Act Art. 25 (if it applies to us at all **(verify)**): yearly pre-selected; "Saves $21 a year" calculated against our own monthly price (not a "price reduction" under the Price Indication Directive **(verify)**); the free-month reminder only if notifications are on?
13. **New proposals.** The Commission published a Digital Fairness Act proposal and CRD amendment proposals in November 2026 (subscriptions, cancellation, dark patterns). They are not law yet. Is anything likely to need design work before our launch? Recommended for us: review again when the texts are adopted.
14. **Language.** Several EU countries require consumer information in their official language **(verify)**. If the app is in English only for those users, what is the risk, and which countries matter most?

---

## 3. UK

15. **Who is the trader for UK buyers** on each store (as question 1)? What follows under the Consumer Contracts (Information, Cancellation and Additional Charges) Regulations 2013: pre-contract information, the 14-day cancellation right for digital content and services, and the consent and acknowledgement needed to start at once?
16. **The DMCC Act subscription contracts regime.** We understand the subscription rules in the Digital Markets, Competition and Consumers Act 2024 (Part 4, Chapter 2) are expected to start in **January 2027** **(verify the commencement date; secondary legislation and guidance were still awaited in October 2026)**. Please tell us what we must change, especially: (a) key pre-contract information and its placement; (b) the **reminder notice before a free trial ends** (our trial is about a month) and whether our in-app reminder, which depends on notifications, counts; (c) the **cooling-off period after a free trial converts** (we understand a new 14-day window with a refund) and after each renewal of a 12-month plan; (d) the easy exit (cancellation in a straightforward way, in one communication); (e) who owes all this when the store is the seller.
17. **Wording.** Is "Cancel any time" acceptable when cancellation stops the next renewal but does not refund the current period?

---

## 4. United States (California first)

18. **California Automatic Renewal Law** (Bus. & Prof. Code §17600 and following, as amended by AB 2863, in force for contracts entered into, amended or extended from 1 July 2025 **(verify)**). Please check our flow against: (a) the automatic-renewal terms shown "clearly and conspicuously" and "in visual proximity" to the request for consent (our summary line under the button and the terms block); (b) **express affirmative consent** to those terms, and whether the store's confirm button counts or we need our own step; (c) the acknowledgement after purchase with the terms and how to cancel (our success screen line, plus the store's receipt); (d) online cancellation in the same medium (store settings, 2 taps from our app); (e) notice of price changes; (f) the **annual reminder** for subscriptions, and who sends it; (g) record-keeping of consent.
19. **Free trial.** The law covers free-to-paid conversions. Our trial is the store's 1-month trial (28-31 days). We understand the extra pre-conversion notice applies only to trials longer than 31 days **(verify)**. Does any notice duty apply to us?
20. **Who is responsible.** Apple and Google are the merchants of record in the US **(verify)**. Does the California law (and the other states in 21) still apply to us as the business making the offer, or mainly to the store?
21. **Other states.** Which other state automatic-renewal laws (for example New York, Colorado, Minnesota, Virginia **(verify the current list)**) add anything to California's rules for an app like ours?
22. **Federal rules.** The FTC's "click to cancel" amendments to the Negative Option Rule were vacated by the Eighth Circuit in July 2025 **(verify current status)**. What still applies under ROSCA and FTC Act Section 5 for our flow?
23. **Health claims in US marketing.** Please confirm our store and website wording fits the FTC rules on health claims and the FDA General Wellness guidance (updated January 2026), using [compliance 2.3](compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) and the [intended-purpose memo](intended-purpose.md).

---

## 5. Privacy (short list; can be a separate engagement)

24. **EU and UK representatives** (GDPR Art. 27, UK GDPR): needed if the company is outside the EU and the UK?
25. **Health Connect privacy text.** Please review [our draft "Health Connect data" section](privacy-policy-health-connect.md) under the GDPR (Art. 9 consent, Art. 13 information, Art. 17 deletion) and as a US consumer health privacy policy (Washington My Health My Data Act, which asks for a separate consumer health data policy **(verify)**). Google requires the app to show this same policy on the Health Connect permissions screen.
26. **DPIA and DPO:** is a DPIA needed before launch, and must we appoint a DPO (Art. 37)?
27. **AI reading consent form ([consent ruling 2](consent-ruling-2026-11-30.md#2-is-statement--agree-and-continue-explicit-consent)).** (a) EU and UK: is a first-person agreement line ("By tapping "Agree and continue", I agree that ... which can show health information ...") placed directly above the button, with no checkbox, explicit consent under Art. 9(2)(a), given the ICO's "clear statement" wording? Or do you require a checkbox? (b) Washington MHMDA and similar state laws: is sending content to an AI processor for reading "sharing" that needs its own consent, or a disclosure to a processor? Does our screen give the disclosures needed for consent to collect?

**Added 1 Dec 2026 (health-data consent and withdrawal).** Background: the main health-data consent ("Processing health and lifestyle data to calculate the score") is shown in onboarding. When a user withdraws it in the app, we immediately stop scoring, reading Apple Health or Health Connect, AI reading and syncing health tables. Only the consent record itself (purpose, version, yes or no, time) still reaches our server.

28. **Erasure after withdrawal (GDPR Art. 17(1)(b), Art. 7(3); UK GDPR).** When a user withdraws the health-data consent, must we erase the health data already synced to our server without being asked? We understand the EDPB consent guidelines 05/2020 say data held only on consent should be deleted once consent is withdrawn, unless another basis justifies keeping it **(verify the paragraph)**. Or may we keep it until the user asks for deletion, so it is there if they turn the consent back on? If we must erase, within what time? May we keep the consent records themselves (to prove consent and withdrawal, Art. 7(1) and 5(2))? Please give the exact line for the withdrawal dialog.
29. **Data kept only on the user's phone.** Without the health-data consent, the app keeps the user's own check-in answers (mood, drinks) on their phone only. They are not scored, not synced and never sent to us or anyone else. Is that processing by us that needs Art. 9 consent, or is it outside our processing because we never receive it? The same question applies to showing steps and sleep read from Apple Health on the phone.
30. **Washington MHMDA and similar state laws, for the health-data consent (extends 27(b)).** (a) Is our onboarding health-data consent valid "consent to collect" under the MHMDA? (b) Is it "sharing" to send consumer health data to our hosting provider and AI vendor (processors), or to show a user's score to buddies the user invited and chose item by item? If buddy sharing is sharing, is our per-item buddy consent the separate sharing consent the Act requires? (c) Does the Act apply to us at all if we don't target Washington but English users there can download the app?
31. **UK: two consent forms in one app (follows 27(a)).** The onboarding health-data consent uses one unticked checkbox, "I agree that To-the-100 may process my health information to calculate my score", plus the primary button. It counts only when the box is ticked and the button tapped. The AI reading consent (27(a)) uses a statement directly above "Agree and continue", with no checkbox. If you accept the statement form for AI reading in the UK, is it a problem that the health-data consent uses a checkbox and the AI consent doesn't? If you don't accept it, is the checkbox form above enough for the UK, or do you need anything more?
32. **When we must ask again.** We plan to ask for the health-data consent again, and stop processing until the user answers, when any of these change: the kind of data, purpose or use; a processor, storage country or transfer country; retention; the controller; counsel rules that an old way of asking no longer counts; or a test-build grant reaches production. We won't ask again for wording-only changes. Is this list too long or too short under the GDPR, the UK GDPR and the US state laws? For example, does a new processor need fresh consent, or is updated information enough?

**Added 14 Dec 2026 (product events).**

33. **A local mark stored before consent (ePrivacy Directive Art. 5(3); UK PECR regulation 6).** Some people see their first score before they create an account. When that happens, the app writes one small mark into its own encrypted database on the phone: "first score seen" plus the day. It holds no score, answer or time of day. Nobody reads it off the phone, and it is not sent anywhere. After the user creates an account, the app sends one product event (`first_score_seen`, a name and a time) to our own database, but only if the user has given both the product-improvement consent (a separate toggle, off by default) and the health-data consent. The mark is deleted when the event is sent, when the user says no, when the user deletes their health information or account, or 7 days after that day, whichever comes first. We think the risk is low, but the mark is stored before any product-improvement consent and is not strictly necessary for the service. (a) Does storing it need prior consent under Art. 5(3) and PECR regulation 6, given the EDPB's broad reading of "storage" in Guidelines 2/2023 **(verify the adopted version)**? (b) If yes, is our later product-improvement consent enough, or must nothing be written before that consent? (c) Does the 7-day limit change your answer?

**Added 23 Dec 2026 (Switzerland, RF-127).**

34. **Switzerland.** We show people in Switzerland the same health agreement as people in the EU. (a) Is that text enough under the Swiss Federal Act on Data Protection, or does Switzerland need its own text and version? (b) What must the privacy policy add for Switzerland, for example the countries where data is stored or sent? (c) Do we need a representative in Switzerland?

---

## 6. What we need back

1. **A short written opinion** per market, with the provisions and guidance you rely on, and where practice differs from the text.
2. **Priority answers first:** who the trader is (1, 15, 20) and the order button and withdrawal function (5, 10), because the paywall is being built now. Then the DMCC Act regime (16), because of its January 2027 start. Then the consent questions (27-31, and 34 before the EU text is final), because they decide the consent screens and the withdrawal dialog before our first beta with real users.
3. **Exact wording** you would accept for: the button, the summary line, the terms block, the withdrawal notice (if needed), the after-purchase line and the reminder, in English.
4. **A list of documents** we need (terms of use, privacy policy, consumer health data policy, withdrawal notice).
5. **Timeline and a fixed or capped fee**, per market.
