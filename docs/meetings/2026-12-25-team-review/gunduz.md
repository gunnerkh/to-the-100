# Gunduz: server and AI

**(C)** = checked, with the source. **(J)** = my judgement.

## Correction to the agenda

A hosted test server **exists**: created 10 December in Frankfurt, empty, $0 a month (C: decision 75). I found no record of use since. Free projects pause after a week without activity (C: Supabase pricing), so it is probably paused (J). The backend README and `first-testflight.md` wrongly say there is none.

## 1. What is ready

**No server code is recorded as run on a hosted server** (C: backend README).

| Part | State |
|---|---|
| Email sign-in, sync | Built, tested on a local server |
| Apple, Google sign-in | Not connected (C: `authService.ts`) |
| Export, deletion | Built. Database tests pass locally; Apple, RevenueCat and hosted sign-in were only faked |
| Restoring a backup | Written, never tried |
| AI reading | Built, only used a fake AI |
| Subscriptions | Plan limits only, no purchases |

## 2. Smallest safe step to a hosted server

1. Founder: wake the project if paused, and enter the database password (item 13), never in chat.
2. Founder: allow draft agreements there (item 24). Without that, the server refuses health data.
3. Me: run the planned checks (architecture 13.5), load the 47 migrations, set keys, publish functions **with AI off**.
4. Two invented accounts sync, export and delete from the simulator.

**Cost:** $0. Our restore test needs automatic backups, so Pro, from $25 a month (C: Supabase pricing). **Time:** 1.5 days, worst case 3; restore test 1 to 2 more (C: launch estimates).

**New blocker for testers:** Supabase's built-in email reaches only our organisation's members, 2 messages an hour (C: Supabase docs). I found no email service or plan for one in the repo.

## 3. AI reading

Not close. No real photo has been read.

- **The default model is gone.** Our code uses `gemini-2.5-flash` (C: `vertexGemini.ts`). Google lists its retirement as 20 October 2026 (C: Google's model page). I should have caught this. It is a setting, but I couldn't confirm which replacements run in our EU regions.
- **The choice is unclear.** Decision 46 led to a planned Claude adapter; our code only speaks Gemini. Item 9 is open.
- **Real runs are locked** until EU processing, no storage, no training and a signed contract are verified. None is (C: `registry.ts`).
- **No photos are recorded as received.** 50 give a first look; the 85% test needs 200 per cuisine, each labelled by two people (C: labelling guide).
- **Time:** 2 days, worst case 4, after account and photos (C: launch estimates).

**Cost per person per month.** `docs/ai` has only a $50 test budget. This is my **unconfirmed** estimate: 3,000 tokens in, 500 out, Google's January prices plus 10% for regional use.

| Use | 3.5 Flash-Lite | 3.8 Flash |
|---|---|---|
| 1 read a day | $0.07 | $0.27 |
| Free limit, 3 a day | $0.21 | $0.82 |
| Plus limit, 30 a day | $2.13 | $8.17 |

At the Plus limit, 3.8 Flash costs more than the $5 price. If the model "thinks" first, cost could more than double, and our code doesn't count those tokens.

## 4. Deletion and sync: the right amount?

**No, too much, too early (J).** Of my 26 merged changes since 18 December, about 17 are deletion, sync or export (C: git log). Some were serious, such as deleted health records coming back (RF-131). But RF-182 to RF-184 were already accepted for the beta, and I did them before beta work that hasn't started. A day on a real server would teach us more than another week of reading code. The password blocked that, but I should have pushed harder.

## 5. Stop or simplify (J)

- Until real phones have synced, fix only data loss, leaks and false statements.
- No more Family server work before the beta.
- Lab photos after launch (decision B).
- First team build: no AI, email sign-in only.

## 6. Missing

- **Crash reports:** Sentry is chosen, but I found no code, owner or days.
- **Alerts:** overdue deletions only show as a failed job on the server. Nobody is told.
- **Total AI spending limit:** we limit each person, not the whole bill.
- **Email service:** section 2.
- **Backups:** depend on the plan choice (item 32).
- **Support:** address and backup person are already on the founder's list (10, 27).

**My next three:** hosted server, email service, crash reports with alerts.
