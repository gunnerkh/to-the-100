## Gunduz (backend and AI)

### Done and how good it is
- No backend or AI code yet. CI runs typecheck and unit tests only.
- The architecture plan is sound. Three gaps:
  - `health_daily` is missing from the synced list (5.2).
  - Encrypted lab files (compliance 3.4) have no home. They must stay on the phone.
  - The eval set size is inconsistent: 200 per language in the doc, 100-200 in total from the founder.

### Risks and gaps
1. **"85% food-group accuracy" is undefined.** Meals hold several of the 12 groups, so per-label accuracy is inflated. At 100 photos per cuisine the 95% margin is ±7 points. I propose micro-F1 ≥ 0.85 per cuisine, plus exact-set match and recall per group.
2. **Edge function region.** Supabase edge functions run near the caller unless pinned (verify). Photos from Tokyo or Baku could leave the EU.
3. **RLS leaks.** Views and security-definer functions skip RLS by default. The buddy view needs `security_invoker` and dedicated tests.
4. **Sync.** `updated_at` must be set by the server because client clocks drift. A device offline longer than the 30-day tombstone purge can bring deleted rows back.
5. **Family.** RevenueCat grants entitlements per purchaser, and Apple Family Sharing is a competing path. Edge cases: refunds, members leaving, mixed platforms.
6. **30-day deletion including backups** depends on the Supabase plan's backup retention (verify).
7. **Cost (unverified estimate):** about $0.001-0.005 per photo log. Free users would cost about $0.10-0.45 a month each, and heavy paid users 10-30% of the $5.
8. **Vendors to test (unverified):** Gemini on Vertex, Bedrock, Azure OpenAI EU Data Zone, Mistral. Zero retention often needs an abuse-logging exemption.
9. **Voice:** Azerbaijani speech recognition on the phone may not exist.

### My top 3 priorities for the next 2 weeks
1. **AI eval harness and spike**
   - Why: it picks the vendor and tests the launch bar.
   - Done means: a labelling guide; a frozen gold set double-labelled by natives, with agreement reported; a runner reporting accuracy per cuisine and per group with confidence intervals, p50/p95 latency, cost per log and schema rejects; 2-3 vendors compared.
   - Effort: 5 days, plus labelling.
2. **Supabase foundation**
   - Why: everything depends on it.
   - Done means: migrations with rollback scripts; RLS on every table plus the buddy view; CI tests against local Supabase proving cross-user and over-sharing reads are denied; a table registry that drives export and deletion; a PR with CI green.
   - Effort: 5 days.
3. **`ai-extract` skeleton and family entitlement prototype**
   - Why: privacy promises and spike 5.
   - Done means: enum-only schemas with no free text or mood; consent and quota checks; EU-pinned; no payload logs; tests against a mocked vendor; a RevenueCat sandbox purchase reaches the webhook and gives a member the entitlement, with refund and leave handled.
   - Effort: 4 days.

### What I need
- **Founder:**
  - At least 100 photos per cuisine plus 50 international ones, with no faces.
  - Two native labellers.
  - The vendor accounts opened by you, and about $50 for the spike.
  - A decision on Apple Family Sharing (I recommend off).
  - The legal entity for the DPAs.
- **Kataoka and founder:** sign off the metric. Decide whether failed logs count toward the quota and the rules when a family member leaves.
- **Dr. Fatima:** whether eval photos need consent; a review of vendor DPAs; the APPI position on Japan staying on the EU project.
- **Hirao:** where the backend and `core-units` packages live; Supabase in CI.
- **Sulaman:** the photo resize spec (it drives cost); on-device speech results for Azerbaijani and Japanese.
- **Malik:** review the RLS tests.
