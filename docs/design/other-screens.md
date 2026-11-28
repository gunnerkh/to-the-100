# Family, quit mode, paywall, Me and Need help

| | |
|---|---|
| Related | [PRD F9, F10, F13, F14, F15](../product/prd.md) |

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

**When it appears:** at the end of the free month; when a free user hits the 3 AI logs a day limit (sheet version); from Me → Plan. Never during onboarding before the first score, and never blocking a score input.

**Layout:**
1. Title: "Get more from To-the-100"
2. What Plus adds: Unlimited photo and voice logging · Personal insights in your weekly review · Family plan for up to 5 people (family plan only).
3. What stays free, said plainly: "Your score, check-ins and buddies stay free."
4. Plan choice (yearly pre-selected): Yearly $39 ("$3.25 a month") · Monthly $5 · Family yearly $59 · Family monthly $8. Regional prices shown in local currency.
5. Primary: "Start free month" (or "Continue" after the trial). Secondary: "Not now".
6. Small text: renewal date, how to cancel, restore purchase, terms, privacy.

**Rules:** no countdown timers, no fake discounts, no pre-ticked extras; "Not now" is always visible; Google Play grace period and account hold on.

## Me tab

1. Name and plan ("Plus · renews 28 Dec").
2. **Need help?** (always near the top).
3. Profile and main focus (birth year, sex, height, wheelchair, typical day, main focus, your why).
4. Plan and family.
5. Privacy and data: consents (health data, AI features, buddy sharing) with toggles; app lock; hide weight numbers; export my data; delete my account.
6. Notifications: daily check-in time, weekly review day, nudge on or off, quit reminders.
7. Connected data: Apple Health / Health Connect status and "Fix connection".
8. Method and sources (public methodology page).
9. Language and units.
10. Help and contact; About; Terms.

**Delete account:** two steps ("Delete everything?" then confirm). Explains what is deleted and that it can't be undone; cancels subscription guidance link to the app store.

## Need help?

**Entry:** Mood pillar top, Me tab, check-in Mood card link, and automatically when explicit self-harm language is detected in voice or text.

**Screen:**
1. Title: "You don't have to go through this alone"
2. "If you are in danger now, call [local emergency number]." (large call button)
3. Country-specific, verified crisis lines (name, hours, call and text buttons) for Azerbaijan, Japan, and the user's region for English; fallback to the local emergency number.
4. "Talk to someone you trust" with a button to message a buddy (opens the phone's messaging app, nothing sent by the app).
5. Small text: "To-the-100 is not a medical or emergency service."

**Rules:** no questionnaire score ever opens this screen automatically; the list is reviewed every 3 months by the mental-health advisor; the screen works offline (numbers cached).
