# Questions for Japanese counsel: privacy, medical-device and consumer law

| | |
|---|---|
| Status | Draft 0.2, for the founder to send to counsel |
| Prepared by | Dr. Fatima (clinical and compliance advisor) |
| Last updated | 1 December 2026 (questions 23-25: deletion after withdrawal, phone-only data, asking again). 29 November 2026 (questions 13-22: subscriptions, 特定商取引法 表記, the free-month button, Health Connect privacy text) |
| Related | [Privacy, legal and safety requirements](compliance.md), [intended-purpose memo](intended-purpose.md), [Azerbaijan questions](lawyer-questions-azerbaijan.md), [EU, UK and US questions](lawyer-questions-eu-uk-us.md), [paywall spec](../design/paywall.md) |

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

### Subscriptions: final confirmation screen, seller page and the free-month button (added 29 Nov 2026)

These go deeper than question 10. Our paywall wording is in the attached paywall spec (sections 4 and 4.1 to 4.2); please review the Japanese screens as well as the questions. Background: [crisis and paywall review, section 3](crisis-and-paywall-review.md#3-paywall-price-display-rules).

**How purchase works in our app.** Our paywall shows the plan, the free month and the terms. The user taps our button 「1か月無料で申し込む」 (proposed). The store's own purchase sheet (Apple or Google) then opens, showing the store's price and its confirm button (for example Apple's ダブルクリックで購入 or Google's 定期購入). The store takes the payment and handles refunds. Directly under the button: 「1か月無料、その後は年額¥X（自動更新）。いつでも解約できます。」. Our terms block in Japanese says, in substance: "This is a subscription to Plus ({plan}). Your free month starts today. On {date} you'll be charged ¥{price}, and then ¥{price} every {period} until you cancel. If reminders are on, we'll remind you 3 days before. Cancel any time in your {store} subscriptions." On iPhone it adds: "To avoid the charge, cancel at least 24 hours before {date}." Prices are the store's tax-inclusive strings (総額表示).

13. **Which screen is the 最終確認画面?** Under the SCTA rules on 特定申込み (Art. 12-6 **(verify article)**) and the CAA guideline on final confirmation screens, which screen counts as the final confirmation screen in this flow: our paywall, the store's sheet, or both together? If the store is the seller (14), does Art. 12-6 apply to us at all, or only to the store?
14. **Who is the seller (販売業者 or 役務提供事業者) for App Store and Google Play purchases in Japan?** We understand that Apple and Google sell digital content to Japanese users either as the seller or as an agent or commissionaire for the developer, and that this differs by store **(verify)**. Who owes the SCTA displays, and does the answer change if, under the Mobile Software Competition Act (スマホ新法, fully in force since 18 Dec 2025 **(verify)**), we later offer an alternative payment method?
15. **The six items on our screen.** If our paywall must carry the Art. 12-6 items, is our terms block enough for: (a) quantity and the content of the service; (b) price, including **each later period's price**, not only the first; (c) when and how payment is taken (store billing, first charge date); (d) when the service starts (at once); (e) the application period, if any (the free month offer has none); (f) cancellation terms, including the **"at least 24 hours before renewal" deadline** (we show it on iPhone; on Android, Google Play lets users cancel up to the renewal time **(verify)**)? Do we need to show the total for a set period (for example the first year) for an open-ended monthly plan, which the guideline calls desirable **(verify)**? Does the 3-day reminder line create any duty if a reminder fails to arrive?
16. **「1か月無料で申し込む」.** Is this button acceptable for a free month that turns into a paid subscription, or could 「無料」 on the button be a display that hides that the tap is a paid application (Art. 12-6(2) **(verify)**)? The summary line above sits directly under the button, and the billed amount is never smaller than the word 「無料」. Would you prefer 「無料体験を開始（その後有料）」, 「申し込む（1か月無料）」 or another wording? For the plain subscribe button (no free month): 「申し込む」 or 「購入する」 (our open question G79)?
17. **「無料」 under the Premiums and Representations Act.** Could 「1か月無料」 or our "Saves ¥{amount} a year" line (a true calculation against our own monthly price) be an 有利誤認 representation under the 景品表示法? Any rule on how large or close the later price must be?
18. **特定商取引法に基づく表記.** (a) If the store is the seller, do we still need a 特定商取引法に基づく表記 page (Art. 11 advertising displays **(verify)**)? (b) If yes, what must it list for a company outside Japan with no office in Japan: legal name, address, phone number, name of the responsible person, prices, payment timing and method, when the service starts, cancellation and refund terms, operating environment? (c) May we give the phone number "on request without delay" (遅滞なく開示) instead of on the page **(verify current CAA practice)**? (d) Where must it be linked: inside the app only, the store listing, our website, or all of these? We currently link it from the paywall's links row in Japanese.
19. **Cancellation and refunds.** Do Japanese rules require anything beyond "cancel in the store's subscription settings" (for example an in-app cancel route, or a statement on refunds for the unused part of a year)? Does the Consumer Contract Act (消費者契約法, 2023 amendment on explaining cancellation terms **(verify)**) add duties for us? There is no cooling-off for 通信販売; please confirm whether any 返品特約-type display applies to a digital service.
20. **Family plan.** The payer buys a plan for up to 5 people; members join by invitation and get Plus without paying. Does anything change for the SCTA displays or for the members (who are not parties to the purchase)?
21. **Our wording in Japanese.** Please review the Japanese terms block, the button, the success screen line on how to cancel, and the 3-day reminder text (we can send the strings and screenshots).

### Breach and other rules

11. **Breach reporting.** For a leak of special care-required information, what are the deadlines and content for the preliminary and final reports to the Personal Information Protection Commission and the notice to users **(verify: we understand a prompt preliminary report, a final report within 30 days, and that any leak of special care-required data must be reported regardless of number)**?
12. **Other rules.** Does the Telecommunications Business Act rule on external transmission of user information (外部送信規律) apply to our app, given we use crash reporting but no advertising SDKs? Are there other rules we should know (for example on health-check data, 18+ age gates, or the age at which users can consent alone)?

### Privacy policy text (added 29 Nov 2026)

22. **Health Connect privacy text.** Please review the Japanese version of our privacy policy's "Health Connect data" section ([English draft](privacy-policy-health-connect.md)), especially the purposes of use (利用目的), the description of our hosting provider (委託先) and the line on sharing with buddies, against the APPI. Google requires the app to show this same policy on the screen that Health Connect opens.

### Withdrawal and asking again (added 1 Dec 2026)

Background: when a user withdraws the health-data consent in the app, we immediately stop scoring, reading Apple Health or Health Connect, AI reading and syncing health data. Only the consent record itself (purpose, version, yes or no, time) still reaches our server.

23. **Deleting data after withdrawal.** After a user withdraws consent for special care-required information, must we delete or stop using the data already on our server without a request? Or only when the user asks, under the rights to request cessation of use or deletion (利用停止等, APPI Art. 35 **(verify article number after the 2020 amendment)**)? If deletion is required, within what time? May we keep the consent records themselves as proof?
24. **Data kept only on the user's phone.** Without the consent, the app keeps the user's own check-in answers (mood, drinks) on their phone only. They are never sent to us. Is that an "acquisition" (取得) of special care-required information by us that needs prior consent?
25. **When we must ask again.** We plan to ask for consent again, and stop processing until the user answers, when any of these change: the kind of data, purpose of use or use; a processor (委託先), storage country or transfer country; retention; the controller; you advise that an old way of asking no longer counts; or a test-build consent reaches production. We won't ask again for wording-only changes. Under the APPI, which of these need fresh consent and which only need updated purposes of use or a notice (for example, a change of 委託先 or a change of purpose within Art. 17(2) **(verify)**)?

---

## 3. What we need back

1. **A short written opinion** answering each question, with the provisions and guidelines you rely on, and where practice differs from the text.
2. **Priority answers first:** the PMD Act position (question 7) and the EU hosting position (question 5), since they affect product design. Then the paywall questions (13-16 and 18), because the paywall screens are being built now. Then the withdrawal questions (23-24).
3. **A review of our Japanese wording** for the score, health numbers, quit plan and alcohol screens (we can send screens and copy).
4. **A list of documents** we need: privacy policy in Japanese, terms, consent texts, 特定商取引法 page, breach plan.
5. **Timeline and cost estimate:** fixed fee or capped estimate for the opinion, and separately for drafting or reviewing Japanese documents.
