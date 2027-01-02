# Family, quit mode, paywall, Me and Need help

| | |
|---|---|
| Related | [PRD F9, F10, F13, F14, F15](../product/prd.md); full specs for the [paywall](paywall.md), [Need help](need-help.md) and [permission screens](permissions.md) |

## Family tab

> **Build spec (22 Dec 2026): [family.md](family.md).** Every screen, state, string and test ID for F10 Part 1 is there. This section keeps only a short summary and the tab dot.

**Purpose:** encourage each other without pressure or exposure.

- **Buddies:** up to 5, waiting invites included. A row shows the name and, on one line, only what that person shares: "Score 68 · Checked in today · 3 focus days this week". It never says why something is missing.
- **What I share:** set for each buddy and each item, all **off** at first: Score · Check-in done · Focus progress. Steps come in Part 2, as a count, never "reached the step goal" (the goal hints at age). Never shareable: smoking, vaping, the quit plan, the name of a focus, mood, alcohol, food, sleep, weight, health numbers.
- **Turning health information off turns all sharing off.** Turning it on again restarts nothing.
- **Cheers:** "Well done" · "Keep going" · "Thinking of you" · a heart. One per buddy per check-in day. No free text.
- **Remove and Block** end the link both ways, silently.
- **Family plan** lines on the invite come with F14. Plan membership never shares health data.

### Family tab dot (RF-110, 18 Dec 2026, Halimat)

Spec for build, together with the Family tab (F10). Until F10 ships, nothing in the app shows or mentions the dot (no "Coming soon").

**What counts as news.** Only two things, both already in Version 1:
1. **A cheer you received** (F10 preset cheers: "Well done", "Keep going", "Thinking of you", a heart).
2. **An invite you sent was accepted**: someone who was "Waiting for Murad" is now a buddy.

Never news, so never a dot: a buddy's shared activity or score changing (daily changes would turn the dot into pressure), a link ended, left, removed or blocked by the other person (that stays silent), a family-plan membership change, anything from the quit plan (smoking is never shared). An invite you *received* arrives through the link outside the app, so it is not tab news either.

**What sets it.** At least one news item with a server time later than this phone's "Family last seen" time. One dot, never a number, whatever the count. No dot while the Family tab is the screen in front: news that arrives then just appears on the screen with "New".

**What clears it.** Opening the Family tab, by any route: tapping the tab, a link from Home's Family card, or (Part 2) the "You have a new cheer." notification. Seeing the same cheer on Home's Family card does not clear it (one rule: the dot means "something new on Family"). When the Family screen is shown, "Family last seen" moves to the newest news shown, in the server's time, not the phone's clock. Items marked "New" keep the word for that visit and lose it on the next one.
- If the only news came from someone who is then blocked, removed or ends the link, the dot goes quietly.
- New install or new phone: "Family last seen" starts at the server time (`asOf`) of the first `family_overview()` answer on that phone, so older cheers are never a flood of news.

**Per phone, not synced.** "Family last seen" is a screen marker in this phone's local settings. It is not synced, not health data and not in Export my data. Someone with two phones may see the dot on the second phone after reading the news on the first; opening Family there clears it. That is acceptable for a P2 nicety and avoids a new synced column.

