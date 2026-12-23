# Family tab: build spec (F10, Part 1)

| | |
|---|---|
| Status | **1.0 for build, 22 Dec 2026 (Halimat).** Covers stories FB1-FB11. **English signed by Dr. Fatima, 22 Dec 2026** (wellness wording, privacy and consent; not legal advice), so Seima can translate, the closed-country texts (3.5, 13.7) included. The rows marked **for counsel** in section 13 can be translated, built and tested inside the team, but nothing with them leaves the team before counsel answers |
| Behaviour | [Family stories](../product/stories/family.md) (Kataoka). If this page and the stories disagree on behaviour, the stories win |
| What the server sends | [F10 plan](../architecture/f10-family-plan.md) (Hirao), sections 4 to 6. Nothing on these screens may need more than that. Where I wanted more, it is in [section 14](#14-open-questions) |
| Tab dot | [Family tab dot, RF-110](other-screens.md#family-tab-dot-rf-110-18-dec-2026-halimat) |
| Not here | Steps and the cheer notification (Part 2, FB12 and FB13); family plan lines (F14); free-text chat, nicknames, photos |

## 1. Rules for every Family screen

1. **Never say why something is missing.** A buddy row shows what there is and nothing else: no "—", no "not shared", no "hasn't checked in".
2. **Endings are silent.** A removed or blocked person's row is simply gone, for both people. No message, no dot.
3. **One primary button per screen.** On the tab it is "Invite a buddy" while there are no buddies or invites; after that it is a secondary button.
4. **No red and no warning icons**, also for Remove, Block and errors. The heart is drawn in the `accent` colour.
5. **A name is only text.** No photo. The circle with the first letter is decoration and hidden from screen readers.
6. **Buddy names in sentences.** AZ: a name never takes a suffix. JA: 「さん」 after the name. Names can be 40 characters and always wrap, never cut.
7. **Nothing changes while the person reads.** Shared values are read when Home or Family opens, not on a timer. A cheer or an accepted invite that arrives while Family is open may appear, marked "New" (RF-110).
8. All text can grow to 200%. Targets are at least 48 pt with 8 pt between them. Every error or result line is a polite live region.

## 2. Screens and how they connect

| Screen | Kind | Opens from |
|---|---|---|
| **Family tab** (section 3) | Tab | Tab bar, Home's Family card, Me's "What I share" row |
| **Invite a buddy** (5.1) | Pushed | "Invite a buddy" on Family or Home |
| **Open an invite** (6) | Full-screen modal | An invite link |
| **What I share with {name}** (7) | Pushed | A "What I share" row, the buddy's "More" sheet, or after accepting an invite |
| **Consent sheet** (7.3) | Sheet | Turning an item on |
| **Cheer sheet** (8) | Sheet | "Cheer" |
| **More sheet** (4.3, 5.3) | Sheet | "More" on a buddy or on a waiting invite |
| **Remove and Block dialogs** (9) | `ConfirmDialog` | The More sheet |
| **Your name** (10) | Pushed | "Change your name" on Family |

- Sheets have a "Close" button, scroll at large text, and never sit on top of another sheet: choosing something closes the More sheet first. Android Back closes the sheet.
- **`ConfirmDialog` doesn't scroll today** (read in the code, 22 Dec). It needs a scroll view before the longer health-off dialog and the Remove and Block dialogs are built, or their buttons can be cut off at 200%. RF-130 adds it, before PR 6.
- All of this stays behind the one build flag until PR 11 (plan 10). In a build with no server, the tab stays as it is today: no invite, dot, Family card, Me row or new lines on other screens.

## 3. The Family tab

### 3.1 Layout

Top to bottom. A block with nothing in it is not shown at all.

1. Title "Family".
2. **Status area:** at most one state line (3.3), then any "may still see" lines (3.4).
3. **Buddies**, oldest link first (4).
4. **Waiting invites, then expired invites** (5.3), in the order the server sends them.
5. **"Invite a buddy"**, or the limit line when it is at 5: "You can have up to 5 buddies, including invites you're waiting on."
6. **What I share** (7.1). Only with at least one buddy.
7. **My name** (10): "Your buddies see you as {name}" and "Change your name". Only when I have a name.
8. **Blocked** (9.3). Only with at least one blocked person.

"What I share" and "Blocked" have a heading with the header role. The buddy list has no heading of its own: the title is enough.

### 3.2 States

| State | What shows | Buttons |
|---|---|---|
| **Signed out** | "Health habits stick better with someone you know." If an invite was opened and is waiting: "Sign in to see your invite." instead. Under either: "Buddies aren't available in every country." | Primary "Sign in to invite a buddy" (or "Sign in" with a waiting invite). After sign-in the person is back on Family, or on the invite |
| **Loading, nothing stored** | Two grey row shapes. Screen readers hear "Loading…". Never the empty state | None |
| **No buddy** (no buddies, no invites) | "Health habits stick better with someone you know." Under the button: "Got an invite? Open the link again on this phone." My name and Blocked still show if there are any | Primary "Invite a buddy" |
| **Invite sent** | "Waiting for {name}" row with "More" | "Invite a buddy" (secondary) or the limit line |
| **Invite expired** | "Your invite to {name} has expired" | "Invite again", "Remove" |
| **Active** | Buddy row (4) | "Cheer", "More" |
| **Nothing shared by the buddy** | Name, "Cheer" and "More" only. The shared line isn't there; no gap is left | Same |
| **Ended by the other person** | The row is gone at the next refresh. If I was on their "What I share" screen, the app goes back to Family when the next answer or my next tap finds the link gone. No message | — |
| **Offline, values already loaded** | "Offline · will sync". Last values stay, until 04:00 starts a new check-in day; then the shared lines go | Section 11 says what works |
| **Offline after a cold start** | "Updates show when you're online." Names, invites and cheers from last time; no shared lines | Same |
| **Offline, nothing stored** (new phone, first open) | "Updates show when you're online." and nothing else; never the empty state. Loads by itself when back online | None |
| **Couldn't load, nothing stored** | "Couldn't load your buddies." Never the empty state | Primary "Try again" |
| **Couldn't load, list stored**, or only the shared values failed | "Couldn't load updates." above the stored list, which works, Remove and Block included. No shared lines unless they were read earlier in this visit to the app and are from today | "Try again" (text link) |
| **Session lost** (not signed out by the person) | "Sign in to see updates." Stored list, no shared lines | "Sign in" (text link). Invite, accept, and turning an item on also open sign-in |
| **Session lost, nothing stored** | "Sign in to see updates." and nothing else; never the empty state. After sign-in the list loads | Primary "Sign in" |
| **Health information off, or waiting for the updated agreement** | The tab works as usual. Only What I share changes (7.4) | — |
| **Not open in my country, or the country isn't known** | 3.5 | 3.5 |

"Try again" keeps the screen as it is and shows "Loading…" beside the link. The result is announced.

### 3.3 Which state line wins

Only one shows: offline, then session lost, then "Couldn't load updates."

### 3.4 "May still see" lines

They show under the state line until the change has reached the server, one line per person. They are plain text with no close button.

| When | Line | Session lost, online |
|---|---|---|
| I removed or blocked someone I shared something with | "{name} may still see what you shared until you're online." | "{name} may still see what you shared until you sign in." |
| I turned health information off while something was shared | "Your buddies may still see what you shared until you're online." This one replaces the lines above | "Your buddies may still see what you shared until you sign in." |

Nothing shows if nothing was shared with that person.

### 3.5 Family isn't open in my country

**Halimat, 22 Dec 2026. Approved by Dr. Fatima, 22 Dec, with her changes (texts: 13.7).** The server has a list of markets where Family is open, empty at first ([plan 10](../architecture/f10-family-plan.md#10-build-plan)). "Market" is our word; people read "country", as in Need help. The market is the saved one, never the phone's location. No text says "yet" or "soon", or gives a reason.

| Situation | What shows | Buttons |
|---|---|---|
| **Closed, no buddies** | "Buddies aren't available in your country. Everything else in the app works as usual." No invite button, no "Got an invite?" line. Waiting and expired invites, my name and Blocked still show if there are any | None |
| **Closed, with buddies** (it was open before, or I changed my country) | "Sharing, cheers and invites aren't available in your country. Nothing you chose to share is being shared, and it won't start again by itself. You can still remove or block a buddy." Then the buddies, with names only and no shared values | "More" on each row: "Remove", "Block", "Close" |
| **Not known: no country saved, and the app isn't too old** | "Before you use Family, answer the health agreement. You can agree or say no." Either answer saves the market; then the tab loads again | Primary "Read the agreement" |
| **Not known: this app is too old for the agreement** (`updateApp`, no country saved) | "Update the app to use Family." Not "Sharing is paused…", which isn't true here | None |
| **Not known: the market hasn't reached the server** (just signed in) | "Loading…". The app sends the market, then reads again. If that fails: "Couldn't load your buddies." Never the closed text | "Try again" after a failure |
| **Signed out** | As in 3.2, with a fixed line under the text, the same for everyone: "Buddies aren't available in every country." The same line on sign-in from an invite (6.2). The phone doesn't read the country list before sign-in | As 3.2 |
| **Offline or session lost, last answer "closed"** | The closed text, without a state line. It is read again when online | As closed |
| **Offline or session lost, last answer "open" or none** | As in 3.2. Never the closed text | As 3.2 |

- **Place:** the text takes the place of the state line (3.3), as plain text on the page: no card, icon or colour, no ✕. The whole tab scrolls.
- **"Change country"** (`me.privacy.country.change`), a text link under both closed texts, opens the [country screen](other-screens.md#your-country-22-dec-2026-halimat). Only once Me has that row; until then, no link.
- **What is hidden while closed:** Cheer, "Share link again", "Invite again", "Change your name", and the "What I share" section, More row and Me row. **What still works:** Remove, Block, Unblock, "Cancel invite", "Remove" on an expired invite, and "Remove my name" (10), which stands under my name in place of "Change your name" when there are no buddies or waiting invites.
- **Elsewhere while closed:** no Family card on Home, no new tab dot, no sign-out buddies line (12.4), no agreement box (12.3), and no "may still see" lines: the server sends buddies nothing.
- **It closes while a screen is open:** the next action is refused. The app closes that screen or sheet and shows Family with the closed text, which is announced. Nothing was shared or sent.
- **It opens:** the normal tab shows at the next read. No message and no dot.

**My buddy's or friend's country is closed, mine is open.** I am never told that their country is the reason.

| Situation | What I see | What the other person sees |
|---|---|---|
| **I invite someone there** | On Invite a buddy, for everyone and always: "Buddies aren't available in every country, so the link may not work for everyone." Then "Waiting for {name}", later "expired", as for any invite | 6.2, `closed` |
| **Someone there invited me before it closed** | "This invite can't be used any more. Ask for a new one." (`unavailable`, as for a block) | The invite waits, then expires |
| **We are already buddies** | The row stays with the name and "More", no shared line and no "Cheer". On "What I share with {name}": "Sharing with {name} isn't available. Nothing you chose to share with {name} is being shared." and the switches off, which can't be turned on. No reason, no message, no dot; the row itself says nothing | The closed tab |

**Closing and opening again while people are linked** (question 18; agreed by Dr. Fatima and Hirao, 22 Dec). The same rules hold when one person's saved country changes to a closed one.
- Buddies stay buddies.
- When a market closes, the server turns every sharing item off, in both directions, for each link with a person there. It writes no "no", because nobody said no.
- When it opens again, there is no message and everything is still off. Each "on" shows the consent sheet. This keeps the rule "nothing starts again by itself".
- Trade-off: after a short closure people must choose again. The alternative is to pause the switches and let them continue, which would restart sharing without anyone tapping.

## 4. Buddy row

### 4.1 Layout

A card, the same at every text size, so nothing has to move at 200%:

```
(M)  Murad                      [New]
Score 68 · Checked in today · 3 focus days this week
Accepted your invite
Sent you a cheer: Keep going
[ Cheer ]   [ More ]
```

- Name 18 pt semibold; lines 17 pt; the letter circle 40 pt (it doesn't grow with text). "New" is a small neutral tag with the word; it moves under the name when both don't fit.
- **Shared line:** Score, then Check-in, then Focus, joined by " · ". Only the parts that exist. It wraps between parts first.
- **"Accepted your invite"** and **"New"** on the first visit after it happened, when the link came from my invite (`fromMyInvite`, `linkedAt`). The name is the one the person gave. The server doesn't say which invite it was, so the row can't show the name I typed.
- **Cheer line:** only the latest from that buddy in the last 7 days. "New" on the first visit.
- One "New" tag per row, even with both kinds of news.
- "Cheer" is secondary (outline). "More" is a text button. If they don't fit side by side they stack, Cheer first.

### 4.2 What each part needs

| Shown | From | Not shown when |
|---|---|---|
| "Score 68" | `buddy_shared_status()`, newest score in the last 7 days | The value is empty. Never "Building a score" |
| "Checked in today" | The same call, the window's last day | Empty or not done |
| "3 focus days this week" | The same call | Empty or 0 |
| Name, link, cheer | `family_overview()` | — |

### 4.3 The More sheet

Title: the buddy's name. Rows: "What I share" (opens section 7), "Remove", "Block". Then "Close".

### 4.4 Screen reader

The name and lines are one element, then the two buttons:

1. "New. Murad. Murad's To-the-100 score, 68 out of 100. Checked in today. 3 focus days this week. Sent you a cheer: Keep going."
2. "Cheer Murad", button. After sending: "Cheer sent", text.
3. "More for Murad", button.

## 5. Inviting

### 5.1 Invite a buddy

1. Title "Invite a buddy". Back arrow.
2. **Your name** (only when I have none). Under it: "Your buddies see this name. A first name or nickname is fine." Empty, with the phone's autofill off: never filled in from Apple, Google or contacts.
3. **Their name.** Under it: "This is for your own list. Your buddy doesn't see it."
4. "The link works for one person, for 7 days." Under it: "Buddies aren't available in every country, so the link may not work for everyone." (3.5)
5. Primary "Share link", in the footer above the keyboard. It is never disabled.

**On "Share link":** the names are trimmed and checked, then the self-harm check runs (5.2), then the invite is made, then the phone's share sheet opens. While it is being made the button shows "Loading…" and ignores taps. When the share sheet closes, however it closes, the person is on Family with "Waiting for {name}".

**Name errors**, under the field, neutral colour, text kept. Focus goes to the first field with one:

| Problem | Line |
|---|---|
| Empty | "Add a name first." |
| Over 40 characters | "Use up to 40 characters." |
| "/" or "@" | "Names can't include / or @." |

The fields are one line; a pasted line break becomes a space. An error goes when the person edits the field.

**It couldn't be made:** "Couldn't make the invite. Check your internet connection." above the button, and the button reads "Try again". The names stay. "Try again" sends the same invite id. If the server says the limit is reached (another phone), the limit line shows instead and the button goes.

**Offline when the screen opens:** the fields work; "Share link" gives the line above.

**Share text:** "Join me on To-the-100, and we can support each other: {link}". It holds no health word. `{link}` is `https://[invite address: founder to decide]#{token}`. **The address is a placeholder.** Team tests use `tothe100://` links.

### 5.2 Self-harm check on names

All name fields use the existing check and sheet with the "answer" words (`help.auto.lineAnswer`, `help.auto.backAnswer`, [Need help 4.3.1](need-help.md#431-onboarding-screen-1-the-sheet-over-an-answer-not-a-log-answers-maliks-sf2-4-dec-2026)). Nothing is sent before it. "Back to my answer" returns to the field with the text kept. It doesn't open again for the same field.

### 5.3 Waiting and expired rows

| Row | Text | Actions |
|---|---|---|
| Waiting | "Waiting for {name}" | "More" opens a sheet: "Share link again" (same link, works offline), "Cancel invite", "Close" |
| Expired | "Your invite to {name} has expired" | "Invite again", "Remove" |

- "Cancel invite" takes one tap. The row goes when the server has answered.
- "Invite again" makes a new invite with the same name and opens the share sheet. When it is made, the app also removes the expired row, so the person isn't listed twice. At the limit of 5, "Invite again" isn't shown.
- An invite someone said no to looks exactly like a waiting one until it expires.
- **A waiting invite can expire while the phone is offline.** The server sends `expiresAt`, so the row changes to "expired" by itself and "Share link again" goes. "Invite again" and "Remove" still need internet (section 11). The server's next answer wins.
- The app never shows how many days are left.
- Screen reader: the text, then "More for {name}" (waiting), or "Invite {name} again" and "Remove the invite to {name}" (expired).

## 6. Opening an invite

Full-screen modal with ✕ at the top. **✕ and Back decide nothing.** App lock first.

**A kept invite shows by itself once.** If the person is signed out or hasn't finished onboarding, the app keeps the invite (up to 7 days) and shows it afterwards. Once it has shown, the app no longer keeps it: after ✕ or "Close", only the link opens it again.

### 6.1 An open invite

1. Title "{name} invited you to be health buddies".
2. "If you accept, {name} sees your name. Nothing else is shared unless you turn it on."
3. Primary "Accept". Secondary "No, thanks", the same size.
4. Under the buttons: "If you say no, {name} isn't told."

**Accept, no name yet:** a second step with "Your name", its helper and "Continue". Same rules and errors as 5.1 and 5.2. **Then** both are buddies and the person lands on "What I share with {name}", with everything off. Back from there goes to Family.

**"No, thanks":** the screen closes to where the person was. No question, no toast.

**The answer didn't go through** (accept or decline): "That didn't go through. Check your internet connection, then try again." above the buttons, which stay. Tapping Accept again after a lost reply gives the normal result.

### 6.2 Everything else

One text and one button. Titles have the header role and get focus.

| Case (server answer) | Text | Button |
|---|---|---|
| Checking | "Loading…" after 300 ms | ✕ only |
| `unavailable`: expired, cancelled, used, declined, blocked, unknown | "This invite can't be used any more. Ask for a new one." One text for all; the app must not log or hint which | "Close" |
| `own` | "This is your own invite. Send it to someone you know." | "Close" |
| `already` | "You and {name} are already buddies." | "Close" |
| `full` | "You can have up to 5 buddies. Remove a buddy or cancel an invite to accept." The invite stays valid, so opening the link again works | "Close" |
| `closed`: Family isn't open in **my** country (3.5) | "You can't use this invite, because buddies aren't available in your country. The person who invited you isn't told." The server checks this **before** it looks at the link, so the text is the same for every link and says nothing about the inviter. The invite isn't used up | "Close" |
| My country isn't known (3.5) | The 3.5 text for that case. The app keeps the invite and shows it after the answer | "Read the agreement", or "Try again" |
| No connection | "Couldn't open the invite. Check your internet connection." | "Try again" |
| The server fails | "Couldn't open the invite. Try again in a moment." | "Try again" |
| Signed out | Sign-in screen with "Sign in to see your invite." and "Buddies aren't available in every country." above its text | As the sign-in screen |

"Close" goes to Family.

### 6.3 App not installed

A web page, built later with the address (plan 10, "Later"). It can't show the inviter's name. Text: "You're invited to be health buddies on To-the-100." and "Get the app, then tap the invite link again."

## 7. What I share

### 7.1 The section on Family

Heading "What I share", then one row per buddy in list order, with a chevron: "Murad · Score, Check-in done" or "Leyla · Nothing yet". A row opens that buddy's screen. Screen reader: "Murad. You share: Score, Check-in done", button; or "Leyla. You share nothing yet", button.

### 7.2 The screen for one buddy

1. Title "What I share with {name}".
2. A state text when 7.4 applies.
3. Three switches, all off for a new buddy: **Score**, **Check-in done**, **Focus progress**. Native switch rows (`ToggleRow`), whole row tappable, "On" or "Off" in words beside the switch.
4. Two paragraphs, Dr. Fatima's words in her order:
   - "Buddies never see your answers about smoking, vaping, drinking, mood, weight or health numbers. Your score is partly worked out from them, but buddies see only the number."
   - "Focus progress shows only a number of days, never what your focus is. It isn't shared while your focus is Smoke-free, Alcohol, Mood, Body or Health numbers."

There is no primary button. Leaving without turning anything on is fine. No Steps switch, not even a disabled one, before Part 2.

| Action | What happens |
|---|---|
| **Off to on** | The switch stays off and the consent sheet opens, every time |
| **On to off** | Off at once, one tap, no question, no toast |
| **Off, not sent yet**, and it was being shared | Under that switch: "{name} may still see this until you're online." Session lost: "… until you sign in." |
| **Offline, item off** | "Needs internet" beside the switch, which can't be turned on. Items that are on can still be turned off |
| **Session lost, item off** | Tapping opens sign-in |

### 7.3 The consent sheet

**English by Dr. Fatima, 22 Dec 2026. For counsel:** whether this form is valid consent in each market (Japan Q4, EU/UK/US Q30, Azerbaijan Q7). Until counsel answers, the version is `0.1-{lang}`, which production refuses. The first text counsel has cleared is `1.0-{lang}`.

Names the item and the person. Shown each time. The two buttons have the same size.

| Item | Title | Text |
|---|---|---|
| Score | "Share your score with {name}?" | "While this is on, {name} can see your newest To-the-100 score from the last 7 days, only the number. It is worked out from your health information, including answers they don't see, such as smoking, drinking and mood. You can turn this off at any time in Family." |
| Check-in done | "Share your check-ins with {name}?" | "While this is on, {name} can see that you've finished today's check-in, but not your answers. This is part of your health information. You can turn it off at any time in Family." |
| Focus progress | "Share your focus progress with {name}?" | "While this is on, {name} can see how many focus days you had this week, but not what your focus is. This is part of your health information. You can turn it off at any time in Family." |

**Azerbaijan: the tick-box form** (as [consent ruling 2](../compliance/consent-ruling-2026-11-30.md), the same per-market setting, until counsel answers). One unticked box under the text: "I agree to share this health information with {name}." "Share" is never disabled; tapped unticked, it shows "Tick the box to continue." A ticked box followed by "Not now" is a "no". The box is empty each time the sheet opens.

**Order and scrolling:** title, text, tick box (Azerbaijan), tick-box line, "Share", "Not now", "Close". Everything scrolls together and nothing is sticky. At 200% with a long name the box label can take about 8 lines, so a sticky footer would cover the text. The box and "Share" stay next to each other, and the "Tick the box to continue." line sits between them, where the person has just tapped. The whole label is tappable.

- **"Share"** (primary): the buttons wait for the server, then the sheet closes and the switch is on. The new state is announced: "Score, on".
- **"Not now"** (secondary): the sheet closes, the item stays off, a "no" is stored.
- **"Close"/Back:** the item stays off and nothing is stored.
- **"Not now" didn't go through:** the sheet closes, the item stays off, no message and no retry. Nothing can be shared: the latest stored decision is a "no", there is none, or it is a "yes" to an older text that no longer counts.
- **"Share" didn't go through:** "That didn't go through. Check your internet connection, then try again." The sheet stays. The app reads the list again before it shows the switch, because the reply may have been lost.
- **The server says this app's text is too old** (`consent_version_old`): "Update the app to share this." with "Close". No "Share".
- **The server says there is no valid health agreement** (`consent_required`). This can mean "turned off on another phone" or "an updated agreement is waiting", and the server doesn't say which. The sheet closes, the item stays off, and the phone runs a sync pass, reads the agreement floors and reads the list again. Only then does it choose the 7.4 text. Until then no text shows and the switches can't be turned on.

### 7.4 When sharing is off or paused

The phone knows which one from `healthConsentStatus` ([architecture 13.4](../architecture/architecture.md#134-health-consent-versions-build-design-c1-c7-1-dec-2026-hirao)), which **PR H** builds. **PR 8a** builds the "Off" row. **PR 8b** builds the two paused rows (`askAgain`, `updateApp`) and 12.3. Until 8b, those two statuses show no text and the switches can't be turned on; they must never show the "Off" text. The text shows at the top of the "What I share" section and of each buddy's screen.

| Status | Text | Link | Switches |
|---|---|---|---|
| Off (`none`, `declined`) | "Sharing is off because your health information is off. To share again, turn it on, then choose what each buddy sees." | "Turn it on" opens the health consent, then comes back | All off, can't be turned on |
| Updated agreement waiting (`askAgain`) | "Sharing is paused until you answer the updated health agreement." | "Read the agreement" opens it | As they were. Can be turned off, not on |
| I changed my country and haven't answered its agreement (`askAgain`, `marketChanged`; [your country](other-screens.md#your-country-22-dec-2026-halimat)) | "Sharing is off because you changed your country. To share again, first agree to the health agreement. Then choose what each buddy sees." If the new country is closed: 3.5 instead | "Read the agreement" opens it | All off, can't be turned on |
| This app is too old for the agreement (`updateApp`) | "Sharing is paused until you update the app." | None | As they were. Can be turned off, not on |

- After turning health on again, every switch is still off. The app adds no reminder and no "restore" button.
- Offline and something was being shared: the line in 3.4 also shows here.

## 8. Cheers

**The cheer sheet.** Title "Cheer {name}". Four equal buttons in one column: "Well done", "Keep going", "Thinking of you", and a heart icon with the words "Send a heart". Then "Close". One tap sends and closes. No text field, no confirm step.

**In place of the "Cheer" button afterwards**, on Family and Home alike:

| State | Shown |
|---|---|
| Sent, or the server answers `already` (I cheered from another phone) | "Cheer sent" with a tick, until 04:00. Announced once |
| Offline | "Will be sent when you're online" |
| Session lost | "Will be sent when you sign in" |
| Failed while online | "Your cheer wasn't sent." and "Try again" (sends the same cheer) |
| Too old, or the link has ended | Back to "Cheer", or the row is gone. No message |

The app never says whether the buddy has seen it.

## 9. Remove, block, unblock

### 9.1 The dialogs

| | Remove | Block |
|---|---|---|
| Title | "Remove {name}?" | "Block {name}?" |
| Text | "You and {name} will stop being buddies, and sharing stops both ways. {name} doesn't get a message." | "You and {name} will stop being buddies, and sharing stops both ways. Invites between you won't work until you unblock. {name} doesn't get a message." |
| Primary | "Remove" | "Block" |
| Secondary | "Cancel" | "Cancel" |

### 9.2 Afterwards

The row, that person's cheers and their "What I share" row go at once, online or not. Focus goes to the title "Family". No toast and no Undo: a new invite is the way back. If the change can't be sent yet, 3.4 applies. The row never comes back while it waits.

### 9.3 Blocked

Heading "Blocked", then "Unblocking doesn't bring a buddy back. You can invite each other again." One row per person: the name and "Unblock".

- **No name:** the server can send a blocked person without one, because they had removed their name. The row reads **"Someone you blocked"**. If there are two, both read the same: the server sends nothing that tells them apart, so the app adds no number or date.
- "Unblock" takes one tap and needs internet. Offline: "Needs internet" in its place. Failed: "That didn't go through. Check your internet connection, then try again." under the row.
- Someone I blocked while offline is listed at once, with "Needs internet" in place of "Unblock".
- Screen reader: "Unblock {name}", or "Unblock someone you blocked".

## 10. Your name

Family shows "Your buddies see you as {name}" and the text button "Change your name". The screen: title "Your name", the field with my name in it, the helper, and primary "Save". Same errors and self-harm check as 5.1 and 5.2. Saved: back to Family. Needs internet; a failure shows the "didn't go through" line and keeps the text.

**"Remove my name"** (secondary, one tap) shows only with no buddies and no waiting invites, because the server refuses it otherwise. Afterwards the app is back on Family with no name row, and the next invite asks for a name again. (Plan 4.3 and PR 7; Kataoka agreed, 22 Dec.)

## 11. What works offline or without a session

| Action | Offline | Session lost |
|---|---|---|
| Turn an item off, Remove, Block | At once; sent later | At once; sent after sign-in |
| Cheer | Waits | Waits |
| Share link again | Works (stored link) | Works |
| Turn an item on, Unblock, Cancel invite, Invite again, Remove an expired invite, Save or Remove my name | "Needs internet" beside or in place of the button | Opens sign-in |
| Invite, Accept, No, thanks | The error line in 5.1 or 6 | Opens sign-in |

## 12. Lines on other screens

### 12.1 Home's Family card

Below the fold, heading "Family". Worked out when Home appears.

| Situation | Card |
|---|---|
| Unseen cheers, or buddies with something today | At most two updates, one per buddy. First cheers not yet seen on Family, newest first: "{name} sent you a cheer: Keep going", "{name} sent you a heart". Then buddies in Family order: "Leyla · Score 68 · Checked in today". Each with "Cheer" (section 8) |
| Buddies, no update | "See your buddies", one row |
| No buddies, an invite waiting | "Waiting for {name}". With more than one, the first two in the server's order |
| No buddies, nothing waiting, **from onboarding day 3** (onboarding day is day 1) | "Health habits stick better with someone you know." and "Invite a buddy" (secondary) |
| The same, days 1 and 2 | No card |
| Signed out | As no buddies. "Invite a buddy" opens sign-in |
| Nothing stored, and still loading, couldn't load, offline or session lost | No card. Family itself shows the state. The app must not show the invite card when it doesn't know |
| Offline, session lost | Stored cheers and names; shared values as in 3.2. No extra line here: Home's header has the offline note |
| Health information off | The card stays |
| Family isn't open in my country, or the country isn't known (3.5) | No card |

The whole card except "Cheer" opens Family. Seeing a cheer here doesn't clear the dot. At large text "Cheer" goes under its text. Screen reader: each update is one button ("Leyla. Leyla's To-the-100 score, 68 out of 100. Checked in today. Opens Family."), then "Cheer Leyla".

### 12.2 Turning health information off

Full text and rules: [other-screens, health-off dialog](other-screens.md#1-the-health-off-dialog-build-now). In short: turning it off turns all sharing off, on every phone; turning it on again restarts nothing. Closing the dialog or "Keep on" changes nothing.

### 12.3 The updated health agreement

12.3 is **PR 8b**, except:
- the two `ConsentStep.tsx` fixes below: **PR H**;
- the "update the app" screen: **RF-130**, in both places (the health agreement screen and onboarding screen 3);
- the "changed" line, in both places: **RF-156**, before F10 (23 Dec). After a change of country both show the "You changed your country" line instead.

Only for `askAgain`, on the health consent screen and on onboarding screen 3 (two lines differ there, see below). A bordered box above the consent text and under the "changed" line, so it is seen before the tick box. It is not part of the consent text and isn't in the stored version.

| Situation | Box |
|---|---|
| Stored list, at least one item on | "If you agree, these buddies can see this again:", one row per buddy ("Murad · Score, Check-in done"), "You can change this first in Family." |
| Signed in, no stored list | "If you agree, your buddies can see again what you chose to share with them. You can change this first in Family." |
| No item on, before sign-in, or turning health on after a "no" | No box |
| After a country change (`marketChanged`; [your country](other-screens.md#your-country-22-dec-2026-halimat)) | Never a box, also with no stored list: every item is off. Its own first line replaces the "changed" line |

Last line in both boxes: "“Continue without agreeing” turns off sharing with every buddy." (Dr. Fatima, 22 Dec: "Not now" sounds like "later", but here it is a "no" that can't be restored in one tap. So since 23 Dec the button here is `onboarding.consent.notNow`. The quoted words must match it in each language.)

**When the box shows, the tick box and buttons are not sticky.** The tick box, "Agree and continue" and "Continue without agreeing" come after the consent text, in the same scroll. Today they sit in a sticky footer (`HealthConsentView`). With several buddies, or at 200%, that footer would let someone tap "Continue without agreeing" before the last line of the box is in view, and it leaves little room for the text. Order: title, "changed" line, "What's new", box, consent text, "Read more", tick box, the two buttons. Rows in the box wrap; five buddies is only a longer scroll. Without the box, the screen keeps its footer below 150% text; from 150% the title, tick box and buttons scroll with the text (Dr. Fatima, 23 Dec; [your country, part 5](other-screens.md#your-country-22-dec-2026-halimat)). ✕ is always visible.

The tick box is never pre-ticked and stays directly above "Agree and continue", with only its error line between them (Dr. Fatima, 22 and 23 Dec).

"Family" in the text is not a link: ✕ closes the screen with nothing changed. On this screen "Continue without agreeing" is a "no" and turns every item off.

**Onboarding screen 3 shows the box too**, for someone who is signed in and is `askAgain` there (Dr. Fatima, 22 Dec 2026). The "changed" line, "What's new", the order and the scrolling are the same as above, with this screen's own points and buttons. Family can't be opened during onboarding, so two lines differ:

| Situation | Box in onboarding |
|---|---|
| Stored list, at least one item on | "If you agree, these buddies can see this again:", one row per buddy, "You can change this in Family after setup." |
| Signed in, and the app can't tell: no stored list, and the read below failed or took too long | "If you agree, your buddies can see again what you chose to share with them. You can change this in Family after setup." |
| No item on, before sign-in, or after a "no" | No box |

Last line in both: the same as above.

**Reading the list on a new phone** (Dr. Fatima, 22 Dec 2026). With no stored list, the app reads it from the server before this screen can be answered.
- **While it reads:** "Loading…" in place of the tick box and the two buttons, for at most 5 seconds.
- **It worked:** the box with the buddies' names, or no box when no item is on.
- **It failed or took longer:** the general box (second row above). Never "no box": agreeing would start sharing again without the person being told. No "Try again" and no error line; onboarding goes on.
- **The box doesn't change after it is shown,** also when a late answer arrives.

**For the build:** on `askAgain` the tick box starts empty and agreeing stores a new "yes" with the new version. Today `ConsentStep.tsx` ticks the box when the last answer was "yes", and stores nothing when the answer is the same (both fixed in **PR H**). "Read more" is under the tick box there today; when the box shows, it goes above it, so the tick box is directly above the connect button (only error lines between them).

**The "changed" line** (`askAgain`; Dr. Fatima, 22 Dec 2026), above the box: "This agreement has changed, so we're asking you again. Until you agree, your score is paused." Under it, one sentence starting "What's new:" that says what changed. It is different for each new major version, so it is written with that version and counsel checks it. No major is raised for people outside the team without it. **In both places the "changed" line comes with RF-156** (23 Dec), before F10. It also shows for an old answer without a saved country, never "You changed your country" (Dr. Fatima, 23 Dec: fine while only team phones have such answers; if anyone outside the team can have one, it needs its own neutral line).

**The app is too old for the agreement** (`updateApp`; Dr. Fatima, 22 Dec 2026). In place of the consent text, with ✕ and no consent offered:
- Title "Update the app to keep using your score".
- "The health agreement has changed, and this version of the app can't show the new one. Until you update, your score is paused. What you've already saved is kept."
- Primary "Open {store}" (this phone's store). Without a store link, as in team builds, no button.
- Nothing is stored. Turning health information off in Me must still work.

**The same on onboarding screen 3** (`updateApp`, signed in; Dr. Fatima, 22 Dec 2026). The same title and text in place of everything on the screen: no points, no tick box, no connect button, no ✕.
- Primary "Open {store}", secondary "Continue" (`common.continue`). Without a store link, "Continue" is the only button and is primary.
- **Not "Continue without agreeing":** on this screen that button stores a "no", and nobody can say no to a text they can't see.
- **"Continue" stores no decision, neither "yes" nor "no".** The last answer stays as it is, so sharing stays paused and every sharing choice is kept. The `noConsent` message ("No problem. We won't read…") doesn't show, because nothing was declined.
- **Onboarding then goes on as without consent:** nothing is read from the health app, nothing is scored, and screens 5 to 7 are left out. For the build: `activeSteps` leaves them out only for `declined`, so passing the old "yes" or no answer would show them. Use the agreement status instead.
- After the update, the updated agreement (`askAgain`) shows on this screen if onboarding isn't finished. Later it opens from "Turn it on" or "Read the agreement".

### 12.4 Other places

- **Me → Privacy and data:** a row "What I share", helper "Choose what each buddy sees.", with a chevron. After the AI reading row. Opens Family at that section; with no buddies, at the top.
- **Delete my health information**, "What stays": see [other-screens](other-screens.md#2-delete-my-health-information-f15).
- **Sign out:** see [other-screens, sign out](other-screens.md#2-sign-out-flow-and-copy). The buddies line shows when an item is on, or when the phone can't tell (signed in, no stored list). Not while sharing is paused (`askAgain`, `updateApp`), because buddies see nothing then; if the phone can't tell whether it is paused, it shows (Dr. Fatima, 22 Dec).
- **Sign-in screen,** from an invite: "Sign in to see your invite." and "Buddies aren't available in every country." (6.2).

## 13. Strings

**Every row in 13.2 to 13.6 is signed: Dr. Fatima, 22 Dec 2026**, except the rows marked "for counsel" or "not signed". Seima can start on all of them but `healthConsent.whatsNew`. "DF" = her own words, place and key confirmed. **"For counsel"** = her English is final for team builds, but counsel must see it before it leaves the team; it is not signed as legally sufficient.

### 13.1 Existing keys, no new text

`tabs.family` (title and card heading) · `common.continue`, `common.close`, `common.notNow`, `common.tryAgain`, `common.loading`, `common.back` · `home.offline` ("Offline · will sync") · `snap.offline.button` ("Needs internet") and `snap.offline.a11yLabel` · `pillar.detail.scoreOffTurnOn` ("Turn it on") · `account.signInRow` ("Sign in") · `me.privacy.on`, `me.privacy.off` · `help.auto.lineAnswer`, `help.auto.backAnswer`.

RF-110's five strings are listed [there](other-screens.md#family-tab-dot-rf-110-18-dec-2026-halimat): `tabs.a11y.labelNew`, `tabs.a11y.labelNewAndroid`, `family.newTag`, `family.cheer.received`, `family.cheer.receivedHeart`.

### 13.2 Family tab and buddy row

| Key | English | Note |
|---|---|---|
| `family.intro` | Health habits stick better with someone you know. | Family and Home. Replaces `home.family.noBuddy` |
| `family.signInToInvite` | Sign in to invite a buddy | |
| `family.inviteButton` | Invite a buddy | Family, Home, screen title. Replaces `home.family.invite` |
| `family.gotInvite` | Got an invite? Open the link again on this phone. | |
| `family.limit` | You can have up to 5 buddies, including invites you're waiting on. | |
| `family.state.updatesWhenOnline` | Updates show when you're online. | |
| `family.state.signInForUpdates` | Sign in to see updates. | |
| `family.state.loadError` | Couldn't load your buddies. | |
| `family.state.updateError` | Couldn't load updates. | |
| `family.actionError` | That didn't go through. Check your internet connection, then try again. | Accept, decline, share, unblock, cancel invite, remove expired invite, my name |
| `family.cancel` | Cancel | |
| `family.buddy.score` | Score {score} | |
| `family.buddy.scoreA11yLabel` | {name}'s To-the-100 score, {score} out of 100 | |
| `family.buddy.checkedIn` | Checked in today | |
| `family.buddy.focusDays` | {count, plural, one {# focus day} other {# focus days}} this week | |
| `family.buddy.acceptedInvite` | Accepted your invite | |
| `family.buddy.more` | More | |
| `family.buddy.moreA11yLabel` | More for {name} | Also waiting invites |
| `family.buddy.remove` | Remove | More sheet, dialog, expired invite |
| `family.buddy.block` | Block | More sheet, dialog |

### 13.3 Invites

| Key | English | Note |
|---|---|---|
| `family.name.yours` | Your name | Field label and screen title |
| `family.name.yoursHelper` | Your buddies see this name. A first name or nickname is fine. | |
| `family.name.theirs` | Their name | |
| `family.name.theirsHelper` | This is for your own list. Your buddy doesn't see it. | **DF**: the name is on our servers and in the export, so not "only you". **For counsel:** what we must tell the person named (plan 9, question 2) |
| `family.name.errorEmpty` | Add a name first. | |
| `family.name.errorLong` | Use up to 40 characters. | |
| `family.name.errorCharacters` | Names can't include / or @. | |
| `family.name.shown` | Your buddies see you as {name} | |
| `family.name.change` | Change your name | |
| `family.name.save` | Save | |
| `family.name.remove` | Remove my name | |
| `family.invite.linkNote` | The link works for one person, for 7 days. | |
| `family.invite.share` | Share link | |
| `family.invite.shareMessage` | Join me on To-the-100, and we can support each other: {link} | Leaves the app |
| `family.invite.createError` | Couldn't make the invite. Check your internet connection. | |
| `family.invite.pending` | Waiting for {name} | Family and Home |
| `family.invite.shareAgain` | Share link again | |
| `family.invite.cancel` | Cancel invite | |
| `family.invite.expired` | Your invite to {name} has expired | |
| `family.invite.again` | Invite again | |
| `family.invite.againA11yLabel` | Invite {name} again | |
| `family.invite.removeA11yLabel` | Remove the invite to {name} | |
| `family.invite.signInFirst` | Sign in to see your invite. | |
| `family.invite.received` | {name} invited you to be health buddies | |
| `family.invite.nothingShared` | If you accept, {name} sees your name. Nothing else is shared unless you turn it on. | **DF**: someone who already has a name isn't asked for it, so this line must say it is shown |
| `family.invite.accept` | Accept | |
| `family.invite.decline` | No, thanks | |
| `family.invite.declineNote` | If you say no, {name} isn't told. | |
| `family.invite.unavailable` | This invite can't be used any more. Ask for a new one. | |
| `family.invite.own` | This is your own invite. Send it to someone you know. | |
| `family.invite.already` | You and {name} are already buddies. | |
| `family.invite.full` | You can have up to 5 buddies. Remove a buddy or cancel an invite to accept. | |
| `family.invite.openErrorOffline` | Couldn't open the invite. Check your internet connection. | |
| `family.invite.openError` | Couldn't open the invite. Try again in a moment. | |
| Web page, no app key yet | You're invited to be health buddies on To-the-100. | Later, with the address |
| Web page, no app key yet | Get the app, then tap the invite link again. | Later, with the address |

### 13.4 Sharing

| Key | English | Note |
|---|---|---|
| `family.share.title` | What I share | Section, More sheet, Me row |
| `family.share.titleFor` | What I share with {name} | |
| `family.share.score` | Score | |
| `family.share.checkInDone` | Check-in done | |
| `family.share.focusProgress` | Focus progress | |
| `family.share.row` | {name} · {items} | |
| `family.share.nothing` | Nothing yet | Goes in `{items}` |
| `family.share.separator` | ", " | Between items. JA 「、」 |
| `family.share.rowA11yLabel` | {name}. You share: {items} | |
| `family.share.rowNothingA11yLabel` | {name}. You share nothing yet | |
| `family.share.neverShared` | Buddies never see your answers about smoking, vaping, drinking, mood, weight or health numbers. Your score is partly worked out from them, but buddies see only the number. | **DF** |
| `family.share.focusNote` | Focus progress shows only a number of days, never what your focus is. It isn't shared while your focus is Smoke-free, Alcohol, Mood, Body or Health numbers. | **DF**. One text of hers in two paragraphs, no word changed |
| `family.share.healthOff` | Sharing is off because your health information is off. To share again, turn it on, then choose what each buddy sees. | **DF** |
| `family.share.agreementPaused` | Sharing is paused until you answer the updated health agreement. | **DF** |
| `family.share.readAgreement` | Read the agreement | |
| `family.share.updatePaused` | Sharing is paused until you update the app. | |
| `family.share.updateToShare` | Update the app to share this. | |
| `family.share.offPending` | {name} may still see this until you're online. | |
| `family.share.offPendingSignIn` | {name} may still see this until you sign in. | |
| `family.share.endPending` | {name} may still see what you shared until you're online. | |
| `family.share.endPendingSignIn` | {name} may still see what you shared until you sign in. | |
| `family.share.healthOffPending` | Your buddies may still see what you shared until you're online. | **DF** |
| `family.share.healthOffPendingSignIn` | Your buddies may still see what you shared until you sign in. | |
| `family.shareConsent.scoreTitle` | Share your score with {name}? | **DF. For counsel** |
| `family.shareConsent.scoreBody` | While this is on, {name} can see your newest To-the-100 score from the last 7 days, only the number. It is worked out from your health information, including answers they don't see, such as smoking, drinking and mood. You can turn this off at any time in Family. | **DF. For counsel** |
| `family.shareConsent.checkInTitle` | Share your check-ins with {name}? | **DF. For counsel** |
| `family.shareConsent.checkInBody` | While this is on, {name} can see that you've finished today's check-in, but not your answers. This is part of your health information. You can turn it off at any time in Family. | **DF. For counsel** |
| `family.shareConsent.focusTitle` | Share your focus progress with {name}? | **DF. For counsel** |
| `family.shareConsent.focusBody` | While this is on, {name} can see how many focus days you had this week, but not what your focus is. This is part of your health information. You can turn it off at any time in Family. | **DF. For counsel** |
| `family.shareConsent.share` | Share | **DF. For counsel** |
| `family.shareConsent.tickBox` | I agree to share this health information with {name}. | **New, DF. For counsel.** Azerbaijan only (7.3). The error reuses `healthConsent.tickBoxError` |

### 13.5 Cheers, remove, block

| Key | English | Note |
|---|---|---|
| `family.cheer.button` | Cheer | Replaces `home.family.cheer` |
| `family.cheer.title` | Cheer {name} | Sheet title and the button's screen reader label. Replaces `family.buddy.cheerA11yLabel` |
| `family.cheer.wellDone` | Well done | |
| `family.cheer.keepGoing` | Keep going | |
| `family.cheer.thinkingOfYou` | Thinking of you | |
| `family.cheer.heart` | Send a heart | Visible, beside the icon. Replaces `family.cheer.heartA11yLabel` |
| `family.cheer.sent` | Cheer sent | |
| `family.cheer.waiting` | Will be sent when you're online | |
| `family.cheer.waitingSignIn` | Will be sent when you sign in | |
| `family.cheer.error` | Your cheer wasn't sent. | |
| `family.remove.title` | Remove {name}? | |
| `family.remove.body` | You and {name} will stop being buddies, and sharing stops both ways. {name} doesn't get a message. | |
| `family.block.title` | Block {name}? | |
| `family.block.body` | You and {name} will stop being buddies, and sharing stops both ways. Invites between you won't work until you unblock. {name} doesn't get a message. | |
| `family.blocked.title` | Blocked | |
| `family.blocked.note` | Unblocking doesn't bring a buddy back. You can invite each other again. | |
| `family.blocked.noName` | Someone you blocked | No name from the server |
| `family.blocked.unblock` | Unblock | |
| `family.blocked.unblockA11yLabel` | Unblock {name} | |
| `family.blocked.unblockNoNameA11yLabel` | Unblock someone you blocked | |

### 13.6 Home and other screens

| Key | English | Note |
|---|---|---|
| `home.family.update` | {name} · {items} | `{items}` = the shared line |
| `home.family.cheer` | {name} sent you a cheer: {cheer} | New meaning for the inventory key; the button is `family.cheer.button` |
| `home.family.heart` | {name} sent you a heart | |
| `home.family.seeBuddies` | See your buddies | |
| `home.family.opensA11yHint` | Opens Family | |
| `me.privacy.shareHelper` | Choose what each buddy sees. | |
| `me.privacy.healthOff.bodyWithDelete` (**changed**) | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. Sharing with your buddies will stop too, and won't start again by itself. If you turn this back on, you choose again what each buddy sees. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me. | **DF** for the two buddy sentences |
| `me.privacy.healthOff.bodyWithDeleteNoBuddies` | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me. | **DF** ("left out") |
| `me.privacy.deleteHealth.kept.settingsAndSharing` | Your settings, reminders and buddies, and what you chose to share with them | **DF** |
| `healthConsent.sharing.title` | If you agree, these buddies can see this again: | **DF. For counsel** (plan 9, question 4). Rows use `family.share.row` |
| `healthConsent.sharing.change` | You can change this first in Family. | **DF. For counsel**, same question |
| `healthConsent.sharing.unknown` | If you agree, your buddies can see again what you chose to share with them. You can change this first in Family. | **DF. For counsel**, same question |
| `healthConsent.sharing.declineNote` | “Continue without agreeing” turns off sharing with every buddy. | **New, DF. For counsel**, same question. Last line of both boxes (12.3), also in onboarding: one key for both since 23 Dec (`declineNoteOnboarding` is not needed). The quoted words must match `onboarding.consent.notNow` in each language |
| `healthConsent.sharing.changeOnboarding` | You can change this in Family after setup. | **New, DF. For counsel**, same question. Onboarding screen 3 only |
| `healthConsent.sharing.unknownOnboarding` | If you agree, your buddies can see again what you chose to share with them. You can change this in Family after setup. | **New, DF. For counsel**, same question. Onboarding screen 3 only |
| `healthConsent.changed` | This agreement has changed, so we're asking you again. Until you agree, your score is paused. | **New, DF. For counsel** (12.3). Added with RF-156, not F10. Also for an old answer without a saved country |
| `healthConsent.whatsNew` | What's new: … | **Not written, not signed.** One per major version, once the change is known (12.3) |
| `healthConsent.updateApp.title` | Update the app to keep using your score | **New, DF** |
| `healthConsent.updateApp.body` | The health agreement has changed, and this version of the app can't show the new one. Until you update, your score is paused. What you've already saved is kept. | **New, DF** |
| `healthConsent.updateApp.open` | Open {store} | **New, DF**. `{store}` is this phone's store, never translated |
| `account.signOut.buddiesLine` | Your buddies can still see anything you share with them. To stop, turn it off in Family first. | **DF**: "anything" is also true when the phone can't tell. When it shows: 12.4 |
| `account.unsynced.buddyLine` | {name} may still see what you shared. If you sign out now, this change won't be made. | **DF** (W3) |
| `account.unsynced.buddiesLine` | Your buddies may still see what you shared. If you sign out now, this change won't be made. | **DF** (W3) |
| `me.privacy.deleteAccount.deleted.buddies` (**changed**) | Your buddies, invites, cheers and blocked list, and the name your buddies see | **DF. For counsel**, like the other deletion lines (W10). Replaces "Your buddy connections" when F10 is on |

### 13.7 Not open in my country (3.5)

**Dr. Fatima, 22 Dec 2026:** all rows are signed or approved. "For counsel" as above.

| Key | English | Note |
|---|---|---|
| `family.closed.body` | Buddies aren't available in your country. Everything else in the app works as usual. | **Signed.** No buddies |
| `family.closed.bodyWithBuddies` | Sharing, cheers and invites aren't available in your country. Nothing you chose to share is being shared, and it won't start again by itself. You can still remove or block a buddy. | **DF. For counsel:** whether people must be told more when a country closes |
| `family.closed.updateFirst` | Update the app to use Family. | **DF. Signed.** App too old and no country saved |
| `family.closed.answerFirst` | Before you use Family, answer the health agreement. You can agree or say no. | **For counsel:** asking for an answer before Family can be used. Button: `family.share.readAgreement` |
| `family.closed.shareWith` | Sharing with {name} isn't available. Nothing you chose to share with {name} is being shared. | The buddy's country is closed. **DF. For counsel:** whether not giving the reason is fine |
| `family.invite.closed` | You can't use this invite, because buddies aren't available in your country. The person who invited you isn't told. | **For counsel**, same question |
| `family.invite.countryNote` | Buddies aren't available in every country, so the link may not work for everyone. | **Signed.** The same for everyone. Goes when Family is open everywhere |
| `family.closed.notEverywhere` | Buddies aren't available in every country. | **Signed.** The same for everyone: signed out on Family, and sign-in from an invite. Goes when Family is open everywhere |
| `family.share.countryChanged` | Sharing is off because you changed your country. To share again, first agree to the health agreement. Then choose what each buddy sees. | **DF. Signed.** 7.4, after a country change. Link: `family.share.readAgreement` |

**For Seima:** "country", with the same word as in Need help. AZ: not "region", which reads as a district.

**For Seima (string inventory and glossary are hers):** retire `family.buddy.activityStep` (step goal); `family.share.steps` waits for Part 2; `family.invite.planCovers` waits for F14.

## 14. Open questions

| # | Question | My recommendation | For |
|---|---|---|---|
| 1 | The consent sheet text (7.3) | **Answered (Dr. Fatima, 22 Dec):** written in 7.3. PR 8a can be built; for counsel before it leaves the team | Counsel |
| 2 | The invite web address | Placeholder until decided. The company's neutral domain, as Hirao and Kataoka recommend | Founder. Blocks invites outside the team only |
| 3 | **Remove my name** is in the plan, not in the stories | **Answered (Kataoka, 22 Dec): yes.** As in section 10, and added to FB1 | Closed |
| 4 | The sign-out warnings say "this change is lost". Our sign-out rule W3 says never "lost". The one about health information is in the plan only | **Answered (Dr. Fatima, 22 Dec): yes.** "If you sign out now, this change won't be made." in both, and add the second to FB8 | Closed |
| 5 | Sign-out line when the phone can't tell whether something is shared | **Answered (Dr. Fatima, 22 Dec): show it**, with "anything you share", which is true either way. Hidden while sharing is paused (12.4) | Closed |
| 6 | "Not now" when the internet drops at that moment: the plan's waiting list has no place for it | **Answered (Dr. Fatima and Hirao, 22 Dec): accepted.** Close the sheet, keep the item off, show nothing. The missing "no" row changes nothing (7.3) | Closed |
| 7 | "Invite again" also removes the expired row (5.3); the plan has two separate calls | **Answered (Hirao, 22 Dec): yes.** Make the new invite first, then remove the old one. If the second call fails, the old row simply stays | Closed |
| 8 | Offline, signed in and nothing stored isn't in FB8 | **Answered (Kataoka, 22 Dec): yes.** As in 3.2: "Updates show when you're online.", never the empty state. The same case for a lost session is added too: "Sign in to see updates." with "Sign in" | Closed |
| 9 | Closing the consent sheet without choosing isn't in the stories | **Answered (Dr. Fatima, 22 Dec): yes.** Stores nothing; the item stays off (compliance 3.3: closing isn't an answer) | Closed |
| 10 | Two blocked people without a name look the same | **Answered (Kataoka, 22 Dec): accepted.** It is rare, and a date would need a new server field | Closed |
| 11 | A waiting invite can expire while the phone is offline. The plan didn't say the phone gets the expiry time | **Solved (Hirao, 22 Dec):** the server sends `expiresAt`, so the row changes by itself (5.3) | Closed |
| 12 | An off, remove or block fails while the phone is online. "Until you're online" is then not quite right | **Answered (Hirao, 22 Dec): accepted.** The app tries again by itself, also while online. The line stays until it has gone. No extra text | Closed |
| 13 | Delete my account lists only "Your buddy connections" (`me.privacy.deleteAccount.deleted.buddies`), but F10 also deletes my name, invites, blocks and cheers | **Answered (Dr. Fatima, 22 Dec):** "Your buddies, invites, cheers and blocked list, and the name your buddies see" (13.6). Counsel sees it with the other deletion lines | Closed |
| 14 | `updateApp` has no text for sharing in the stories, and its own health screen isn't written | **Answered (Dr. Fatima, 22 Dec):** the sharing texts (7.3, 7.4) and the health screen (12.3) are written and signed. The screen is part of RF-130 | Closed |
| 15 | The phone can't yet tell "off" from "updated agreement waiting": `healthConsentStatus` (`askAgain`, `updateApp`) and the screen's "changed" line are in the architecture, not in the code | **Answered (Hirao, 22 Dec):** PR H builds the status first; PR 8 is split. 8a: sharing with health on or off. 8b: the paused rows, the "changed" line and the agreement box, before the flag goes on (plan 10). "Update the app" moved to RF-130 | Closed |
| 16 | The first real health consent (`1.0`) must mention optional sharing with buddies (Dr. Fatima, 22 Dec) | No string in this spec. She writes it with counsel. **Gate:** Family doesn't leave the team before that text is live | Dr. Fatima, counsel |
| 17 | Someone who signs in on a new phone can meet the updated agreement on **onboarding screen 3**, where the second button says "Continue without agreeing", not "Not now". The signed last line of the box would name a button that isn't there | **Answered (Dr. Fatima, 22 Dec): yes.** The box shows there once the person is signed in, with the last line "“Continue without agreeing” turns off sharing with every buddy." and "You can change this in Family after setup." (12.3, 13.6) | Closed |
| 18 | A market closes while people are linked. The plan doesn't say what happens to the switches, or when it opens again | Turn every item off in both directions, write no "no", and let people choose again (3.5). **Dr. Fatima, 22 Dec: agreed**, also when one person's saved country changes to a closed one. **Hirao: agreed** | Closed |
| 19 | The phone must tell three things apart: open, closed, and not known. The plan has one yes or no, and no saved market counts as closed | **Answered (Hirao, 22 Dec): yes.** `family_overview()` answers `open`, `closed` or `unknown`, and gives each buddy a `canShare` mark, without a reason. `read_buddy_invite` and the other calls get `closed`, for the caller's own country only, checked before the link. A buddy's closed country gives `unavailable` on an invite. "Remove my name" also works while closed | Closed |
| 20 | Someone signed out sees "Sign in to invite a buddy" and learns only after signing in that Family is closed. The same for an invite | **Answered (Hirao, 22 Dec): the phone doesn't read the country list before sign-in.** A fixed line for everyone instead: "Buddies aren't available in every country." (3.5) | Closed |
| 21 | The saved market can be wrong, for example when the person has moved. "Your country" is then not true, and Me has no row to change it yet (architecture 13.4) | **Dr. Fatima, 22 Dec: the row is needed before any build leaves the team.** Designed: [your country](other-screens.md#your-country-22-dec-2026-halimat). It is RF-130, its own PR (Sulaman), not part of F10. English signed or approved (Dr. Fatima, 22 Dec). The closed text links to it once it exists | Closed |

## 15. Accessibility and large text

- **Reading order, Family:** title, state line and its link, "may still see" lines, each buddy (text, Cheer, More), waiting and expired invites with their actions, Invite a buddy or the limit line, What I share, my name, Blocked, tab bar.
- **Reading order, not open in my country (3.5):** title, the text as one element, its button if there is one, each buddy (name, then "More for {name}"), waiting and expired invites, my name, Blocked, tab bar. The hidden buttons are gone, not disabled. The text is announced only when it appears while the screen is open. On an opened invite: ✕, the text (header role, gets focus), "Close". On Invite a buddy the country line is read after the "7 days" line, before "Share link".
- **Reading order, one buddy's sharing screen:** Back, title, state text and link, each switch followed by its line, the two paragraphs.
- **Reading order, consent sheet:** title, text, tick box ("checkbox", with its state; Azerbaijan), Share, Not now, Close. "Tick the box to continue." is announced when it appears.
- **Reading order, updated agreement:** as the layout in 12.3. The box is read as plain text, one element per line.
- **Reading order, invite:** ✕, title, "If you accept…", Accept, No, thanks, the note.
- **Switches** read "Score, on" or "Score, off" with the switch role. One that can't be turned on reads "Score. Needs internet. Unavailable." offline, and "Score, off, dimmed" (the phone's own words) when 7.4 applies; the reason is read before it.
- **Focus:** opening a screen, sheet or dialog puts it on the title. Closing returns it to the button that opened it. After Remove or Block it goes to "Family".
- **Announced:** "Cheer sent", the switch state after "Share", every error line, and a state line that appears while the screen is open. Not announced: shared values, the dot.
- **200% on 360 x 800:** one column. Buttons stack at full width. The row text and the state word of a switch wrap to two lines; the switch stays at the end. Sheets and dialogs scroll, with their buttons at the end of the scroll. The invite screen scrolls too; Accept may be below the fold, but the title is not cut.
- **Longest cases to check:** a 40-character name in every row, title and dialog; AZ "Invite a buddy" (wraps to two lines); the AZ health-off dialog; the AZ consent sheet with the tick box, its line and a 40-character name; the agreement box with five buddies; JA line breaks inside 「{name}さん」.

## 16. Test IDs

`family` is already an allowed first segment. The tab root stays `tabs.family`. No ID may equal a translation key. Lists use the position from 0, never a name or link id.

| Screen | IDs |
|---|---|
| Family tab | `family.list.title`, `family.list.state.signedOut`, `.state.loading`, `.state.empty`, `.state.offline`, `.state.offlineCold`, `.state.sessionLost`, `.state.loadError`, `.state.updateError`; `family.list.tryAgain`, `.signIn`, `.invite`, `.limitLine`, `.pendingLine.0`, `.myName`, `.changeName` |
| Not open in my country (3.5) | `family.list.state.closed`, `.state.closedWithBuddies`, `.state.answerFirst`, `.state.updateFirst`; `family.list.countryLine` (signed out); `family.list.readAgreement`, `.changeCountry`, `.removeName`; `family.inviteForm.countryNote`; `family.inviteOpen.state.closed`, `.state.answerFirst`; `family.sharing.state.closed` |
| Buddy row | `family.list.buddy.0`, `family.list.buddy.0.shared`, `.new`, `.accepted`, `.cheerLine`, `.cheer`, `.cheerState`, `.more` |
| Invite rows | `family.list.waiting.0`, `family.list.waiting.0.more`; `family.list.expired.0`, `family.list.expired.0.again`, `.remove` |
| Blocked | `family.list.blocked.0`, `family.list.blocked.0.unblock` |
| What I share on Family | `family.list.sharing`, `family.list.sharing.0`, `family.list.sharing.turnOn`, `.agreement` |
| More sheets | `family.buddyMenu.sharing`, `.remove`, `.block`, `.close`; `family.inviteMenu.shareAgain`, `.cancelInvite`, `.close` |
| Invite a buddy | `family.inviteForm.title`, `.myName`, `.myNameError`, `.theirName`, `.theirNameError`, `.shareLink`, `.error` |
| Open an invite | `family.inviteOpen.title`, `.accept`, `.decline`, `.close`, `.error`, `.tryAgain`, `.state.loading`, `.state.open`, `.state.unavailable`, `.state.own`, `.state.already`, `.state.full`, `.state.offline`, `.state.serverError`; `family.inviteOpen.myName`, `.continue` |
| One buddy's sharing | `family.sharing.title`, `.item.score`, `.item.checkInDone`, `.item.focusProgress`, `.item.score.pending` (and the others), `.state.healthOff`, `.state.agreement`, `.state.updateApp`, `.turnOn`, `.readAgreement` |
| Consent sheet | `family.shareSheet.title`, `.body`, `.tickBox`, `.tickBoxError`, `.confirm`, `.notNow`, `.close`, `.error` |
| Cheer sheet | `family.cheerSheet.title`, `.option.wellDone`, `.option.keepGoing`, `.option.thinkingOfYou`, `.option.heart`, `.close` |
| Dialogs | `family.removeDialog.title`, `.body`, `.confirm`, `.cancel`; `family.blockDialog.title`, `.body`, `.confirm`, `.cancel` |
| Your name | `family.myName.title`, `.field`, `.fieldError`, `.save`, `.removeName`, `.error` |
| Home card | `home.familyCard`, `home.familyCard.update.0`, `home.familyCard.update.0.cheer`, `.seeBuddies`, `.invite`, `.waiting.0` |
| Onboarding screen 3, updated agreement (12.3) | `onboarding.consent.changed` (after a change of country `.countryChanged` instead), `.whatsNew`, `.sharing`, `.declineNote`. The tick box and buttons keep their IDs |
| Onboarding screen 3, app too old (12.3) | `onboarding.consent.state.updateApp`, `onboarding.consent.state.updateApp.title`, `.body`, `.open`. "Continue" keeps `onboarding.consent.continue` |
| Other screens | `me.privacy.sharing`; `snap.healthConsent.changed`, `.whatsNew`, `.sharing`, `.declineNote`; `snap.healthConsent.updateApp`, `snap.healthConsent.updateApp.title`, `.body`, `.open`; `me.signOut.buddiesLine`, `me.signOut.buddyLine.0`. The health-off and delete IDs don't change |

## 17. Which part each PR builds

| PR (plan 10) | Sections |
|---|---|
| H | No new screen. The phone's part of the agreement versions, with `healthConsentStatus` (7.4), and the two fixes in `ConsentStep.tsx` (12.3): on `askAgain` the tick box starts empty, and a repeated "yes" is stored. Before 8a is tested |
| RF-130 | Before F10: [your country](other-screens.md#your-country-22-dec-2026-halimat), scrolling in `ConfirmDialog` (section 2), and the "update the app" screen (12.3), on the health agreement screen and on onboarding screen 3 |
| 6 | 3, 4 (without Cheer), 9, 11 |
| 7 | 5, 6 (not 6.3), 10 |
| 8a | 7 (7.4: only the "Off" row), 12.2, and in 12.4 the Me row, the delete screen line and the sign-out lines |
| RF-156 | Before F10: the "changed" line (12.3) on the health agreement screen and onboarding screen 3, and the paused texts on Home, area pages, How your score works and Why your score moved ([your country, part 6](other-screens.md#your-country-22-dec-2026-halimat)) |
| 8b | The two paused rows of 7.4, and 12.3 without the two fixes in H, the "update the app" screen in RF-130 and the "changed" line in RF-156: the agreement box, in both places. Also the small read after sign-in on a new phone, without which the box never shows there (plan 10). Needs 8a and H |
| 9 | 8 |
| 10 | RF-110 |
| 11 | 12.1; flag on |
| Later | 6.3 |

**3.5 (not open in my country):** PR 6 builds the tab; PR 7 the invite texts; PR 8a the buddy's sharing screen and the hidden Me and sign-out lines; PR 8b "Read the agreement"; PR 9 the hidden "Cheer"; PR 11 the hidden Home card.

## 18. Checks for Malik

1. Every row of 3.2 and 6.2, in EN, AZ and JA, at default text and 200% on 360 x 800: nothing cut, no red.
2. A buddy who shares nothing, one with health off, one with no score and one who hasn't checked in show no text about it, on screen or in the screen reader.
3. Turning on always shows the sheet, also the second time. Turning off never does. "Not now", Close and Back leave it off.
4. Score on for Murad and off for Leyla: each switch and row stays as set.
5. Health off: every switch is off at once. Health on again: still off, no reminder. The dialog has the two buddy sentences with buddies and with an unknown list, and not with a known empty list.
6. Updated agreement: the box shows the right buddies; none after a plain "no"; ✕ changes nothing. With five buddies and at 200%, the person scrolls past the whole box before reaching "Continue without agreeing". The same on onboarding screen 3 when signed in; no box there before sign-in.
7. Airplane mode: turn off, remove, block and cheer all show at once, with the right line only when something was shared. Restart the app: the removed row doesn't come back.
8. A blocked person without a name shows "Someone you blocked" and can be unblocked.
9. The unavailable invite text is identical for expired, cancelled, used, declined, blocked and unknown.
10. Home: no invite card on days 1 and 2, a card on day 3; none while loading or after a failed first load.
11. No name, cheer or link in logs or test IDs.
12. RF-110 checks 1-7.
13. An invite that expires in airplane mode: the row says "expired" and "Share link again" is gone.
14. A kept invite shows once after onboarding. After ✕ and a restart it doesn't come back; the link opens it.
15. Azerbaijan: "Share" unticked shows the line and shares nothing; ticked and "Not now" is a "no"; the box is empty the next time.
16. App too old on onboarding screen 3, signed in: no tick box, connect button or ✕. "Continue" stores no decision, keeps every sharing choice, shows no "No problem…" message and skips screens 5 to 7. Test it twice: once with an old "yes", once with no answer. Without a store link, "Continue" is the only button.
17. Family closed in my country: each row of 3.5, with and without buddies, at 200% in AZ. Remove, Block, Unblock and "Cancel invite" work; no invite button, Cheer, Home card or Me row.
18. Two phones, one country open and one closed: the person in the open country never sees a word about the other's country, on the waiting row, the invite, the buddy row or the sharing screen. In the closed country, a valid, a used and an invented link all give the same text.
19. Offline, no answer yet, or no market saved: never the closed text, unless "closed" was the last answer.
20. A country closes and opens again, or one person changes to a closed country and back: no message, and nothing is shared again until someone chooses it.
