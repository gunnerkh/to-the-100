# Paywall, plans and subscription states

| | |
|---|---|
| Status | Draft 0.7, 30 Nov 2026: founder decision 40 applied (user-facing wording is "AI logs", never "AI reads": "Up to 30 AI logs a day"; key `paywall.cell.upToReadsPerDay` renamed `paywall.cell.upToLogsPerDay`). Draft 0.6, 30 Nov 2026: founder decisions 37 and 39 applied (paid 24-hour ceiling of 60, no reset on upgrade; "Up to 30 AI reads a day" replaces "Unlimited" everywhere, F9 closed); F7 closed by the weekly review team decision on insights. Earlier: decisions 26, 27 and 36 (store trial, family rules, Plus fair-use cap of 30 a day); team decisions in section 11 (replaces the short paywall section in [other-screens.md](other-screens.md)) |
| Owner | Halimat |
| Copy for lawyers | [Attachment C](../compliance/lawyer-attachment-c-paywall.md), 23 December 2026. Send that one, not this page |
| Related | [PRD F4, F14, flow 7](../product/prd.md), [decisions log 11, 16, 17, 20, 26, 27, 36, 37, 39, 40](../product/decisions-log.md), [compliance 4 and 8](../compliance/compliance.md#8-consumer-and-subscription-rules), [notifications](notifications.md), [glossary 13](../process/glossary.md#13-plans-and-payment), [wireframes](wireframes/paywall-help-permissions.html) |
| Compliance review | Dr. Fatima, 29 Nov 2026: required changes applied in 4.1, 4.2 and 5.1; reasoning and open legal items in [crisis and paywall review, section 3](../compliance/crisis-and-paywall-review.md#3-paywall-price-display-rules). **Japan, EU and US wording still needs counsel (lawyer to be hired by 12 Dec)** |
| Waiting on | Nothing from the founder. Counsel: Japan, EU and US wording (lawyer to be hired by 12 Dec) |

## 1. What is paid and what is free

Prices (decisions 11 and 17): **Plus** $5 a month or $39 a year; **family plan** (up to 5 people, including the payer: decision 27) $8 a month or $59 a year; first month free as the store's 1-month trial on both (decision 26). Regional prices are allowed, so the app **always shows the price string the store returns** (`localizedPrice` / `formattedPrice`) and never a hard-coded number. USD figures in this spec are examples.

| | Free | Plus |
|---|---|---|
| To-the-100 score and all 11 areas | Included | Included |
| Daily check-in, weekly review, focus | Included | Included |
| Buddies and cheers | Included | Included |
| Quit plan, Extras, Need help | Included | Included |
| Health numbers and lab report import | Included (manual entry and lab photos; lab photos don't count toward the 3 AI logs) | Included |
| Photo and voice logging (AI logs) | 3 a day | Up to 30 AI logs a day |
| Personal insights in your weekly review | Not included | Included (after 14 days of data; [weekly review 4.2](weekly-review.md#42-one-thing-we-noticed-plus)) |

Rules from the PRD that the paywall must never break:
- No score input is ever behind the paywall (F14). When the AI limit is reached, choosing the foods by tap always works.
- The limit is mentioned only when reached (F4). No "2 AI logs left" counters anywhere.
- **Every AI read that returns a result counts toward the 3, even if the user discards it. A read that fails because of an error doesn't count** (team decision, section 11, 29 Nov 2026). This replaces team decision 5 of 28 Nov ("failed or rejected logs don't count"): a rejected (discarded) result now counts; a failed read still doesn't.
- **Lab report photos never count toward the 3** (team decision, section 11). A lab import is rare and fills the Health numbers area, so it must not compete with meal logs.
- **Free edges (team decisions, section 11):** a read across midnight counts on the day it started; the server also refuses a Free user's 7th counted read in any 24 hours (only reachable by changing time zones).
- **Plus fair use (founder decision 36):** paid plans (Plus, the free month, family members) have a cap of 30 counted AI reads a local day, with a kind message and no upsell when reached; reviewed after launch.
- **Paid 24-hour ceiling and upgrades (founder decision 37):** paid plans also stop at 60 counted reads in any 24 hours (only reachable by changing time zones; same fair-use sheet). Counted reads made on Free earlier the same local day count toward that day's 30: one counter per local day, no reset when the user upgrades (3 Free reads, then Plus: 27 left today).
- **Never "Unlimited" (founder decision 39):** the paywall, the limit sheet and the success screen say "Up to 30 AI logs a day". The number is read from the fair-use config (`aiLog.paidPerDay`), never hard-coded in a string. Closes F9.
- **"AI logs", never "AI reads", in anything a user sees (founder decision 40):** matches glossary G49 and the Free wording ("today's 3 AI logs"), so one sheet never mixes the two. "Read" stays only in internal and server terms (`ai_log_attempts`, counting rules in this spec).

The full list of what counts is in [snap-confirm 6](snap-confirm.md#6-free-plan-counter-3-ai-logs-a-day).

## 2. Free month: the store's 1-month trial

**Decided (founder decision 26, 29 Nov 2026):** option **S**, the App Store / Google Play introductory free trial. Option G (an app-granted free month with no payment details) is **dropped**: there is no `freeMonthMode` flag, and every "G" state that used to be in this spec has been removed.

| | Store trial |
|---|---|
| Which plans | Every plan: individual and family, monthly and yearly. All four products carry a 1-month free introductory offer |
| How it starts | User taps "Start free month" on the paywall; the App Store or Google Play sheet asks them to confirm with their payment method; nothing is charged for 1 month |
| Until they start it | User is on Free (3 AI logs a day) |
| What happens at the end | The store renews into the paid plan they chose, unless they cancel. If they cancelled, they go back to Free (5.6) |
| Reminder 3 days before | Our notification "Your free month ends on 28 Dec" (compliance 8) plus the store's own notices |
| Eligibility | The store decides: one introductory offer per subscription group (Apple) / per subscription (Google). Individual and family share one group, so a user gets one free month in total, not one per plan. If not eligible, all free-month wording disappears |
| Where it is offered | Only where the paywall opens (section 3). **No extra free-month offer after sign-in** (decision 26) |

Trade-off we accept: users get the free month only if they open the paywall and confirm with a payment method, so fewer people will start a trial than with an automatic offer. In return the stores handle the end-of-trial notice, grace period and refunds, and trial-to-paid is measurable from store notifications. Because all four products sit in one subscription group, the store allows one introductory offer per group: someone who already used the free month on the individual plan gets no free month on the family plan, and the free-month wording disappears for them automatically.

## 3. When the paywall appears

The paywall is a **full-screen pushed screen** with a close button. It never opens on top of a half-finished check-in, never during onboarding before the first score, and never blocks a score input.

Wherever the paywall opens, a trial-eligible user sees the free month wording (4.1).

| # | Moment | Opens | How often |
|---|---|---|---|
| 3.1 | User tries a 4th AI log in a day | The **limit sheet** (bottom sheet), not the paywall. The paywall opens only if they tap "See Plus" | Every time they try, because they asked for it |
| 3.2 | ~~First time on Home after sign-in~~ | **Removed** (founder decision 26: no extra free-month offer after sign-in). The number is kept so event entry points don't shift | — |
| 3.3 | First app open after a free month that the user cancelled has ended | **"Your free month has ended"** sheet (5.6) | Once |
| 3.4 | Me → Plan and family → "See plans" | Paywall | When tapped |
| 3.5 | Family tab → "Cover your family" link, or the Family toggle on the paywall | Paywall with **Family** selected | When tapped |
| 3.6 | Weekly review, "Personal insights" teaser (one line, only for Free users, only on review day) | Paywall | When tapped; the teaser shows at most once a month |

Never: at app launch (apart from 3.3, once), after sign-in, from a notification, after a mood answer, inside Need help, on the app-lock screen, or more than once a day automatically.

### 3.1 Limit sheet (AI limit reached)

Copy from [daily check-in](daily-check-in.md) (string inventory 205-207); the body changed on 30 Nov for founder decisions 39 and 40:

- **Until the paywall is built (RF-192, 25 Dec 2026):** the body is "You've used today's {count} AI logs. You can still choose the foods yourself." (`ai.limit.freeReached`), with no "See Plus" and no free-month line. The weekly review teaser (3.6) is hidden too. The body and "See Plus" below return with the paywall.
- Body: "You've used today's 3 AI logs. Choose the foods instead, or get up to 30 AI logs a day with Plus." (`checkIn.snap.limitReached`, in code `ai.limit.freeReached`; **changed**: was "…or get unlimited logs with Plus"; `{count}` and `{paidCount}` from config)
- Primary: "Choose foods" (opens the Food card with chips; voice users get the same chips).
- Secondary: "See Plus" → paywall.
- Close button. Swiping it down returns to where the user was.
- If the user is trial-eligible, add one line under the body: "Plus is free for your first month." Nothing else changes.
- After midnight local time the count resets; nothing tells the user.

## 4. Paywall layout

Top to bottom. One primary button. The footer is sticky.

1. **Top bar:** close button (✕, 48 x 48 pt, label "Close") at the end side, visible from the first frame (never delayed or faded in). Back arrow instead when pushed from Me.
2. **Title:** "Get more from To-the-100" (string 339). When the user is trial-eligible: "Try Plus free for 1 month".
3. **What Plus adds** (ticked rows, 17 pt):
   - "Photo and voice logging: up to 30 AI logs a day" (founder decisions 39 and 40; was "Unlimited photo and voice logging")
   - "Personal insights in your weekly review"
   - Family selected only: "Covers up to 5 people, including you" (decision 27)
4. **What stays free**, said plainly: "Your score, check-ins and buddies stay free." (string 343; where buddies aren't available, at launch or in the user's country: "Your score and check-ins stay free.", **new, signed by Dr. Fatima**, 23 Dec 2026; AZ and JA to come) with a "Compare Free and Plus" link that expands the table from section 1 in place. Each cell is in words ("Included", "3 a day", "Up to 30 AI logs a day", "Not included"; never "Unlimited", decision 39), never a tick or cross alone and never "—" (on this screen "—" would read as missing data).
5. **Who is it for:** a two-option switch, "Just me" · "Family". Default "Just me", except entry 3.5.
6. **Plan options** (answer buttons, 64 pt minimum, single choice with tick):
   - **Yearly** (pre-selected): first line "$39 a year" (the billed amount is the largest price on the card); second line "$3.25 a month · Saves $21 a year". Both numbers are calculated from the store prices (`yearly / 12`, `monthly × 12 − yearly`) and the "saves" line is hidden if the calculation can't be made in that currency.
   - **Monthly:** "$5 a month".
   - Family shows "$59 a year · $4.92 a month · Saves $37 a year" and "$8 a month".
   - Screen reader: "Yearly, 39 dollars a year, 3 dollars 25 a month, saves 21 dollars a year, selected, 1 of 2".
7. **Terms block** (in the scroll area, directly above the footer, 15 pt, contrast 4.5:1, never smaller or lighter than other secondary text). Text depends on the case, see 4.1.
8. **Links row** (each a 48 pt target, wraps to a list at large text): "Restore purchases" · "Terms of use" · "Privacy policy". **Japanese storefront and JA app language:** add 「特定商取引法に基づく表記」 (the seller-information page required by the Specified Commercial Transactions Act, Art. 11), opened in the browser **(verify with Japanese counsel whether it is needed when the store is the seller of record; it costs nothing to show)**. "Terms of use" must include the subscription terms (Apple Schedule 2 asks for a working Terms of Use / EULA link).
9. **Sticky footer:**
   - Primary button (one line of 4.1 inside it, see below).
   - One summary line under the button that repeats the price, renewal and how to stop: for example "Free for 1 month, then $39 a year, renews every year. Cancel any time." It is at least 15 pt and the billed amount is never smaller than the word "Free" (Apple 3.1.2 reviewers reject paywalls where the trial is shown more prominently than the billed amount; California's renewal law asks for the terms "in visual proximity" to the button **(verify)**).
   - Secondary: "Not now" (G74). Same width as the primary, outline style, always visible without scrolling.

### 4.1 Button and terms wording

All amounts and dates are filled from the store. "{store}" is "App Store" on iOS and "Google Play" on Android. "{renewDate}" is the date of the first charge, formatted with `Intl` (28 Dec / 28 dekabr / 12月28日).

| Case | Primary button | Line under the button | Terms block |
|---|---|---|---|
| Eligible for the free month, yearly selected (individual or family) | "Start free month" (G73; JA see note below) | "Free for 1 month, then $39 a year, renews every year. Cancel any time." | "This is a subscription to Plus ({planName}). Your free month starts today. On {renewDate} you'll be charged $39, and then $39 every year until you cancel. If reminders are on, we'll remind you 3 days before. Cancel any time in your {store} subscriptions." iOS adds: "To avoid the charge, cancel at least 24 hours before {renewDate}." |
| Eligible, monthly selected | "Start free month" | "Free for 1 month, then $5 a month, renews every month. Cancel any time." | Same, with "charged $5" and "then $5 every month" |
| Not eligible (or free month used), yearly selected | "Subscribe" | "$39 a year, renews every year. Cancel any time." | "This is a subscription to Plus ({planName}). You'll be charged $39 today, and then $39 every year on this date until you cancel. Cancel any time in your {store} subscriptions." iOS adds the 24-hour line with the renewal date |
| Not eligible, monthly selected | "Subscribe" | "$5 a month, renews every month. Cancel any time." | Same, with "charged $5 today" and "then $5 every month" |

Family examples use the family prices ($59 a year, $8 a month).

Why "Subscribe" and not "Continue" (the old spec): a button that takes money must say so. "Continue" is also the step button (G75) on dozens of screens, so a user would learn to tap it without reading. New string, needs Seima (AZ, JA).

The store's own confirmation sheet follows the button. It is the final confirmation screen; Japan's Specified Commercial Transactions Act display items (price, period, renewal, how to cancel) must also be visible on our screen next to the button **(verify with Japanese counsel)**, which the terms block and summary line cover.

Compliance notes (Dr. Fatima, 29 Nov; details in the [review, section 3](../compliance/crisis-and-paywall-review.md#3-paywall-price-display-rules)):
- **{planName}** is the store product's display name ("Plus yearly", "Family plan yearly"), so the subscription's title and length are on our screen (Apple Schedule 2).
- **"We'll remind you"** is conditional because our reminder can't arrive if notifications are off (permissions 6.2). Don't promise the store's emails in our text; Apple and Google decide when they send them.
- **Japanese button:** 「1か月無料で始める」 risks reading as "this costs nothing", and the SCTA (Art. 12-6(2)) prohibits displays that hide that the tap is an application for a paid contract. Proposed: **「1か月無料で申し込む」** (申し込む makes it an application), with the summary line directly under it, for example 「1か月無料、その後は年額¥X（自動更新）。いつでも解約できます。」 **(verify with Japanese counsel)**. Not eligible: 「申し込む」 rather than a bare 「購読」.
- **EU:** our button is not the binding order button, because the store's sheet ("Subscribe" / "Abonnieren", etc.) is. If counsel finds that our screen counts as the order step (Art. 8(2) of the Consumer Rights Directive: "order with obligation to pay" or an equally clear wording), the EU fallback is "Start free month, then pay {price}" or "Subscribe". **(verify with EU counsel)**
- **Every language** needs the full terms block translated; partly translated pricing terms are a listed Google Play violation.

### 4.2 No dark patterns (acceptance rules)

- No countdown timers, "offer ends soon", fake discounts, crossed-out prices or "most popular" badges. The "Saves" line is allowed because it is a true calculation from the store prices.
- No pre-ticked extras. Yearly is pre-selected; the price shown for it is the full yearly amount, never only the monthly figure.
- Close button and "Not now" are visible from the first frame, at default and 200% text.
- No guilt or pressure words on "Not now" or anywhere ("No thanks, I don't care about my health", "You'll lose…").
- No trial toggle (a switch that turns the free month on or off). The free month is either offered or not.
- The paywall never reappears automatically after "Not now" on the same day, and 3.3 happens once. The paywall never opens by itself after sign-in.
- Cancelling is as easy as subscribing: Me → Plan and family → "Manage subscription" opens the store's subscription page (2 taps).
- No health claims for Plus ("Live longer with Plus"). Wording rules from [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) apply.
- **Billed amount most prominent:** on the plan cards and in the footer, the amount the store will charge (for example "$39 a year") is the largest price text. "Free" never appears in larger or bolder type than that amount inside the price area. The title "Try Plus free for 1 month" is allowed because the billed amount follows on the same screen without scrolling, at default and 200% text **(Apple review risk; verify at first submission)**. The per-month figure for yearly plans stays on the second line (Google Play lists "annual subscriptions that most prominently display their pricing in terms of monthly cost" as a violation).
- **Prices and tax:** shown exactly as the store returns them. We expect them to include tax in Japan (総額表示), the EU and the UK; in the US the store may add sales tax **(verify)**. Never add our own "excl. tax" price.

## 5. States

### 5.1 Loading and errors

| State | What the user sees |
|---|---|
| Loading prices | Skeleton of the plan cards (no prices, no button text) for up to 1 second, then "Loading plans…" text. Never a hard-coded price |
| Prices didn't load (store unreachable after 8 seconds) | Plan cards are replaced by "Couldn't load plans. Check your connection and try again." Primary becomes "Try again". "Not now" stays |
| Offline | "Plans need an internet connection. Everything else works offline." Primary "Try again"; "Not now" |
| User closes the store sheet without buying | Back on the paywall, no message, nothing changes |
| Payment failed | "The payment didn't go through, and nothing was charged. Try again, or check your payment details in {store}." Primary "Try again" |
| Payment pending (Google Play pending payment, Apple Ask to Buy) | Full screen: "Waiting for the payment to be approved. Plus turns on as soon as it's done. You can keep using the app." Button "Done". Me shows "Plus · waiting for payment" |
| Purchase succeeded | Short screen: title "Plus is on", one line ("Photo and voice logging, up to 30 AI logs a day, from now on" (decisions 39 and 40; was "Unlimited photo and voice logging from now on") or, with the free month, "Your free month ends on {renewDate}. After that, {price} a {period}, renews every {period}."), then a second line "You can cancel any time in Me → Plan and family." (an after-purchase notice with how to cancel, which California's automatic-renewal law asks for, **(verify)**), primary "Done". Done returns the user to where they came from; from the limit sheet it goes straight back to snap or say. No confetti, no animation under reduced motion |

### 5.2 Restore purchases

- Tapping "Restore purchases" shows "Checking your purchases…" (with text, not just a spinner).
- Found: "Your Plus plan is back." Primary "Done".
- Not found: "We didn't find a To-the-100 plan for this {Apple ID / Google account}. If you bought it with a different account, sign in to that account on this phone and try again." Primary "Done", link "Help and contact".
- Plan bought on the other platform (iOS ↔ Android): restore works through the To-the-100 account (server entitlement), not the store. The line under the button says "Signed in as {email or Apple/Google}" so the user knows which account is checked.
- Restore is also in Me → Plan and family.

### 5.3 Me → Plan and family

| Status | First line (under the name, string 350) | Plan screen shows |
|---|---|---|
| Free | "Free" | "See plans" (primary) |
| Free month (store trial) | "Plus · free month until 28 Dec" | Renewal date, price after the free month, "Manage subscription" |
| Plus active | "Plus · renews 28 Dec" | Plan, price, renewal date, "Change plan", "Manage subscription", "Restore purchases" |
| Plus, cancelled but still active | "Plus · ends 28 Dec" | "Your plan won't renew. Plus stays on until 28 Dec." "Manage subscription" (to resubscribe in the store) |
| Grace period (billing problem, Plus still on) | "Plus · payment problem" | "There's a problem with your payment. Plus stays on until {graceEnd} while {store} tries again." Primary "Update payment" (opens the store's payment page) |
| Account hold (Google, Plus paused) | "Plus is paused" | "Plus is paused because the payment didn't go through. Your score, check-ins and buddies work as usual." Primary "Update payment" |
| Expired, refunded or revoked | "Free" | Same as Free, plus one small line "Your Plus plan ended on 28 Dec." |
| Covered by a family plan | "Plus · {name}'s family plan" (see G71 for the AZ form) | "Your plan is paid by {name}. Your health data stays private: they see only that you're on the plan." Link "Leave the family plan" |

Grace period and account hold also show **one** sheet on the next app open (not a notification, not a Home card): the same text and button, plus "Not now". Never repeated after that; the Me row stays until it is fixed. The words never suggest the user did something wrong.

### 5.4 Family plan

- **Buying:** the Family switch on the paywall. After purchase the success screen's primary becomes "Invite your family" (opens the buddy invite flow with "Your family plan covers them" on) and the secondary is "Later".
- **What the payer sees:** billing only (compliance 8). The Family tab shows who has joined the plan ("Covered by your plan: Leyla, Murad") as names only. Plan membership never shares health data; sharing is the separate per-item "What I share" setting, all off.
- **Joining:** the invite says "{name}'s family plan covers you" (G71). Accepting the plan and becoming a buddy are two separate choices on the invite screen, so someone can join the plan without sharing anything.
- **Free month:** the family plan has the same store trial as the individual plan (decision 26). The payer starts it; members are covered during the trial like any other time. If the payer cancels during the trial, everyone returns to Free when it ends.
- **Places:** up to 5 people including the payer (decision 27), so the payer can invite 4. When the plan is full, the invite screen says "Your family plan is full (5 of 5). You can still invite buddies."
- **Leaving or being removed** (decision 27): the member keeps all their data and returns to Free; they see one line in Me ("You're on Free now. Your data is all still here."). No notification to anyone.
- **Payer cancels:** every member returns to Free when the plan ends. Members see the Me line above; no alarming message.
- **Someone already on their own Plus joins a family plan:** "You already have Plus. To avoid paying twice, cancel your own plan in {store} after joining." Link "Manage subscription". The app never cancels a subscription for the user.
- **Changing between individual and family:** all four products are in **one subscription group** (Apple) / one subscription with base plans (Google), so a user can't pay for both by mistake, and the store handles the price difference (Apple upgrade, Google replacement mode). "Change plan" in Me opens the paywall with the current plan marked "Your plan".
- **Apple Family Sharing:** off (decision 27). Family Sharing is not enabled on any App Store product; the family plan works only through our invite. If the founder turns it on later, this section needs a new state for "shared by your Apple family".

### 5.5 Free month reminder

Notification, in [notifications](notifications.md#types): "Your free month ends soon." (no date on the lock screen). Sent only if the user chose it: a visible, ticked option at trial start, "Remind me before my free month ends", and a switch in Me → Notifications (Dr. Fatima, PR #245 review, 6 Dec 2026). Tapping it opens Me → Plan and family, where the end date shows, not the paywall. It is sent once. The trial-start option's place and key are to be added here when this notice is built.

### 5.6 "Your free month has ended" (3.3)

Only for users who cancelled during the store trial (otherwise the store renews and nothing is shown). Bottom sheet, once:
- Title: "Your free month has ended"
- Body: "You're on Free now. Your score, check-ins and buddies work as before, with 3 photo or voice logs a day."
- Primary: **"Done"**. Secondary: "See plans" (opens the paywall). The sheet informs first and sells second, so the calm action is the primary one.

## 6. Large text, languages and accessibility

- **200% text:** the comparison table becomes a list of pairs ("Photo and voice logging · Free: 3 a day · Plus: up to 30 AI logs a day"). Plan cards stack the price lines. The sticky footer holds only the primary button, its summary line and "Not now"; at 200% the summary line may wrap to 2 lines and the footer may be up to 40% of the screen, and the terms block moves directly under the plan cards so it is next to the choice. Nothing truncates; prices never break inside the number (non-breaking spaces between currency and amount).
- **Currencies:** Azerbaijani manat prices look like "9,99 ₼" and Japanese yen like "¥800" (examples, not decided prices). Allow the price line 40% extra width; the "Saves" line wraps under the price at any size where it doesn't fit.
- **Japanese:** the terms block uses full-width punctuation and breaks only at 「。」 or 「、」; dates as 12月28日.
- **Azerbaijani:** "Plus" never takes a suffix; use "Plus tarifi" (G70). "Plan" for subscriptions is "tarif" (G72), never "plan" (that's the quit plan).
- **Screen reader order:** title, what Plus adds, what stays free, switch, plans, terms, links, primary, summary, Not now. The close button is reachable first and last.
- **Colour:** the selected plan has a tick and the word "selected" for screen readers; no colour-only states. No red anywhere, including payment problems.

## 7. Events (own database, neutral names)

`plans_viewed` (with entry point 3.1-3.6), `plan_selected`, `purchase_started`, `purchase_completed`, `purchase_failed`, `restore_tapped`, `plans_closed`. No health data in any event. Trial-to-paid (PRD target 25-35%) comes from the store server notifications, not from the app.

## 8. Usability test tasks (same 5 people per language)

| Task | Pass |
|---|---|
| Show the free month offer: "If you tap this button, what will you pay, and when?" | 4 of 5 say the amount and the date of the first charge |
| "How would you stop paying later?" | 4 of 5 point to Manage subscription or the store, without help |
| From the limit sheet: "You want to log this meal without paying." | 5 of 5 tap "Choose foods" |
| "You got a new phone. Get your plan back." | 4 of 5 find Restore purchases |
| Family (buyer persona Murad): "Will your mother see your weight?" | 5 of 5 say no |

## 9. Strings to add (for Seima)

New keys, English source here; glossary rows in [glossary 13](../process/glossary.md#13-plans-and-payment).

`paywall.offerTitle` "Try Plus free for 1 month" · `paywall.compareLink` "Compare Free and Plus" · `paywall.cell.included` "Included" · `paywall.cell.notIncluded` "Not included" · `paywall.cell.perDay` "{count} a day" · `paywall.cell.upToLogsPerDay` "Up to {count} AI logs a day" (**replaces** `paywall.cell.unlimited`, decision 39; renamed from `paywall.cell.upToReadsPerDay`, decision 40) · `paywall.benefit.logsPerDay` "Photo and voice logging: up to {count} AI logs a day" (**replaces** `paywall.benefit.unlimitedLogs`) · `paywall.success.body` "Photo and voice logging, up to {count} AI logs a day, from now on" (**changed**) · `checkIn.snap.limitReached` (**changed**, 3.1) · `paywall.who.justMe` "Just me" · `paywall.who.family` "Family" · `paywall.plan.perYear` "{price} a year" · `paywall.plan.perMonthPrice` "{price} a month" · `paywall.plan.saves` "Saves {amount} a year" · `paywall.subscribe` "Subscribe" · `paywall.summary.trial` "Free for 1 month, then {price} a {period}" · `paywall.terms.*` (three cases in 4.1) · `paywall.restore` "Restore purchases" · `paywall.terms` "Terms of use" · `paywall.privacy` "Privacy policy" · `paywall.success.title` "Plus is on" · `paywall.error.*`, `paywall.pending`, `paywall.restore.*` (5.1, 5.2) · `settings.plan.*` (5.3) · `family.plan.*` (5.4) · `paywall.ended.*` (5.6) · `checkIn.snap.limitTrialLine` "Plus is free for your first month."

## 10. Open questions

| # | Question | For |
|---|---|---|
| F1 | ~~"Up to 5 people": does that include the payer?~~ **Decided:** yes (founder decision 27) | — |
| F2 | ~~Store trial (S) or app-granted free month (G)~~ **Decided:** store trial (founder decision 26) | — |
| F3 | ~~Does the family plan also get a free month?~~ **Decided:** yes, the same store trial, one per subscription group (founder decision 26) | — |
| F4 | ~~Does a lab report photo count as one of the 3 AI logs?~~ **Decided:** no (team decision, section 11) | — |
| F5 | ~~Free month offer after sign-in?~~ **Decided:** no (founder decision 26); section 3.2 removed | — |
| F6 | Japan SCTA and EU pre-purchase information: is our terms block plus the store sheet enough? Also the price display rules (store price strings, "Saves" line, AZN/JPY formats) | Dr. Fatima's view: probably yes with the 29 Nov changes; **counsel to confirm** (questions in the [review, section 5](../compliance/crisis-and-paywall-review.md#5-open-items-for-the-founder-and-counsel)) |
| F8 | EU withdrawal and refunds: who is the trader for EU buyers (Apple / Google as seller or commissionaire, or us)? That decides who must offer the withdrawal function and the 14-day withdrawal information | EU counsel |
| F7 | ~~What do "personal insights" contain, so the comparison row is honest?~~ **Decided (team decision, Kataoka, 30 Nov 2026):** a short v1 list of three templates about the user's own days, with the rules in [weekly review 4.2](weekly-review.md#42-one-thing-we-noticed-plus) (weekly review K2). The comparison row adds "after 14 days of data" so nobody pays expecting an insight in week 1 | — |
| F9 | ~~May the paywall say "Unlimited" with the 30-a-day cap in the terms?~~ **Decided (founder decision 39, 30 Nov 2026):** no. It says "Up to 30 AI logs a day" (wording from decision 40) in the table, the benefit line, the limit sheet and the success screen | — |

## 11. Team decisions

> **Kataoka, 29 Nov 2026**
> - **Lab report photos don't count toward the 3 free AI logs a day.** The cost is small because lab imports are rare, and counting them would push users to skip the Health numbers area, which is worth 10 points. Gunduz: the `quota` function skips lab extractions; Malik: add a test that after one lab import and 2 meal logs, a third meal log goes through without the limit sheet.
> - **Option G is removed, not hidden.** With founder decision 26 there is no `freeMonthMode` flag to build. Sulaman and Gunduz: configure the 1-month free introductory offer on all four products (individual and family, monthly and yearly) in one subscription group.
> - **A discarded AI result counts toward the 3; an error doesn't.** Reverses team decision 5 (28 Nov) for discarded results; the founder has been told. A read counts when the server returns a result, whether the user saves, edits, closes, discards or retakes. Vendor errors, time-outs, dropped connections, unreadable photos or voice, "no food found" and Cancel before the result don't count. The limit sheet copy (3.1) is unchanged, and no counter is ever shown. Same rule and test cases in [snap-confirm 6, 11 and 14](snap-confirm.md#14-team-decisions).

> **Founder decision 36, 29 Nov 2026: Plus fair use.** 30 counted AI reads a local day on every paid plan, same counting rules as Free; on the 31st attempt a kind sheet ("You've logged a lot today…", [snap-confirm 6](snap-confirm.md#6-free-plan-counter-3-ai-logs-a-day)) with "Choose foods", never the paywall or "See Plus". Reviewed after launch. How "Unlimited" is worded is open question F9 (Dr. Fatima).

> **Kataoka, 29 Nov 2026: third round (AI limits)**
> - **Free ceiling of 6 counted reads in any 24 hours,** on top of the 3 a local day; the user sees the normal limit sheet (3.1).
> - **A read across midnight counts on the day it started.** The "resets at midnight" line in 3.1 is about new reads.
> - **`private.ai_log_attempts` is kept 35 days, then deleted;** Dr. Fatima adds this to the privacy policy.

> **Founder decisions 37 and 39, 30 Nov 2026**
> - **37: paid 24-hour ceiling and no reset on upgrade.** Paid plans stop at 60 counted reads in any 24 hours as well as 30 a local day; both show the fair-use sheet, never the paywall. Free reads already counted today count toward the 30 after upgrading (one counter per local day). The success screen doesn't mention the remaining count (no counters, F4 rule). Gunduz: `ai_log_reserve`; Malik: [snap-confirm 11](snap-confirm.md#11-test-cases-for-malik) tests 6d and 6e.
> - **39: "Up to 30 AI reads a day", never "Unlimited".** Comparison table, Plus benefit line, limit sheet body and success line changed (sections 1, 3.1, 4, 5.1, 6, 9); F9 closed. Seima: new AZ and JA for the four changed keys (native review batches 1 and 2 rows 118, 134, 159, 188 are superseded). Sulaman: read the number from config. Wireframes in `paywall-help-permissions.html` still show "Unlimited" (Halimat updates them with the next paywall frames; this page wins).

> **Founder decision 40, 30 Nov 2026: "AI logs", not "AI reads".** Every user-facing string says "AI logs" ("Up to 30 AI logs a day"), matching glossary G49. Changed in sections 1, 3.1, 4, 5.1, 6, 9 and F9; `paywall.cell.upToReadsPerDay` is renamed `paywall.cell.upToLogsPerDay`. Seima: the AZ and JA for the four decision-39 keys use the G49 term (AZ "süni intellekt qeydləri", JA 「AI記録」), not a word for "read". Halimat: the wireframe update above uses "AI logs".
