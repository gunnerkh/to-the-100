# Connected data (2e)

| | |
|---|---|
| Status | **Draft 0.4**, 27 Dec 2026 (Halimat), with Hirao's review. The founder approved the pictures on 27 Dec 2026 (decision 98). All English is signed by Dr. Fatima (section 6) |
| Score history fix | **This page no longer waits for it** (Dr. Fatima, 27 Dec 2026, [rulings 1](../compliance/rulings-2026-12-27.md)). The text about saved data now says that recent scores may change. That is true before the fix (turning steps off can still change yesterday's finished score) and after it (today's can still change), so the text needs no second change |
| Pictures | [connected-1.html](step2-2026-12-27/connected-1.html) (1 to 5, iPhone), [connected-2.html](step2-2026-12-27/connected-2.html) (6 to 10, Android and deleting a weight), light and dark. [connected-fit-check.html](step2-2026-12-27/connected-fit-check.html): length test for the team, 360 wide |
| Rulings | [Dr. Fatima, 27 Dec 2026](../compliance/rulings-2026-12-27.md), sections 1, 3 and 5 |
| Goal | See in a few seconds what arrives from Apple Health or Health Connect, and what to do when something doesn't |
| Opens from | Me, second card, row "Connected data" (`settings.connectedData`); "Check settings" on Home and on area pages, which comes back with this screen (RF-192) |
| Related | [Permissions 2, 3 and 7](permissions.md), [area detail 5](pillar-detail.md), [PRD F6](../product/prd.md) |
| Needs first | 2a, for the final list of items |

## 1. Rules

