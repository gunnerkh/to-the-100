# Verification with Docker, 16 Dec 2026 (Malik)

Docker is on again (founder item 15), so the checks that waited for the local database ran on `main` at 724b266.

## RF-19: hourly retry and 24-hour alert

| Run | Result |
|---|---|
| `supabase test db supabase/tests/28_account_deletion_retry_schedule.test.sql` | 24 of 24 pass |
| Mutation 1: `select cron.unschedule('retry-account-deletions')`, then pgTAP 28 | Fails test 10, "the retry runs hourly" |
| Mutation 2: also unschedule `check-overdue-account-deletions` | Fails tests 10 and 11, "the overdue check runs hourly" |
| `supabase db reset`, then pgTAP 28 | 24 of 24 pass; `cron.job` holds both jobs at `7 * * * *` and `37 * * * *` |

**Result: the local half is verified.** The schedule and the overdue alert work on the local stack. The test fails when the retry job is unscheduled, and when both are. The retry-only secret is covered by the `delete-account` Deno tests (22, 14 Dec record); locally it only logs that it is not configured. The row stays **fixed**, not verified, because the hosted run (a regional project with Vault secrets set) is still to do. Locally the retry logs `account_deletion_retry_not_configured: Vault secrets are missing`, as designed.

## G3: server erase, health epoch, account deletion, backup rule

| pgTAP file | Tests | Result |
|---|---|---|
| 04 export and deletion | 10 | Pass |
| 09 purge job (tombstones kept 30 days) | 17 | Pass |
| 14 health erase and account deletion | 43 | Pass |
| 16 two-phone health erase (health epoch) | 23 | Pass |
| 17 account deletion receipts | 21 | Pass |
| 18 account deletion requests | 35 | Pass |

Also from the 16 Dec Docker baseline ([status](../process/status.md), "Now (16 Dec 2026)"): edge functions 80 passed, and sync integration 8 of 8 after #334.

**Result: the pgTAP half of G3 passes on the local stack.** G3 (F15 checklist) also needs the restore runbook tried once, which needs a hosted project (the staging password, founder item 13). **G3 is not passed**, so the signed-in deletion wording (RF-08) still stays inside the team.
