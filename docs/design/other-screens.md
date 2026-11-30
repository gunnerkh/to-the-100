# Family, quit mode, paywall, Me and Need help

| | |
|---|---|
| Related | [PRD F9, F10, F13, F14, F15](../product/prd.md); full specs for the [paywall](paywall.md), [Need help](need-help.md) and [permission screens](permissions.md) |

## Family tab

**Purpose:** encourage each other without pressure or exposure.

**Layout**
1. Title "Family".
2. Buddy list: name, avatar initial, one line of shared activity ("Reached her step goal today"), and "Cheer" button. Up to 5 buddies.
3. "Invite a buddy" button (link via WhatsApp, Telegram, LINE, SMS or copy link).
4. "What I share" settings: toggles per item, all **off** by default: Score · Steps · Check-in done · Focus progress. Never shareable: mood, alcohol, smoking, weight, health numbers.

**Cheers:** preset only: "Well done" · "Keep going" · "Thinking of you" · a heart. No free-text chat in Version 1.

**Invite flow:** sender chooses a name → share link → receiver installs or opens the app → sees "Leyla invited you to be health buddies" → accepts → chooses what to share (all off by default) → both see each other.

**Family plan link:** if the user pays for a family plan, invited buddies can join the plan from the invite screen ("Leyla's family plan covers you"). Plan membership never shares health data.

**States:** no buddies ("Health habits stick better with someone you know." + invite); pending invite ("Waiting for Murad"); buddy removed (silent, no notification to the other person).

**Safety:** block and remove a buddy from their row menu.

## Quit mode

**Entry:** Smoke-free pillar ("Start a quit plan"), onboarding offer, weekly review offer.

**Setup (3 steps):**
1. "When do you want to stop?" Today · Tomorrow · Pick a date (within 14 days).
2. "What usually makes you want to smoke?" chips: Coffee · After meals · Stress · With friends · Alcohol · Driving · Other.
3. "Price of a pack" (for money saved), optional.

**Daily:** the check-in shows "Smoke-free today?" Yes · I slipped. Slips: "That's okay. Every smoke-free day still counts." Status rule follows the scoring spec (3 or more smoking days in 7 means current again).

**Quit plan screen:**
- Days smoke-free (big number), money saved, a simple recovery timeline from public health sources (no personal medical claims).
- **"Craving help"** button: 2-minute guided breathing with a calm animation (static under reduced motion), then "Log what triggered it" (optional chips).
- Buddy cheer prompt: "Tell a buddy you're quitting?" (optional; shares only "Quit plan day 12" if the user agrees).

**Cut-down counter (opt-in, for smokers not ready to quit):** a plus/minus counter on the Smoke-free detail; does not change the score.

**Wording:** never "addiction", "treatment" or "cure". Use "quit plan", "smoke-free days".

## Paywall

Moved to its own spec: **[paywall.md](paywall.md)** (when it appears, free vs Plus, trial wording for both free-month options, restore purchases, family plan, grace period and account hold, no dark patterns).

## Me tab

1. Name and plan ("Plus · renews 28 Dec"; all plan states in [paywall 5.3](paywall.md#53-me--plan-and-family)).
2. **Need help?** (row 2, directly under the name, and on Me's first screen at 200% text; see [need-help.md](need-help.md#2-how-to-reach-it)).
3. Profile and main focus (birth year, sex, height, wheelchair, typical day, main focus, your why).
4. Plan and family (see [paywall 5.3 and 5.4](paywall.md#53-me--plan-and-family)).
5. Privacy and data: consents (health data, AI features, buddy sharing) with toggles; app lock; hide weight numbers; **Phone permissions** ([permissions 7](permissions.md#7-turning-things-on-later-me)); export my data; delete my account.
6. Notifications: daily check-in time, weekly review day, nudge on or off, quit reminders. Shows "Reminders are off in your phone's settings" when the permission is off.
7. Connected data: Apple Health / Health Connect status per item and "Fix connection" ([permissions 2 and 3](permissions.md#2-apple-health-ios)).
8. How your score works (G46): opens the in-app method screen, which links to the full public method page and opens every area's detail ([pillar detail 2.1 and 14](pillar-detail.md#21-entry-points); was "Method and sources", open question K3 for Kataoka).
9. Language and units.
10. Help and contact; About; Terms.

**Delete account:** two steps ("Delete everything?" then confirm). Explains what is deleted and that it can't be undone; cancels subscription guidance link to the app store.

## Need help?

Moved to its own spec: **[need-help.md](need-help.md)** (entry points including Me and the app-lock screen, layout, the automatic sheet on explicit self-harm language only, per-market crisis lines marked verify, offline and large-text states, test cases).

## Permission screens

See **[permissions.md](permissions.md)** (Apple Health, Health Connect and its rationale screen, camera, microphone, notifications; what happens on "no"; Me → Phone permissions).
