# Connected data (2e)

| | |
|---|---|
| Status | **Draft 0.2**, 27 Dec 2026 (Halimat). The founder sees the pictures before the build. All English is signed by Dr. Fatima (section 6) |
| Pictures | [connected-1.html](step2-2026-12-27/connected-1.html) (1 to 5, iPhone), [connected-2.html](step2-2026-12-27/connected-2.html) (6 to 10, Android and deleting a weight), light and dark. [connected-fit-check.html](step2-2026-12-27/connected-fit-check.html): length test for the team, 360 wide |
| Rulings | [Dr. Fatima, 27 Dec 2026](../compliance/rulings-2026-12-27.md), sections 1, 3 and 5 |
| Goal | See in a few seconds what arrives from Apple Health or Health Connect, and what to do when something doesn't |
| Opens from | Me, second card, row "Connected data" (`settings.connectedData`); "Check settings" on Home and on area pages, which comes back with this screen (RF-192) |
| Related | [Permissions 2, 3 and 7](permissions.md), [area detail 5](pillar-detail.md), [PRD F6](../product/prd.md) |
| Needs first | 2a, for the final list of items |

## 1. Rules

- **Only what we know.** Android tells us what is allowed. iPhone never tells us, so there the screen never says "On", "Off" or "refused", only what has arrived and when.
- **No values.** Only the name of the item and the date of its latest data. So a hidden weight or a blood pressure reading can't show here.
- Nothing arrived is not an error: no red, no warning icon.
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
3. **Under it, always visible,** secondary text: what happens to saved data, in two paragraphs (`connectedData.savedStays` and `.savedDelete`, section 6). Plain text, no link. On iPhone, with eight rows, the last lines are below the edge at the usual text size; the page scrolls. It also shows in the state "Not connected" if something was read before (picture 8).

The help page has Back and the four steps, nothing else.

No primary button, except in the states "Not connected" and "Health Connect missing".

## 3. Status of an item

| | Android | iPhone |
|---|---|---|
| Something arrived, also long ago | "Latest data: {date}" | "Latest data: {date}" |
| Birth year, Sex, Wheelchair | Not read | "Found in {healthApp}.", only if the latest reading found an answer; otherwise "Nothing has arrived yet." Apple gives no date for these |
| Nothing arrived | "Nothing has arrived yet." | "Nothing has arrived yet." |
| Not allowed | "Off in Health Connect" | Can't be known. The row says what arrived before, or "Nothing has arrived yet." |

- The date is "today", "yesterday", "3 December", or "14 May 2024" when it isn't this year. In the middle of the line, so small letters: not `common.today`.
- The three without a date never show the answer, also not "No" for the wheelchair. "Found in {healthApp}." doesn't mean that it is in the profile: that needs the person's yes (2a).
- After "Delete my health information" every row starts again from what arrives after it.
- Android, steps allowed but nothing arrived: also the text in [permissions 3.4](permissions.md#34-after-the-system-screen) (many phones need an app that records steps), once Sulaman has confirmed it per brand and Dr. Fatima has signed it.

## 4. States of the screen

| State | What shows |
|---|---|
| Health information off or paused | The row in Me is left out. Opened by a link: closes to Me |
| Not connected (as [7.1](permissions.md#71-connecting-after-setup-rf-154) defines it; on Android also when every item was turned off later) | No list. `me.connectHealth.body` (the 2a text, one for each phone), `me.connectHealth.next` and the primary "Connect Apple Health" or "Connect to Health Connect", which opens the step of 7.1. **The row "Connect…" in Privacy and data then moves here** |
| Health Connect missing or too old | The texts and the button of 7.1, part 4 |
| Phone not supported | `onboarding.consent.unsupported`, no button. "Check settings" doesn't show |
| Status not read yet | A small spinner, no rows |
| Can't be read | "This setting couldn't be loaded." (the text Privacy and data uses today) and "Try again" |
| Offline | Works the same |

The status is read when the screen opens and each time the app comes back to the front, so a change made in Health Connect shows at once.

## 5. Large text and screen reader

- The status always stands under the name, so nothing changes at 200%. Rows grow; "Health Connect tətbiqində bağlıdır" wraps.
- One element for each row: "Steps, latest data today". Focus returns to the row or link that opened the screen.
- Test IDs: `me.connectedData` (row), `connectedData` with `.item.<type>`, `.item.<type>.off`, `.openHealthConnect`, `.help`, `.connect`, `.state.loading`, `.state.error`.

## 6. English

Signed by Dr. Fatima, 27 Dec 2026, unless the note says otherwise. Azerbaijani and Japanese: Seima.

| Key | English | Note |
|---|---|---|
| `connectedData.latest` | Latest data: {date} | As on the area pages |
| `connectedData.nothingYet` | Nothing has arrived yet. | |
| `connectedData.found` | Found in {healthApp}. | iPhone: birth year, sex, wheelchair |
| `connectedData.offInHealthConnect` | Off in Health Connect | |
| `connectedData.savedStays` | If you turn an item off, nothing new is read. What's already saved stays. | First paragraph |
| `connectedData.savedDelete` | To delete it, go to Me → Privacy and data → Delete my health information. That deletes all your health information, not just one item. Only your birth year, sex and height stay in your profile. You can change them there. | Second paragraph, 8 pt under the first. The two always show together |
| `connectedData.help` | Choose what {app} can read | Row and page title on iPhone |
| Help page, steps 1 to 3 | Open the Health app. / Tap your picture or initials at the top. / Tap Apps, then {appIcon}. | From permissions 2.4. {appIcon}, because it is the name in the phone's own list. The path must be checked on a real iPhone |
| Help page, step 4 | Turn items on or off. | |
| `profile.weights.fromHealthApp`, `profile.weights.deleteBodyHealthApp` | In [Profile 6](profile.md#6-weights-and-waists) | Not on this screen. They come with the pull request that saves the weight |

## 7. Open

| Question | For |
|---|---|
| No switches (section 1): the policy draft is changed, and attachment B stays as it is. Only `permissions.rationale.stopBody` is open: it changes in the pull request that builds this screen. New English, signed: "You can turn off any item here in Health Connect at any time." | Sulaman, Seima |
| Is there an allowed link that opens the Health app (R3)? If not, the help page has only words | Sulaman |

## 8. Tests (Malik)

1. Android, all allowed; only steps; none; then changed in Health Connect: the rows are right on return.
2. iPhone, everything refused: "Nothing has arrived yet.", never "Off". Birth year, sex and wheelchair never show the answer; "Found in Apple Health." goes when the next reading finds nothing.
3. Weight numbers hidden: no number anywhere here. Blood pressure: only the date.
4. "Check settings" on Home and Activity opens this screen; not on an unsupported phone; "Connect…" instead while not connected.
5. Turn Steps off in Health Connect or Apple Health, add new steps there, come back: nothing new arrives, the earlier steps are still there, and the line about saved data shows.
6. AZ and JA at 200% on 360 x 800.
