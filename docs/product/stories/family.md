# User stories: Family tab and buddies (PRD F10, P1)

| | |
|---|---|
| Status | **0.7, 22 Dec 2026 (Kataoka):** Dr. Fatima's signed English from the [build spec](../../design/family.md) (FB1, FB2, FB4, FB8) and the [release conditions](#before-family-leaves-the-team). **Open: counsel hasn't cleared the sharing consent text (FB4), so it stays at version 0.1 and inside the team.** 0.6, same day: matched to Halimat's [build spec](../../design/family.md): "Remove my name" (FB1), app too old to share (FB4), offline with nothing stored and the sign-out warning for health information off (FB8), sign-out lines in PR 8a, updated agreement in PR 8b. IDs unchanged. 0.5, same day: Dr. Fatima's final FB4 texts, and two existing texts that must change with F10 ("Done for Part 1"). **Approved by Halimat, Dr. Fatima and Hirao**, with Hirao's small wording fixes included. 0.4, same day: her ruling that turning health information off turns every sharing item off (FB4, FB7, FB8, K10); also FB1 and FB11. 0.3, same day: their review changes (FB1-FB9, FB11, conflict 12); IDs unchanged. 0.2, same day: matched to Hirao's [F10 plan](../../architecture/f10-family-plan.md). 0.1, same day: first version |
| Based on | [PRD F10 and user flow 6](../prd.md#f10-buddy-p1), decisions 10, 24, 35, 43, 51, 55 and 62 ([log](../decisions-log.md)), [Family tab and tab dot](../../design/other-screens.md#family-tab), [score display rules H1, H13, H15](../../design/score-display-rules.md#priority-table), [notifications types](../../design/notifications.md#types), [Home's Family card](../../design/home-and-pillars.md#below-the-fold), [consent matrix](../../compliance/compliance.md#33-consent-matrix), [vape ruling 7.2](../../compliance/vape-quit-plan-ruling-2026-12-02.md), [architecture 5.3.2, buddy links](../../architecture/architecture.md), [backend README](../../../apps/backend/README.md) |
| Build spec | These stories describe **behaviour only**. Halimat owns layout, final English and test IDs; the English here is working text unless a spec is linked. Hirao owns how it is built ([F10 plan](../../architecture/f10-family-plan.md)). Tell Kataoka if either changes a behaviour below |
| Owners | Hirao (plan, review), Gunduz (server), Sulaman (screens), Halimat (spec), Dr. Fatima (consent and sharing text), Seima (AZ, JA), Malik (tests) |

**Why this matters.** A buddy gives people a reason to come back that isn't a number. The metric is "15% of activated users invite at least one person" ([PRD 13](../prd.md#13-success-metrics)).

**The rule that shapes everything.** Nothing is shared until the person turns on that item for that buddy. Smoking, vaping, the quit plan and the name of a focus area are never shared.

**(K1) to (K20)** mark places where the specs were silent or disagreed and I chose. They are listed under [Kataoka's decisions](#kataokas-decisions).

## What ships when

| Part | Contents |
|---|---|
| **Part 1: first F10 release** | FB1-FB11: invite, accept, share **Score, Check-in done and Focus progress**, buddy rows, cheers inside the app, remove, block, all states, Home's Family card, the tab dot (RF-110) |
| **Part 2: follows, still Version 1** | FB12: the **Steps** item, once daily steps reach the server. FB13: the cheer notification and its switch |
| **With F14** | Family-plan lines on the invite ("Leyla's family plan covers you"), "Cover your family", who is covered ([paywall 5.4](../../design/paywall.md#54-family-plan)). Nothing about plans shows in Family before then |
| **Not in these stories** | Free-text chat, circles, challenges, nicknames, contact-book access |

---

## FB1. Invite a buddy

As a user, I want to send someone a link, so that we can encourage each other.

Acceptance criteria:
- "Invite a buddy" is on the Family tab and, with no buddies, on Home's Family card (FB9).
- The first invite asks for **my name**, which buddies will see. It is asked once, saved, and can be changed on the Family tab. Each invite also asks for **their name**, used only for my "Waiting for {name}" row (K1).
- Under my name: "Your buddies see this name. A first name or nickname is fine." It is never filled in from Apple or Google.
- Under their name: "This is for your own list. Your buddy doesn't see it."
- "Remove my name" is offered only when I have no buddies and no waiting invites, and needs internet. Afterwards the next invite, or accepting one, asks for my name again.
- Both names are 1-40 characters after trimming, with no line break, "/" or "@". Both fields, and later edits, go through the on-phone self-harm check (T-RS12).
- A name that can't be used shows one line under its field, read by the screen reader, with the typed text kept and no red: empty, "Add a name first."; too long, "Use up to 40 characters."; "/" or "@", "Names can't include / or @." The fields are one line; a pasted line break becomes a space, so it needs no message.
- Creating an invite needs internet. If it fails: "Couldn't make the invite. Check your internet connection." with "Try again". The names stay filled in, and no "Waiting for {name}" row appears unless the invite was in fact made.
- If the invite was made but the reply was lost, "Try again" gives the same invite, never a second one. If I edit the name before "Try again", the row shows the edited name. Without a retry, its row shows at the next refresh.
- Accept (FB2) and Unblock (FB7) also need internet. If they fail, nothing changes unless the reply was lost (FB2), and "Try again" shows.
- After the names, the phone's share sheet opens with the invite text and link. The app never asks for contacts.
- The invite text and link contain no health information, score or shared item.
- Once the invite exists, "Waiting for {name}" shows, even if I close the share sheet without sending. Its menu has "Share link again" (same link) and "Cancel invite".
- One link works for **one person**, once, and lasts **7 days** (K2).
- Buddies plus waiting invites can't exceed **5**. At 5 the button is replaced by "You can have up to 5 buddies, including invites you're waiting on." An expired or cancelled invite frees its place. A declined one keeps it until it expires, so the decline stays silent (K3, K6).
- I can't choose what to share while an invite is waiting, only after it is accepted (K4).

## FB2. Accept or decline an invite

As someone who got a link, I want to see who invited me and decide freely.

Acceptance criteria:
- The link opens "{name} invited you to be health buddies" with "Accept" and "No, thanks". It shows the inviter's name and nothing else about them.
- It says: "If you accept, {name} sees your name. Nothing else is shared unless you turn it on."
- **Not signed in, or onboarding not finished:** I finish those first, then the invite shows by itself. The sign-in step says "Sign in to see your invite." The invite is kept if the app closes during onboarding. App lock on: it shows after unlock.
- **App not installed:** the link opens a web page that says how to get the app and to tap the link again after installing (K5).
- "Accept" asks for my name if I have none yet. We then both see each other in Family, with **every item off in both directions**.
- After accepting I land on what I share with that person (FB4). I can leave without turning anything on.
- If the reply to "Accept" was lost, trying again gives the same result: we are buddies, with no error.
- "No, thanks" declines: the link stops working and I am asked nothing else. Under the buttons: "If you say no, {name} isn't told." Closing the screen with Back decides nothing; the link still works until it expires.

## FB3. Invites that don't work

As a user, I want a clear, kind answer when an invite can't be used.

| Case | What the person opening it sees | What the inviter sees |
|---|---|---|
| Expired | "This invite can't be used any more. Ask for a new one." | Row changes to "Your invite to {name} has expired", with "Invite again" (new link) and "Remove". The expired row goes by itself after 30 days |
| Cancelled, already used, or declined earlier | The same line | Cancelled: row gone. Used: the buddy row |
| Either person has blocked the other | The same line, so a block can't be guessed | Nothing |
| Declined | Invite closes | **Nothing new:** "Waiting for {name}" stays until it expires (K6) |
| My own link | "This is your own invite. Send it to someone you know." | The link stays valid |
| We are already buddies | "You and {name} are already buddies." | The link stays valid |
| I already have 5, my own waiting invites included | "You can have up to 5 buddies. Remove a buddy or cancel an invite to accept." The invite stays valid | Waiting |
| No connection | "Couldn't open the invite. Check your internet connection." with "Try again" | Waiting |
| The server fails | "Couldn't open the invite. Try again in a moment." with "Try again" | Waiting |

**Wrong person** (the link was forwarded, or sent to the wrong chat):
- The buddy row shows the name the accepter gave, **not** the name I typed. If I invited "Murad" and "Kamran" accepts, I see "Kamran", marked "New", with "Accepted your invite" on the row on that first visit (K7).
- Nothing of mine is visible to them, because every item is off. I can remove or block them (FB7).
- While the invite is still waiting, "Cancel invite" stops the link at once.
- Two people opening the same link: only the first to accept becomes a buddy; the second sees the "can't be used" line.

## FB4. Choose what I share

As a user, I want to decide item by item and person by person, and change my mind at any time.

Acceptance criteria:
- "What I share" is **per buddy** (K8). Items in Part 1: Score, Check-in done, Focus progress. All are **off** for every new buddy, even if I share them with someone else.
- Family has a "What I share" section under the buddy list, with one row per buddy showing what I share with them now: "Murad · Score, Check-in done" or "Leyla · Nothing yet". A row opens that buddy's switches. The buddy's row menu opens the same screen. Me → Privacy and data has a "What I share" row that opens this section; there is no single buddy-sharing switch there.
- Turning an item on for a buddy first shows a short consent text naming the **item and the person**, with "Share" and "Not now". Only "Share" turns it on. It is shown every time an item goes from off to on ([consent rules](../../compliance/compliance.md#33-consent-matrix)).
- Turning an item off takes one tap, with no question. The buddy isn't told.
- Turning Score off for Murad doesn't change what Leyla sees, and the other way round.
- Every grant and withdrawal is kept as a consent record with its version and time. "Not now" on the consent text is stored as a "no". Closing it with "Close" or Back stores nothing, and the item stays off.
- **Azerbaijan only:** the consent text has one tick box, empty each time: "I agree to share this health information with {name}." "Share" without the tick shows "Tick the box to continue." and shares nothing. A ticked box followed by "Not now" is a "no".
- The consent text is Dr. Fatima's, in the [build spec 7.3](../../design/family.md#73-the-consent-sheet). **Open:** counsel hasn't cleared it. Until then its version is `0.1-{lang}`, which production refuses ([release conditions](#before-family-leaves-the-team)).
- Once an off reaches the server, the item is gone the next time the buddy opens Home or Family.
- **Offline:** an off shows as off at once. If the item was being shared, a line says "{name} may still see this until you're online." It is sent when the phone is back online. An item can't be turned **on** offline: "Needs internet" (K9).
- The screen says: "Buddies never see your answers about smoking, vaping, drinking, mood, weight or health numbers. Your score is partly worked out from them, but buddies see only the number. Focus progress shows only a number of days, never what your focus is. It isn't shared while your focus is Smoke-free, Alcohol, Mood, Body or Health numbers."
- **Health information off:** turning it off also turns off every item for every buddy, on all my phones. It counts as a "no" for each item that was on. Buddies stay. The screen says: "Sharing is off because your health information is off. To share again, turn it on, then choose what each buddy sees." This text shows only when health is off, not while an updated agreement is waiting. "Turn it on" opens the health consent (decision 55). Saying no to that consent on any phone, in onboarding too, does the same.
- **Turning health information on again** never turns an item on. I choose again for each buddy, with the consent text each time (K10).
- **Offline:** if I was sharing anything, a line says "Your buddies may still see what you shared until you're online." A health "no" and any waiting off, remove or block reach the server before a later health "yes".
- **Health agreement asked again because its text changed:** sharing pauses until I answer. Items can be turned off but not on. Family says: "Sharing is paused until you answer the updated health agreement." Before I agree, the agreement screen shows what will be shared again (text below), beside the consent text, not inside it. If I agree, my choices stay. If I say no, every item goes off. Here "Not now" is a "no": it turns off sharing with every buddy, and the box says so. Closing the screen changes nothing.
  - With a stored list: "If you agree, these buddies can see this again:", one row per buddy ("Murad · Score, Check-in done"), then "You can change this first in Family."
  - Signed in with no stored list: "If you agree, your buddies can see again what you chose to share with them. You can change this first in Family."
  - Last line in both: "“Not now” turns off sharing with every buddy."
  - In onboarding (screen 3, on a new phone), once I am signed in: the same box, with two different lines ([build spec 12.3](../../design/family.md#123-the-updated-health-agreement)). "You can change this in Family after setup." replaces "You can change this first in Family.", and the last line is "“Continue without agreeing” turns off sharing with every buddy."
  - When the agreement is asked again, its tick box starts empty, in onboarding too. A new "yes" is stored with its new version, even if my last answer was also "yes".
  - No item on, or before sign-in: no box. Never shown when health is turned back on after a "no".
  - Accepted gap (Dr. Fatima): a new phone, before sign-in, can't show the box.
- **App too old** (texts signed by Dr. Fatima, 22 Dec):
  - For the current sharing consent text: turning an item on says "Update the app to share this.", with no "Share". The item stays off; items can still be turned off.
  - For the updated health agreement: sharing is paused as above, but the line says "Sharing is paused until you update the app."
  - The same in onboarding (screen 3, once I am signed in): the screen shows only the signed "Update the app to keep using your score" text ([build spec 12.3](../../design/family.md#123-the-updated-health-agreement)), with "Open {store}" and "Continue" (only "Continue" without a store link). "Continue" records neither a "yes" nor a "no": sharing stays paused, every sharing choice is kept, and onboarding goes on as without consent.
- "Delete my health information" keeps buddies and choices ([what stays](../../design/other-screens.md#health-off-and-deleting-health-information-decision-51-1-dec-2026)); buddies see none of the deleted data. If I share anything, the delete screen says that my sharing choices stay. New values are shared as before.

## FB5. See my buddies

As a user, I want a quick, kind view of how my buddies are doing.

Acceptance criteria:
- Each row has the name, its first letter, what they share, and "Cheer". Buddies come first, oldest link first; waiting and expired invites follow.
- Shared items show on one line, in this order, joined by " · ", wrapping at large text (K11):

| Item | Shown | When nothing is shown |
|---|---|---|
| Score | "Score 68": the newest score from the last 7 days. Version 1 never shows "Building a score" for a buddy; no score is shown (K12) | Not shared, or no score in the last 7 days |
| Check-in done | "Checked in today", once they tapped Done on their current check-in day | Not done yet |
| Focus progress | "3 focus days this week" (1 or more) | 0 days, no focus, or a Smoke-free, Alcohol, Mood, Body or Health numbers focus |

- When something isn't shown, the row **never says why**: not "not shared", "hasn't checked in", "missed" or "sharing is off".
- A shared score is the number only, as in [H15](../../design/score-display-rules.md#priority-table): no trend, level, area count or "See why". Screen reader: "Murad's To-the-100 score, 68 out of 100".
- **Never shown, in any state:** smoking, vaping, the quit plan, the name of a focus area or action, area levels or points, mood, alcohol, food, sleep, weight, health numbers.
- Someone who shares nothing shows as a name and "Cheer".
- Shared values are read fresh each time Home or Family opens, never while the person is reading.
- What a buddy shares isn't kept on my phone after the app closes (architecture 5.3.2), and isn't in my export.

## FB6. Send and receive cheers

As a user, I want to encourage someone with one tap.

Acceptance criteria:
- "Cheer" opens four choices: "Well done", "Keep going", "Thinking of you" and a heart. One tap sends it. No text field.
- Any buddy can be cheered, whatever they share.
- **One cheer per buddy per check-in day** (from 04:00). After sending, the button reads "Cheer sent" until the next day. Home and Family show the same state (K13).
- **Offline:** the cheer waits on the phone ("Will be sent when you're online") and is sent once, never twice. If the link has ended by then, it is dropped without a message. A cheer that has waited more than about a day is dropped without a message.
- **Sending fails online:** "Your cheer wasn't sent." with "Try again"; the day's cheer isn't used up.
- A received cheer shows on the sender's row as in [On the Family screen](../../design/other-screens.md#family-tab-dot-rf-110-18-dec-2026-halimat): only the latest from that buddy in the last 7 days, with "New" on the first visit.
- The sender isn't told whether a cheer was seen.
- No cheer or prompt mentions smoking, vaping or a quit plan (decision 62).

## FB7. Remove or block a buddy

As a user, I want to end a link quietly, whoever invited whom.

Acceptance criteria:
- The row menu has "Remove" and "Block". Both ask once, with "Cancel".
- **Remove** ends the link **in both directions**, whether I invited them or they invited me; leaving and removing are the same action (K14).
- The row and that person's cheers disappear at once. The other person gets no message, dot or notification; I am simply gone from their list at the next refresh.
- Both directions end together. The removed row doesn't come back while the change waits for internet.
- **Offline:** the row goes at once. If I was sharing anything with them, a line says "{name} may still see what you shared until you're online."
- After Remove, either person can invite the other again. The new link starts with every item off; old choices and cheers don't return.
- **Block** does the same as Remove, and also stops any invite between us from working, in either direction (FB3).
- "Blocked" at the bottom of Family lists blocked people with "Unblock"; hidden when empty. Unblocking restores nothing; a new invite is needed (K15).
- Remove and Block work **with health information off**. A change still waiting to be sent reaches the server before a later health "yes" (FB4).
- When a buddy deletes their account, their row disappears with no explanation ([A9](../../compliance/f15-consent-checklist.md)). Their waiting invites stop working.

## FB8. Empty, loading, offline, error and signed-out states

Acceptance criteria:

| State | Family tab |
|---|---|
| Signed out | "Health habits stick better with someone you know." and "Sign in to invite a buddy", with "Buddies aren't available in every country." After sign-in the person is back on Family |
| Build with no server | The tab stays as it is today; no invite, dot or Family card |
| No buddies, no invites | The same line, "Invite a buddy" and "Got an invite? Open the link again on this phone." "What I share" is hidden |
| Loading for the first time | A loading state, never the empty state |
| Offline, values already loaded | The last values stay, with "Offline · will sync". When my check-in day changes (04:00), shared values from before it are no longer shown |
| Offline after a cold start | Names, invites and received cheers from last time, with "Updates show when you're online." No shared values (K16) |
| Offline, signed in, nothing stored (new phone) | "Updates show when you're online." and nothing else. Never the empty state. It loads by itself when back online |
| Couldn't load, online, nothing stored | "Couldn't load your buddies." with "Try again". Never the empty state |
| Couldn't load, online, list stored | The stored list stays and works, including Remove and Block. Above it: "Couldn't load updates." with "Try again". The same line if only the shared values fail |
| Session lost without signing out | As offline after a cold start, but "Sign in to see updates." with "Sign in". Shared values are cleared. Waiting actions say "until you sign in" or "Will be sent when you sign in". Inviting, accepting and turning an item on lead to sign-in. If also offline, the offline line wins |
| Session lost, nothing stored | "Sign in to see updates." with "Sign in", and nothing else. Never the empty state. After sign-in the list loads |
| Health information off | The list, invites, cheers, Remove and Block still work. Nothing of mine is shared (FB4) |
| Family isn't open in my country, or in a buddy's | A short text instead of inviting, cheers and sharing; Remove, Block, Unblock and "Cancel invite" still work. Nobody is told that the other person's country is the reason. All cases: [build spec 3.5](../../design/family.md#35-family-isnt-open-in-my-country) |

- Signing out removes buddies, names and waiting cheers from the phone. The links and sharing choices stay in the account (K17). A waiting off, remove or block is sent first; if it can't be, it counts in the unsynced warning. A waiting cheer doesn't.
- The sign-out screen says: "Your buddies can still see anything you share with them. To stop, turn it off in Family first." It shows when an item is on, or when the phone can't tell (signed in, no stored list). It is hidden while sharing is paused (updated agreement waiting, or app too old for it), because buddies see nothing then. If the phone can't tell whether sharing is paused, it shows.
- If an off, remove or block couldn't be sent, the unsynced warning says: "{name} may still see what you shared. If you sign out now, this change won't be made."
- If turning health information off couldn't be sent and I was sharing anything, one line replaces the lines per person: "Your buddies may still see what you shared. If you sign out now, this change won't be made."
- Every state works at 200% text on 360 x 800 in EN, AZ and JA with nothing cut off, and has a screen-reader label. No red.

## FB9. Family card on Home

As a user, I want to see good news from my buddies without opening another tab.

Acceptance criteria:
- At most **two updates**, at most one per buddy (K18):
  1. cheers I haven't seen on Family yet, newest first: "{name} sent you a cheer: Keep going", or "{name} sent you a heart";
  2. then buddies with something to show today, in Family order, with the FB5 line.
- Each update has "Cheer", with the same rules as FB6. Tapping the rest of the card opens Family.
- With buddies but no update: one line, "See your buddies", which opens Family.
- **No buddies:** the invite card from onboarding day 3; before that, no card. A waiting invite and no buddies: "Waiting for {name}".
- Signed out counts as no buddies: the invite button leads to sign-in. A lost session does not: the card follows FB8.
- With health information off the card still shows (H1). Offline it follows FB8.
- Updates are worked out when Home appears; nothing slides in while the person is reading.
- Seeing a cheer here doesn't clear the tab dot.

## FB10. Family tab dot

As a user, I want a quiet sign that something new is on Family.

Acceptance criteria:
- Built exactly as [RF-110](../../design/other-screens.md#family-tab-dot-rf-110-18-dec-2026-halimat). Only a received cheer or an accepted invite sets it; opening Family clears it; never a number.
- Its checks 1-7 pass in Part 1. Check 8 (tapping the notification) belongs to Part 2.
- Declined and expired invites never set it.

## FB11. My buddy data stays under my control

Acceptance criteria:
- My name, invites, links, choices and cheers go with "Delete my account". My export holds my name, my invites, my links and choices, the people I blocked, the cheers I sent or received that are still kept (7 days), and the names of the people I share with. It doesn't say whether an invite was declined. Links that have ended aren't listed. It holds no score, check-in or focus value a buddy shared with me, and no other person's account id.
- No name, cheer or shared value appears in a log, crash report or event.
- One product event, `buddy_invite_sent`, with no fields, only with the product-improvement consent. Dr. Fatima approved it on 22 Dec (K19).
- Need help and the self-harm sheet never tell a buddy anything.

---

## FB12. Share my steps (Part 2)

Acceptance criteria:
- "Steps" joins the FB4 items, off for everyone, with the same consent text and rules.
- **The switch doesn't appear until daily steps reach the server.** Today they don't, so it would do nothing.
- The buddy sees the count: "6,240 steps today", between Score and Check-in done. No steps yet today: nothing.
- **Never "reached the step goal":** the goal depends on age, so it would hint at the person's age, and the server doesn't send it (K20).

## FB13. Cheer notification (Part 2)

Acceptance criteria:
- Me → Notifications gets a "Buddy cheers" switch, **off by default**, never suggested. It doesn't appear until delivery works on a real phone.
- Turning it on asks for the phone's permission if needed, using the [NT7](notifications.md#nt7-me--notifications) states.
- Text: **"You have a new cheer."** No name, cheer words or count, whatever "Show details in notifications" is set to.
- At most 2 per check-in day. Later cheers that day send none; they are in the app, with the dot.
- None between 21:30 and 08:00, and none sent later for those cheers.
- Tapping it opens Family, after unlock, and leaves no dot.
- Off means none is sent. Sign-out and account deletion stop them for that phone.
- The check-in and weekly review reminders don't change.

---

## Kataoka's decisions

Team decisions, not founder decisions. The founder may overrule any of them.

| # | Decision | Why |
|---|---|---|
| K1 | Ask for my name at the first invite | The app stores no name today, and "Leyla invited you" needs one |
| K2 | A link works once, for 7 days | Limits a forwarded link |
| K3 | The limit of 5 counts buddies and waiting invites, for the inviter and the person accepting | One simple number |
| K4 | No sharing choices before acceptance | Protects against the wrong person accepting |
| K5 | After installing, tap the link again | Carrying a link through an install needs extra tracking tools |
| K6 | A decline is silent | Telling the inviter puts pressure on the person who said no |
| K7 | Rows show the name the person gave | The only sign that the wrong person accepted. "Mum" as a nickname can come later |
| K8 | Sharing is per buddy | The database works this way; a son and a friend aren't the same |
| K9 | Turning on needs internet; turning off doesn't | A person must always be able to stop |
| K10 | Turning health information off turns every sharing item off; turning it on again restores nothing | Same rule as AI reading. Nothing starts again by itself, on any phone (Dr. Fatima, 22 Dec) |
| K11 | One line in a fixed order | Predictable and testable |
| K12 | Version 1 never shows "Building a score" for a buddy; no score is shown | The server sends the same empty value for several reasons, and a flag would share a new fact (few areas measured) |
| K13 | One cheer per buddy per day | Keeps cheers kind, not noisy |
| K14 | Remove ends both directions | A one-way link would be confusing and could keep sharing |
| K15 | A small "Blocked" list | A block by mistake must be fixable |
| K16 | No old values after an offline cold start | Shared values must not stay on another person's phone |
| K17 | Signing out doesn't end sharing | It is a phone action, not an account action. The sign-out screen says so (FB8) |
| K18 | One update per buddy on Home, cheers first | Two buddies are better than one shown twice |
| K19 | One event, no fields | Enough for the 15% metric |
| K20 | Show the step count, not the goal | The goal hints at age |

## Where the specs disagree

**Settled** means Hirao's [F10 plan](../../architecture/f10-family-plan.md) (proposed, 22 Dec) and these stories agree, or the design owner has decided. The last column is what is left to do.

| # | Conflict | Used here | State | Left to do |
|---|---|---|---|---|
| 1 | The design has one "What I share" list; the server has switches per buddy | Per buddy (K8) | Settled, plan 8 | Halimat: Family tab spec |
| 2 | Consent is stored per item, not per buddy, and the server reads only the latest. A "no" for one buddy would stop that item for **all** | Buddies are independent (FB4) | Settled, plan 4.2 (G1): consent per buddy and item | Gunduz builds it; Dr. Fatima reviews |
| 3 | Specs and strings 307 and "Mum reached her step goal" use a step goal; the server sends only a count | Step count (K20) | Settled, plan 8 | Halimat, Seima: text |
| 4 | PRD F10 lists steps; `health_daily` isn't written by the phone yet | Steps in Part 2 | Settled, plan 3 and 10 | Gunduz (F6) |
| 5 | H15 shows "Building a score" under 6 areas; the phone saves no score row then, so the server can't tell this from "not shared" | Never shown for a buddy (K12) | Settled, plan 3 | Halimat: H15 and Home's Family card |
| 6 | H15 keeps other shared items when the buddy's health consent is off; the server shares nothing | Nothing is shared | Settled, plan 8 | Halimat: H15 |
| 7 | `buddies` rows don't sync while health information is off; Home H1 keeps the Family card | Family works (FB7, FB8) | Settled, plan 5: Family doesn't use sync | None |
| 8 | H13 shows the last updates offline; architecture says shared values aren't stored | Only while the app is open (K16) | Settled, plan 5: in memory only | Halimat: H13 |
| 9 | Glossary G67 and string 375 put a name in the notification; notifications design says no name | No name | Settled, plan 7 | Seima: G67, string 375 |
| 10 | "Max 2 a day, bundled after that" can mean a third notification; string 376 adds a count | Never more than 2, no count | Settled, plan 7 | Halimat: types table; Seima: string 376 |
| 11 | PRD F16 says no push server; a cheer sent while the app is closed can't be scheduled on the phone | Notification in Part 2 | Settled for Part 1, plan 7 | A PRD F16 change before Part 2 (Kataoka) |
| 12 | The invite suggestion is "from day 3" on Home and "after day 3" in onboarding | From day 3 | Settled (Halimat, 22 Dec) | Halimat: onboarding.md |

## Done for Part 1
- **Hirao:** the [F10 plan](../../architecture/f10-family-plan.md) is reviewed and merged.
- **Halimat:** build spec with English, states and test IDs; conflicts 1, 3, 5, 6, 8, 10 and 12 fixed in her docs.
- **Halimat, then Seima: two existing texts change and must ship with F10** (English by Dr. Fatima, 22 Dec):
  - Delete screen, `me.privacy.deleteHealth.kept.settings`, when at least one item is on or the app can't tell: "Your settings, reminders and buddies, and what you chose to share with them".
  - Health-off dialog, `me.privacy.healthOff.body` and `bodyWithDelete`, in place of "People you share with won't see your score.": "Sharing with your buddies will stop too, and won't start again by itself. If you turn this back on, you choose again what each buddy sees." Left out only when the app knows there are no buddies.
- **Dr. Fatima:** signs the English (done, 22 Dec); reviews consent records per buddy and item; adds names, invites and cheers to the data inventory with how long they are kept; says what counsel must answer before F10 leaves the team: the five questions in [plan section 9](../../architecture/f10-family-plan.md#9-privacy-ruled-and-for-counsel) (see also [Japan question 4](../../compliance/lawyer-questions-japan.md)).
- **Gunduz:** server part with pgTAP: a stranger, an ended link and a blocked person get nothing; each item off gives nothing; a Smoke-free, Alcohol, Mood, Body or Health numbers focus gives nothing (today's server hides only the first two). Also the [plan 4.2](../../architecture/f10-family-plan.md#42-fixes-to-what-exists) tests. Health off: a "no" turns every item off, also when a "yes" follows in the same push or the "no" comes from a second phone, and the buddy gets nothing. Raised agreement version: the buddy gets nothing until a new "yes", then the same items; a "no" turns every item off.
- **Sulaman:** the FB1-FB11 screens and RF-110, after Gunduz's server calls and phone storage merge (T-RS5). The sign-out lines (FB8) ship in PR 8a, with What I share. FB4's updated health agreement, and its "app too old" case for that agreement, ship in PR 8b, before the flag goes on (PR 11).
- **Seima:** AZ and JA from the signed English, with no suffix on names in AZ and 「さん」 in JA.
- **Malik:** a two-phone test plan for FB1-FB11, including every row of FB3 and FB8, one buddy off while another is on, and quit-plan case Q62-5.

### Before Family leaves the team
Building and team tests don't wait for these. Owner of both: Dr. Fatima, with counsel.
1. The first real health consent text (`1.0`) mentions optional sharing with buddies, and is live ([build spec, question 16](../../design/family.md#14-open-questions)).
2. Counsel has cleared the sharing consent text. It is version `0.1-{lang}` until then, and `1.0-{lang}` once cleared.

Counsel's other questions are in Dr. Fatima's line above; the invite address is below.

## Question for the founder
1. **Which web address do invite links use?** A link that opens the app, or a web page when the app isn't installed, needs a domain we own. **Recommendation:** use the company's own neutral domain, the same one as the bundle ID (decision 43), so links keep working if the app name changes (decision 41). Building and team tests can start without it; invites can't go to anyone outside the team until it exists.
