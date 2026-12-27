# Advisor shortlists (decisions 38, 70 and 86, RF-04)

| | |
|---|---|
| Status | Outreach approved by the founder on 12 Dec 2026 (decision 86). Letters not sent as far as we have recorded; nobody signed (27 Dec 2026) |
| Owner | Dr. Fatima (clinical and compliance); outreach: Kataoka; approval: founder |
| Related | [advisor brief](advisor-brief.md) (roles 2, deliverables 5, budget 6.3), [decisions log](../product/decisions-log.md) rows 38, 70 and 86, [review findings RF-04](../process/review-findings-2026-12-05.md) |

**The candidates' names, our notes about them and the letters aren't in the current files of this repository.** It is public, and the candidates are real people. The founder keeps the full version privately (27 Dec 2026).

| Role | Candidates | State |
|---|---|---|
| Mental-health advisor (D5 crisis-flow sign-off, D6 crisis-line table) | M1 and M2 approved for outreach; M3 as a backup | Not signed |
| Physician advisor (F7 bands, scoring values, D1, D2, D4) | P1 and a project on an expert marketplace (P3) approved; P2 held, because of a tie to a wearable company | Not signed |

Licence, ties to other companies and references are checked for everyone before a contract. No external tester without the physician's signature (decision 70), and no crisis card without D5 and D6 (decision 38).

- M3 is only a backup or second reviewer, never the only signature.
- P2 comes back only if P1 and P3 both fall through, and only if the founder accepts the tie to the wearable company in writing.
- **None of the mental-health candidates covers Japan or the English-speaking countries.** For D6, those helplines are checked against official sources ([need help 5](../design/need-help.md)).

## Extra resources (not advisors, but useful for D5 and D6)
- **Samaritans Online Harms Advisory Service** (UK charity). Advises tech platforms on self-harm and suicide content, safe design and signposting; weekdays 9:00-17:00. Good outside check of our crisis flow against their [guidance for online services](https://samaritans.org/about-samaritans/research-policy/internet-suicide/guidance-for-online-services). Cost and whether they review small apps: not verified.
- **ThroughLine** (runs findahelpline.com). Sells an API of helplines that it says are verified ([developer docs](https://developer.throughlinecare.com)). **Flag for counsel:** findahelpline.com's [terms](https://findahelpline.com/terms) forbid embedding the service in an app or using its data in a commercial product without permission. We only open the page in the system browser (need help 3.1, 5.1). I think a plain link is fine, but a lawyer should confirm. We must not copy their listings into `crisisLines.v1`.