**Where the data comes from.** One call, `family_overview()`, when the app comes to the front, after each sync pass, when Home or Family opens, and after a Family action ([F10 plan 5 and 6](../architecture/f10-family-plan.md#6-the-tab-dot-rf-110)). It is not part of the sync pull. An accepted invite is news by its `linkedAt`, only on a link from my own invite; a cheer is news by its `sentAt`. Offline, the stored answer keeps the dot as it was.

**Look.**
- A filled circle, **10 pt** across, with a **2 pt ring in the tab bar's background colour** around it (14 pt overall), so it stays separate from the icon whether the icon is grey or blue.
- Position: the dot's centre sits on the **top-end corner** of the 24 pt icon (start and end, so it mirrors in right-to-left later). It overlaps the icon, never the label. The icon, the label and the 48 pt touch area do not move.
- Colour: the `accent` token. Light `#1F5FAD` on `#FFFFFF`, about 6.5:1; dark `#8AB4F8` on `#121212`, about 8.9:1. Both pass 3:1 for non-text marks. Never red, never orange.
- No animation: it appears and goes without a pulse, bounce or fade, with or without reduced motion.
- Draw it in the tab's icon component, not with `tabBarBadge` (sized for numbers, at least 18 pt, and has its own text). The dot itself is hidden from screen readers; the label carries the meaning.

**Screen readers.** The words come with the label, never the dot alone.
- iOS (VoiceOver): the tab's label becomes `tabs.a11y.labelNew`, "Family, new, tab, 3 of 4". VoiceOver adds "button" (and "selected") itself, as today.
- Android (TalkBack): the label is set to `tabs.a11y.labelNewAndroid`, "Family, new". TalkBack adds "tab" and the position itself, as today.
- Without news, the labels are exactly as now. The dot's arrival is not announced (no live region): it is heard when the user reaches the tab.
- On the Family screen, each new item reads "New" first in its row label, matching the visible word.

**Large text (RF-109 label rules unchanged).** The dot is on the icon, and the icon does not grow with text size, so the dot stays 10 pt at every size. The label keeps its rules: up to 1.2x, one line, shrinks to no less than 14 pt, never cut. The iOS long-press large-content viewer shows "Family" as today; the Family screen's "New" words are the large-text way to see what is new. At 200% the dot still never touches the label.

**On the Family screen** (full row layout: [family.md 4](family.md#4-buddy-row)):
- A received cheer shows on the sender's row, under the activity line: "Sent you a cheer: Keep going", or "Sent you a heart". Only the latest cheer from that buddy in the last 7 days is shown.
- A newly accepted invite replaces "Waiting for Murad" with a buddy row, under the name the person gave, which may be a different one. It says "Accepted your invite" on that first visit.
- Each news item carries the word **"New"** (a small neutral tag with the word, not a colour alone) on the visit when it is first seen.

**Strings (English, new; Seima for AZ and JA; nothing here touches health, so no Dr. Fatima check needed):**

| Key | English | Note |
|---|---|---|
| `tabs.a11y.labelNew` | {label}, new, tab, {position} of {count} | iOS only; a whole sentence, not a suffix, so AZ and JA can order the words |
| `tabs.a11y.labelNewAndroid` | {label}, new | Android only |
| `family.newTag` | New | Visible tag on new items, and read first in the row label |
| `family.cheer.received` | Sent you a cheer: {cheer} | `{cheer}` is one of the preset cheer words |
| `family.cheer.receivedHeart` | Sent you a heart | The heart cheer |

**Checks for Malik.**
1. A cheer received while on Home sets the dot; opening Family clears it; "New" shows once on that visit and not the next.
2. A sent invite accepted sets the dot on the sender's phone only.
3. The other person leaving, removing or blocking sets no dot, and clears a dot that only their cheer had set.
4. Changes in a buddy's shared steps, score or check-in never set the dot.
5. VoiceOver reads "Family, new, tab, 3 of 4"; TalkBack reads "Family, new" then its own "tab" and position; without news both read as today.
6. Light and dark: the dot is visible with Family selected and not selected; no red.
7. Text size at 200% (and Android font scale 2.0): the dot keeps its size and position and never covers the label.
8. **Part 2 only:** tapping the cheer notification opens Family with no dot left behind.

## Quit mode

> **Build spec (2 Dec 2026): [quit-plan.md](quit-plan.md).** It covers the date setup (one screen: Today · Tomorrow · Another day), the plan screen, change and stop, and smokers and vapers (decision 59). Setup steps 2-3, money saved, the recovery timeline and craving help below are **later**, not in that build ([quit plan 14](quit-plan.md#14-later-not-in-this-build)). The sketch below is kept for those. The buddy prompt is **removed for good** (decision 62, 2 Dec 2026): smoking is never shareable. The plan ends quietly at the first anniversary of the quit date (decision 61, [quit plan 6.3](quit-plan.md#63-the-first-anniversary-the-plan-ends-quietly-decision-61)).

**Entry:** Smoke-free pillar ("Start a quit plan"), onboarding offer, weekly review offer.

**Setup (3 steps):**
1. "When do you want to stop?" Today · Tomorrow · Pick a date (within 14 days).
2. "What usually makes you want to smoke?" chips: Coffee · After meals · Stress · With friends · Alcohol · Driving · Other.
3. "Price of a pack" (for money saved), optional.

**Day 1 (decision 54, 1 Dec 2026):** the quit date is always day 1. On that day Smoke-free shows the "Day 1" message, which names day 2 and the time the check-in day starts ("…on day 2, from 04:00"), never "tomorrow". Smokers see no points that day; vapers keep their 3 points shown and see the vaper line ([pillar detail 11](pillar-detail.md#11-smoke-free)).

**Daily:** the check-in shows "Smoke-free today?" Yes · I slipped. Slips: "That's okay. Every smoke-free day still counts." Status rule follows the scoring spec (3 or more smoking days in 7 means current again).

**Quit plan screen:**
- Days smoke-free (big number), money saved, a simple recovery timeline from public health sources (no personal medical claims).
- **"Craving help"** button: 2-minute guided breathing with a calm animation (static under reduced motion), then "Log what triggered it" (optional chips).
- ~~Buddy cheer prompt~~: removed (decision 62). No quit-plan screen offers to tell or share with a buddy.

**Cut-down counter (opt-in, for smokers not ready to quit):** a plus/minus counter on the Smoke-free detail; does not change the score.

**Wording:** never "addiction", "treatment" or "cure". Use "quit plan", "smoke-free days".

## Paywall

Moved to its own spec: **[paywall.md](paywall.md)** (when it appears, free vs Plus, trial wording for both free-month options, restore purchases, family plan, grace period and account hold, no dark patterns).

## Me tab

**Look (part 5, 26 Dec 2026):** three cards: Need help? and How your score works; the rows of Privacy and data under their heading; Sign in or Sign out. Sizes and lines: [notes.md 32](looks-2026-12-25/notes.md). Rows are at least 56 pt high.

**Step 1 (26 Dec 2026, Halimat):** a new second card with Profile, Notifications, and Language and units, between the first card and Privacy and data ([screens-2.html](step1-2026-12-26/screens-2.html) 6). All other rows stay as they are.

1. Name and plan ("Plus · renews 28 Dec"; all plan states in [paywall 5.3](paywall.md#53-me--plan-and-family)).
2. **Need help?** (row 2, directly under the name, and on Me's first screen at 200% text; see [need-help.md](need-help.md#2-how-to-reach-it)).
3. Profile (birth year, sex, height, wheelchair, weight, waist, hide weight numbers, tobacco, alcohol): [profile.md](profile.md). Main focus, typical day and your why come later.
4. Plan and family (see [paywall 5.3 and 5.4](paywall.md#53-me--plan-and-family)).
5. Privacy and data: consents (health data, AI features) with toggles; **Your country**, directly after them ([below](#your-country-22-dec-2026-halimat)); **What I share**, a row that opens that section on Family (with F10; sharing is set per buddy, so there is no single switch, [family.md 12.4](family.md#124-other-places)); app lock; **Phone permissions** ([permissions 7](permissions.md#7-turning-things-on-later-me)); **Export my data** ([below](#export-my-data-pd4-2-dec-2026)); **delete my health information** (F15, [below](#health-off-and-deleting-health-information-decision-51-1-dec-2026)); delete my account. The two delete rows are last, in that order.
6. Notifications: daily check-in reminder (on or off, time), weekly review (day, reminder on or off, time), "Show details in notifications". Shows "Reminders are off in your phone's settings" when the permission is off. Build spec: [notifications, NT7](notifications.md#me--notifications-nt7-build-spec). No nudge setting (the app's own nudge is Coming soon, decision 71). Quit-plan and sleep reminders, buddy cheers (off until turned on) and the free-month notice get a switch here when they are built.
7. Connected data: a row under Profile, only while health information is on. It shows what arrives from Apple Health or Health Connect, and has the button **Connect Apple Health** or **Connect to Health Connect** while this phone isn't connected ([Connected data](connected-data.md), [permissions 7.1](permissions.md#71-connecting-after-setup-rf-154)).
8. How your score works (G46): opens the in-app method screen, which opens every area's detail ([pillar detail 2.1 and 14](pillar-detail.md#21-entry-points); renamed from "Method and sources", K3 decided by the founder on 30 Nov 2026). No link to a public method page in v1: that page is Coming soon (K4).
9. Language and units: [language-and-units.md](language-and-units.md). Until the units are built (1e) the row and its screen are called "Language".
10. **Help and contact**: a row that opens its own screen with Email us, Privacy policy, Terms of use and the app version ([below](#help-and-contact-1f-26-dec-2026-halimat)).
11. **Sign out** (signed in only; last row; [below](#sign-out-and-the-account-mismatch-screen-architecture-533-4-dec-2026)).

### Help and contact (1f, 26 Dec 2026, Halimat)

| | |
|---|---|
| Status | **Built** (Gunduz, 26 Dec 2026). The founder approved the drawing on 26 Dec: [screens-3.html](step1-2026-12-26/screens-3.html) 11 to 14 |
| Rules | [Dr. Fatima's ruling 5.12](../compliance/step1-rulings-2026-12-26.md#512-help-and-contact-terms-version-1f-26-dec) |
| Waits for | **Founder and counsel:** the support address, the policy and the terms. The app reads the three addresses from the build's settings (`apps/mobile/.env.example`); `{language}` in a web address becomes en, az or ja. Preview and production builds refuse a web address without it; one page for all languages can use `?lang={language}` |

**One row in Me, "Help and contact", that opens its own screen.** A card in Me was the first idea. With the signed text and the way to Need help?, it would put a paragraph and five lines in the middle of Me, and everyone would scroll past them each time. On its own screen the text is read at the right moment: just before someone writes.

**The row in Me:** in the last card, above "Sign in" or "Sign out"; alone in that card when there is no such row. No icon, with a chevron. It shows for everyone, signed in or not, also with the score off. "Need help?" stays where it is, in Me's first card.

**The screen:** route `/help-and-contact`, pushed, with Back and no tab bar. Back returns to Me with the focus on the row. No primary button: nothing here has to be done. The [paywall](paywall.md)'s "Help and contact" link opens this screen too.

| Order | Part | What it does |
|---|---|---|
| 1 | Title "Help and contact" | — |
| 2 | Plain text, 17 pt: "If you email us, please leave out health details if you can. We can't give medical advice, and we may not read your email the same day. If you need help now, open Need help?" | Always the same for everyone. Not a warning: no icon, no colour. The words "Need help?" in it aren't a link, because a link inside a sentence is a small target |
| 3 | Card: "Need help?" with the open hand and a chevron, directly under the text | Opens the Need help screen; Back returns here. Works without internet or an account |
| 4 | Card: "Email us", under it the support address in secondary text, with a chevron | Opens the phone's mail app with only the address filled in: no subject, text, version, phone model, language or account ID |
| | Same card: "Copy address", in the link colour, no chevron | Copies the whole address. "Address copied" shows under it and is announced. If the copy fails, nothing is claimed |
| 5 | Card: "Privacy policy" and "Terms of use", each with a chevron | Open the web page in the phone's browser, in the app's language. The address holds nothing about the person |
| | Same card, last: "App version: 1.0.0" | Plain secondary text, not a button. Only the version number |

- **The address always shows**, so a person can also use it from another phone or a computer. It can be selected with a long press only if that doesn't get in the way of the tap; "Copy address" is the real way.
- **Team builds:** a row without a real address is hidden. While the support address is the placeholder, the whole email card is hidden and so is the text (part 2), which is only about writing to us. "Need help?" and the version always show. Preview and production builds refuse (ruling 5.12).

**States**

| State | What the person sees |
|---|---|
| **No mail app, or it can't be opened** | Under the address: "No email app opened. You can copy the address." It is announced, and the focus stays on "Email us". No window and no red. The line goes when the person leaves the screen or a mail app opens |
| **No internet** | "Email us" works as normal: the mail app keeps the message. Under "Privacy policy" and "Terms of use": "Needs internet". The rows stay visible, and a tap does nothing. When the internet is back, the line goes |
| **The browser can't be opened** | Nothing changes on the screen |

**Large text, Azerbaijani and Japanese**
- Everything wraps, nothing is cut, and the page scrolls. The chevron stays on the label's line. A long address breaks at any character, never with "…" and never with an added hyphen.
- **Azerbaijani:** all rows fit on one line at 100% on 360. At 200% "Bizə e-poçtla yazın" takes 2 lines; keep "e-poçtla" together when it is drawn.
- **Japanese:** all fit on one line at 100%. At 200% on 360, 「プライバシーポリシー」 is too long for one line: allow the break after 「プライバシー」 only. 「アプリのバージョン：1.0.0」 breaks after 「アプリの」. The title breaks 「ヘルプと / お問い合わせ」, as in Me's row; only where 「お問い合わせ」 is wider than the line (200% on 360) it breaks freely, or its last character would stand alone on a third line.

**Screen reader**
- Order: title, text, "Need help?", "Email us, {address}, button", "Copy address, button", "Privacy policy, link", "Terms of use, link", the version as plain text. Offline, the two links have the hint "Needs internet".
- The focus starts on the title. When the person comes back from Need help, the mail app or the browser, it is on the row they used.

**Texts**

| Key | English | Status |
|---|---|---|
| `me.privacy.deleteAccount.emailUs` | Email us | In the app, reuse. Never with that screen's `emailSubject` |
| `help.link` | Need help? | In the app, reuse |
| `help.chat.offline` | Needs internet | In the app, reuse |
| `settings.help.privacyPolicy` | Privacy policy | New key, words approved (5.12). AZ and JA from [batch 2](../localisation/native-review-batch-2.md) row 181 |
| `settings.help.terms` | Terms of use | New key, words approved (5.12). Batch 2 row 180 |
| `settings.help.appVersion` | App version: {version} | New key, words approved (5.12). AZ and JA drafts are in `debugHealth.details.appVersion` |
| `settings.help.beforeEmail` | If you email us, please leave out health details if you can. We can't give medical advice, and we may not read your email the same day. If you need help now, open Need help? | **Signed** (5.12). Seima translates; "Need help?" must match `help.link` in each language |
| `settings.help.title` | Help and contact | **Signed** (5.12). Me row and screen title. String 362 in the [inventory](../localisation/string-inventory.md), never in the app |
| `settings.help.copyAddress` | Copy address | **Signed** (5.12), new |
| `settings.help.addressCopied` | Address copied | **Signed** (5.12), new. No full stop, like "Number copied" |
| `settings.help.noEmailApp` | No email app opened. You can copy the address. | **Signed** (5.12), new |

**Test IDs:** `tabs.me.helpAndContact`; `me.helpContact` (root), `.back`, `.title`, `.beforeEmail`, `.needHelp`, `.emailUs`, `.noEmailApp`, `.copyAddress`, `.addressCopied`, `.privacyPolicy`, `.terms`, `.appVersion`.

**Test cases (Malik)**
1. "Email us" opens the mail app with the right address and nothing else: no subject, no text.
2. Phone with no mail app: the line under the address. "Copy address", then paste it somewhere: it is the whole address. A failed copy says nothing.
3. Airplane mode: "Email us" and "Need help?" work; the two web rows say "Needs internet" and don't open.
4. Placeholder support address in a team build: no text and no email card. No policy or terms address: that row is hidden. "Need help?" and the version still show. Preview and production builds refuse.
5. Signed out, and with the score off: the row and the whole screen are there. The text is the same for everyone.
6. 200% in EN, AZ and JA on 360 x 800, light and dark, with a long address: nothing cut, everything reachable.
7. VoiceOver and TalkBack: the order and labels above, and the focus back on the row.

#### The privacy policy before the health agreement (separate piece, later)

**Not part of 1f. It must be in before the first build for anyone outside the team** (ruling 5.12, condition 4): people must be able to read the policy before they agree, and Me comes too late for that.

- **Where:** onboarding screen 3 and the health agreement screen, which asks the same question later. A text link "Privacy policy" (`settings.help.privacyPolicy`) on its own line after the explanation ("Read more") and **above the tick box**. At least 48 pt tall. Also when the agreement is asked again after a change.
- **It opens the policy text kept in the app** (ruling 5.12, point 5), on iPhone and Android, in the same version as the web page. It is made once: the same text as on the Health Connect screen ([permissions 3.3](permissions.md#33-health-connect-rationale-screen-how-hale-uses-your-health-data)). The rows in Me still open the web pages.
- **The page:** pushed, with Back, the title "Privacy policy", the version and date, and the text in 17 pt. Headings are marked, so a screen reader can jump between them. It scrolls, with no tick box and no main button.
- **Back** returns to the agreement with everything as the person left it: the same step, the tick, "Read more" open or closed, the scroll position. The focus is on the link. Opening the page never counts as agreeing, and it is never required.
- **Offline:** works as normal. People can read and agree without internet, and nothing says "Needs internet".
- **Team builds without the text:** no link. Agreeing offline works as today.

**If a build for people outside the team doesn't have the text** (the fallback in 5.12). My advice is not to need it: preview and production builds refuse without the text, as they do without the web addresses. If it is needed after all:
- The link opens the web page. Offline, a tap on it does nothing.
- **Decided 26 Dec 2026 (project lead, on Halimat's advice): preview and production builds refuse when the policy text is missing**, as they do for the web addresses, so nobody outside the team sees the case below. The line isn't built or translated; it is kept only in case that check can't be made.
- Offline, nobody can agree. A tap on the main button saves nothing and asks the phone for nothing. This line then shows under the tick box, in the place of "Tick the box to connect Health.", and is announced: **"You need internet to read our privacy policy before you agree. You can also agree later in Me."** (`healthConsent.needsInternet`, **new, not signed**; Dr. Fatima signs first, then Seima). It follows the message rules of [onboarding, screen 3](onboarding.md#screen-3-your-data-your-choice): one message at a time, and its space stays.
- The tick stays, and "Continue without agreeing" works as always. When the internet is back, the line goes, but nothing is agreed by itself: the person taps the button again.

The picture and the exact place are drawn when this piece is planned.

### Your country (22 Dec 2026, Halimat)

**RF-130: its own PR (Sulaman), before any build leaves the team. Not part of F10.** What belongs to buddies is marked "with F10" and comes with it. The rules are Dr. Fatima's (22 Dec 2026); the dialog text is hers too, for counsel. **All English in 7 is signed or approved by her, 22 Dec 2026;** the rows marked "for counsel" stay inside the team until counsel answers. It changes the saved market (`user_settings.consent_market`, [architecture 13.4](../architecture/architecture.md#134-health-consent-versions-build-design-c1-c7-1-dec-2026-hirao)), which decides the health agreement and, with F10, whether Family is open ([family.md 3.5](family.md#35-family-isnt-open-in-my-country)). No new data is stored: only the market, never the exact country.

**1. The row.** Me → Privacy and data, after the AI reading row: "Your country", the saved choice under it as the helper line, and a chevron (`LinkRow`). No choice saved: no helper line. It works signed out and offline. **With F10, one exception:** offline, when something is shared or the app can't tell, the row says "Needs internet" in place of the chevron and doesn't open. In the same case with a lost session, it opens sign-in.

**2. The country screen.** A pushed screen: Back, title "Your country", one paragraph, then six radio rows of at least 48 pt. The saved one has a tick and reads as selected. No search, no Save button, nothing suggested.

1. European Union, Norway, Iceland, Liechtenstein or Switzerland
2. United Kingdom
3. United States
4. Japan
5. Azerbaijan
6. Another country

Six rows, not a list of countries, because these are all the agreements there are. Moving inside row 1 changes nothing.

**3. What a tap does.**

| Situation | What happens |
|---|---|
| The saved choice | Nothing |
| Health information is on, or an agreement is waiting | The dialog (4) |
| Health information is off (the last answer is "no") or was never answered | Saved at once, no dialog, back to Me. Turning it on later shows the new country's agreement |
| Back to the country whose "yes" is still the latest answer. The latest answer decides (Dr. Fatima, 22 Dec): if anything was answered in between, the old "yes" doesn't return and the rows above apply | Saved at once, no dialog, back to Me. The old "yes" counts again and the score returns. With F10: sharing stays off |

**With F10, the last two rows get a dialog too** when the person has buddies or the app can't tell (Dr. Fatima, 22 Dec): title "Change your country?", text "Buddies aren't available in every country. If they aren't available there, sharing stops both ways and won't start again by itself.", the same two buttons. "Change country" then saves and goes back to Me; no agreement opens. In Part 1 the app can't know whether the new country is open, so the dialog always shows in these cases. In the first version these two rows have no dialog.

**4. The dialog** (`ConfirmDialog`). At 200% it must scroll, buttons at the end; RF-130 adds the scroll view to the shared component and checks the dialogs that already use it. Title "Change your country?". Body as in the table below. Primary "Change country", secondary "Cancel". Cancel and Android Back change nothing.

**5. After "Change country":**
- The country is saved, first on this phone. If it can't be saved, the dialog stays with the existing `common.saveError` and nothing has changed. Offline it is sent later; with F10, only when the app knows that nothing is shared.
- **With F10, when something is shared or the app can't tell** (Dr. Fatima and Hirao, 22 Dec): the new country is sent first, and the server turns every sharing item off. The phone saves it only once the server has accepted it. Meanwhile "Change country" shows "Loading…" and ignores taps. If it fails, nothing changes: the dialog stays with `common.actionError` ("That didn't go through. Check your internet connection, then try again.").
- The new country's agreement opens at once: the existing health consent screen (`HealthConsentView`), box unticked. In place of the "This agreement has changed" and "What's new" lines ([family.md 12.3](family.md#123-the-updated-health-agreement)) it shows "You changed your country, so we're asking you again. Until you agree, your score is paused." and the "Continue without agreeing" line below. With F10: no sharing box, because every item is already off. An old answer without a saved country never shows "You changed your country"; it shows "This agreement has changed…" (`healthConsent.changed`, RF-156).
- **When the "Continue without agreeing" line shows, the tick box and buttons are not sticky, at any text size** (Dr. Fatima, 22 Dec): the tick box, "Agree and continue" and "Continue without agreeing" come at the end of the scroll, as with the sharing box in [family.md 12.3](family.md#123-the-updated-health-agreement). Order: title, "You changed" line, "Continue without agreeing" line, agreement text, "Read more", tick box, its error line, the two buttons.
- **Agree:** a "yes" for the new country is stored. Back to Me; the score is on. With RF-154: only if this phone isn't connected, the connect step comes first ([permissions 7.1](permissions.md#71-connecting-after-setup-rf-154)). With F10: sharing stays off.
- **Large text, every time this screen opens** (Dr. Fatima, 23 Dec): from 150% the title, tick box and buttons scroll with the agreement text. The tick box is never pre-ticked and stays directly above "Agree and continue", with only its error line between them. ✕ is always visible: it stays at the top while the rest scrolls. The AI reading screen doesn't change.
- **"Continue without agreeing"** (`onboarding.consent.notNow`; "Not now" until 23 Dec, changed with Dr. Fatima's agreement in all three languages, because 「あとで」 means "later"): a "no". Health information and AI reading turn off, as in the health-off dialog. Back to Me.
- **✕ or Back:** stores no answer. Back to Me, paused.
- **This app is too old for that country's agreement:** the "Update the app to keep using your score" screen (texts in 12.3), which RF-130 builds. The country stays saved.
- Saved information is always kept.

**6. While the agreement is unanswered.**

| Where | What shows |
|---|---|
| Me, "Health information for your score" | "Paused" in place of On or Off. Under the row: "Your score is paused until you answer the health agreement." and the text link "Read the agreement". The row and the link both open it. No app start or reminder opens it by itself |
| Me, "AI reading of photos and text" (**RF-170**, 2 Jan 2027) | "Paused" only if the person's "yes" is kept and counts again after the health agreement. Under the row: "AI reading is paused too. If you agree to the health agreement, it turns on again." If this app is too old for the agreement, only the first sentence: the newer app may ask again. A tap opens the health agreement. "Agree and continue" turns AI reading on again without an AI question, and "Continue without agreeing" ends that "yes" too. In every other case "Off", without a line: no "yes" is kept, the AI agreement has a new main version, or the country changed |
| Home (**RF-156**, its own PR after RF-130 part 2) | "Your score is paused · See why" (`home.score.paused`), not "Your score is off". Screen reader: "Your score is paused. See why" (`home.score.a11y.paused`). "See why" opens the agreement |
| Area pages (**RF-156**) | Title "Your score is paused", text "You'll see your level, points and next step for this area when your score is on again.", link "See why", which opens the agreement. Never answered, or a "no": the "off" texts stay, here and on Home |
| Family, What I share (with F10) | [family.md 7.4](family.md#74-when-sharing-is-off-or-paused); or 3.5 when Family is closed there |
| Another phone of the same person | The same, after its next sync. A phone where health information is paused fetches the new country and the answer by itself: after the person agrees on one phone, the other turns on again after its next sync. A phone where the last answer is "no" doesn't fetch them, so the person has to answer there too. The agreement doesn't open by itself |

The "Paused" row is also right for an ordinary updated agreement (`askAgain`).

**As built (RF-130 part 1, Sulaman; confirmed by Halimat, 23 Dec 2026):** when this app is too old for the agreement (`updateApp`), the row opens the health-off dialog, because the "Update the app" screen has no "no" and turning health information off in Me must still work ([family.md 12.3](family.md#123-the-updated-health-agreement)). "Read the agreement" opens the "Update the app" screen. Before a build leaves the team, the line and link for this case change to `me.privacy.healthPausedUpdate` and "Open {store}". Without a store link, as in team builds, the line stands alone, with no link beside it. In every other paused case the row and the link both open the agreement.

**7. Texts.**

| Key | English | State |
|---|---|---|
| `me.privacy.country.row` | Your country | Signed. Row and screen title |
| `me.privacy.country.body` | This decides which health agreement you see. At first it comes from your phone's region setting, never from your location. Need help has its own country setting. | Signed (Dr. Fatima's words) |
| `me.privacy.country.az` · `.jp` · `.uk` · `.us` | Azerbaijan · Japan · United Kingdom · United States | Signed |
| `me.privacy.country.eu` | European Union, Norway, Iceland, Liechtenstein or Switzerland | Signed (Dr. Fatima's words) |
| `me.privacy.country.ww` | Another country | Signed. Same words as `help.country.other` |
| `me.privacy.country.confirmTitle` | Change your country? | **Dr. Fatima, for counsel** |
| `me.privacy.country.confirmBody` | The health agreement can be different there, so we'll ask you again. Until you agree, your score is paused. | **Dr. Fatima's draft, for counsel.** The first version, for everyone. After F10: when the app knows there are no buddies |
| `me.privacy.country.confirmAiReading` | AI reading will turn off too. We'll ask you again the next time you use it. | **New, RF-172 (2 Jan 2027).** Dr. Fatima's words, signed for team builds, for counsel. Its own paragraph under `confirmBody`, only while AI reading is on |
| `me.privacy.country.confirmBodyWithBuddies` | The health agreement can be different there, so we'll ask you again. Until you agree, your score is paused. Sharing with your buddies turns off, and you choose again what each buddy sees. | **Dr. Fatima's draft, for counsel. With F10**, not in the first version: with buddies, or when the app can't tell |
| `me.privacy.country.confirmBodyFamily` | Buddies aren't available in every country. If they aren't available there, sharing stops both ways and won't start again by itself. | **Dr. Fatima, for counsel. With F10**, not in the first version. When it shows: 3 |
| `me.privacy.country.change` | Change country | Signed. Dialog button; with F10 also the link on Family's closed text |
| `healthConsent.countryChanged` | You changed your country, so we're asking you again. Until you agree, your score is paused. | Wording approved, for counsel |
| `healthConsent.countryDeclineNote` | “Continue without agreeing” turns off your health information, and AI reading if it's on. To answer later, close this screen. | Wording approved, for counsel. The quoted words must match `onboarding.consent.notNow` in each language |
| `me.privacy.paused` | Paused | Signed |
| `me.privacy.healthPaused` | Your score is paused until you answer the health agreement. | Signed |
| `me.privacy.healthPausedUpdate` | Your score is paused. Update the app first, then answer the health agreement. | **New** (Halimat, 23 Dec). **Signed by Dr. Fatima, 23 Dec**; AZ and JA checked for meaning, native review open. In place of `healthPaused` when this app is too old. Link: `healthConsent.updateApp.open`; no link without a store link |
| `me.privacy.aiReadingPaused` | AI reading is paused too. If you agree to the health agreement, it turns on again. | **New, RF-170.** Dr. Fatima's words, signed for team builds, for counsel |
| `me.privacy.aiReadingPausedUpdate` | AI reading is paused too. | **New, RF-170.** Dr. Fatima, 2 Jan 2027, signed for team builds, for counsel. When this app is too old for the health agreement |
| `me.privacy.country.readAgreement` | Read the agreement | Signed. New key, same words as `family.share.readAgreement` (F10) |
| `me.privacy.country.cancel` | Cancel | Signed. New key, existing word |

Existing: `common.saveError`; with F10, `snap.offline.button` ("Needs internet").

**8. Accessibility.** Country screen: Back, title, paragraph, six rows ("Japan, selected", radio button). Dialog: title, body, the line about AI reading when it shows, "Change country", "Cancel". Agreement: the order in 5. After closing, focus goes to the "Your country" row; "Paused" and its line are read there with the health row. At 200% on 360 x 800 everything scrolls, row 1 wraps to several lines, nothing is cut, no red.

**9. Test IDs.** `me.privacy.country`; `me.country.title`, `me.country.option.az` (and `.jp`, `.uk`, `.us`, `.eu`, `.ww`); `me.countryDialog.title`, `.body`, `.aiReading`, `.confirm`, `.cancel`, `.saveError`; `me.privacy.healthData.paused`, `me.privacy.healthData.pausedLine`, `me.privacy.healthData.readAgreement`; `me.privacy.aiReading.paused`, `me.privacy.aiReading.pausedLine`; `snap.healthConsent.countryChanged`, `snap.healthConsent.countryDeclineNote`.

**10. Checks for Malik.** After a change of country AI reading stays off, also after agreeing to the health agreement; the next tap on an AI feature asks, with "You changed your country…" (RF-172). Closing the agreement stores no answer; the way back is in Me, also after a restart. Changing back before answering brings the score back without a new question; after any answer in between, it asks again (after a "yes") or stays off (after a "no"). "Continue without agreeing" turns off health information and AI reading. At 200% on 360 x 800, in EN, AZ and JA: ✕ stays visible while scrolling, the tick box is empty and directly above "Agree and continue", and no label is cut. Saved check-ins are still there in every case. A new phone region or a new Need help country changes nothing here, and the other way round. With F10: a buddy sees no shared value after the change has reached the server, and sharing stays off after changing back; offline with an item on, the country can't be changed.

**Needs** PR H (agreement status and versions). RF-130 also builds the scroll view in `ConfirmDialog` and the "update the app" screen, moved from F10. With F10 the server turns the sharing items off when the country changes ([plan, PR 2a](../architecture/f10-family-plan.md#10-build-plan)), and PR 8a adds "Needs internet".

**For counsel** (Dr. Fatima, 22 Dec), with the rows marked in 7: is "Continue without agreeing" (it was "Not now" until 23 Dec) a good enough label for a "no" when an agreement is asked again?

### App lock (decision 52, 1 Dec 2026)

Halimat, 1 Dec 2026. Built in F15; the technical rules are in [Hirao's F15 plan 3](../architecture/f15-privacy-and-account-plan.md#3-app-lock) (overlay, privacy cover, allowlist). This section is the screen behaviour and copy. **Decision 52 (founder):** the app locks again after **60 seconds** away (answers the F15 plan's question 1).

**When it locks** (only while app lock is on; it is off by default):
- On a cold start, always.
- On return after **60 seconds or more** in the background, counted from the moment the app went to the background. Under 60 seconds: no lock, the user is exactly where they were.
- **Not** for short interruptions that leave the app visible or "inactive": the Control Centre or notification shade, an incoming-call banner, the system Face ID prompt itself. The privacy cover still shows in the app switcher (score display rules H17).
- If the time away can't be measured reliably (the phone's clock moved), lock.

**What the user keeps:** the lock is an overlay, not a new route. After unlocking they're back on the same screen with the same scroll, including a half-done check-in or a typed meal that wasn't saved yet. A notification or link tapped while locked opens after unlock (pillar detail 2.3). This keeps a daily check-in under 20 seconds even after the phone rang.

**Lock screen layout** (one column, centred, no personal data, nothing from the screen under it):
1. [The はれ logo](brand/hale/README.md), 52 x 148, from 150% text 78 x 222. Screen readers read the app's name (`app.name`). Test ID `lock.logo`.
2. Title "Hale is locked" (`appLock.title`, heading).
3. Primary button "Unlock" (`appLock.unlock`), full width, 48 pt. One word on every phone; the system prompt itself names Face ID, Touch ID, fingerprint or the passcode.
4. Text link "Need help?" (`help.link`, exists), 48 pt, under the button; opens Need help without unlocking ([need help 2](need-help.md#2-how-to-reach-it)).

- **The system prompt opens by itself** once when the lock screen appears, so most people unlock with no tap. If they cancel it or it fails, the prompt closes and the lock screen shows one calm line under the title: "Still locked. Tap Unlock to try again." (`appLock.stillLocked`), announced. No red, no shake, no count of attempts; the phone's own system handles repeated failures.
- No "Forgot?" link and no app PIN: the phone's passcode is always the fallback.
- Screen reader: focus on the title; order title, (still locked line), Unlock, Need help?. Text 17 pt and up, wraps at 200% with nothing cut off; the button stays on the first screen. Reduced motion: no animation.

**Turning it on and off** (Me → Privacy and data, and onboarding 9a):

| Key | English |
|---|---|
| `me.privacy.appLock` (row) | App lock |
| `me.privacy.appLock.helper` | Asks for your phone's screen lock when you open the app, or come back after 1 minute away. |
| `appLock.needsScreenLock` | To use app lock, first set up a screen lock on your phone. |
| `appLock.turnedOffNotice` | App lock is off because this phone has no screen lock now. You can turn it on again in Me after you set one up. |

- The toggle asks for the phone's own authentication once, both to turn it on and to turn it off; cancelled means unchanged. No screen lock on the phone: the toggle stays off and `needsScreenLock` shows under it.
- `turnedOffNotice`: a one-time dialog with "OK" (`common.ok`, **new**: no OK key exists yet), the next time the app opens after the screen lock was removed.
- The helper says "1 minute" from the same constant as the code (`appLockGraceSeconds`); if the constant changes, the copy changes.

**Test IDs** (new first segment `lock`, Malik to register in e2e 3; none equals a key): `lock.screen`, `lock.title`, `lock.unlock`, `lock.stillLocked`, `lock.needHelp`; `me.privacy.appLock` with `.on` / `.off`, `me.privacy.appLock.needsScreenLock`; dialog `lock.turnedOff` with `lock.turnedOff.ok`.

**Tests (Malik):** away 59 s, no lock; 60 s, lock; cold start, lock; Control Centre pulled down for 2 minutes, no lock; cancel the prompt, "Still locked" line, Unlock works; a half-filled check-in is still there after unlock; Need help opens while locked and Back returns to the lock screen; a notification tap while locked opens its screen after unlock; AZ and JA at 200% on 360 x 800 with nothing cut off.

### Export my data (PD4, 2 Dec 2026)

Halimat, round 22, for Sulaman's Export PR (#147). Story [PD4](../product/stories/privacy-and-account.md#pd4-export-my-data); technical rules in [Hirao's F15 plan 4](../architecture/f15-privacy-and-account-plan.md#4-export-my-data) (one JSON file, cache folder, deleted when the share sheet closes, emptied on every start). This section is the row's behaviour and copy. **Status: English for Dr. Fatima (HW and LEGAL on the notice line), then Seima.** Glossary: "export" is AZ "ixrac", JA 「書き出す」, as in onboarding `consent.rights` and inventory row 593.

**One row, no extra screen.** Me → Privacy and data, after "Phone permissions" and before "Delete my health information" (Me tab item 5). Tapping it goes straight to the work: app lock check, preparing, the phone's share sheet. No confirm step and no screen of its own: it changes nothing, so a confirm would be a hurdle (one thing at a time, effort under 20 seconds).

**The row** (plain row, 56 pt or more, share icon, no colour; the same style as the other rows):

| Part | Key | English | Shown |
|---|---|---|---|
| Row title | `me.privacy.export.row` | Export my data | Always |
| Helper 1 | `me.privacy.export.helper` | One file with the information the app keeps about you. | Always, except while preparing or after a failure (replaced, below) |
| Helper 2: the PD4 notice | `me.privacy.export.notProtected` | When you share or save the file, the app no longer protects it. Anyone who has the file can read it. | **Always**, under helper 1, in secondary text (15 pt or more), never hidden while preparing or after a failure |

- **Where the PD4 notice shows, and why there.** On the row itself, visible **before** the person taps, every time. The share sheet is the phone's own screen: the app can't put text in it, and the file leaves the moment the person picks a target. A dialog before the sheet would add a tap to every export and is a hurdle; a line shown only during "Preparing…" is gone in under a second. On the row it is read before the file exists, costs nothing, and is the same at every text size. It says it once: not repeated in the status, the failure line or the delete links. **This must ship before public launch** (PD4, decision 56). Kataoka: PD4's "The sheet says once" should read "The Export my data row says once" (story wording only).
- The notice is true as written: inside the app the file is in the app's own storage, which other apps can't read (F15 plan 4); once shared or saved, it is a plain file. It names no place (email, cloud) so it stays true for every share target. No "warning", no icon, no red, no "Are you sure".

**What happens on tap**

| Step | What the person sees | Key | Notes |
|---|---|---|---|
| 1. App lock on | The phone's own prompt (Face ID, Touch ID, fingerprint or passcode) with our reason line | `me.privacy.export.authReason`: "Confirm it's you to export your data." | Own key: the build today reuses the export line as the prompt text; this replaces it. iOS shows it on Touch ID and the passcode screen (Face ID shows the system's own words); Android uses it as the prompt title. Cancelled or failed: nothing happens, the row is as before, no message (as the app lock toggle: cancelled means unchanged). App lock off: this step is skipped |
| 2. Preparing | Helper 1 is replaced by "Preparing your file…" with a small activity indicator before it (static under reduced motion). The notice stays | `me.privacy.export.preparing` | Announced once (polite). The row is busy: a second tap does nothing (accessibility state busy and disabled, not greyed out). No minimum time: if the file is ready at once, the share sheet just opens. PD4 and the F15 plan quote this as "Preparing…"; the words say what is being prepared, for the screen reader and for AZ and JA |
| 3. Share sheet | The phone's share sheet with `tothe100-export-YYYY-MM-DD.json`. On iPhone the top of the sheet says "Hale" with a plain icon, without the file's name or a picture of its text (RF-138) | — (system) | Helper 1 comes back as soon as the sheet opens |
| 4. Sheet closed (shared, saved or cancelled) | Nothing. No toast, no "Done", no "Exported" | — | The app can't tell whether it was shared, so it says nothing; the file is deleted (F15 plan 4) |
| Failed (the file couldn't be built, or the sheet couldn't open) | Helper 1 is replaced by the failure line, with a text button "Try again" under it. The notice stays | `me.privacy.export.failed`: "Your file couldn't be prepared. Nothing was changed." · `common.tryAgain` (exists) | Announced (polite), focus moves to the line. "Nothing was changed" is true here: export only reads (W9). Never "error", no red, no warning icon. "Try again" runs the flow from step 1 (app lock again if on). The line stays until "Try again" or leaving Me; next time Me opens, helper 1 is back |

- **Health information off, or below a consent version floor:** the row works the same (PD4, F15 plan E13). No extra line.
- **Offline, phone-only beta:** works; the file holds what's on this phone. **Signed in (hosted, later):** if the server part can't be added, the file says so inside (`serverIncluded: false`); the screen copy for that waits for the hosted backend and counsel, not in this PR.
- **One primary button:** none here. The row is a row; "Try again" is a text button.

**The link on both delete screens (W8).** `me.privacy.deleteHealth.exportLine` and `me.privacy.deleteAccount.exportLine` are already approved in EN, AZ and JA (inventory rows 593 and 627): **no new copy**, Seima only adds them to the string files where missing (`deleteHealth.exportLine` isn't in `en.ts` yet; `deleteAccount.exportLine` is). Shown only once this row is wired.
- **Link words, own key:** `me.privacy.export.linkWords` = "export your data" (AZ "məlumatlarınızı ixrac edin", JA 「データを書き出して」, from Seima's row 593 note). The app finds these words inside the export line and makes only them the link, so AZ and JA word order works without splitting the sentence. Rule (unit test, Sulaman with Seima): in every language, `linkWords` appears **exactly once, verbatim**, in both `exportLine` values; if not, the whole line is the link (never a broken half-link).
- **What the link does:** it closes the delete screen exactly as Cancel would (nothing deleted, nothing started) and lands on Me → Privacy and data, scrolled to the Export my data row, with screen-reader focus on it. It does **not** start the export by itself: the person reads the notice on the row, then taps. A link, not a step: the delete flow never requires it.
- Screen reader: the line reads whole, then the link words are a separate focusable element "export your data, link".

**Large text (200%), screen reader**
- Row title, both helpers and the status or failure line each wrap on their own; nothing truncates. "Try again" sits under the failure line, full 48 pt target. AZ is the longest (the notice is about two lines longer at 200%); the row grows, it never cuts the notice.
- Reading order: "Export my data, button" · helper 1 (or the status, or the failure line) · the notice · ("Try again, button"). The notice is part of the row's label so it is heard before the button is activated: label = row title, helper, notice, joined.

**Test IDs** (none equals a key; under the existing `me` segment):

| Element | Test ID |
|---|---|
| Row (button) | `me.privacy.export` |
| Helper 1 | `me.privacy.export.helperLine` |
| PD4 notice | `me.privacy.export.notice` |
| Preparing line | `me.privacy.export.preparingLine` |
| Failure line | `me.privacy.export.failedLine` |
| Try again | `me.privacy.export.tryAgain` |
| Link on delete health step 1 | `me.deleteHealth.exportLink` |
| Link on delete account step 1 | `me.deleteAccount.exportLink` |

**Tests (Malik):** row shows helper 1 and the notice in EN, AZ, JA at 200% on 360 x 800, nothing cut; app lock on: the prompt shows "Confirm it's you to export your data." (Android title; iOS on Touch ID and the passcode screen); cancel it: row unchanged, no message; app lock off: no prompt; "Preparing your file…" announced, a double tap starts one export only; share sheet opens with the dated file; cancel the sheet: no message, export folder empty; make the builder fail (test hook): failure line, focus on it, notice still shown, "Try again" works; health information off: export works; airplane mode: works; on both delete step 1 screens the link words alone are the link in all three languages, the link lands on the row with focus and starts nothing, and nothing was deleted.

**Delete account:** two steps (what's deleted, then confirm), with the paid-plan notice and a link to the store's subscriptions. Full spec and final English: [Delete my account](#3-delete-my-account-f15) below.

### Consent ruling copy (Halimat, 30 Nov 2026)

From Dr. Fatima's [consent ruling](../compliance/consent-ruling-2026-11-30.md) ("Required changes" 3 and 4), approved by the founder. Sulaman takes the English from here; Seima does AZ and JA (ruling change 5). All lines are LEGAL: final wording waits for counsel, like the rest of [snap-confirm 15](snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026). Kataoka: snap-confirm 15.2's `aiConsent.statement` row needs the same new text.

> **SUPERSEDED (6 Dec 2026, Halimat; RF-06, ruling 2.1).** The two English lines in 1 and 1a below still say "voice recordings, text I type". The app records no audio (permissions 5). Don't build them. Build `aiConsent.statement` and `aiConsent.statementCheckbox` from [snap-confirm 15](snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026) (15.2, ruling 2.1), which is now the only source for this English. Placement, the tick-box behaviour and the test IDs below still apply.

**1. AI consent agreement line (changed; English SUPERSEDED, see the note above).** Key `aiConsent.statement` (exists in `en.ts`, replace the value). The quotes are the curly ones already in `en.ts`:

> **SUPERSEDED: build the English from [snap-confirm 15](snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026) (ruling 2.1).** Old draft, don't build: By tapping “Agree and continue”, I agree that Hale sends my meal photos, voice recordings, text I type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above.

- Placement: directly above "Agree and continue" at every text size; it scrolls with the page (snap-confirm 15.7, RF-169). The line is body text (17 pt), not secondary size.
- Test ID unchanged: `snap.aiConsent.statement`.

**1a. Checkbox variant (markets that need it; on for Azerbaijan).** New keys, same pattern as onboarding T4. Ticking is the act here, so the label drops "By tapping …"; Dr. Fatima to confirm:

| Key | English |
|---|---|
| `aiConsent.statementCheckbox` (new) | **SUPERSEDED: build the English from [snap-confirm 15](snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026) (ruling 2.1).** Old draft, don't build: I agree that Hale sends my meal photos, voice recordings, text I type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above. |
| `aiConsent.tickBoxError` (new) | Tick the box to continue. |

- One unticked box in the same place, the label as its text, whole row at least 48 pt tall and tappable, the square beside the last line of the text (RF-174, snap-confirm 15.7). The button is never disabled; tapping it unticked shows `aiConsent.tickBoxError` under the box (announced). Ticked, then the secondary action: stored as declined (ruling 2).
- Suggested test IDs: `snap.aiConsent.checkbox`, `snap.aiConsent.tickBoxError`.

**2. Turning off the health-data consent (new dialog).** Me → Privacy and data gets a row for the onboarding screen 3 consent, next to the AI reading row. No dialog for it exists yet in `en.ts`, so all keys are new. The AI line is Dr. Fatima's exact wording; the other lines are mine, for Dr. Fatima (HW) and Seima.

| Key | English |
|---|---|
| `me.privacy.healthData` (new, row) | Health information for your score |
| `me.privacy.healthDataHelper` (new, row helper) | Used only to build your score and suggestions. (Same words as onboarding screen 3's `consent.pointUse`, so Seima can reuse the translation.) |
| `me.privacy.healthOff.title` (new) | Turn off use of your health information? |
| `me.privacy.healthOff.body` (new) | ~~Your score, area levels and weekly review will turn off. What you've already saved stays. You can turn this back on in Me.~~ **Replaced on 1 Dec 2026** by Dr. Fatima's fuller wording: see [Health-off and deleting health information](#health-off-and-deleting-health-information-decision-51-1-dec-2026) 1. |
| **`me.privacy.healthOff.aiLine` (new, ruling 3)** | **AI reading of photos and voice will turn off too.** |
| `me.privacy.healthOff.confirm` (new) | Turn off |
| `me.privacy.healthOff.cancel` (new) | Keep on |

- Row state words reuse `me.privacy.on` / `me.privacy.off`.
- ~~"What you've already saved stays" matches the AI dialog; Dr. Fatima to confirm it against score display rules open question 4.~~ Answered by Dr. Fatima on 1 Dec 2026 ([version scheme 4](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#4-the-health-off-dialog-meprivacyhealthoffbody)): answers stay on the phone only, not scored, not synced, not sent anywhere. New body below.
- `aiLine` is a **separate paragraph after the body**, shown **only when AI reading is On** (if it's already off the line would say nothing true). Same dialog style as "Turn off AI reading?": no red, primary "Turn off", secondary "Keep on".
- "Turn off" stores the health-data consent `granted = false` **and**, if AI reading was on, an `ai_logging` row `granted = false` at the current AI consent version, at once, on the phone, then syncs both (ruling 3). The AI reading row then shows "Off".
- **Turning health back on doesn't turn AI reading back on.** The toggle opens onboarding screen 3's consent (never flips silently); after it, AI reading stays Off, and the next AI tap shows both screens in order (decision 44).
- Suggested test IDs (Malik to add to e2e 3 with the build): row `me.privacy.healthData` with `.on` / `.off`; dialog root `me.healthOff` with `.title`, `.body`, `.aiLine`, `.confirm`, `.cancel`, `.saveError`.

### Health-off and deleting health information (decision 51, 1 Dec 2026)

Halimat, 1 Dec 2026. Source: Dr. Fatima's [version scheme 4](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#4-the-health-off-dialog-meprivacyhealthoffbody). **Decision 51:** turning health information off in Me does **not** erase anything. What the user saved stays on the phone, unused (not scored, not synced, not sent anywhere). Erasing is a separate, deliberate action: "Delete my health information" (built in F15).

**Status: English checked by Dr. Fatima on 1 Dec 2026 ([compliance 3.3](../compliance/compliance.md#33-consent-matrix), ruling of 1 Dec 2026). HW resolved; approved for the phone-only beta; LEGAL stays open for counsel per market. Seima: AZ and JA.** Inventory rows 582 (changed) and 586-597 (new). Her changes are marked "Dr. Fatima" below.

#### 1. The health-off dialog (build now)

Same dialog, same keys and test IDs as consent ruling copy 2 above; only the body changes. Title, `aiLine`, buttons and the "Turn off" behaviour are unchanged.

| Key | English | When |
|---|---|---|
| `me.privacy.healthOff.body` (**changed**) | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can turn this back on in Me. | **Now, internal builds only**, until "Delete my health information" ships (F15) |
| `me.privacy.healthOff.bodyWithDelete` (new) | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me. | From F15, when section 2 is built. Then `body` is retired. **Replaced with F10 by the two rows below** **Not shown since 1 Jan 2027 (RF-299):** it names people someone shares with, and sharing isn't built |
| `me.privacy.healthOff.bodyWithDelete` (**changes with F10**; Dr. Fatima, 22 Dec 2026) | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. **Sharing with your buddies will stop too, and won't start again by itself. If you turn this back on, you choose again what each buddy sees.** What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me. | F10: the person has a buddy, **or the app can't tell** (signed in, no stored list) |
| `me.privacy.healthOff.bodyWithDeleteNoBuddies` (**new with F10**; Dr. Fatima, 22 Dec 2026) | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me. | F10: the app knows there are no buddies (signed out, or a stored list with none) |

**When two answers about health information differ (RF-226).** A one-time dialog on Home, not part of the dialog above: `me.privacy.healthOff.answersDiffer` with "OK" (`common.ok`), no title. Health information is already off then, and "OK" and Back record no answer. When it shows: [architecture 5.3.13, section 7](../architecture/architecture.md). The text is in the locale files; native review and counsel are still needed before outside accounts.

**With F10: turning health information off turns all sharing off** (Dr. Fatima, 22 Dec 2026; the two bold sentences are her words).
- "Turn off" also sets every item for every buddy to off, at once on this phone and, when it reaches the server, on all of them. Buddies, invites and cheers stay.
- **Turning health information on again restarts nothing.** Every switch is still off, and each one asks with its consent sheet again ([family.md 7.4](family.md#74-when-sharing-is-off-or-paused)). The app offers no "restore".
- Offline, if something was being shared, Family says "Your buddies may still see what you shared until you're online."
- `healthOff.body` gets no F10 version: the app no longer shows it, so it can be deleted from the code.
- The dialog is longer now. At 200% it must scroll, buttons at the end. **`ConfirmDialog` has no scroll view today** (read in the code, 22 Dec); RF-130 adds it ([family.md 2](family.md#2-screens-and-how-they-connect)).
- Test ID unchanged for both: `me.healthOff.body`. Until F10's flag (`isFamilyOn`) is on, everyone sees `bodyWithDeleteNoBuddies`, signed in or not: nobody can share yet (RF-299, 1 Jan 2027).

- The first three sentences are Dr. Fatima's words exactly. **Ruled (Dr. Fatima, 1 Dec 2026):** the interim "To delete everything, use Delete my account." is **removed**. "Delete my account" is the right name, but the row doesn't exist until F15, and a dialog that points to a missing row is a broken promise. Nor may it say "delete the app" (backups, the sign-in kept by the phone, and it isn't "in Me"). So until F15 the body ends at "You can turn this back on in Me."
- **Gate (Dr. Fatima):** compliance 3.3 says withdrawal "offers deletion", and onboarding screen 3 promises "You can delete everything at any time". Neither is true without F15. The interim body is acceptable **only while builds are internal** (decision 42: team and founder, no real users). **No build goes to anyone outside the team until F15 ships "Delete my health information" and "Delete my account" together and `bodyWithDelete` replaces `body`.** This answers Kataoka's open point below: build both delete rows together in F15.
- `{healthApp}`: "Apple Health" on iOS, "Health Connect" on Android, the existing platform names, never translated. Shown on both platforms even if the user never connected one (it's still true). AZ: brand names never take a suffix (same rule as `pillar.source.*`).
- Two whole-sentence keys, not a shared body plus a swapped last line: "delete it" points back to "what you've already saved", and splitting that across keys breaks AZ and JA grammar.
- Order in the dialog: title, body, `aiLine` as its own paragraph (only while AI reading is on), then "Turn off" (primary) and "Keep on". At 200% text the dialog scrolls; the buttons stay at the end of the scroll, never cut off.
- Test ID unchanged: `me.healthOff.body` for both keys. Sulaman: the Jest assertions in `aiConsentScreens.test.tsx` and `healthOffPromise.test.tsx` quote the old body.
- **Before any hosted backend:** the body must also cover server copies, after counsel answers EU Q28 / Japan Q23 / Azerbaijan Q17. Don't ship sync with this wording.
- ~~**Open (Kataoka):** "Delete my account" isn't in the app yet either (also F15). If the beta ships this body before F15, the last sentence points to a row that doesn't exist yet. Either build both delete rows together in F15 and go straight to `bodyWithDelete`, or ship `body` with F15's account deletion first.~~ **Answered by Dr. Fatima (1 Dec 2026):** the sentence is removed; both delete rows ship together in F15, then `bodyWithDelete`. External beta waits for F15 (gate above).

#### 2. "Delete my health information" (F15)

**Flow:** Me → Privacy and data → row → step 1 (pushed screen: what's deleted and what stays) → step 2 (confirm dialog) → working → done (or failed). Two steps, like account deletion. Available whether health information is on or off.

**Entry row** (Privacy and data, after "Export my data", before "Delete my account"):

| Key | English |
|---|---|
| `me.privacy.deleteHealth.row` (new) | Delete my health information |
| `me.privacy.deleteHealth.rowHelper` (new) | Your account and settings stay. |

- A plain row with a chevron, 56 pt or more, the same style as the other rows. No red, no bin icon.

**Step 1: pushed screen.** A screen, not a dialog, because the two lists are long in AZ at 200% text. "‹ Back" at the start side, the chevron alone from 150% (look part 5). Headings have the header role. Lists are plain bulleted text (not buttons). Primary and secondary buttons sit in a sticky footer, 48 pt, primary first.

| Part | Key | English | Shown |
|---|---|---|---|
| Title | `me.privacy.deleteHealth.title` (new) | Delete your health information? | Always |
| Intro | `me.privacy.deleteHealth.intro` | This deletes your health information from this phone. Your account stays, so you can keep using the app. | Phone only (not signed in) |
| Intro | `me.privacy.deleteHealth.introSignedIn` | This deletes your health information from this phone, your other phones and our servers. Your account stays, so you can keep using the app. | Signed in, in place of `intro` |
| Note | `me.privacy.deleteHealth.otherPhonesSignedIn` (**new**, Dr. Fatima, 23 Dec 2026, RF-162; for counsel) | On your other phones, your health information is deleted the next time you open the app there, signed in and with an internet connection. If you're giving a phone away, delete the app from it first. | When this phone's data belongs to an account, also if the person is signed out. Directly after `introSignedIn`, before "What's deleted" |
| Heading | `me.privacy.deleteHealth.deletedTitle` (new) | What's deleted | Always |
| Item | `me.privacy.deleteHealth.deleted.answers` (new) | Your answers from check-ins, weekly reviews and other questions | Always |
| Item | `me.privacy.deleteHealth.deleted.logs` (new) | Meals, activities and extras you logged | Always |
| Item | `me.privacy.deleteHealth.deleted.numbers` (new; **changed by Dr. Fatima**: adds lab reports) | Health numbers, lab reports, waist and weight you added | Always |
| Item | `me.privacy.deleteHealth.deleted.fromHealthApp` (new) | Steps, sleep and other data copied from {healthApp} | Always |
| Item | `me.privacy.deleteHealth.deleted.tobacco` (new) | Your tobacco answers and your quit plan | Always |
| Item | `me.privacy.deleteHealth.deleted.wheelchair` (new, **Dr. Fatima**) | Your answer about using a wheelchair | Always |
| Item | `me.privacy.deleteHealth.deleted.focusAndWhy` (new, **Dr. Fatima**) | Your main focus and what you want to stay healthy for | Always |
| Item | `me.privacy.deleteHealth.deleted.history` (new) | Your score history and focus history | Always |
| Heading | `me.privacy.deleteHealth.keptTitle` (new) | What stays | Always |
| Item | `me.privacy.deleteHealth.kept.account` (new; **changed by Dr. Fatima**: "paid plan", so it isn't read as the quit plan above) | Your account, and your paid plan if you have one. Deleting doesn't cancel it. | Always |
| Item | `me.privacy.deleteHealth.kept.profile` (new; **changed by Dr. Fatima**: names exactly what stays; MF-03: "You can change them in Me." dropped until Me has a Profile row, Dr. Fatima; no full stop as a single noun phrase, Halimat) | Your birth year, sex, height and typical day | Always |
| Item | `me.privacy.deleteHealth.kept.settingsNoBuddies` (RF-299; Dr. Fatima, 1 Jan 2027) | Your settings and reminders | Until F10's flag (`isFamilyOn`) is on, for everyone: nobody has buddies yet |
| Item | `me.privacy.deleteHealth.kept.settings` (new) | Your settings, reminders and buddies | **Only with F10:** when the app knows that nothing is shared with any buddy |
| Item | `me.privacy.deleteHealth.kept.settingsAndSharing` (**new with F10**; Dr. Fatima, 22 Dec 2026) | Your settings, reminders and buddies, and what you chose to share with them | With F10, in place of the row above: at least one item is on for a buddy, **or the app can't tell** (signed in, no stored list) |
| Item | `me.privacy.deleteHealth.kept.choices` (new; **changed by Dr. Fatima**: no unconfirmed legal duty) | A record of what you agreed to and turned off. We keep it to show we followed your choices. | Always |
| Item | `me.privacy.deleteHealth.kept.healthApp` (new) | Everything in {healthApp}. We only delete our copy. | Always |
| Line | `me.privacy.deleteHealth.restartLine` (new; **changed by Dr. Fatima**: says plainly what comes back, and how to stop it; **changed again for decision 58**) | Your score will start again from the beginning. The app will copy sleep from {healthApp} again from now on, and steps from the next full day, starting at midnight. To stop that, turn off health information first. | Only while health information is **on**. **Round 20 (Dr. Fatima):** "steps from tomorrow" → "steps from the next full day, starting at midnight". The build drops steps by calendar date (`toLocalDateKey`, midnight), so a delete between 00:00 and 03:59 brings steps back only after the *next* midnight, while the app's own "today" (check-in day, 04:00) would make "tomorrow" mean the day that starts at 04:00. The new words are true at any hour. **Changed 1 Dec 2026 (decision 58, founder-approved):** on the day of a health delete the app drops that whole day's steps, so steps come back from the next day and sleep from the moment of deletion (`healthImportSince`, Hirao's F15 plan 5.2). One line covers both, so neither half promises more than the build does. "From today on" stays retired (it would copy back steps the user just deleted) |
| Line | `me.privacy.deleteHealth.exportLine` (new) | To keep a copy, export your data first. ("export your data" is a link to Export my data) | Only once Export my data exists (F15) |
| Line | `me.privacy.deleteHealth.undoLine` (new) | This can't be undone. | Always, last line before the footer |
| Primary | `me.privacy.deleteHealth.continue` (new) | Continue | Always |
| Secondary | `me.privacy.deleteHealth.cancel` (new) | Cancel | Always. Goes back to Privacy and data; nothing changes |

**The note about other phones (Halimat, 23 Dec 2026, RF-162).** Someone giving an old phone away must notice it, so it is a note, not one more paragraph.
- **Place:** directly after `introSignedIn`, which names the other phones; the note says when they follow. Not at the end with the other lines: few people read that far.
- **Look:** the full width of the text, `surface` background, corners `radius.answer`, 16 pt padding (`spacing.card`), 16 pt of space above and below (look part 5; before, a 4 pt bar at its side and square corners). Text: normal body, 17 pt, `text` colour, not bold. No border and no chevron, so it doesn't look like a row to tap. No icon, no heading, no red, no word like "Warning".
- It can't be tapped or closed, and it always shows when signed in: the app doesn't know whether the person has another phone.
- **At normal text on 360 x 800** the title, intro and whole note must be visible without scrolling, in EN, AZ and JA.
- **At 200%** the note is below the first view and is reached by scrolling. It wraps, is never cut, and has no fixed height. The footer stays sticky, as for the rest of this screen.

**Step 2: confirm dialog** (the same `ConfirmDialog` as "Turn off use of your health information?"). Focus moves to the title.

| Key | English |
|---|---|
| `me.privacy.deleteHealth.confirmTitle` (new) | Delete your health information now? |
| `me.privacy.deleteHealth.confirmBody` (phone only) | It's deleted from this phone straight away. This can't be undone. |
| `me.privacy.deleteHealth.confirmBodySignedIn` (signed in; **changed**, Dr. Fatima, 23 Dec 2026, RF-162; for counsel) | It's deleted from this phone and our servers straight away. Backup copies are removed within 30 days. This can't be undone. |
| `me.privacy.deleteHealth.confirm` (new, primary) | Delete |
| `me.privacy.deleteHealth.keep` (new, secondary) | Keep it |

- "Keep it" and closing the dialog return to step 1 with nothing changed. Back from step 1 returns to Privacy and data.
- At 200% on 360 x 800 the signed-in dialog can be taller than the screen, so it needs the scrolling `ConfirmDialog` from RF-130, buttons last.

**Working, done and failed** (on the step 1 screen; the content is replaced, the screen stays):

| State | Key | English | Buttons |
|---|---|---|---|
| Working | `me.privacy.deleteHealth.working` (new) | Deleting your health information… | None; Back disabled. Usually under a second; show the line only after 300 ms so it doesn't flash |
| Done: title | `me.privacy.deleteHealth.doneTitle` (new) | Your health information is deleted | — |
| Done: export file line | `me.privacy.deleteHealth.doneExportLeft` (**new**, Dr. Fatima, 25 Dec 2026, RF-183; for counsel) | The app's copy of an export file with personal information couldn't be deleted from this phone yet. The app tries again the next time it starts. Deleting the app also removes this copy. | Only when the export file couldn't be removed after two tries. Normal text, directly after the title, before the photo line and the server line |
| Done: photo line | `me.privacy.deleteHealth.donePhotoLeft` (RF-158; **changed**, Dr. Fatima, 25 Dec 2026, RF-183; for counsel) | A photo used for AI reading couldn't be deleted from this phone yet. The app tries again the next time it starts. Deleting the app also removes the photo. | Only when a meal photo file couldn't be deleted from this phone. Normal text, directly after the title, or after the export file line, before the server line |
| Done: the same two lines while a deletion still has to be sent from this phone | `me.privacy.deleteHealth.doneExportLeftServerPending`, `donePhotoLeftServerPending` (**new**, Dr. Fatima, 25 Dec 2026, RF-183; for counsel) | The same without the last sentence ("Deleting the app also removes…") | Deleting the app could stop that deletion. Shown when the server line shows, when a deletion of another account waits on this phone, and when the app can't tell. Nothing says why the sentence is missing. The same on the welcome screen |
| Done: server line | `me.privacy.deleteHealth.doneServerPending` (**changed**, Dr. Fatima, 23 Dec 2026, RF-162; for counsel) | Your health information is deleted from this phone. It will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too. | Only when signed in and the server hasn't deleted its copy yet. Normal text, above `doneBody` |
| Done: server line, with a file left | `me.privacy.deleteHealth.doneServerPendingFileLeft` (**new**, Dr. Fatima, 25 Dec 2026, RF-183; for counsel) | Your health information will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too. | Instead of `doneServerPending` when the export file line or the photo line shows: "deleted from this phone" would not be true then |
| Done: body | `me.privacy.deleteHealth.doneBody` (new) | Your account and settings are still here. You can start adding again whenever you like. | — |
| Done: extra line | `me.privacy.deleteHealth.doneOffLine` (new) | Your score stays off. You can turn it back on in Me. | Only while health information is **off** |
| Done: button | `me.privacy.deleteHealth.done` (new) | Done | Primary. Back to Privacy and data |
| Failed: title | `me.privacy.deleteHealth.failedTitle` (new) | Your health information wasn't deleted | — |
| Failed: body | `me.privacy.deleteHealth.failedBody` (new) | Something stopped it, and nothing was changed. You can try again. | — |
| Failed: buttons | `me.privacy.deleteHealth.retry` (new), `me.privacy.deleteHealth.notNow` (new) | Try again · Not now | "Try again" (primary) runs the delete straight away, without step 2 again. "Not now" goes back to Privacy and data |

- No toast: a toast goes too fast for many 40-70 readers. The done and failed titles are announced to the screen reader (live region) and get focus.
- No red, no warning icon, no "error" word in the failed state. Never "lost", "wiped" or "erased forever".

**What gets deleted and what stays (build list, Sulaman and Hirao; [architecture local tables](../architecture/architecture.md)):**

| Deleted (all rows, this user, this phone) | Kept |
|---|---|
| `checkins`, `food_days`, `activities`, `extras`, `weekly_answers`, `periodic_answers` (WHO-5, purpose, close people, groups, waist, typed weight), `health_numbers`, `health_daily`, `tobacco` (status, quit date, products, home answer, quit-mode events), `focus` (weeks, progress days, dismissed areas), `score_snapshots`; any stored `ScoreResult`; lab report files kept on the phone, if any; **added by Dr. Fatima:** the `profile` wheelchair answer (set to unanswered, not "No"), the onboarding main focus and "What do you want to stay healthy for?" answers, including any text or voice transcript (Hirao: wherever they are stored) | Account and sign-in, plan and family, `profile` birth year, sex, height, typical day, region, language and hide-weight flag, `user_settings` (consent market), all settings and reminders, buddies, **every `consents` row** (proof of consent and withdrawal, GDPR Art. 7(1); not health data), `events` (pseudonymous, neutral names, no health content: if any event name reveals a health fact, such as a quit plan started, it is deleted too or renamed), `ai_log_attempts` counts (no content; they age out after 35 days) |

- **One transaction.** All deletes run in one SQLite transaction. If anything fails, it rolls back, so "nothing was changed" in the failed state is true. An app close mid-delete leaves the data as it was.
- **Apple Health and Health Connect are never written to by the delete.** Only our copy (`health_daily`) goes. If the app ever writes to them (alcohol, State of Mind; Hirao's F15 plan section 16, decision 4), `kept.healthApp` must also say those entries stay there and where to delete them (Dr. Fatima to check).
- **After deleting, health information on:** the score is rebuilt from nothing. Home shows the fewer-than-6 state (H3) or the areas that have data again; areas with no data show "—" and sit in Areas to add (never 0). Health reads start again from the moment of deletion only (`healthImportSince`, Hirao's F15 plan 5.2); past days are not copied back, which `restartLine` says. **Decision 58:** steps for the day of the delete are dropped as a whole day, so Activity's steps come back from the next day; sleep comes back from the moment of deletion. The delete day counts as missing for steps, never as 0 steps (Hirao and Malik to check in scoring). The baseline (first 7 days) starts again. Smoke-free becomes "Not added yet" until the tobacco question is answered again.
- **Wheelchair answer after deleting (Dr. Fatima; built 31 Dec 2026):** never treat the deleted answer as "No". Activity isn't scored on steps, and its page asks the question again until it is answered ([area detail 4.5](pillar-detail.md#45-activity-and-the-wheelchair-question)). The same for someone who skipped the question in setup. An Apple Health value may pre-fill it later, but the person confirms it. Scoring a wheelchair user on steps by default would be wrong and hurtful.
- **At once, and after a restart (MF-20, MF-21, #280; Dr. Fatima: the "What's deleted" wording stands).** Home, area detail and the focus card show the rebuilt state as soon as the person leaves the done screen, with no restart. The onboarding answers in the deleted list (tobacco status, main focus, "stay healthy for", screen 8's check-in) are gone too, so after a restart nothing comes back: Smoke-free stays "Not added yet", the focus card says "Choose a focus", and the onboarding focus is not re-created. Regression tests in `apps/mobile/src`: `deleteHealthReload`, `deleteHealthSmoker`, `deleteHealthOnboardingCheckIn`. **Not yet closed:** two narrow timing windows in which the onboarding focus can still come back (a write racing the erase, or an erase pulled while the store is opening) are tracked as RF-101 (open, Hirao).
- **After deleting, health information off:** Home stays H1 (score off). Turning health back on later starts from nothing, as above.
- **Weekly review after deleting (MF-20; Halimat, Dr. Fatima agreed):** this week has no saved review, so on review day "Your weekly review is ready" shows as usual. The card is not hidden: the review is where the person picks next week's focus, and hiding it would feel like a penalty for deleting. The review itself uses only what was saved after the delete: no "compared with last week", no "Same as last week · {value}" from an earlier answer, no old numbers, days or levels, and no trend anywhere. If nothing has been saved since the delete, the week screen shows "A quiet week. That's okay." (`weeklyReview.week.quiet`). With health information off after the delete, there is no review card (H1), as before. For Malik: delete on the day before review day, then on review day the card shows, and no screen in the review shows anything from before the delete.
- **Buddies:** sharing choices stay, so buddies see none of the deleted data, and new values are shared as before; they're never told anything was deleted. The screen says the choices stay (`kept.settingsAndSharing`, with F10).
- ~~**The profile question (Dr. Fatima to rule):** height, sex and wheelchair use are in `profile`, are used for scoring, and could count as health information. I keep them, because they're shown and editable in Me → Profile and the screen says so (`kept.profile`). If she rules they must go, move them to the deleted list and the copy changes.~~ **Ruled (Dr. Fatima, 1 Dec 2026):** birth year, sex, height and typical day stay (ordinary personal data; height alone reveals no health status, and the waist and weight that would make it one are deleted). **Wheelchair use is deleted**: it reveals a disability, which is health data (GDPR Art. 4(15), 9; APPI special-care-required information, verify). The main focus and the "stay healthy for" answers are deleted too ("Quit smoking", "Drink less" and free text can reveal health facts). Copy: `deleted.wheelchair`, `deleted.focusAndWhy`, `kept.profile` above.
- **Before any hosted backend:** server copies are deleted at once, hard delete, on this action, whatever counsel says on Q28 (Dr. Fatima, compliance 3.3 ruling of 1 Dec 2026; Hirao's F15 plan 5.3). Then `intro` and `confirmBody` change from "from this phone" to the wording in that ruling. "From this phone" is deliberate until then.
- **"Other phones" in the signed-in health delete (Dr. Fatima, 6 Dec 2026; RF-08, #233):** the signed-in wording (`introSignedIn` and `otherPhonesSignedIn`) may name the person's other phones only once **H-S3** passes (the health epoch makes other phones erase too; [F15 checklist 9.2 rule 3](../compliance/f15-consent-checklist.md)). It does not wait for A13, which is the account-delete rule in section 3 below.

**Accessibility and languages:**
- All text 17 pt body, headings 20 pt; 200% text scrolls the body, the footer grows; no text truncates.
- AZ runs about 40% longer than English; the lists wrap, which is fine. JA: each list item is a noun phrase with no full stop, like the English.
- Screen reader order, step 1: Back, title, intro, **the note about other phones (signed in only)**, "What's deleted" heading, 8 items, "What stays" heading, 5 items, conditional lines, "This can't be undone.", Continue, Cancel.
- The note is read as one element, both sentences together, as plain text: no role, no hint, no added word such as "Note". The bar is not read. It isn't announced when the screen opens; it comes third in the normal order, after the title and intro.

**Test IDs** ([e2e 3](../qa/e2e.md#3-test-id-convention), 2 to 5 segments; dialog roots follow `me.healthOff`; no ID equals a translation key):

| Element | Test ID |
|---|---|
| Row in Privacy and data | `me.privacy.deleteHealth` |
| Step 1 screen root | `me.deleteHealth` |
| Step 1 parts | `me.deleteHealth.back`, `.title`, `.intro`, `.otherPhones`, `.deletedList`, `.keptList`, `.restartLine`, `.exportLine`, `.undoLine`, `.continue`, `.cancel` |
| Step 2 dialog root | `me.deleteHealthConfirm` |
| Step 2 parts | `me.deleteHealthConfirm.title`, `.body`, `.confirm`, `.keep` |
| States (one container each) | `me.deleteHealth.state.working`, `me.deleteHealth.state.done`, `me.deleteHealth.state.failed` |
| Done parts | `me.deleteHealth.done.title`, `me.deleteHealth.done.photoLeft`, `me.deleteHealth.done.serverPending`, `me.deleteHealth.done.body`, `me.deleteHealth.done.offLine`, `me.deleteHealth.done.close` |
| Failed parts | `me.deleteHealth.failed.title`, `me.deleteHealth.failed.body`, `me.deleteHealth.failed.retry`, `me.deleteHealth.failed.notNow` |

**For Malik (device run, F15):** after Delete, with health on and with health off: every table in the deleted list is empty for the user; the kept list is unchanged (count the `consents` rows before and after); Apple Health / Health Connect still hold their data; Home shows the right state (H1 or H3 and "—"); force-quitting during "Deleting…" leaves all data in place; a forced failure shows the failed state and "Try again" works; AZ and JA at 200% on a 360 x 800 screen, no truncation. With a photo that can't be deleted: the photo line is on the done screen, and nothing says that everything is gone (RF-158).

**The note about other phones (for Malik):** signed in, it shows directly after the intro, with health on and off; not signed in, it never shows. In EN, AZ and JA on 360 x 800: at normal text it is fully visible without scrolling; at 200% it wraps and nothing is cut, in step 1, the dialog and the done screen. VoiceOver and TalkBack read it once, between the intro and "What's deleted".

#### 3. "Delete my account" (F15)

Halimat, 1 Dec 2026 (Round 18; **revised Round 19** for Dr. Fatima's sign-off, [F15 checklist 9.2](../compliance/f15-consent-checklist.md#92-account-delete-copy-sulamans-draft-meprivacydeleteaccount-changes-required) items 1-9, and A13-A14). Final English, replacing Sulaman's draft in `en.ts` (`me.privacy.deleteAccount.*`, PR #112). Sources: Dr. Fatima's [F15 checklist 3, 4 and 9.2](../compliance/f15-consent-checklist.md#3-delete-my-account) (A1-A14, W1-W10, G2-G3) and Hirao's [F15 plan 6](../architecture/f15-privacy-and-account-plan.md#6-delete-my-account). **Status: for Dr. Fatima (HW) and Seima (AZ, JA). Every line is LEGAL until counsel answers (W10, L6).** "Changed" marks a line that differs from `en.ts` on main (Sulaman's draft); "new" marks a key that isn't in `en.ts` yet. The **key table for Seima** at the end of this section lists every new or changed key with its final English.

**How Dr. Fatima's 9.2 items are met:**

| 9.2 item | Where |
|---|---|
| 1. Step 1 lists what's deleted and what stays (W1, W3) | Step 1 rows 6-14: account and sign-in, health information, profile and settings (with reminders and app lock), buddies, family membership; stays: {healthApp}, a paid plan until cancelled |
| 2. Two scope wordings (W6, G2, G3) | `intro` / `introSignedIn`, `confirmBody` / `confirmBodySignedIn`, `doneBody` / `doneBodySignedIn`. Phone-only text no longer says "your account" is deleted from anywhere but this phone |
| 3. No "your other phones" (A13) | No line says it; see the scope rule below |
| 4. Store from the purchase, not the phone (W7) | `storeNotice` (purchase store known) / `storeNoticeAnyStore` (not known); link rule below |
| 5. Export line only once Export ships (W8) | `exportLine`, shown only when the Export my data screen is wired |
| 6. Family payer line only once Family exists (A8) | `familyPayerLine` and `deleted.family`, hidden until Family ships |
| 7. Unknown result (W9, A14) | New `unknown` state below |
| 8. Should: wipe is tried again on next open; "deleted" confirmation | `wipeFailedBody` (already); the done state; and `deletedNotice` on onboarding screen 1 when the wipe finished at start-up |
| 9. W10, A12, Continue not destructive | Status line above; flow; step 1 footer rule |

**Flow:** Me → Privacy and data → "Delete my account" (last row) → step 1 (pushed screen: what's deleted, what stays, the paid-plan notice) → step 2 (confirm dialog) → device authentication if app lock is on (A12) → Apple sign-in sheet for Sign in with Apple users → working → **done** (or offline, failed, **unknown**, wipe-failed) → Done → onboarding screen 1.

**Two wordings, chosen by the build state (W6, G2, G3).** The phone knows whether it is signed in before step 1 opens.
- **Phone only** (no account; `deleteAccountOnServer` returns `noAccount`): the plain keys below. Everything says "this phone"; nothing says an account is deleted anywhere else, because there is none.
- **Signed in** (hosted): the `…SignedIn` keys and the signed-in-only list items. They name "our servers" and "backup copies within 30 days", so **they ship to anyone outside the team only after G3** (Gunduz's `delete-account`, the backup rule and the restore runbook pass). Internal hosted builds may show them before that.
- **No line says "your other phones" (A13).** Only "this phone" and "our servers". The words are added only after another signed-in phone runs the same wipe when it learns the account is gone, and Malik has tested it.

**Entry row** (unchanged): `me.privacy.deleteAccount.row` "Delete my account". Plain row with a chevron, 56 pt or more, no red, no bin icon, last in Privacy and data. No helper line.

**Step 1: pushed screen.** Same frame as "Delete my health information" (`DeletionFrame`): "‹ Back", scrolling body, sticky footer with Continue (primary) then Cancel, both 48 pt and equally visible (W1). **Continue uses the normal primary style, never the destructive style** (W4; only step 2's "Delete account" may). Headings have the header role; list items are plain text, noun phrases with no full stop.

| Order | Key | English | Shown | vs `en.ts` |
|---|---|---|---|---|
| 1 | `title` | Delete your account? | Always | **Changed** (was "Delete everything?") |
| 2 | `intro` | This deletes everything Hale has saved on this phone. Afterwards, the app starts again from the welcome screen. | Phone only | **Changed** (Round 19: no "your account", 9.2 item 2) |
| 2 | `introSignedIn` | This deletes your account and everything in it, from this phone and from our servers. Afterwards, the app starts again from the welcome screen. | Signed in (G3) | **New** |
| 3 | `storeNotice` | Deleting your account doesn't cancel your paid plan. To stop paying, cancel it in {store} first. | Only when the phone knows of an active plan **and** the store it was bought in (RevenueCat) | **Changed** (Round 19: W7 words; `{store}` is the purchase store) |
| 3 | `storeNoticeAnyStore` | If you have a paid plan, deleting your account doesn't cancel it. To stop paying, cancel it in the store where you bought it, before you delete. | Everyone else (no known plan, or store not known) | **New** (Round 19, 9.2 item 4) |
| 4 | `manageSubscription` (link) | Open subscriptions in {store} | See the link rule below | **Changed** (was "Manage your paid plan"; now takes `{store}`) |
| 5 | `familyPayerLine` | Your family plan ends, and the people in it go back to the free plan. Their own information isn't deleted. | Family plan payer only, **once Family exists** (A8) | **New** |
| 6 | `deletedTitle` (heading) | What's deleted | Always | **New** |
| 7 | `deleted.account` | Your account and sign-in | Signed in only | **New** (Round 19) |
| 8 | `deleted.health` | Your health information, score history, check-ins and logs | Always | **New** (Round 19 words, 9.2 item 1) |
| 9 | `deleted.profile` | Your profile and settings, including reminders and app lock | Always | **New** (Round 19: names app lock) |
| 10 | `deleted.buddies` | Your buddy connections. **With F10:** Your buddies, invites, cheers and blocked list, and the name your buddies see | Signed in only (no buddies without an account), and only once F10's flag is on (RF-299) | **New** (Round 19; replaces `deleted.people`). F10 text: Dr. Fatima, 22 Dec 2026; LEGAL until counsel, like the other deletion lines (W10). It replaces the first text when F10's flag is on |
| 11 | `deleted.family` | Your family plan membership | Signed in and in a family plan (payer or member), **once Family exists** | **New** (Round 19; replaces `deleted.people`) |
| 12 | `keptTitle` (heading) | What stays | Always | **New** |
| 13 | `keptHealthApp` | Everything in {healthApp}. We only delete our copy. | Always | **Changed** (list item now; same words as `deleteHealth.kept.healthApp`, so Seima reuses the translation) |
| 14 | `keptPaidPlan` | Your paid plan, if you have one, until you cancel it in the store | Always | **New** (Round 19, 9.2 item 1) |
| 15 | `exportLine` | To keep a copy, export your data first. ("export your data" links to Export my data) | **Only once the Export my data screen is wired** (W8; #120 built the export, Sulaman wires the screen). A link, not an extra step | **New** (same words as `deleteHealth.exportLine`) |
| 16 | `undoLine` | This can't be undone. | Always, last line before the footer | Same |
| Footer | `continue` · `cancel` | Continue · Cancel | Always. Cancel and Back return to Privacy and data, nothing changed | Same |

- **Why the title changed:** the title is now "Delete your account?". W2 says name the action as the row. "Delete everything?" also sat badly above "What stays: Everything in {healthApp}". Inventory row 363 ("Delete everything?") is replaced by this title; Seima, please retranslate that row.
- **Why a list:** W1 requires step 1 to list what is deleted and what stays. Two short lists, the same pattern as the health delete, so people who saw one recognise the other. Phone only shows 2 deleted items and 2 kept items; signed in shows up to 5 and 2.
- **`deleted.people` is retired** (it was never in `en.ts`): buddies and family are two items, because Family ships later than buddies and one sentence can't half-show.
- **The paid-plan notice** sits straight after the intro, so at 200% text it is on the first screen and nobody misses it before Continue (the costliest thing to miss). One of the two notices is always shown: the phone can't always know about a plan bought on another phone, and `storeNoticeAnyStore` stays true for free users and family members (W7).
- **`{store}` comes from the purchase, never from the phone (9.2 item 4).** `storeNotice` and `donePlanLine` are used only when RevenueCat reports an active plan and its store ("App Store" or "Google Play"; `storeApple` / `storeGoogle`, unchanged, never translated, no AZ suffix). If RevenueCat knows of no plan, or not its store, `storeNoticeAnyStore` is shown, which names no store. Capture both facts before the server call (the done screen needs them after the data is gone).
- **The link rule.** `manageSubscription` opens the store's own subscriptions page (`storeSubscriptionUrls`), never a page inside the app; role link, 48 pt. Its `{store}` is always **this phone's** store, because that is the only page the link can open. Show it when the purchase store is this phone's store, or when the purchase store isn't known. **Hide it when the plan is known to come from the other platform's store** (an App Store link can't open on Android, and the other way round); the notice then names that store and the user cancels there.
- Screen reader order: title, intro, store notice, link, family line, "What's deleted", items, "What stays", items, export line, undo line, Continue, Cancel.

**Step 2: confirm dialog** (`ConfirmDialog`, focus on the title). "Keep account" is as large and visible as "Delete account" (W1). "Delete account" may use the platform's destructive style; nothing else on these screens is red (W4).

| Key | English | Shown | vs draft |
|---|---|---|---|
| `confirmTitle` | Delete your account now? | Always | Same |
| `confirmBody` | Everything is deleted from this phone straight away. This can't be undone. | Phone only | **Changed** |
| `confirmBodySignedIn` | Your information is deleted from this phone and our servers straight away, and from backup copies within 30 days. This can't be undone. | Signed in (G3) | **New** (the draft's "straight away" alone was untrue for backups, W6) |
| `confirm` (primary) | Delete account | Always | Same |
| `keep` (secondary) | Keep account | Always | Same |

- "Keep account" and closing the dialog return to step 1, nothing changed.
- After "Delete account": the system authentication prompt if app lock is on, then the Apple sign-in sheet if needed. **Cancelling either returns to step 1 with nothing changed and no message**: a cancel is a choice, not a failure, so it must not show the failed state. After "Try again" on the unknown state, cancelling either returns to the unknown state, with "Keep my account" if it was there (RF-150). No message is added; the title gets focus and is announced again, as when a retry ends in unknown.

**Working and end states** (on the step 1 screen; content replaced, the screen stays; title announced in a live region and gets focus; no toast):

| State | Key | English | Buttons | vs `en.ts` |
|---|---|---|---|---|
| Working | `working` | Deleting your account… | None; Back disabled. Show after 300 ms (`deletingLineDelayMs`) | Same |
| Offline: title | `offlineTitle` | No internet connection | — | **Changed** (was "You're offline": about the phone, not the person) |
| Offline: body | `offlineBody` | To delete your account, connect to the internet and try again. Nothing was changed. | Try again · Not now | **Changed** |
| Failed: title | `failedTitle` | Your account wasn't deleted | — | Same |
| Failed: body | `failedBody` | Something stopped it, and nothing was changed. You can try again. | Try again · Not now | Same |
| Unknown: title | `unknownTitle` | We couldn't check if your account was deleted | — | **New** (Round 19, A14; Dr. Fatima's title, no full stop like the other titles) |
| Unknown: body | `unknownBody` | We didn't hear back from our servers, so your account may already be deleted. Check your internet connection, then tap Try again to finish. | Try again and Keep my account (equal weight, neither primary) · Not now (text button) | **New** (Round 19, A14). Signed in only: a phone-only delete never waits for a server. Buttons changed in round 22 |
| Unknown: keep | `keepAccount` · toast `keptToast` | Keep my account · We'll stop reminding you to finish deleting your account. | — | **New** (round 22, hosted only) |
| Cap: title | `failedTitle` | Your account wasn't deleted | — | Same key, reused |
| Cap: body | `capBody` (later `capBodyWeb`) | This can't be finished from the app, and nothing was changed. Email us at {supportEmail} and we'll delete your account for you. | Email us · Not now (later: Open the deletion page · Email us · Not now). No Try again | **New** (round 22, hosted only) |
| Sign-in needed: title | `failedTitle` | Your account wasn't deleted | — | Same key, reused (true here: the server didn't run the delete) |
| Sign-in needed: body | `signInAgainBody` | Sign in again to finish deleting your account. | Sign in · Not now | **New** (round 22, Dr. Fatima's wording, #142). Hosted only |
| Sign-in needed: button | `signIn` | Sign in | Primary | **New** (a button verb; not `onboarding.signIn.title`, which is a screen title and may take a different form in AZ and JA) |
| Wipe-failed: title | `wipeFailedTitle` | Your account is deleted | — | Same. Since RF-145 on the one failed screen: "When deleting from this phone fails" in the account mismatch part below |
| Wipe-failed: body | `wipeFailedBody` | Some of your information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information. | On the one failed screen (RF-145), with Try again and Need help?. Also when only a meal photo (RF-158) or the app's copy of an export file (RF-183) couldn't be deleted; "Try again" then tries only those files | **Changed** 23 Dec (RF-145) |
| Done: title | `doneTitle` | Your account is deleted | — | **New state** |
| Done: body | `doneBody` | Everything Hale saved on this phone has been deleted. | — | **New** (phone only) |
| Done: body | `doneBodySignedIn` | Your information has been deleted from this phone and our servers. Backup copies are deleted within 30 days. | — | **New** (signed in, G3) |
| Done: plan line | `donePlanLine` | Your paid plan in {store} is still active. To stop paying, cancel it there. Plus the `manageSubscription` link under it, same rule as step 1 | Only if the phone knew of an active plan **and its purchase store** before deleting (same rule as `storeNotice`); otherwise no plan line | **New** |
| Done: button | `done` | Done | Primary. Goes to onboarding screen 1 (`onDeleted`) | **New** |
| Buttons | `retry` · `notNow` | Try again · Not now | As above | Same |
| Onboarding screen 1 line | `deletedNotice` | Your account is deleted. | Once, above the welcome title, **only when the person never saw the done state**: the wipe was finished at start-up by the wipe marker, by Try again on the failed screen (RF-145), or without a screen. Not shown after the done state. On iPhone, also shown once when the app was removed before the wipe finished and is then installed again: it is true, and the person never saw it confirmed (RF-143, kept 24 Dec 2026, Halimat). If a meal photo is still there, `deleteHealth.donePhotoLeft` follows it in the same notice (RF-158). If the app's copy of an export file is still there, `deleteHealth.doneExportLeft` follows the notice, before the photo line; each has its own line, and they are never combined (RF-183) | **New** (Round 19, 9.2 item 8) |

- **Done state is new (Sulaman):** the build goes straight from working to the welcome screen, so the person never sees that it worked. Ages 40-70 need the confirmation, and a still-active store plan is the one thing that keeps costing them money. Add a `done` phase after `wipePhone` succeeds; call `onDeleted` from the Done button, not from the flow. The done screen reads nothing from the database (it's gone): capture `{store}` and "had an active store plan" before the server call. Back and the Android back button do the same as Done.
- **Wipe-failed:** "wipe" is never shown (W3). No way back to Me, as built (the account is gone). "If you close the app… next time you open it" relies on the wipe marker still being set after a thrown wipe (architecture 5.3.3). **Sulaman: confirm that's true; if not, drop that sentence.**
- **Failed and offline are only true if the server deleted nothing (W9).** Show `failedBody` only when the server answered that it deleted nothing, and `offlineBody` only when the request never left the phone.
- **Unknown (A14): the request was sent, but no answer came back** (timeout, connection dropped). The account may or may not be gone, so the state says neither "deleted" nor "nothing was changed".
  - **On show:** the title gets focus and is announced once (iOS `AccessibilityInfo.announceForAccessibility` with the title; Android the polite live region on the state container already used by the other states). If a retry ends in unknown again, announce the title again: the text hasn't changed, so the live region alone stays silent and a screen-reader user would think nothing happened.
  - **Buttons (round 22):** "Try again" and "Keep my account" side by side at default text (stacked, full width, at 150% and up), **equal weight**: same size, same style (both secondary-outline), neither primary, nothing pre-selected, "Try again" first in reading order. "Not now" is a text button under them. This replaces "Try again (primary) · Not now".
  - **Try again** runs without step 2 again (the person already confirmed), shows the working state, then sends the delete to the server again. Success, or "account no longer exists" (the first request finished, A14) → the phone wipe → done state (or wipe-failed). **Anything else returns to the unknown state** (announced again): no internet, another lost answer, or a server failure. **Except a 401 with the account still there:** that goes to the sign-in-needed state below, never back to unknown. **After an unknown, the phone never shows `offlineBody` or `failedBody`**, because "Nothing was changed" may be false.
  - **Not now** (text button) and Back go to Privacy and data with the phone's data untouched; the delete stays pending, so the reminder below may show again on a later day. No red, no warning icon, no "error".
  - **Keep my account** (`keepAccount`; hosted only, like this state): one tap, **no confirm dialog**. It removes the phone's pending delete (the deletion receipt, architecture 6) and stops the reminder at once, then goes to Privacy and data with the toast "We'll stop reminding you to finish deleting your account." (`keptToast`, announced, 4 seconds or more). Nothing on the phone is deleted. Neutral: no "Are you sure", nothing about losing, keeping or missing anything, no change of tone from "Try again". **Status first (Hirao, architecture 5.4.2 8a, DR-F5):** the phone first asks `account-deletion-status` once (5 s limit). `pending`: as above. `deleted`, or `not_found` with the session refresh refused: the account is already gone and can't be kept, so the existing path runs instead (wipe → Welcome with `deletedNotice`) and the toast doesn't show. Offline, no answer or time-out: **nothing changes**: the receipt stays and the screen stays at unknown with the offline line (ruling 7.4 E: a deleted account's data must never stay silently).
  - **Still-pending reminder (Hirao's rule):** while a delete is pending (receipt stored, after Not now), the app reopens Delete my account at this unknown state **at most once per check-in day (from 04:00; any showing of this state counts, recorded when shown; Hirao DR-F6)**, **in the app only**: never a push notification, never on the lock screen, never a badge. It opens on the next app start or return to the foreground on a day it hasn't shown yet, after app lock is unlocked, and never over an open check-in, sheet, Need help, onboarding or typing: it waits until the person is on a tab's first screen. The state looks exactly as above (same title, body and three buttons); "Keep my account" ends it for good, a finished delete ends it, Not now or Back defers it to the next day.
  - **Open (Hirao, Sulaman):** after Not now, the account may already be gone on the server while the phone still holds the data and thinks it is signed in. Proposal: keep a "delete pending check" marker; on the next start with internet, ask the server once; if the account is gone, run the wipe and show `deletedNotice` on onboarding screen 1; if it isn't, clear the marker and say nothing. Until that is built, Malik tests what the app does on the next sync in this case.
  - The working line is the same `working` ("Deleting your account…"): it is what the person asked for, and the retry finishes it either way.
- **Sign-in needed (round 22; Dr. Fatima, receipt check for #142). Hosted, signed-in builds only:** the phone-only beta has no account and never shows it.
  - **When (approved by Dr. Fatima, round 22):** **only** when "Try again" in the still-pending (unknown) state is answered 401 because the sign-in session has expired, **and** the server's answer shows the account still exists and the delete was not run. Not for the unknown state in general (a lost answer, no internet or a server failure stay unknown), and not for a first attempt (a first-attempt 401 is `failed`, architecture 4: nothing was sent). If instead the answer is Hirao's "already deleted" case (the account is gone, so the session can't be used), the existing rule applies: phone wipe → done state. Never loop: a 401 never sends the person back to the unknown state.
  - **Shows:** title `failedTitle` "Your account wasn't deleted" (true: the delete didn't run), body "Sign in again to finish deleting your account." (`signInAgainBody`), primary "Sign in" (`signIn`), secondary "Not now" (`notNow`). On show the title gets focus and is announced, as for the other end states. No red, no warning icon, no "error", no "session", "token" or "expired" (plain words, W3, W9).
  - **Sign in:** opens the sign-in this account uses (Apple sheet for Sign in with Apple, Google, or the email code), as an overlay over this screen. App lock is not asked again (it was asked before step 2). On success **with the same account**: straight to the working state and the delete runs at once, without step 2 again (the person already confirmed, and the body says "to finish"). Then the normal end states: done, wipe-failed, a lost answer → unknown. Because the server has now confirmed the account was not deleted, `offlineBody` and `failedBody` ("Nothing was changed") are true again from here and may show.
  - **Sign-in cancelled or failed:** back to this state, nothing changed, no extra message (a cancel is a choice). The sign-in screen shows its own failure lines (for example `emailSignIn.sendFailed`).
  - **Signed in to a different account:** nothing is deleted on the server for either account. The app's existing account-mismatch rule applies (architecture, sign-out and account switch), and this screen closes. It never deletes an account other than the one the person confirmed.
  - **Not now** and Back: to Privacy and data, nothing deleted on the phone or the server. The app then handles the expired session as it does everywhere else.
- **Can't delete from the app: the 20-registration cap (round 22; hosted only).** When the server refuses the delete because the account has reached the limit of 20 deletion-receipt registrations, the delete is not run. The right to delete must never end there, so this failed state also offers another way.
  - **Shows:** title `failedTitle` "Your account wasn't deleted" (true: refused before anything ran). Body `capBody`: "This can't be finished from the app, and nothing was changed. Email us at {supportEmail} and we'll delete your account for you." Primary "Email us" (`emailUs`), secondary "Not now" (`notNow`). **No "Try again"**: the limit doesn't lift by retrying, so a retry button would be a loop.
  - **Once the web deletion page exists** (A11, before the Google Play listing): body `capBodyWeb` "This can't be finished from the app, and nothing was changed. You can delete your account on our website, or email us at {supportEmail}." with primary "Open the deletion page" (`openWebDelete`, in-app browser, in the app language; offline "Needs internet", `pillar.why.needsInternet` reused), then "Email us" (secondary), then "Not now" (text button). Gated on a deletion page URL in config, so it appears without an app change.
  - **`{supportEmail}`** comes from app config (`support.email`), never typed into the string; until the real address exists the config holds a placeholder. **Release check (Sulaman, Malik):** a build for anyone outside the team fails if `support.email` is empty or a placeholder. The address is shown as selectable text in the body, so it works with no mail app.
  - **Email us** opens the phone's mail app with To = `{supportEmail}` and subject "Delete my Hale account" (`emailSubject`); body empty, **no health information, no device data, no account ID added by the app**. No mail app: nothing opens, the address stays on screen to copy (long press).
  - No pending receipt was made, so no still-pending reminder follows. Not now and Back go to Privacy and data.
  - **Ships outside the team only after** the support process (F15 checklist section 10) is adopted, the `support.email` release check exists, and the phone copy is handled (A13 self-wipe, or the support reply explains it).
- Never "error", "lost", "wipe", "erase forever" (W3, W9). No warning icon, no red text.

**Accessibility and languages:** 17 pt body, 20 pt headings; at 200% the body scrolls and the footer grows, nothing truncates; the paid-plan notice stays on the first screen at 200% on 360 x 800. AZ: brand names (`{store}`, `{healthApp}`) take no suffix, so Seima may reorder "in {store}" around them. JA: list items are noun phrases with no full stop.

**Test IDs** (existing ones from #112 unchanged; new ones for Malik to register in e2e 3):

| Element | Test ID |
|---|---|
| New on step 1 | `me.deleteAccount.familyLine`, `.deletedList`, `.keptList`, `.exportLine` (the {healthApp} item keeps `me.deleteAccount.healthAppLine`; the store notice keeps `me.deleteAccount.storeNotice` for both `storeNotice` and `storeNoticeAnyStore`) |
| Unknown state (container and buttons already in #119) | `me.deleteAccount.state.unknown`, `me.deleteAccount.unknown.retry`, `me.deleteAccount.unknown.notNow`; **new:** `me.deleteAccount.unknown.title`, `me.deleteAccount.unknown.body` (same pattern as the other end states) |
| Sign-in needed state (new, hosted only) | `me.deleteAccount.state.signInNeeded`, `me.deleteAccount.signInNeeded.title`, `.body`, `.signIn`, `.notNow` |
| Unknown state, round 22 (hosted only) | `me.deleteAccount.unknown.keepAccount`; toast `me.deleteAccount.keptToast`; empty marker view `me.deleteAccount.unknown.fromReminder` when the screen was opened by the still-pending reminder |
| Cap state (new, hosted only) | `me.deleteAccount.state.cap`, `me.deleteAccount.cap.title`, `.body`, `.emailUs`, `.openWebDelete`, `.notNow` |
| Done state | `me.deleteAccount.state.done`, `me.deleteAccount.done.title`, `.body`, `.planLine`, `.storeLink`, `.close` |
| Onboarding screen 1 | `onboarding.welcome.deletedNotice` (Malik: match the welcome screen's existing prefix if it differs); `onboarding.welcome.exportLeftNotice` when no notice stands before the export file line (RF-183); `onboarding.welcome.photoLeftNotice` when the photo line stands alone (RF-158) |

**For Malik (device run, F15):** phone only and signed in; with and without a store plan; as a family payer (once Family exists); plan bought on this platform (notice names the store, link shown), on the other platform (notice names that store, no link) and with the store unknown (`storeNoticeAnyStore`, link to this phone's store); Continue is not in destructive style; cancel at the system prompt and at the Apple sheet (back to step 1, no message); offline (offline state, nothing changed); forced server failure (failed state); **connection dropped after the request left** (unknown state, title focused and announced; Try again after the server finished → done; Try again with no internet → unknown again and announced again, never the offline or failed body); **hosted: session expired before Try again** (401, account still there: sign-in-needed state, title announced, never the unknown state again; Sign in with the same account → working → done with no second confirm; cancel the sign-in → same state, no message; sign in to another account → nothing deleted, account-mismatch rule, screen closes; Not now → Privacy and data, nothing deleted; 401 for an already deleted account → done, not sign-in-needed; a 401 on a first attempt → failed, not sign-in-needed); **hosted: unknown state buttons** ("Try again" and "Keep my account" the same size and style, neither primary, nothing focused or pre-selected beyond the title; at 150% stacked); Keep my account → no dialog, toast "We'll stop reminding you to finish deleting your account.", receipt gone, no reminder the next day, phone data unchanged; Keep my account when the server already deleted the account → Welcome with `deletedNotice`, no toast; **reminder**: Not now, then reopen the app the same day (no reminder), the next day (reminder once, only after unlock, not over an open check-in), foreground again that day (no second reminder), never a push or lock-screen item; **cap**: force the 20-registration refusal → cap state with no Try again, the address visible and selectable, "Email us" opens mail with only the address and subject, no mail app → nothing opens and the address stays; release build with a placeholder `support.email` fails the check; with a deletion page URL in config → "Open the deletion page" first, offline "Needs internet"; forced wipe failure (wipe-failed, Try again finishes; closing the app finishes it on the next start and onboarding screen 1 shows `deletedNotice` once); AZ and JA at 200% on 360 x 800.

**Key table for Seima** (every new or changed key in this section and the one changed key in section 2, against `en.ts` on main; prefix `me.privacy.` omitted except where noted). Unchanged keys (`row`, `storeApple`, `storeGoogle`, `undoLine`, `continue`, `cancel`, `confirmTitle`, `confirm`, `keep`, `working`, `failedTitle`, `failedBody`, `wipeFailedTitle`, `retry`, `notNow`) keep their translations.

| Key | Final English | New / changed |
|---|---|---|
| `deleteHealth.restartLine` | Your score will start again from the beginning. The app will copy sleep from {healthApp} again from now on, and steps from the next full day, starting at midnight. To stop that, turn off health information first. | Changed (decision 58; Round 20 words, Dr. Fatima) |
| `deleteAccount.title` | Delete your account? | Changed (inventory row 363) |
| `deleteAccount.intro` | This deletes everything Hale has saved on this phone. Afterwards, the app starts again from the welcome screen. | Changed |
| `deleteAccount.introSignedIn` | This deletes your account and everything in it, from this phone and from our servers. Afterwards, the app starts again from the welcome screen. | New |
| `deleteAccount.storeNotice` | Deleting your account doesn't cancel your paid plan. To stop paying, cancel it in {store} first. | Changed |
| `deleteAccount.storeNoticeAnyStore` | If you have a paid plan, deleting your account doesn't cancel it. To stop paying, cancel it in the store where you bought it, before you delete. | New |
| `deleteAccount.manageSubscription` | Open subscriptions in {store} | Changed (now takes `{store}`) |
| `deleteAccount.familyPayerLine` | Your family plan ends, and the people in it go back to the free plan. Their own information isn't deleted. | New (ships with Family) |
| `deleteAccount.deletedTitle` | What's deleted | New (same as `deleteHealth.deletedTitle`) |
| `deleteAccount.deleted.account` | Your account and sign-in | New |
| `deleteAccount.deleted.health` | Your health information, score history, check-ins and logs | New |
| `deleteAccount.deleted.profile` | Your profile and settings, including reminders and app lock | New |
| `deleteAccount.deleted.buddies` | Your buddy connections | New; not shown until F10's flag is on, and changes with it (step 1 table, row 10) |
| `deleteAccount.deleted.family` | Your family plan membership | New (ships with Family) |
| `deleteAccount.keptTitle` | What stays | New (same as `deleteHealth.keptTitle`) |
| `deleteAccount.keptHealthApp` | Everything in {healthApp}. We only delete our copy. | Changed (same as `deleteHealth.kept.healthApp`) |
| `deleteAccount.keptPaidPlan` | Your paid plan, if you have one, until you cancel it in the store | New |
| `deleteAccount.exportLine` | To keep a copy, export your data first. | New (same as `deleteHealth.exportLine`; "export your data" is the link) |
| `deleteAccount.confirmBody` | Everything is deleted from this phone straight away. This can't be undone. | Changed |
| `deleteAccount.confirmBodySignedIn` | Your information is deleted from this phone and our servers straight away, and from backup copies within 30 days. This can't be undone. | New |
| `deleteAccount.offlineTitle` | No internet connection | Changed |
| `deleteAccount.offlineBody` | To delete your account, connect to the internet and try again. Nothing was changed. | Changed |
| `deleteAccount.unknownTitle` | We couldn't check if your account was deleted | New |
| `deleteAccount.unknownBody` | We didn't hear back from our servers, so your account may already be deleted. Check your internet connection, then tap Try again to finish. | New |
| `deleteAccount.signInAgainBody` | Sign in again to finish deleting your account. | New (round 22, hosted only; HW, LEGAL) |
| `deleteAccount.signIn` | Sign in | New (round 22, hosted only; button) |
| `deleteAccount.keepAccount` | Keep my account | New (round 22, hosted only; button, equal weight to Try again) |
| `deleteAccount.keptToast` | We'll stop reminding you to finish deleting your account. | New (round 22, hosted only; HW, LEGAL) |
| `deleteAccount.capBody` | This can't be finished from the app, and nothing was changed. Email us at {supportEmail} and we'll delete your account for you. | New (round 22, hosted only; HW, LEGAL, PZ) |
| `deleteAccount.capBodyWeb` | This can't be finished from the app, and nothing was changed. You can delete your account on our website, or email us at {supportEmail}. | New (round 22; only once the web deletion page exists; HW, LEGAL, PZ) |
| `deleteAccount.emailUs` | Email us | New (round 22; button) |
| `deleteAccount.emailSubject` | Delete my Hale account | New (round 22; mail subject, in the app language) |
| `deleteAccount.openWebDelete` | Open the deletion page | New (round 22; only once the web page exists) |
| `deleteAccount.wipeFailedBody` | Some of your information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information. | Changed |
| `deleteAccount.doneTitle` | Your account is deleted | New |
| `deleteAccount.doneBody` | Everything Hale saved on this phone has been deleted. | New |
| `deleteAccount.doneBodySignedIn` | Your information has been deleted from this phone and our servers. Backup copies are deleted within 30 days. | New |
| `deleteAccount.donePlanLine` | Your paid plan in {store} is still active. To stop paying, cancel it there. | New |
| `deleteAccount.done` | Done | New (same as `deleteHealth.done`) |
| `deleteAccount.deletedNotice` | Your account is deleted. | New (shown on onboarding screen 1) |

- **For Seima:** `{store}` and `{healthApp}` take no AZ suffix; reorder around them. `unknownTitle` must not read as "we checked and it wasn't deleted" (JA e.g. 「削除されたかどうか確認できませんでした」). `restartLine`: keep "sleep … from now on" and "steps from the next full day, starting at midnight" as two clear time points; avoid a word for "tomorrow" (after midnight it points to the wrong day). JA e.g. 「睡眠は今から、歩数は次の午前0時から」 style; Seima chooses the natural form. JA list items: noun phrases, no full stop.

### Sign out and the account mismatch screen (architecture 5.3.3, 4 Dec 2026)

**Status: Signed off by Dr. Fatima 4 Dec (changes applied); deletion lines LEGAL until counsel (W10).** Her four changes (`signOut.settingsLine`, `signOut.failed`, `mismatch.stuckLine`, `mismatch.doneNotice`) are applied in her exact words, and the sign-in method hint (`account.mismatch.methodHint`) is added under her conditions. See [sign-out-copy-signoff-2026-12-04.md](../compliance/sign-out-copy-signoff-2026-12-04.md). Seima may translate the whole section (AZ, JA).

Halimat, 4 Dec 2026 (founder agreed the task today). Final English for the `account.*` block in `en.ts`, replacing Gunduz's draft taken from [architecture 5.3.3](../architecture/architecture.md#533-sign-out-and-account-switch-on-one-phone-30-nov-2026-hirao). Built screen: `apps/mobile/src/components/SignOutScreen/SignOutScreen.tsx` on `signOutFlow.ts`. HW signed off 4 Dec (status above); the deletion lines follow W3, W6, W9 and stay LEGAL until counsel (W10). Hosted, signed-in builds only: the phone-only beta has no account, so it never shows the Sign out row or the mismatch screen.

**What the words must make clear** (5.3.3): on this phone, signing out deletes everything the app saved here and the app starts again at the welcome screen; on our servers, everything that reached the account stays and comes back on the next sign-in; anything that hadn't reached the account is deleted for good; {healthApp} is not touched; other phones stay signed in (`scope: 'local'`; not said on screen, nobody asked). The mismatch screen must make clear that nothing moved between the two accounts.

**Words used:** "information", not "data", in sentences (same as the delete screens: "Your health information", "Some of your information is still on this phone"). "Removes" for sign-out (it comes back when you sign in) and "deletes" where it is gone for good. Never "wipe", "lose", "lost", "erase" (W3), never "error" (W9). "Changes", not "answers", for the count: the count is outbox entries (settings, profile and consents too, not only answers), so "answers" would be untrue.

**Key names:** all of Gunduz's keys are kept, none renamed. Changed values and **new keys** are marked; new keys need Gunduz or Sulaman to wire them (they aren't in `en.ts`).

#### 1. The Sign out row (Me)

| Key | English | vs draft |
|---|---|---|
| `account.signOutRow` | Sign out | Same |

Plain row, 48 pt, the log-out icon is decoration (hidden from the screen reader), no colour. Last row in Me. Test ID `tabs.me.signOut` (exists).

#### 2. Sign out: flow and copy

**Flow:** row → **ask** → Sign out → **checking** (last sync pass, at most 15 s) → nothing left: **working** → welcome screen with `account.signOut.doneNotice`. If something hasn't reached the account: **unsynced** → Try again (back to checking) or Sign out anyway (working) or Cancel (back to ask). Failures: **failed** (the check failed, nothing deleted) or **wipe-failed** (the wipe started and stopped part way).

Frame as built (`SnapFrame`: title, scrolling body, sticky footer, ✕ top left). One primary button per state. No red, no warning icon on any state; "Sign out anyway" uses the secondary style, never destructive.

| State | Part | Key | English | vs draft |
|---|---|---|---|---|
| Ask | Title | `account.signOut.title` | Sign out on this phone? | **Changed** (says where; the sign-out is local) |
| Ask | Body | `account.signOut.body` | Everything in your account stays on our servers, and comes back to this phone when you sign in again. On this phone, the app removes your information and starts again from the welcome screen. | **Changed** (says both places plainly) |
| Ask | Line | `account.signOut.settingsLine` | App lock, your language choice, your Need help country and your reminder settings are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop. | **New** (5.3.3 trade-off: local-only settings go too). **Dr. Fatima, 4 Dec:** names the reminder time (phone-only, EF4 `checkInTime`); "saved only", not "kept only". **Changed with the language choice (step 1c):** names the language and the reminder settings; signed by Dr. Fatima, 26 Dec 2026 ([strings, row 88](../localisation/step1-strings.md)) |
| Ask | Group "only on this phone" | `account.signOut.onlyHere.*` | Up to four lines on answers that are deleted | **New, RF-210** (26 Dec 2026). Between the body and the settings line. Layout, order and texts: [below](#answers-that-are-only-on-this-phone-rf-210-26-dec-2026) |
| Ask | Line | `account.signOut.buddiesLine` | Your buddies can still see anything you share with them. To stop, turn it off in Family first. | **New with F10** (Dr. Fatima, 22 Dec 2026). When an item is on, or the phone can't tell. Not while sharing is paused. After the settings line |
| Ask | Line | `account.signOut.healthAppLine` | Nothing in {healthApp} changes. | **New** (same idea as `deleteAccount.keptHealthApp`; `{healthApp}` as there, no AZ suffix) |
| Ask | Primary | `account.signOut.confirm` | Sign out | Same |
| Ask | Secondary | `account.signOut.cancel` | Cancel | Same. Cancel, ✕ and Back: back to Me, nothing changed |
| Checking | Line + spinner | `account.signOut.checking` | Saving your latest changes to your account… | **Changed** ("changes") |
| Unsynced | Title | `account.unsynced.title` | Some changes aren't in your account yet | **Changed** |
| Unsynced | Body | `account.unsynced.body` | {count, plural, one {# change hasn't} other {# changes haven't}} reached your account yet. Check your internet connection, then tap Try again. If you sign out now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone. | **Changed** (says how to fix it, and that it is final) |
| Unsynced | Line | `account.unsynced.stuckLine` | {count, plural, one {# change couldn't} other {# changes couldn't}} be saved to your account. Trying again won't help, but updating the app may. If you sign out now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone. | **New** (Hirao, 4 Dec: replaces Halimat's `phoneOnlyLine`; Halimat confirmed 4 Dec with one edit: "won't help, but updating the app may" ends on what the person can do). Shown when `stuck` > 0 (parked changes). Meals sync, so they are not here. When both counts are above 0, body and line each say what happens to their own changes; that repeat is deliberate. Sign-out screen only (the mismatch screen has its own, section 3). See finding 2 |
| Unsynced, stuck only | Title | `account.unsynced.stuckTitle` | Some changes can't reach your account | **New** (Hirao, 4 Dec: replaces `phoneOnlyTitle`; confirmed as is). Replaces `unsynced.title` when `pending` is 0 and `stuck` > 0; then `body` and Try again are hidden (retrying can't help) |
| Unsynced | Line | `account.unsynced.heldLine` | Some of your details are saved only on this phone, because “Health information for your score” is off in Me. If you sign out now, they are deleted from this phone. This can't be undone. | **New** (RF-89, #273, 10 Dec). English by **Dr. Fatima**, LEGAL until counsel like the other deletion lines; no "turn it on" sentence (she ruled it out). Placement by Halimat. Shown only when onboarding copies are held on this phone **because the health-data consent is off** (`SignOutCheck.heldOnPhone`): a flag, no count, no plural. Held copies with the consent on (no complete pass yet, say offline) count in `pending` instead, since Try again settles them. Order: body, stuck line, held line. Sign-out screen only; the mismatch screen doesn't get it. AZ and JA: **translated by Seima (10 Dec)**, awaiting Dr. Fatima's check and a native review. The quoted setting name matches `me.privacy.healthData`, "Me" matches the tab name, and the deletion sentences match `body` and `stuckLine` in each language |
| Unsynced | Line | `account.unsynced.buddyLine` | {name} may still see what you shared. If you sign out now, this change won't be made. | **New with F10** (Dr. Fatima, 22 Dec 2026). One line per person, when an off, remove or block couldn't be sent. After the body, before the stuck line. These changes count in `pending`; a waiting cheer doesn't |
| Unsynced | Line | `account.unsynced.buddiesLine` | Your buddies may still see what you shared. If you sign out now, this change won't be made. | **New with F10** (Dr. Fatima, 22 Dec 2026). When a health-information "off" couldn't be sent and something was shared. Replaces the lines per person |
| Unsynced, held only | Title | `account.unsynced.stuckTitle` | Some changes can't reach your account | When `pending` and `stuck` are 0 and held copies exist: the stuck title, only the held line, no Try again, "Sign out anyway" primary in normal style, Cancel stays (Halimat, #273) |
| Unsynced | Primary | `account.unsynced.retry` | Try again | Same. Hidden in the stuck-only and held-only cases |
| Unsynced | Secondary | `account.unsynced.confirm` | Sign out anyway | Same (secondary style, not destructive; primary in the stuck-only and held-only cases, normal style) |
| Unsynced | Secondary | `account.unsynced.cancel` | Cancel | Same. Back to ask |
| Working | Line + spinner | `account.signOut.working` | Signing out and removing your information from this phone… | **Changed** |
| Failed | Status line | `account.signOut.failed` | Signing out didn't finish. Nothing was deleted from this phone. You can try again. | **Changed**. **Dr. Fatima, 4 Dec (W9):** "nothing was changed" was not strictly true (the check's sync pass may already have saved some changes to the account); what is true is that nothing was deleted here |
| Failed | Buttons | `account.signOut.retry` · `account.signOut.cancel` | Try again · Cancel | Cancel **added** (the build shows only Try again; ✕ alone is too small a way out) |
| Wipe-failed | Body of the one failed screen (RF-145), under `account.unreadable.title` | `account.signOut.wipeFailed` | Signing out didn't finish. Some of your information is still on this phone. Tap Try again to finish. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information. | **New** (W9: "nothing was changed" would be false). Also when only a meal photo (RF-158) or the app's copy of an export file (RF-183) couldn't be deleted; "Try again" then tries only those files |
| Wipe-failed | Button | `common.tryAgain` | Try again | See "When deleting from this phone fails" in the account mismatch part below |
| Welcome screen | Notice | `account.signOut.doneNotice` | You're signed out. | **New**. Once, above the welcome title, after a sign-out (same place and style as `deleteAccount.deletedNotice`). If a meal photo is still there, `deleteHealth.donePhotoLeft` follows it (RF-158). If the app's copy of an export file is still there, `deleteHealth.doneExportLeft` follows the notice, before the photo line; each has its own line, and they are never combined (RF-183) |

- Checking and working: show the line only after 300 ms, so a fast pass doesn't flash; busy state, ✕ hidden (as built). The line is the spinner's label and is announced once (polite).
- Screen reader order (ask): title, body, the "only on this phone" group (heading, then each line as its own element, then the export link), settings line, buddies line (with F10, when shown), {healthApp} line, Sign out, Cancel. Focus on the title on every state change; the failed line is announced.
- `{count}` in `body` is `pending`, in `stuckLine` it is `stuck` (architecture 5.3.3, decided 4 Dec, item 2); the state shows only when one of them is above 0, or held copies exist (`heldLine`, no count).
- **Dr. Fatima's conditions for `heldLine` (#273):** (1) a test shows that signing out anyway really deletes held copies from the phone: `apps/mobile/src/sync/profileSync.test.ts`, "signing out anyway deletes the held copies from this phone (Dr. Fatima, condition 1)", with platform-storage `openEncryptedDatabase.test.ts`, "deleteEncryptedDatabase closes the open connection, deletes the file, then removes the key"; (2) the line shows only when held items exist, and only for the health-consent cause: `heldOnPhone` is set only when the consent is off (`appSync.ts` `countHeldOnboardingCopies`); with it on they count in `pending` (tests in `profileSync.test.ts` and `signOutScreen.test.tsx`). AZ: ICU plural kept for the count; JA has no plural, Seima uses one form.

##### Answers that are only on this phone (RF-210, 26 Dec 2026)

Rulings: [RF-210, section 4](../compliance/rf210-answers-ruling-2026-12-26.md). The lines are true and must all be readable before the tap, so nothing is hidden behind "Show more". What keeps it from becoming a wall of text: one card for everything that is deleted, a heading, short list lines instead of repeated sentences, and only the lines that are true for this person.

**From top to bottom:** title · body · **the card** · settings line · buddies line · {healthApp} line · buttons. The card is a white card (dark: the card colour) with a heading, one list line per row below, and the export sentence last. A plain dot before each line, 12 pt between lines, 17 pt text in the normal text colour. No icon, no red. No line applies: no card.

**Signed by Dr. Fatima, 26 Dec 2026** (RF-210 ruling, 4.1). This list replaces the full sentences in section 4 of the ruling.

| Order | Key (`account.signOut.onlyHere.…`) | Shown | English (signed) |
|---|---|---|---|
| Heading | `heading` | With the card | Saved only on this phone |
| Intro | `intro` | With the card | If you sign out now, these are deleted and won't come back: |
| 1 | `unfinishedReview` | An unfinished weekly review exists | The answers in your unfinished weekly review |
| 2 | `sleepTimes` | A time confirmed on this phone isn't in the account yet (RF-210 part S), also with health information off | The sleep times you confirmed |
| 3 | `logDetails` | At least one food or drink log | Some details of your food and drink logs, such as amounts of alcohol |
| 4 | `setupAnswers` | At least one of the three answered, or the answers can't be read. One fixed text, whatever was answered | Some setup answers: what you want to stay healthy for, including anything you wrote yourself, and how many cigarettes a day, if you smoke |
| Last | `export` | With the card | To keep a copy, export your data first. |

- **If the app can't tell whether a line applies, it shows the line.** A failed read never hides one.
- **"Export your data" is a link**, made as on the delete screens (`me.privacy.export.linkWords`, once and verbatim in the text). It closes this screen as Cancel does and goes to the Export my data row. It never starts the export by itself.
- **Health agreement off:** the existing held line on the unsynced step covers the answers that would have gone to the account.
- **The buttons come after the text on this step, at every size**, so nobody signs out with part of the list below the edge (`scrollsAtEverySize` in `SnapFrame`, for the ask step only). The other steps keep fixed buttons below 150% and scroll as a whole from 150%, like the mismatch screen (`largeTextStep`). This replaces "Sign out: at 200% the body scrolls and the footer grows" in section 4.
- **At 195%:** the card is full width with 16 pt padding. The dot stays level with the first line and wrapped text lines up with the text, not the dot. Nothing is shortened. The buttons stack at the end.
- **Test IDs:** `me.signOut.phoneOnly` (card), `.review`, `.sleep`, `.logs`, `.setup`, `.exportLink`.
- **Check (Malik):** each line alone, all four together, none, and a failed read (the line shows); EN, AZ, JA at 100% and 195% on 360 x 800, light and dark; the last line and "Cancel" can be reached.

#### 3. "This phone has information from another account" (mismatch)

**When:** a different account signs in while the phone's information belongs to another (`bindAccount` returns `otherAccount`). Sync never runs. The screen opens over everything as soon as the sign-in finishes.

**Flow:** **ask** → "Sign in with the earlier account" (the new account is signed out on this phone, nothing deleted, the sign-in screen opens) **or** "Delete the information on this phone" → **confirm delete** → Delete and continue → **checking** → nothing unsynced: **working** → done (see finding 4). Unsynced → **mismatch unsynced** → Sign in with the earlier account, Delete anyway, or Cancel.

**No ✕ on the ask state, and Android Back does nothing there** (the build shows ✕ and calls `onClose`). Closing would leave a new account signed in over the earlier account's information with sync stopped, which is the state this screen exists to end. On confirm delete and mismatch unsynced, ✕, Cancel and Back return to ask.

| State | Part | Key | English | vs draft |
|---|---|---|---|---|
| Ask | Title | `account.mismatch.title` | This phone has information from another account | **Changed** ("information") |
| Ask | Body | `account.mismatch.body` | The information on this phone belongs to the account used here before, not the one you just signed in with. Nothing has moved between the two accounts. You can sign in with the earlier account, or delete the information on this phone and continue. | **Changed** (no blame; says nothing was shared; names both ways out) |
| Ask | Line | `account.mismatch.methodHint` | {method, select, apple {The earlier account used Sign in with Apple.} google {The earlier account used Sign in with Google.} other {The earlier account used an email address to sign in.}} | **New** (Dr. Fatima's ruling on finding 5, 4 Dec). One key with an ICU `select` on `{method}` (`apple`, `google`, `email` falls to `other`): each branch is a whole sentence, so Seima translates three full sentences and never inserts a brand name into a fixed frame. "Sign in with Apple" and "Sign in with Google" are the providers' button names; keep them as the platforms localise them. See the state rule below |
| Ask | Primary | `account.mismatch.signInEarlier` | Sign in with the earlier account | Same. Primary: the choice that deletes nothing |
| Ask | Secondary | `account.mismatch.deleteData` | Delete the information on this phone | **Changed** ("information") |
| Confirm delete | Title | `account.mismatch.deleteTitle` | Delete the information on this phone? | **Changed** |
| Confirm delete | Body | `account.mismatch.deleteBody` | This deletes everything Hale has saved on this phone. Whatever is already in the earlier account stays there, on our servers. Then you continue with the account you just signed in with, and its own information comes to this phone. | **Changed** (says what goes, what stays and where; no "can't be undone" here, because synced information can still be reached by signing in with the earlier account: the unsynced state says it where it is true) |
| Confirm delete | Primary | `account.mismatch.deleteConfirm` | Delete and continue | Same. Normal primary style, not destructive |
| Confirm delete | Secondary | `account.signOut.cancel` | Cancel | Same key, reused (as built) |
| Checking | Line + spinner | `account.mismatch.checking` | Checking the information on this phone… | **New**. "Saving … to your account" is untrue here: sync is blocked, nothing can be saved |
| Unsynced | Title | `account.mismatch.unsyncedTitle` | Some changes aren't in the earlier account yet | **New** |
| Unsynced | Body | `account.mismatch.unsyncedBody` | {count, plural, one {# change on this phone hasn't} other {# changes on this phone haven't}} reached the earlier account. To keep {count, plural, one {it} other {them}}, sign in with the earlier account. If you delete now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone. | **New** (replaces `unsynced.body` on this screen) |
| Unsynced | Line | `account.mismatch.stuckLine` | {count, plural, one {# change on this phone couldn't} other {# changes on this phone couldn't}} be saved to the earlier account. Signing in with the earlier account and updating the app may help. If you delete now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone. | **New** (Halimat, 4 Dec). **Dr. Fatima, 4 Dec:** updating alone can't help while the new account is signed in (sync stays blocked), so the line names both steps. Shown when `stuck` > 0. Reusing `unsynced.stuckLine` here is wrong: it says "your account" (here it is the earlier one) and "If you sign out now" (here the action is delete) |
| Unsynced, stuck only | Title | `account.mismatch.stuckTitle` | Some changes can't reach the earlier account | **New** (Halimat, 4 Dec; same reason). Replaces `mismatch.unsyncedTitle` when `pending` is 0 and `stuck` > 0; then `mismatch.unsyncedBody` is hidden. Buttons unchanged: Sign in with the earlier account stays primary (it keeps the changes on this phone) |
| Unsynced | Primary | `account.mismatch.signInEarlier` | Sign in with the earlier account | **Replaces "Try again"** on this screen: a retry can't push to the earlier account while the new one is signed in |
| Unsynced | Secondary | `account.mismatch.deleteUnsyncedConfirm` | Delete anyway | Same (secondary style, not destructive) |
| Unsynced | Secondary | `account.unsynced.cancel` | Cancel | Same. Back to ask |
| Working | Line + spinner | `account.mismatch.working` | Deleting the information on this phone… | **New** (the build reuses the sign-out line, which says "Signing out") |
| Failed | Status line | `account.mismatch.failed` | The information on this phone wasn't deleted, and nothing was changed. You can try again. | **New** (the build reuses "Signing out didn't finish") |
| Failed | Buttons | `account.signOut.retry` · `account.signOut.cancel` | Try again · Cancel | Cancel returns to ask |
| Wipe-failed | Body of the one failed screen (RF-145), under `account.unreadable.title` | `account.mismatch.wipeFailed` | Some of the earlier account's information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information. | **New**. Also when only a meal photo (RF-158) or the app's copy of an export file (RF-183) couldn't be deleted; "Try again" then tries only those files |
| Wipe-failed | Button | `account.signOut.retry` | Try again | Only button, no ✕, Back does nothing |
| After the delete | Notice | `account.mismatch.doneNotice` | The earlier account's information is deleted from this phone. | **New**. **Dr. Fatima, 4 Dec:** "earlier", not "other" (every other line says "the earlier account"; "other" could suggest a third account). Once, above the welcome title (onboarding screen 1, signed in as the new account; finding 4), same style as `account.signOut.doneNotice`. Not shown while an export file or a meal photo couldn't be deleted: `deleteHealth.doneExportLeft` (RF-183), then `deleteHealth.donePhotoLeft` (RF-158), show in its place |

- Screen reader order (ask): title, Need help? (from RF-126, below), body, method hint (when shown), Sign in with the earlier account, Delete the information on this phone. Focus on the title.
- The screen names no account (no email, no name): the phone knows the earlier account's user id and, for accounts bound after this ships, its sign-in method only.
- **Method hint state rule** (Dr. Fatima's conditions, 4 Dec): shown on the **ask state only**, directly after the body, same 17 pt body style, no icon, no colour. Shown **only when `sync_state.syncedProvider` is known** (`apple`, `google` or `email`, saved when the phone is bound to an account); when it is missing (phones bound before this ships) the line is not rendered at all, no gap, no placeholder, and the rest of the copy is unchanged. Only the method is ever shown: never an email, masked email, Apple relay address, name or avatar, and none of those is stored. `syncedProvider` is stored on the phone only: never sent to the server, never in an analytics event or log; every wipe removes it (sign-out, mismatch delete, account delete). Wording never says "you" (on a shared phone the holder may not be the earlier person). Not shown on confirm delete, unsynced, failed or wipe-failed.

**RF-126 additions (Halimat, 22 Dec 2026; built 22 Dec).** They go with the [account gate](../architecture/architecture.md#rf-126-account-gate). **All new English below: Dr. Fatima, 22 Dec 2026.** `deleteBodySignedOut` is LEGAL until counsel, like the other deletion lines (W10). Seima can translate.

**Signed out on a phone with an earlier account's information.** Same screen, buttons and steps as above. These texts replace the usual ones when nobody is signed in:

| State | Part | Key | English |
|---|---|---|---|
| Ask | Title | `account.mismatch.titleSignedOut` (**new**) | Sign in to see the information on this phone |
| Ask | Body | `account.mismatch.bodySignedOut` (**new**) | It belongs to the earlier account, the one used here before another account signed in. Sign in with the earlier account to see it, or delete it from this phone. |
| Confirm delete | Body | `account.mismatch.deleteBodySignedOut` (**new**, LEGAL until counsel) | This deletes everything Hale has saved on this phone. Whatever is already in the earlier account stays there, on our servers. Then the app starts again from the welcome screen. |

- Why its own title: the person may be the owner coming back, and then "another account" is wrong.
- The method hint shows here too, by the same rule as above.
- The unsynced, failed and wipe-failed texts don't change. They don't mention the account that just signed in.
- After a tap on "Sign in with the earlier account", keep the text that is showing until the sign-in screen opens. The text must not switch while the new account is being signed out.

**"Need help?" on this screen.** Text link `help.link`, at least 48 pt, directly under the title and before the body. Not in the footer: the unsynced state already has three buttons there.
- It shows on ask, confirm delete, unsynced and failed. The failed screen after a delete that stopped has its own (RF-145). It is hidden while checking and working.
- It opens `/need-help`. Closing that returns to the same step.

**When the app can't read whose information this is (`unreadable`).** Shown in place of the app at start, or over it after a sign-in or a failed check for another user. If the answer comes late, the app opens by itself, without a tap. **Exception:** if Need help? is open inside this view or inside the checking cover, it stays open, and the app opens when the person closes it. It never shows a name, an account or anything saved.

| Part | Key | English |
|---|---|---|
| [The はれ logo](brand/hale/README.md) | `app.name`, for screen readers only | Hale |
| Title | `account.unreadable.title` (**new**) | Hale can't open right now |
| Body | `account.unreadable.body` (**new**) | The app couldn't read what is saved on this phone. Try again, or close the app and open it again. Keep the app installed: deleting it can remove information that isn't saved anywhere else. |
| Primary | `common.tryAgain` | Try again |
| Text link | `help.link` | Need help? |

- **What the words avoid:** "your information" (a stranger may be holding the phone), and "it is still on this phone" or "nothing was deleted" (the app can't know either when the database won't open).
- **Layout:** as the [app lock screen](#app-lock-decision-52-1-dec-2026): one centred column, plain background, in the order of the table. No ✕, no icon, no red. Android Back leaves the app and never shows a screen underneath.
- **Try again:** the screen stays and further taps are ignored. After 300 ms, a spinner and "Loading…" (`common.loading`) show under the button. Need help? keeps working. If it works, the app opens. If not, the same screen stays.
- **Need help?** opens inside this view, as on the lock screen, and closes back to it.
- **Screen reader:** focus on the title, then body, Try again, Need help?. "Loading…" is announced once. After a failed retry the title gets focus and is announced again, so the person hears that it ended. While app lock is locked, this view is hidden from screen readers.
- **200% text on 360 x 800:** the whole column scrolls and starts at the top when it doesn't fit. Nothing is cut and nothing is sticky, except Need help? at the bottom (RF-135, below).

**While the app checks (`checking`).**
- **Layout:** the plain cover: background and [the はれ logo](brand/hale/README.md) in the centre. Nothing personal, and no buttons except Need help? after 1 second (RF-135, below). Usually too short to notice.
- **After 1 second:** a spinner and "Loading…" under the logo ([standard states](README.md#7-standard-states)). After 10 seconds at most it becomes the `unreadable` screen.
- **Screen reader:** the logo is one image that reads the app's name; it can be read but isn't announced. "Loading…" is announced once, when it appears. The spinner is hidden. When the app opens, focus goes where that screen normally puts it.
- **200% text:** the logo takes its larger size from 150%. "Loading…" and Need help? are short and centred; they wrap and are never cut.
- **Checking again (`rechecking`):** sign-in or sync reported another user while the app was open. The same cover shows **at once**, over everything, open dialogs and sheets too; "Loading…" after 1 second. **Exception:** an open Need help or self-harm sheet is not covered. The cover comes when it closes, if the check hasn't ended ([the account gate](../architecture/architecture.md#rf-126-account-gate)).

**Need help? on both screens (RF-135, designed 22 Dec, built 23 Dec):** a text link, `help.link`, at least 48 pt high, centred and fixed at the bottom above the safe area, at every text size. Same place and size on both screens, so it doesn't move when one follows the other or when "Loading…" shows. On `unreadable` the rest scrolls above it and is never covered by it. This replaces "nothing is sticky" for this link only.
- **On the checking cover** it appears together with "Loading…", after 1 second. Its space and the space for "Loading…" are kept free from the start, so the logo doesn't move. The same on `rechecking`.
- **While Need help? is open** it stays open, whatever the check answers. Closing it shows what is true then: the cover, "can't open right now", the mismatch screen or the app. The 10-second limit keeps running.
- **Screen reader:** on the cover: the logo ("Hale"), "Loading…", Need help?. Only "Loading…" is announced. On `unreadable` the order doesn't change: title, body, Try again, "Loading…" when shown, Need help?. After closing, focus returns to the link if that screen is still there; otherwise it goes where the new screen puts it.
- **App lock** comes first: while locked, only the lock screen's own Need help? shows.
- **A Need help link** that comes before the first answer opens Need help? here at once, without waiting for "Loading…". Other links wait. If app lock is on, it is there after the unlock.
- Test ID: `me.accountChecking.needHelp`.

**When deleting from this phone fails (RF-145).** One failed screen, over everything, as soon as the deletion fails: after "Delete my account", "Sign out", the mismatch delete, "Keep my account" when the account was already gone, and a deletion the app found by itself. An open delete or sign-out screen stays under it, busy, with nothing to tap. It is never replaced by "can't open right now" with its own body.
- **Layout, Try again, Android Back, Need help? and 200% text:** as on `unreadable`. No ✕, no "Not now", no icon, no red.
- **Account deletion:** `deleteAccount.wipeFailedTitle` and `wipeFailedBody`. **Sign-out:** `account.unreadable.title` and `account.signOut.wipeFailed`. **Mismatch delete:** `account.unreadable.title` and `account.mismatch.wipeFailed`. Never `account.unreadable.body`: it asks people to keep the app so that nothing is lost.
- **Screen reader:** title and body are read together (Dr. Fatima, 23 Dec). They get focus and are announced when the screen appears, and again after each failed retry. Then Try again, "Loading…" when shown, Need help?. After an app lock unlock, focus goes to the title.
- **Need help? or the self-harm sheet already open:** it stays open, with nothing personal to see or read behind it. This screen comes at once when it closes, with no other screen in between.
- **Until it has worked:** links and reminder taps open only Need help?; sync, Health reading and reminders stay stopped, and reminders already planned are cancelled. They are planned again when the app opens.
- **When Try again works:** the app starts again on the welcome screen, with the usual line for what was finished. The "done" page of "Delete my account" shows only when the delete works the first time.
- **Follow-up for whoever adds purchases:** that "done" page also holds the store plan line. Put it on the welcome screen for a delete that failed first and then worked.
- **At start-up:** the same screen, before anything of the app is drawn, when an earlier delete can't be finished. In the build without accounts it covers the app. If the phone can't tell whether a delete is unfinished, `unreadable` shows, with Try again and Need help?, in both builds; never "Your account is deleted" (Dr. Fatima, 23 Dec). When that works and nothing was unfinished, the app opens as usual. If the delete works but something else fails, the usual error screens show.
- **While a health deletion may still have to be sent from this phone (RF-183, Dr. Fatima, 25 Dec 2026; for counsel):** the same text without its last sentence, "Deleting the app also removes this information.": `account.signOut.wipeFailedServerPending`, `account.mismatch.wipeFailedServerPending`, `deleteAccount.wipeFailedBodyServerPending`. A waiting deletion of another account counts too, and so does "the app can't tell". It is decided before the screen shows and doesn't change on Try again. Nothing on the screen says why the sentence is missing: the reader may not be the person who asked for the deletion.
- Test ID: `me.wipeFailed`.

**When the key to what is saved here is gone (`keyMissing`, RF-191). English by Dr. Fatima, 25 Dec 2026; for counsel. AZ and JA by Seima, waiting for native review (batch 23). Step 2 approved by Halimat from the code, 25 Dec 2026.** The database is on the phone, but the key that opens it isn't, for example after a restore from a backup. "Try again" can't help, so this screen offers a way out. It never shows when the key only can't be read right now: then it is `unreadable` or the storage error, without a deletion.

| Part | Key | English |
|---|---|---|
| Title | `account.keyMissing.title` | What is saved on this phone can't be opened |
| Body | `account.keyMissing.body` | It is locked, and the app can't find the key that unlocks it. This can happen after moving to a new phone or restoring from a backup. If you still have your old phone, look there first. To use the app here, you need to start again. |
| Primary | `account.keyMissing.startOver` | Start again |
| Link | `common.tryAgain` | Try again |
| Step 2: title | `account.keyMissing.confirmTitle` | Delete what is saved here and start again? |
| Step 2: body, build without accounts | `account.keyMissing.confirmBody` | This deletes everything the app has saved on this phone. This can't be undone. |
| Step 2: body, build with accounts | `account.keyMissing.confirmBodyWithAccounts` | This deletes everything the app has saved on this phone.<br><br>If you have an account, what is already in it stays on our servers, and you can get it back by signing in. Anything not saved in an account will be lost. This can't be undone.<br><br>If you recently asked to delete your health information, check after you sign in. If it's still there, delete it again.<br><br>If you recently asked to delete your account, the app can't tell you later if that was finished. To be sure, sign in the same way as before and delete your account again, before you add anything new. If it was already deleted, signing in makes a new, empty account, and you can delete that one too. |
| Step 2: primary, first | `account.signOut.cancel` | Cancel |
| Step 2: secondary button, below it, full size | `account.keyMissing.confirm` | Delete and start again |
| The deletion fails | `account.keyMissing.wipeFailed`, under `account.unreadable.title` | Some of the information saved on this phone is still here. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it. |

- **Layout, Need help?, Android Back and 200% text:** as on `unreadable`. Android Back goes from step 2 to the first step, and from the first step out of the app. It deletes nothing. Need help? comes back to the first step.
- **Step 2, against a double tap (Halimat, 25 Dec 2026):** both buttons ignore taps for 1 second after the step opens. They look the same in that second and aren't marked as disabled. Android Back works at once.
- **After it:** the welcome screen, without a line about what was deleted. Signed out, also when a session was still there.
- **Screen reader:** the first step announces its title; the second its title and the first paragraph. Only the title is a header, and each paragraph can be read separately. On opening, focus is on the title; after Cancel or Android Back, on the title of the first step.
- Test IDs: `me.keyMissing`, `me.keyMissing.confirm`.

**When what is saved here doesn't open for another reason (MOB-006). English by Halimat, signed by Dr. Fatima, 31 Dec 2026; step 2 (both versions) and the damaged body also wait for counsel. AZ and JA by Seima, waiting for native review (batch 38).** Never "your answers", "still on this phone", "nothing was deleted" or "safe": the app can't know.

| State | Part | Key | English |
|---|---|---|---|
| `damaged`: it can't be read | Body; all else as `keyMissing`, both steps | `account.damaged.body` | The app can't read it. You can try again, but that is unlikely to help. To use the app here, you need to start again. That deletes what the app has saved on this phone. We'll ask you once more before anything is deleted. |
| `needsUpdate`: a newer app made it, or its update failed | Title | `account.needsUpdate.title` | This version of {app} can't open what is saved here |
| | Body | `account.needsUpdate.body` | Look for an update to the app. If there is one, install it and open the app again. If not, try again later. Keep the app installed: deleting it can remove information that isn't saved anywhere else. |
| | Primary, only in a build with a store page | `healthConsent.updateApp.open` | Open {store} |
| | Link; without a store page the primary button | `common.tryAgain` | Try again |
| `phoneFull`: no space left | Title | `account.phoneFull.title` | There isn't enough free space on this phone |
| | Body | `account.phoneFull.body` | {app} needs some free space to open. Remove things you no longer need, such as old videos, then tap Try again. Keep this app installed: deleting it can remove information that isn't saved anywhere else. |
| | Primary | `common.tryAgain` | Try again |
| Anything else: the general error view, also inside the open app | Title | `onboarding.storageError.title` | What is saved on this phone can't be opened right now |
| | Body | `onboarding.storageError.body` | Try again, or close the app and open it again. If that doesn't help, check that your phone has free space. Keep the app installed: deleting it can remove information that isn't saved anywhere else. |
| | Primary | `common.tryAgain` | Try again |

- **Only `damaged` offers a deletion,** and the app checks once more before it deletes. If what is saved can be read then, the app opens and nothing is deleted.
- **`damaged`, `needsUpdate` and `phoneFull`:** layout, Need help?, Android Back, 200% text and screen reader as on `keyMissing`. Reminders are cancelled until the app opens. An unfinished deletion keeps its own screen.
- **The general error view:** scrolls at 200%. Its title is a header, gets focus and is said first. It stays silent under another cover. It has no Need help? yet (RF-257).
- Test IDs: `me.keyMissing` (also `damaged`), `me.needsUpdate`, `me.needsUpdate.openStore`, `me.phoneFull`, `onboarding.storageError`.

**While someone signs in (`switching`).** It has no screen of its own: the sign-in screen stays and shows that it is busy. The same rules hold wherever these buttons show: onboarding's sign-in, onboarding's save step and the sign-in screen outside onboarding.
- **From the tap until the answer:** the buttons keep their place and size but are dimmed. All of them, Back and Android Back ignore taps, so nobody starts two sign-ins or leaves half way.
- **After 300 ms:** a spinner and "Loading…" (`common.loading`) directly above the buttons; in the email form, directly under its button. No new text. Apple's and Google's own sheets open on top as usual.
- **Ends:** signed in: the next screen. Cancelled: the buttons work again, no message. Not ready or failed: the existing line for that screen, and the buttons work again. Another account's information on this phone: the mismatch screen. Can't be read: the `unreadable` screen.
- **Screen reader:** the buttons are marked as disabled and busy. "Loading…" is announced once. After a cancel, focus returns to the button that was tapped.
- **200% text:** the line is short and may wrap; the buttons stay stacked at full width.
- **Email:** the same for "Send code" and for checking the code.

#### 4. Accessibility and languages

17 pt body, 20 pt title, 48 pt buttons; nothing truncates, primary first in the footer. The unsynced state has three buttons stacked full width at every size.

**Large text:**
- **Sign out (changed 26 Dec 2026, RF-210):** the first step scrolls as a whole at every size, buttons last; the other steps do so from 150%.
- **Mismatch screen, every state (Halimat, 22 Dec 2026):** from 150% text size nothing is sticky. The title (with ✕ when shown), Need help?, the text and the buttons scroll together, in that order, and each new state starts at the top. Below 150% the title and the buttons stay fixed. Why: at 200% on a small phone a fixed title and footer leave only about 2 lines for the text that says what is deleted.
- **Other screens that use `SnapFrame`** don't change here. The AI consent sheet has its own rule ([snap-confirm 15.7](snap-confirm.md#157-layout-accessibility-and-tests), RF-169).

AZ: the long bodies wrap to about 9 lines at 200% on 360 x 800. AZ and JA: use the same words for "this phone", "account" and "our servers" as the delete screens (Seima's glossary).

#### 5. Test IDs

Existing (from the build) unchanged: `tabs.me.signOut`; `me.signOut`, `.body`, `.confirm`, `.cancel`, `.retry`, `.anyway`, `.unsyncedCancel`, `.failed`, `.failedRetry`; `me.accountMismatch`, `.body`, `.signInEarlier`, `.deleteData`, `.deleteConfirm`, `.deleteCancel`, `.anyway`, `.unsyncedCancel`, `.failed`, `.failedRetry`. New, for Malik to register in e2e 3 (none equals a key):

| Element | Test ID |
|---|---|
| Ask lines | `me.signOut.settingsLine`, `me.signOut.healthAppLine`; `me.accountMismatch.methodHint` (rendered only when the method is known) |
| Stuck line | `me.signOut.stuckLine`, `me.accountMismatch.stuckLine` (the mismatch one shows `account.mismatch.stuckLine`) |
| Held line (RF-89, #273) | `me.signOut.heldLine` (sign-out only) |
| Cancel on failed | `me.signOut.failedCancel`, `me.accountMismatch.failedCancel` |
| Wipe-failed line and button | One screen for every failed wipe (RF-145): `me.wipeFailed`, with `.heading` (title and body), `.title`, `.body`, `.tryAgain`, `.loading`, `.needHelp` |
| Mismatch unsynced primary (replaces `me.accountMismatch.retry`) | `me.accountMismatch.unsyncedSignIn` |
| Notices | `onboarding.welcome.signedOutNotice`; `onboarding.welcome.mismatchDoneNotice` (the mismatch delete lands on welcome, finding 4) |
| Need help? on the mismatch screen (RF-126) | `me.accountMismatch.needHelp` |
| Unreadable screen (RF-126) | `me.accountUnreadable`, `.title`, `.body`, `.tryAgain`, `.loading`, `.needHelp` |
| Checking cover (RF-126, RF-135) | `me.accountChecking`, `.loading`, `.needHelp` |
| Sign-in busy line (RF-126) | `.busy` under the screen's own root, for example `account.signIn.busy`, `onboarding.signIn.busy` |

**For Malik:** online with nothing pending (ask → checking → welcome, notice once); airplane mode with a pending check-in (unsynced, count 1, singular words; Try again offline stays on unsynced; online → welcome); a parked change only (stuck title and line, no Try again); force the check to fail (failed line, nothing deleted, Cancel works); force the wipe to fail (wipe-failed, no ✕, Back does nothing, Try again finishes; close the app, next start finishes, welcome screen); other phone still signed in after sign-out; {healthApp} unchanged. Mismatch: account B on phone A (no ✕ on ask, Back does nothing, nothing pushed or pulled); Sign in with the earlier account (B signed out on this phone, A's data intact, sync resumes after A signs in); delete with A's pending change (mismatch unsynced, "Sign in with the earlier account" first, no Try again); delete with nothing pending (B's information comes down; welcome screen with `onboarding.welcome.mismatchDoneNotice` once); mismatch with a parked change only (mismatch stuck title and line, "earlier account" wording, no "sign out" words); force the mismatch check to fail (`me.accountMismatch.failed`, nothing deleted, `failedCancel` returns to ask) and the mismatch wipe to fail (`me.accountMismatch.wipeFailed`, only `wipeFailedRetry`, finishes the delete, B still signed in). Method hint: A bound with Apple, Google, email (each sentence on ask; not on confirm delete or unsynced); a phone bound with no stored method (no `me.accountMismatch.methodHint`, no gap); no email or name anywhere on screen, in logs or analytics; after each wipe (sign-out, mismatch delete, account delete) `syncedProvider` is gone. EN, AZ, JA at 200% on 360 x 800.

#### 6. Findings for Hirao, Gunduz and Sulaman (5.3.3 and the build)

**Answered by Hirao, 4 Dec 2026** ([architecture 5.3.3, "Decided 4 Dec 2026"](../architecture/architecture.md#533-sign-out-and-account-switch-on-one-phone-30-nov-2026-hirao)): 1 yes; 2 no, meals sync since #65, the case Try again can't clear is parked changes, so the phone-only keys became `stuckTitle` and `stuckLine` (Hirao draft, Halimat confirmed 4 Dec with one edit to `stuckLine`, and added `mismatch.stuckTitle` and `mismatch.stuckLine` because the sign-out wording is untrue on the mismatch screen; Gunduz or Sulaman to wire); 3 yes, split into `failed` and `wipeFailed`, Try again on wipe-failed runs the wipe again; 4 the welcome screen, signed in as the new account, notice there; 5 no email; the sign-in method hint only if Dr. Fatima agrees. Build work is round 25 (Gunduz, Sulaman).

1. **Mismatch "Try again" can't work.** 5.3.3 gives the mismatch screen "the same unsynced warning" with "Try again", but sync is blocked for the new account, so a retry never pushes the earlier account's changes. The only way to save them is to sign in with the earlier account. Copy above replaces Try again there; the flow needs the change (Gunduz, Sulaman).
2. **Phone-only rows make the warning permanent.** The unsynced count includes live `food_days` rows, which never sync. Anyone who has logged a meal sees "Some changes aren't in your account yet" on every sign-out, and Try again can't clear it. Proposal: `signOut()` returns `{ pending, phoneOnly }`; copy above handles pending only, phone-only only, and both (Gunduz).
3. **Two different failures share one state.** `failed` is set when the check fails (nothing deleted) and when the wipe throws part way (marker set). W9 needs two lines, and after a wipe failure Try again must run `wipe()` again, not `check()` (which would sync from a half-deleted database) (Gunduz, Sulaman). Also confirm that a half-finished mismatch wipe (`keepSession`) finished at start-up keeps the new account signed in.
4. **Where does the person land after the mismatch delete?** 5.3.3 says they "continue with the new account, which then pulls its own data", but the wipe also deletes the consent records, and consents are per person (5.3.3's own reason). They should land on the onboarding consent screens, signed in, then pull. Hirao to confirm; the `doneNotice` shows on that first screen.
5. **"The earlier account" is unnamed.** The phone stores only the user id, so the person may not know which account to sign in with. If Gunduz can keep the earlier account's sign-in method (Apple, Google, email) at binding time, a line like "You used Sign in with Apple before." would help 40-70 users a lot. **Resolved 4 Dec:** Dr. Fatima approved with conditions; the copy is `account.mismatch.methodHint` (section 3, worded so it never says "you"). Build (Gunduz, Sulaman): store `syncedProvider` in `sync_state` at binding, phone only, removed by every wipe.
6. **5.3.3's draft line "Your data stays in your account" is only true for what reached the account.** The new body says "Everything in your account stays", and the unsynced state covers the rest.

#### 7. Sign in outside onboarding (RF-29) and the "health delete not sent" state (F15 E2)

**Status: English checked by Halimat, 11 Dec 2026, against the build on `main` (#256, #261).** One line changes (`account.signIn.body`); the rest is confirmed as is. **Dr. Fatima, review of #271:** the new `account.signIn.body` is approved as English, on one condition: **no build with a backend reaches anyone outside the team before RF-89's phone half lands.** Sulaman changes `packages/core-i18n/src/consts/en.ts` line 1719 and its test, `apps/mobile/src/accountSignIn.test.tsx` line 31 (which checks the English text), in the same PR or in a named follow-up PR. Then Seima translates the whole of this section (AZ, JA) and removes the `TODO(Halimat)` and `TODO(Seima)` notes. The `erasePending` lines are Dr. Fatima's own wording (her review on #261), so they need no new sign-off in English.

**Sign in outside onboarding.** Built screen: `apps/mobile/src/components/AccountSignInScreen/AccountSignInScreen.tsx`, which reuses onboarding's `SignInPanel`. Reached from the Me row (only while signed out, in a build with a backend: `apps/mobile/src/accountRow.ts`), from the mismatch screen's "Sign in with the earlier account", and after a lost session. The phone-only build shows neither the Sign in row nor the Sign out row. Only the ways to sign in that the build has are shown (RF-276, [onboarding](onboarding.md)).

| Part | Key | English | Result |
|---|---|---|---|
| Me row | `account.signInRow` | Sign in | **Confirmed.** Same form as `account.signOutRow`; plain row, 48 pt, icon hidden from the screen reader (as built) |
| Screen title | `onboarding.signIn.title` (reused) | Sign in | **Confirmed.** Reuse is fine: it is the same screen title in both places |
| Body | `account.signIn.body` | Sign in to back up your information to your account, so you can also use it on another phone. | **Changed** from "Sign in to back up your information and keep it the same on your phones." Reasons: most people have one phone, so "your phones" reads as if they should have more; "keep it the same" is vague and hard to translate. The new line says what happens (a backup in the account) and the one extra it gives (another phone) |
| Buttons | `onboarding.save.apple`, `.google`, `.email` (reused) | Continue with Apple · Continue with Google · Continue with email | **Confirmed.** Apple first on iPhone, Google first on Android (as built). The mismatch method hint says "Sign in with Apple" (the provider's own name for the method); that is fine next to "Continue with Apple" |
| Not ready | `account.signIn.unavailable` | Signing in isn't ready yet. Your information stays on this phone. | **Confirmed.** True: nothing is changed or deleted when sign-in can't run. Different from onboarding's line on purpose (no "Go back and tap Continue" here) |

- **Open question for Hirao (does not block Seima):** onboarding's `SaveStep` notes that nothing syncs without the health-data consent. If someone with the consent off signs in from Me, is their information (answers, settings, consents) still backed up? If nothing at all is backed up, the body is not true for them, and I will write a second line for that case. If the non-health information is backed up, the body stays as above.

**Sign out while a health delete hasn't reached the server (`erasePending`).** Built in `apps/mobile/src/components/SignOutScreen/SignOutScreen.tsx` on `signOutFlow.ts`: after the check, when a "Delete my health information" is still waiting to reach the server. Sign-out only: the mismatch screen never shows it. Buttons reuse the unsynced state's keys.

**`TODO(Halimat)` on `account.erasePending` resolved (Halimat, 14 Dec 2026, RF-90):** I re-checked the built state (title, body, Try again, Sign out anyway, Cancel; test IDs `me.signOut.erasePending.body` / `.retry` / `.anyway` / `.cancel`) against this table. **No wording, layout or key change**: the English stays exactly as below, so it needs no new sign-off from Dr. Fatima, and native-review batch 10 rows 4-5 are not reopened. Layout as built is the unsynced state's layout: title, scrolling body, primary "Try again", secondary "Sign out anyway", secondary "Cancel"; the body scrolls at 200% and the buttons must not cover its last line (Malik checks this at 200% on the next device run; I have not seen it on a device). The only thing left is code housekeeping: **Sulaman deletes the comment line `// TODO(Halimat): new state of the sign-out screen; polish the wording if needed; buttons reuse account.unsynced.` in `packages/core-i18n/src/consts/en.ts` (line 1776)** in his next `en.ts` PR. A comment-only change: no key, text or test changes.

| Part | Key | English | Result |
|---|---|---|---|
| Title | `account.erasePending.title` | Your health information is still in your account | **Confirmed.** True, calm, no warning words |
| Body | `account.erasePending.body` | You deleted your health information on this phone, but the delete hasn't reached our servers yet, so they still have a copy. Check your internet connection, then tap Try again. If you sign out now, the copy stays on our servers until you sign in with this account on this phone again. It's deleted then, before anything comes back to the phone. If you sign in on another phone, or after reinstalling the app, the copy may come back there. Use Delete my health information again to delete it. | **Confirmed as is** (Dr. Fatima's wording). Long, but each sentence is needed to be honest about where the copy is. It scrolls at 200%; the footer must not cover the last line |
| Primary | `account.unsynced.retry` (reused) | Try again | **Confirmed.** Runs the check (and the delete) again |
| Secondary | `account.unsynced.confirm` (reused) | Sign out anyway | **Confirmed.** Secondary style, not destructive |
| Secondary | `account.unsynced.cancel` (reused) | Cancel | **Confirmed.** Back to ask; ✕ and Android Back do the same (as built) |

- **For Seima:** "Try again" and "Delete my health information" inside the body must match the translated button (`account.unsynced.retry`) and the Me row (`me.privacy.deleteHealth.row`) word for word, so people can find them; in AZ and JA put the row name in quotes if the sentence needs it. Use the same words for "our servers", "this phone" and "account" as the delete screens and section 2 (glossary). AZ: the body will be longer than the English and scrolls at 200%, which is fine; JA: keep "Delete my health information" on one line if you can.

## Need help?

Moved to its own spec: **[need-help.md](need-help.md)** (entry points including Me and the app-lock screen, layout, the automatic sheet on explicit self-harm language only, per-market crisis lines marked verify, offline and large-text states, test cases).

## Permission screens

See **[permissions.md](permissions.md)** (Apple Health, Health Connect and its rationale screen, camera, notifications; what happens on "no"; Me → Phone permissions). There is no microphone permission: voice uses the keyboard's own dictation (permissions 5).
