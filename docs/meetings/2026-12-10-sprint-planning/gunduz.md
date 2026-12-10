# Gunduz (backend and AI): round 1 report, 10 Dec 2026

**1. Done since 6 Dec**
- RF-15 (#236), RF-16 (#242, #243), RF-17 (#237), RF-18 (#239), RF-20 (#230), RF-22 with RF-94 (#251), RF-25 CI job (#250).
- RF-19: hourly account-deletion retry and 24-hour overdue alert (#248). The retry now uses a retry-only secret instead of the service-role key (#262).
- RF-21 server side: an old epoch cannot bring the wheelchair answer back (#249, pgTAP 29).
- The register on main still shows RF-19 and RF-21 as "open". They need marking fixed.

**2. Open and risks**
- **14 Dec needs no hosted Supabase (Low).** The build runs on dev phones (decision 57). With an empty `.env` the app is phone-only. Sync is possible against a laptop running `supabase start` on the same Wi-Fi. AI runs on the fake vendor only.
- **No hosted project exists (Med for the January beta).** None of these have run on a real host: staging step 5 (the gateway-key test), the exposed-schemas check, the RF-15 staging run (arch 13.5), rollback tests, and confirming the bundler picks up `core-ai-extraction`.
- **RF-97 (High for the sprint):** the edge-function tests never run in CI. A broken handler, RF-16 cap included, can merge green.
- **RF-98 (Med):** legacy JWT keys, deprecated early 2027.
- **AI (High for launch):** the Vertex adapter has never been called against the real service. It waits on the founder's Vertex account (due 18 Dec, decision 46). There is no accuracy number yet (launch bar 85%; RF-49 photos).
- **Still open:** RF-23 and RF-24 (P1); RF-89 (phone side of profile sync); RF-93; RF-64 to 67 and 69 to 72 (P2).

**3. Top 3 for 11-24 Dec**
1. **RF-97 with Hirao.** Done means a CI log shows the Deno tests ran and passed, and a missing Deno fails in CI. Size S. Depends on: Hirao (it edits `.github/workflows`).
2. **RF-24 self-harm §10 rulings.** Done means the 18 AZ phrases match and the `methodしたい` cases fail correctly. Size M. Depends on: Seima's collision report.
3. **Vertex live run plus the first eval report** (accuracy, latency, cost per log), then RF-98. Done means one real `ai-extract` call in the EU with no data kept, and the eval numbers reported. Size M. Depends on: the founder's Vertex account and a hosted staging project.

**4. Needs**
- **Founder:** the Vertex account (18 Dec). A go-ahead to create an EU staging project. Its database password, sent out of chat.
- **Hirao:** RF-97 pairing; review of RF-24.
- **Kataoka:** mark RF-19 and RF-21 fixed. Decide whether RF-23 is in this sprint.
- **Sulaman:** the phone half of RF-89 (0.25 day).
- **Malik:** the RF-25 test cases.

**5. Change**
Stop counting "fixed" until the hosted checks have run. A staging project now, even one holding only test data, would surface hosting problems before January instead of during the beta.
