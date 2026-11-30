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
8. How your score works (G46): opens the in-app method screen, which opens every area's detail ([pillar detail 2.1 and 14](pillar-detail.md#21-entry-points); renamed from "Method and sources", K3 decided by the founder on 30 Nov 2026). No link to a public method page in v1: that page is Coming soon (K4).
9. Language and units.
10. Help and contact; About; Terms.

**Delete account:** two steps ("Delete everything?" then confirm). Explains what is deleted and that it can't be undone; cancels subscription guidance link to the app store.

### Consent ruling copy (Halimat, 30 Nov 2026)

From Dr. Fatima's [consent ruling](../compliance/consent-ruling-2026-11-30.md) ("Required changes" 3 and 4), approved by the founder. Sulaman takes the English from here; Seima does AZ and JA (ruling change 5). All lines are LEGAL: final wording waits for counsel, like the rest of [snap-confirm 15](snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026). Kataoka: snap-confirm 15.2's `aiConsent.statement` row needs the same new text.

**1. AI consent agreement line (changed).** Key `aiConsent.statement` (exists in `en.ts`, replace the value). The quotes are the curly ones already in `en.ts`:

> By tapping “Agree and continue”, I agree that To-the-100 sends my meal photos, voice recordings, text I type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above.

- Placement (ruling 2): in the **sticky footer, directly above "Agree and continue"**, so it is visible whenever the button can be tapped, at every text size. At 200% the footer grows (line, then button, then the secondary button); the paragraphs above scroll. The line is body text (17 pt), not secondary size.
- Test ID unchanged: `snap.aiConsent.statement`.

**1a. Checkbox variant (markets that need it; on for Azerbaijan).** New keys, same pattern as onboarding T4. Ticking is the act here, so the label drops "By tapping …"; Dr. Fatima to confirm:

| Key | English |
|---|---|
| `aiConsent.statementCheckbox` (new) | I agree that To-the-100 sends my meal photos, voice recordings, text I type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above. |
| `aiConsent.tickBoxError` (new) | Tick the box to continue. |

- One unticked box in the sticky footer, the label as its text, whole row 48 pt tall and tappable. The button is never disabled; tapping it unticked shows `aiConsent.tickBoxError` under the box (announced). Ticked, then the secondary action: stored as declined (ruling 2).
- Suggested test IDs: `snap.aiConsent.checkbox`, `snap.aiConsent.tickBoxError`.

**2. Turning off the health-data consent (new dialog).** Me → Privacy and data gets a row for the onboarding screen 3 consent, next to the AI reading row. No dialog for it exists yet in `en.ts`, so all keys are new. The AI line is Dr. Fatima's exact wording; the other lines are mine, for Dr. Fatima (HW) and Seima.

| Key | English |
|---|---|
| `me.privacy.healthData` (new, row) | Health information for your score |
| `me.privacy.healthDataHelper` (new, row helper) | Used only to build your score and suggestions. (Same words as onboarding screen 3's `consent.pointUse`, so Seima can reuse the translation.) |
| `me.privacy.healthOff.title` (new) | Turn off use of your health information? |
| `me.privacy.healthOff.body` (new) | Your score, area levels and weekly review will turn off. What you've already saved stays. You can turn this back on in Me. |
| **`me.privacy.healthOff.aiLine` (new, ruling 3)** | **AI reading of photos and voice will turn off too.** |
| `me.privacy.healthOff.confirm` (new) | Turn off |
| `me.privacy.healthOff.cancel` (new) | Keep on |

- Row state words reuse `me.privacy.on` / `me.privacy.off`.
- "What you've already saved stays" matches the AI dialog; Dr. Fatima to confirm it against [score display rules open question 4](score-display-rules.md) (what happens to check-in answers without this consent).
- `aiLine` is a **separate paragraph after the body**, shown **only when AI reading is On** (if it's already off the line would say nothing true). Same dialog style as "Turn off AI reading?": no red, primary "Turn off", secondary "Keep on".
- "Turn off" stores the health-data consent `granted = false` **and**, if AI reading was on, an `ai_logging` row `granted = false` at the current AI consent version, at once, on the phone, then syncs both (ruling 3). The AI reading row then shows "Off".
- **Turning health back on doesn't turn AI reading back on.** The toggle opens onboarding screen 3's consent (never flips silently); after it, AI reading stays Off, and the next AI tap shows both screens in order (decision 44).
- Suggested test IDs (Malik to add to e2e 3 with the build): row `me.privacy.healthData` with `.on` / `.off`; dialog root `me.healthOff` with `.title`, `.body`, `.aiLine`, `.confirm`, `.cancel`, `.saveError`.

## Need help?

Moved to its own spec: **[need-help.md](need-help.md)** (entry points including Me and the app-lock screen, layout, the automatic sheet on explicit self-harm language only, per-market crisis lines marked verify, offline and large-text states, test cases).

## Permission screens

See **[permissions.md](permissions.md)** (Apple Health, Health Connect and its rationale screen, camera, microphone, notifications; what happens on "no"; Me → Phone permissions).