- **Only what we know.** Android tells us what is allowed. iPhone never tells us, so there the screen never says "On", "Off" or "refused", only what the latest reading found.
- **No values.** Only the name of the item and the date of its latest data. So a hidden weight or a blood pressure reading can't show here.
- Nothing found is not an error: no red, no warning icon.
- **Only items this version really reads.** Steps and Sleep today. With 2a: Steps, Sleep, Workouts, Weight, Height, and on iPhone also Birth year, Sex and Wheelchair, in this order. Blood pressure with 2b.
- The app only reads. Nothing on this screen changes or deletes data.
- **No switches for single items in Version 1** (Dr. Fatima, 27 Dec 2026). Items are turned on and off in Health Connect or Apple Health. Her conditions:
  1. Android has a button to Health Connect; iPhone has the steps in words.
  2. After an item is turned off, nothing new is read for it.
  3. The page says that what is already saved stays until the person deletes it. That is done with "Delete my health information", which deletes everything, not one item. A single weight can also be deleted in Profile, once weights from the health app are saved ([profile 6](profile.md#6-weights-and-waists)).

## 2. The screen

Pushed screen `/connected-data`, deep link `tothe100://connected-data`, Back, no tab bar. Title "Connected data".

1. **Card 1:** one row for each item: the name, and under it the status (3). Rows are not buttons.
2. **The one thing to do:**
   - Android: outline button "Open Health Connect" (`permissions.hc.open`).
   - iPhone: a card with one row, "Choose what Hale can read", which opens the help page with the four steps in words ([permissions 2.4](permissions.md#24-how-to-turn-it-on-later-help-screen)). The page gets the same title, because the steps are for turning off as well as on.
3. **Under it, always visible,** secondary text: what happens to saved data, in two paragraphs (`connectedData.savedStays` and `.savedDelete`, section 6). Plain text, no link. On iPhone, with eight rows, the last lines are below the edge at the usual text size; the page scrolls. It also shows in the state "Not connected" when this phone's saved answer (`healthConnection`) is still `connected`: every item was turned off later (Android, picture 8).

The help page has Back and the four steps, nothing else.

No primary button, except in the states "Not connected" and "Health Connect missing".

## 3. Status of an item

| | Android | iPhone |
|---|---|---|
| **1. Not allowed. Comes first when another row would be true too** | "Off in Health Connect" | Can't be known. The row says what the latest reading found, as below |
| 2. Steps, Sleep, Workouts, Weight: found | "Latest data: {date}" | "Latest data: {date}" |
| The same four: nothing found | "No data found for the last 30 days." | The same |
| 3. Height: found | "Found in {healthApp}." | "Found in {healthApp}." |
| Height: nothing found | "No data found for the last 30 days." | "Nothing has arrived yet.", because here the app reads a height of any age |
| **Any row that would say "No data found…", when health information was deleted in the last 30 days** | "Nothing has arrived yet." | "Nothing has arrived yet." |
| 4. Birth year, Sex, Wheelchair | Not read, no rows | Found: "Found in {healthApp}." Otherwise "Nothing has arrived yet." |

- **Everything comes from the latest reading.** The app stores no steps, sleep or workouts from the health app; it reads the last 30 days each time. So the screen can't know about older data and doesn't say anything about it (Hirao, 27 Dec 2026).
- **Weight, once it is saved (2i):** the date of the saved weight, also when it is older than 30 days. "No data found for the last 30 days." only when none is saved and none is found. On Android "Off in Health Connect" still comes first.
- The date is "today", "yesterday", "3 December", or "14 December 2025" when it isn't this year. In the middle of the line, so small letters: not `common.today`.
- Height, birth year, sex and wheelchair have no date from the reader. They never show the answer, also not "No" for the wheelchair. "Found in {healthApp}." doesn't mean that it is in the profile: that needs the person's yes (2a).
- **"No data found" only after a reading that worked.** If the reading failed, or our delete protection blocked it, the screen shows the state "Can't be read" (4).
- **After "Delete my health information"** the rows show what is found after it. For 30 days "No data found for the last 30 days." could be untrue: older data may be in the health app, but we don't read it. So those rows say "Nothing has arrived yet." Exceptions: height, birth year and sex can still be read, so they can say "Found in {healthApp}." again at once. Wheelchair is never read again, so it stays "Nothing has arrived yet."
- Android, steps allowed but nothing found: also the text in [permissions 3.4](permissions.md#34-after-the-system-screen) (many phones need an app that records steps), once Sulaman has confirmed it per brand and Dr. Fatima has signed it.

## 4. States of the screen

| State | What shows |
|---|---|
| Health information off or paused | The row in Me is left out. Opened by a link: closes to Me |
| Not connected (as [7.1](permissions.md#71-connecting-after-setup-rf-154) defines it; on Android also when every item was turned off later) | No list. `me.connectHealth.body` (the 2a text, one for each phone), `me.connectHealth.next` and the primary "Connect Apple Health" or "Connect to Health Connect", which opens the step of 7.1. Under it the text about saved data, only while this phone's saved answer is still `connected` (2). **The row "Connect…" in Privacy and data moved here (2e)** |
| Health Connect missing or too old | The texts and the button of 7.1, part 4 |
| Phone not supported | `onboarding.consent.unsupported`, no button. "Check settings" doesn't show |
| Status not read yet | A small spinner, no rows |
| Can't be read: the status or a reading failed, or our delete protection blocked the reading | No rows, never "No data found". "This setting couldn't be loaded." (the text Privacy and data uses today) and "Try again" |
| Offline | Works the same without an account, or once the delete protection was checked since the app was opened. Otherwise "Can't be read": the app must first ask the server whether health information was deleted on another phone, and reads nothing until then (Hirao, 27 Dec 2026) |

The status is read when the screen opens and each time the app comes back to the front, so a change made in Health Connect shows at once.

## 5. Large text and screen reader

- The status always stands under the name, so nothing changes at 200%. Rows grow; "Health Connect tətbiqində bağlıdır" wraps.
- **The title of the page that connects** (`me.connectHealth.title`, [permissions 7.1](permissions.md#71-connecting-after-setup-rf-154)) grows to 150% at most (Halimat, 27 Dec 2026). At 200% the Azerbaijani word "məlumatlarınızı" is wider than a 360 pt phone and would break inside the word. At 150% the title is still larger than the text under it at 200%. **The same limit applies to every title that step can show,** also "Install Health Connect…" and "Turn on access in Health Connect", so the title keeps one size when it changes.
- **The titles of Connected data and its help page have the same limit of 150%** (Halimat, 27 Dec 2026, after the first pictures from the simulator; before, they had none). With very large text, "連携中のデータ" broke inside "データ", and the Azerbaijani help title took five lines.
- **Japanese, `connectedData.help`:** "データを選ぶ" stays together on one line, with word joiners (U+2060) between its characters. They are added only for drawing, in `japaneseBreaks.ts`; the text in `ja.ts` stays plain. Without them, "ぶ" stands alone on line 2 at the usual text size, and the row and the title can break inside "データ" with large text. The native reviewer confirms the break ([architecture 4.1](../architecture/architecture.md#41-japanese-line-breaks-no-budoux-in-version-1-20-dec-2026-hirao)). The screen reader label is the text without joiners.
- One element for each row: "Steps, latest data today". Focus returns to the row or link that opened the screen.
- Test IDs: `me.connectedData` (row), `connectedData` with `.screen`, `.back`, `.title`, `.item.<type>`, `.item.<type>.off`, `.openHealthConnect`, `.help`, `.saved`, `.connect`, `.openPlayStore`, `.tryAgain`, `.state.loading`, `.state.error`, `.state.notConnected`, `.state.notInstalled`, `.state.unsupported`. Help page: `connectedData.helpPage` with `.screen`, `.back`, `.title`, `.steps`.

## 6. English

Signed by Dr. Fatima, 27 Dec 2026, unless the note says otherwise. Azerbaijani and Japanese: Seima.

| Key | English | Note |
|---|---|---|
| `connectedData.latest` | Latest data: {date} | As on the area pages |
| `connectedData.nothingRecent` | No data found for the last 30 days. | Steps, sleep, workouts, weight; on Android also height |
| `connectedData.nothingYet` | Nothing has arrived yet. | iPhone: height, birth year, sex, wheelchair. Both phones: the row above, for 30 days after a delete |
| `connectedData.found` | Found in {healthApp}. | Height; on iPhone also birth year, sex, wheelchair |
| `connectedData.offInHealthConnect` | Off in Health Connect | |
| `connectedData.savedStays` | If you turn an item off, the app stops reading it. Data the app doesn't save, such as your steps, no longer shows. What's already saved stays, but your recent scores may change. | First paragraph. **Last sentence changed** and signed later on 27 Dec 2026; Azerbaijani and Japanese are in [Seima's file](../localisation/step2-connected-data-strings.md), row 10, approved for meaning by Dr. Fatima. Doesn't wait for the score history fix (top of this page) |
| `connectedData.savedDelete` | To delete it, go to Me → Privacy and data → Delete my health information. That deletes all your health information, not just one item. A few details stay, such as your birth year, sex and height. The app shows you what stays before you delete. | Second paragraph, 8 pt under the first. The two always show together. Not "only", because the typical day stays too |
| `me.connectHealth.bodyIphone` | The app reads your steps, sleep, workouts, weight and height from {healthApp} for your score and suggestions. It also reads your birth year, sex and wheelchair use, and asks you before it saves them in your profile. It never changes anything in {healthApp}. | State "Not connected" on iPhone (picture 5). Comes with 2a. Android has its own text without the second sentence (`me.connectHealth.body`) |
| `NSHealthShareUsageDescription` | Hale reads your steps, sleep, workouts, weight and height for your habits score. It also reads your birth year, sex and wheelchair use, and asks you before it saves them in your profile. It never changes anything in Apple Health. | Apple's own window, not on this screen. Comes with 2a |
| `connectedData.help` | Choose what {app} can read | Row and page title on iPhone |
| Help page, steps 1 to 3 | Open the Health app. / Tap your picture or initials at the top. / Tap Apps, then {appIcon}. | From permissions 2.4. {appIcon}, because it is the name in the phone's own list. The path must be checked on a real iPhone |
| Help page, step 4 | Turn items on or off. | |
| `profile.weights.fromHealthApp`, `profile.weights.deleteBodyHealthApp` | In [Profile 6](profile.md#6-weights-and-waists) | Not on this screen. They come with the pull request that saves the weight |

## 7. Open

| Question | For |
|---|---|
| No switches (section 1): the policy draft is changed, and attachment B stays as it is. **Nothing to change in the app for this screen:** `permissions.rationale.stopBody` belongs to the page that Health Connect opens ([permissions 3.3](permissions.md#33-health-connect-rationale-screen-how-hale-uses-your-health-data)), and that page isn't built yet (checked in the code, 27 Dec 2026). When it is built, it uses the signed English "You can turn off any item in Health Connect at any time.", with Azerbaijani and Japanese from [the page's text list](../localisation/step2-health-connect-page-strings.md), row 39 | Sulaman, with that page |
| ~~The score history fix: merged before this screen ships~~ No longer needed, 27 Dec 2026 (top of this page) | — |
| ~~Before this screen ships: the meaning check of the new last sentence of `connectedData.savedStays` in Azerbaijani and Japanese~~ **Closed, 27 Dec 2026:** approved by Dr. Fatima ([Seima's file](../localisation/step2-connected-data-strings.md), row 10), and the app has the new sentence in all three languages. The native review is still to come, as for all new texts | — |
| "Check settings" and the Connect text under "What counts" are read aloud without the name of the part ("Add" has it). If two parts show the link, a screen reader says the same words twice. Needs a new text in three languages: **waits for a later text round** ([area detail 6.2](pillar-detail.md#62-gap-lines-data-gaps)) | Halimat, Dr. Fatima, Seima |
| Is there an allowed link that opens the Health app (R3)? If not, the help page has only words | Sulaman |

## 8. Tests (Malik)

1. Android, all allowed; only steps; none; then changed in Health Connect: the rows are right on return.
2. iPhone, everything refused: "No data found for the last 30 days." for steps, sleep, workouts and weight, "Nothing has arrived yet." for the other four, never "Off". Birth year, sex and wheelchair never show the answer; "Found in Apple Health." goes when the next reading finds nothing.
3. Weight numbers hidden: no number anywhere here. Blood pressure: only the date.
4. "Check settings" on Home and Activity opens this screen; not on an unsupported phone; "Connect…" instead while not connected.
5. Turn Steps off in Health Connect or Apple Health, add new steps there, come back: nothing new is read and steps show "—", on Android at once. Recent scores may change, as the text says. Once the score history fix is merged: yesterday's finished score stays, only today's may change. The same with Weight off: the saved weight (2i) stays. The new text about saved data shows.
6. Android, weight off with a saved weight: "Off in Health Connect", not the date. Both phones, a saved weight of 45 days ago with access on and no newer one: its own date, not "No data found".
7. "Delete my health information", then open the screen: height, birth year and sex can be found again; wheelchair says "Nothing has arrived yet.", also with an answer in Apple Health.
8. Android, every item turned off later: "Connect to Health Connect" with the text about saved data. A phone that was never connected: without it.
9. Health information deleted 5 days ago, and steps in the health app only from before that: "Nothing has arrived yet." Deleted more than 30 days ago and no steps since: "No data found for the last 30 days."
10. A reading that fails, and one that our delete protection blocks: "This setting couldn't be loaded." and "Try again", no rows. When "Try again" works: the rows. Offline: signed in and the app just opened, the same state, and the rows once online; without an account, or offline only after the rows had shown, the rows.
11. AZ and JA at 200% on 360 x 800.
