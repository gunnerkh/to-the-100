# F8 area detail and consent sync: Dr. Fatima's answers, 1 Dec 2026

Answers [pillar detail](../design/pillar-detail.md) open questions and Gunduz's sync change (#83). **Guidance, not legal or medical advice.** **(verify)** items go to counsel; clinical values still need advisor sign-off (checklist 11).

## Area detail

**F1. Use "Moderate", not "Good".** Two meanings of "Good" invite misreading; "Moderate" is the GRADE word. Key `scoreInfo.evidence.moderate`, meaning line unchanged. Keep the "Research:" prefix so "Research: Moderate" on Alcohol can't read as "moderate drinking". Mapping accepted as a draft; advisors confirm.

**F2. Keep the denial.** The app's name invites the "years" reading (compliance 2.2 rule 3). Wording:
"It's a habits score, not a medical test. It doesn't diagnose anything or predict how long you'll live. Talk to your doctor if you have questions about your health."

**F3. (a) Use 22 from age 65.** Low weight carries more risk in older adults (GLIM malnutrition criteria use a higher BMI from 70), and our 65+ bands already score under 22 lower. Rule: no Body idea when BMI sits in a band scored lower for being low (from the `body` config). Unknown age: under-65 rule. "Nothing to change here right now." is fine; no weight line. **(b) Agreed:** never show BMI, waist-to-height ratio, VO2 max value or percentile, or a cardio-fitness class imported from Health ("Low", "Below average"). The user's own weight and waist may show when not hidden.

**F4, F7, F9: later**, before release. Build as drafted; those HW strings stay unsigned.

**F5. Acceptable.** Own counts with no limit, "over" or colour aren't a judgement. On the method page never "safe", "within limits" or "moderate drinking"; say "the score's weekly line".

**F6. Correct, and Home must follow.** Without the health-data consent, levels and points are processing without a basis. Reading Apple Health uses that same consent (3.3), so Home's Today rows should stop showing steps and sleep too. Counsel decides if phone-only display needs consent **(verify)**; until then, hide them.

**F8. Quote the answer; soften the step.**
- Status: "Your answer: someone smokes inside your home" / "Your answer: no one smokes inside your home".
- Idea: "Talk with the people you live with about smoking outside" (replaces "Keep your home smoke-free"). It invites rather than blames. Halimat: check it fits day counting.

**K5. Co-signed.** How your score works must still say Smoke-free counts 0 until the quit date (full method disclosure, Apple 1.4.1).

## Consent sync (#83)

**Acceptable.** A consent row (purpose, version, yes/no, time) isn't health data, and keeping it is how we prove consent and withdrawal (GDPR Art. 7(1), 5(2)). Conditions:
1. Only `consents` rows are pushed: no pulls, no other tables. (**changed by RF-152 and RF-226, Dr. Fatima, 23 and 27 Dec 2026:** signed in, such a phone also reads the country and consent decisions once someone has answered on it; before that it reads only the account's own consent decisions and keeps only the position. No health data is read or sent.)
2. A "no" is pushed too.
3. On a health withdrawal the server stops processing at once and the deletion offer follows. Counsel decides if synced health data must be erased without a request **(verify: GDPR Art. 17(1)(b), APPI)**.

**Snap-confirm 15.2 (#84). Kataoka's reading is correct.** "Each missing consent is asked again, health first." If health was turned back on in Me → Privacy, the next AI tap shows the AI screen only. Turning health back on never restores AI by itself.

## Health-consent version floor (requirement)

Force re-consent, before any further health processing or sync, for:
- a new kind of data, purpose or use (for example health items shared with buddies)
- a new or replaced processor, or a new storage or transfer country
- longer retention, or a new controller
- counsel ruling that the old way of asking no longer counts in a market (for example the Azerbaijan checkbox)
- a test-build grant reaching production

Never for wording, typo or translation fixes that keep the meaning.

The floor is set per market on the server, without an app release. Declining equals withdrawing; past processing stays lawful; every version's full text is kept. Hirao's scheme must mark each version as forcing or not; if it keeps dates, compliance 3.3's `{major}.{minor}` rule is amended to match.
